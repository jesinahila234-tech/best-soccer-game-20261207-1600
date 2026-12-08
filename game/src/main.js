// Harbor Lights Cup — bootstrap: canvas, loop, deterministic shot mode.
import { CANVAS_W, CANVAS_H } from './config.js';
import { createInput, bindInput } from './input.js';
import { createAudio } from './audio.js';
import { createGame, updateGame, installGameHooks } from './game.js';
import { renderFrame } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const input = bindInput(createInput(), canvas);
const audio = createAudio();
const game = createGame(audio);
installGameHooks(game);

// Debug/testing handle: the playtest harness reads state through this.
window.HLC = { game, input };

// Deterministic screenshot mode: ?shot=kickoff|attack|goal|fulltime renders
// one frozen frame of that scene and stops.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  if (setupShot(game, shot)) {
    renderFrame(ctx, game);
    window.__shotReady = true;
    document.title = `Harbor Lights Cup — ${shot}`;
  } else {
    document.title = 'Harbor Lights Cup — bad shot';
  }
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    updateGame(game, input, dt);
    renderFrame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
