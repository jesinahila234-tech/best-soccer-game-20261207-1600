// Harbor Lights Cup — screenshot + playtest driver, written for this entry.
// Drives the cached Playwright Chromium over CDP with Node's built-in
// WebSocket (no libraries, no network). Usage:
//   node take-shots.mjs shots     — take the 4 screenshots into screenshots/
//   node take-shots.mjs playtest  — drive the live game: move, pass, shoot,
//                                  check for console errors and full time.
import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`;
const PORT = 9222;
const BASE = 'http://localhost:8080';
const RUN_DIR = new URL('.', import.meta.url).pathname;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome() {
  const proc = spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--remote-debugging-port=${PORT}`,
    '--window-size=1280,720',
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://localhost:${PORT}/json/version`);
      if (res.ok) return proc;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('chrome did not start');
}

async function newTab(url) {
  const res = await fetch(`http://localhost:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) {
      pending.get(data.id)(data);
      pending.delete(data.id);
    } else if (data.method) {
      events.push(data);
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  return { ws, send, events, target };
}

async function waitFor(ws, send, expr, timeoutMs = 10000) {
  const start = Date.now();
  for (;;) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.result?.result?.value) return true;
    if (Date.now() - start > timeoutMs) throw new Error(`timeout waiting for ${expr}`);
    await sleep(100);
  }
}

async function evalJs(send, expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
}

function consoleErrors(events) {
  const bad = [];
  for (const e of events) {
    if (e.method === 'Runtime.exceptionThrown') {
      bad.push('exception: ' + JSON.stringify(e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text));
    }
    if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') {
      bad.push('console.error: ' + e.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
    if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') {
      bad.push('log error: ' + e.params.entry.text + ' ' + (e.params.entry.url || ''));
    }
  }
  return bad;
}

async function key(send, type, code, keyName, ms = 0) {
  await send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: keyName.length === 1 ? keyName.toUpperCase().charCodeAt(0) : 0 });
  if (ms) await sleep(ms);
}

async function takeShots() {
  const proc = await launchChrome();
  try {
    const shots = [
      ['1-kickoff.jpg', '?shot=kickoff&seed=1'],
      ['2-attack.jpg', '?shot=attack&seed=1'],
      ['3-goal.jpg', '?shot=goal&seed=1'],
      ['4-fulltime.jpg', '?shot=fulltime&seed=1'],
    ];
    for (const [name, query] of shots) {
      const { ws, send, events } = await newTab(`${BASE}/index.html${query}`);
      await send('Page.enable');
      await send('Runtime.enable');
      await send('Log.enable');
      await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
      await waitFor(ws, send, 'window.__shotReady === true');
      await sleep(400);
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      const buf = Buffer.from(shot.result.data, 'base64');
      writeFileSync(`${RUN_DIR}screenshots/${name}`, buf);
      console.log(`${name}: ${buf.length} bytes, console errors: ${JSON.stringify(consoleErrors(events))}`);
      ws.close();
    }
  } finally {
    proc.kill();
  }
}

async function playtest() {
  const proc = await launchChrome();
  try {
    const { ws, send, events } = await newTab(`${BASE}/index.html`);
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await sleep(1200);
    console.log('phase at load:', await evalJs(send, 'HLC.game.phase'));
    // Start the match.
    await key(send, 'keyDown', 'Enter', 'Enter');
    await key(send, 'keyUp', 'Enter', 'Enter');
    await sleep(500);
    console.log('phase after Enter:', await evalJs(send, 'HLC.game.phase'));
    // Move right for 1.5s (dribbling toward the blue goal).
    await key(send, 'keyDown', 'KeyD', 'd');
    await sleep(1500);
    await key(send, 'keyUp', 'KeyD', 'd');
    const p1 = await evalJs(send, 'JSON.stringify({x: Math.round(HLC.game.controlled.x), y: Math.round(HLC.game.controlled.y), elapsed: HLC.game.elapsed.toFixed(1), clock: HLC.game.phase})');
    console.log('after moving right:', p1);
    // Tap Space to pass toward the mouse (mouse sits centre-right by default).
    await evalJs(send, 'HLC.input.mouse.x = 1000; HLC.input.mouse.y = 300; 1');
    await key(send, 'keyDown', 'Space', ' ');
    await sleep(120);
    await key(send, 'keyUp', 'Space', ' ');
    await sleep(800);
    console.log('passes:', await evalJs(send, 'HLC.game.stats.passes'), 'ball owner:', await evalJs(send, 'HLC.game.ball.owner ? HLC.game.ball.owner.team + "#" + HLC.game.ball.owner.number : "loose"'));
    // Hold Space to charge and shoot.
    await key(send, 'keyDown', 'Space', ' ');
    await sleep(700);
    console.log('charge power:', await evalJs(send, 'HLC.game.chargePower.toFixed(2)'));
    await key(send, 'keyUp', 'Space', ' ');
    await sleep(1200);
    console.log('shots amber:', await evalJs(send, 'HLC.game.stats.shotsAmber'), 'score:', await evalJs(send, 'JSON.stringify(HLC.game.score)'));
    // Let the AI play a while, then force the clock to the end.
    await sleep(3000);
    await evalJs(send, 'HLC.game.elapsed = 119.2; 1');
    await sleep(1500);
    console.log('phase near end:', await evalJs(send, 'HLC.game.phase'), 'elapsed:', await evalJs(send, 'HLC.game.elapsed'));
    // Restart with R.
    await key(send, 'keyDown', 'KeyR', 'r');
    await key(send, 'keyUp', 'KeyR', 'r');
    await sleep(500);
    console.log('phase after R:', await evalJs(send, 'HLC.game.phase'), 'score:', await evalJs(send, 'JSON.stringify(HLC.game.score)'));
    const errs = consoleErrors(events);
    console.log('console errors:', errs.length ? JSON.stringify(errs, null, 2) : 'none');
    ws.close();
  } finally {
    proc.kill();
  }
}

const mode = process.argv[2];
if (mode === 'shots') await takeShots();
else if (mode === 'playtest') await playtest();
else {
  console.log('usage: node take-shots.mjs shots|playtest');
  process.exit(1);
}
