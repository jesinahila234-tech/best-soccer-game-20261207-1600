// Harbor Lights Cup — all sounds are synthesised with WebAudio at run time.
// No audio files, no network. Audio starts only after a user gesture.
export function createAudio() {
  return { ctx: null, master: null, crowdLevel: 0 };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
    startCrowdBed(audio);
  } catch (err) {
    audio.ctx = null;
  }
  return audio.ctx;
}

// A low crowd murmur bed: looped filtered noise, quiet until a goal.
function startCrowdBed(audio) {
  const ctx = audio.ctx;
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 500;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.value = 0.015;
  audio.crowdGain = gain;
  src.connect(filter).connect(gain).connect(audio.master);
  src.start();
}

function blip(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(audio, dur, vol, freq) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(audio.master);
  src.start(t);
}

export function unlockAudio(audio) {
  ensureCtx(audio);
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
}

export function playKick(audio, power) {
  blip(audio, 140 + power * 60, 0.09, 'sine', 0.25 + power * 0.3, 60);
  noiseBurst(audio, 0.06, 0.12, 900);
}

export function playPass(audio) {
  blip(audio, 220, 0.06, 'triangle', 0.18, 140);
}

export function playWhistle(audio, blasts) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  for (let b = 0; b < blasts; b++) {
    const t0 = ctx.currentTime + b * 0.35;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, t0);
    osc.frequency.setValueAtTime(2600, t0 + 0.08);
    osc.frequency.setValueAtTime(2350, t0 + 0.16);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
    gain.gain.setValueAtTime(0.12, t0 + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
    osc.connect(gain).connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + 0.3);
  }
}

export function playGoalCheer(audio) {
  noiseBurst(audio, 1.6, 0.5, 700);
  if (audio.crowdGain) {
    const t = audio.ctx.currentTime;
    audio.crowdGain.gain.cancelScheduledValues(t);
    audio.crowdGain.gain.setValueAtTime(0.09, t);
    audio.crowdGain.gain.exponentialRampToValueAtTime(0.015, t + 2.5);
  }
  blip(audio, 523, 0.5, 'sine', 0.1, 784);
}
