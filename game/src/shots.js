// Harbor Lights Cup — deterministic screenshot scenes. Each shot builds a
// fixed match state from the game's own constructors and renders one frame,
// so the screenshots are real renders of the game code, frozen in time.
import { PITCH, PITCH_CX, PITCH_CY, TEAMS } from './config.js';
import { resetKickoff, restartMatch } from './game.js';
import { giveBall } from './ball.js';

function placePlayer(p, x, y, facing) {
  p.x = x;
  p.y = y;
  p.homeX = x;
  p.homeY = y;
  p.facing = facing === undefined ? p.facing : facing;
  p.vx = 0;
  p.vy = 0;
}

// 1 — Kickoff: both teams in formation, ball on the centre spot, 0-0, 00:00.
export function shotKickoff(game) {
  restartMatch(game);
  game.phase = 'play';
  game.elapsed = 0;
  game.time = 12.4; // a fixed render time so the players' bob is stable
}

// 2 — Attack: amber's #10 dribbles toward the blue box, a pass lane open,
// blue defenders closing in. 1-0, second half.
export function shotAttack(game) {
  restartMatch(game);
  game.phase = 'play';
  game.elapsed = 63.1; // 47:19 on the clock
  game.score = { amber: 1, blue: 0 };
  game.time = 12.4;
  const a = game.squads.amber;
  const b = game.squads.blue;
  placePlayer(a[0], PITCH.x + 26, PITCH_CY, 0);
  placePlayer(a[1], PITCH.x + 300, PITCH_CY - 150, 0);
  placePlayer(a[2], PITCH.x + 340, PITCH_CY + 140, 0);
  placePlayer(a[3], PITCH.x + 760, PITCH_CY - 120, 0);
  placePlayer(a[4], PITCH.x + 880, PITCH_CY + 30, -0.3);
  placePlayer(b[0], PITCH.x + PITCH.w - 22, PITCH_CY + 10, Math.PI);
  placePlayer(b[1], PITCH.x + PITCH.w - 190, PITCH_CY - 90, Math.PI);
  placePlayer(b[2], PITCH.x + PITCH.w - 210, PITCH_CY + 110, Math.PI);
  placePlayer(b[3], PITCH.x + PITCH.w - 330, PITCH_CY - 40, Math.PI);
  placePlayer(b[4], PITCH.x + PITCH.w - 420, PITCH_CY + 90, Math.PI);
  giveBall(game.ball, a[4]);
  game.ball.x = a[4].x + 15;
  game.ball.y = a[4].y + 2;
  game.passTarget = a[3];
  game.controlled = a[4];
  for (const p of [...a, ...b]) p.controlled = false;
  a[4].controlled = true;
}

// 3 — Goal: the ball is in the blue net, GOAL! banner up, crowd waving.
// 2-0, 63:04 on the clock.
export function shotGoal(game) {
  restartMatch(game);
  game.phase = 'goal';
  game.elapsed = 84.1; // 63:04 on the clock
  game.score = { amber: 2, blue: 0 };
  game.bannerTimer = 2.6;
  game.lastScorer = '#10';
  game.lastScorerTeam = 'AMBER';
  game.time = 12.4;
  const a = game.squads.amber;
  const b = game.squads.blue;
  placePlayer(a[0], PITCH.x + 26, PITCH_CY, 0);
  placePlayer(a[1], PITCH.x + 420, PITCH_CY - 160, 0);
  placePlayer(a[2], PITCH.x + 480, PITCH_CY + 150, 0);
  placePlayer(a[3], PITCH.x + 900, PITCH_CY - 90, 0.2);
  placePlayer(a[4], PITCH.x + PITCH.w - 120, PITCH_CY - 40, 0.4);
  placePlayer(b[0], PITCH.x + PITCH.w - 30, PITCH_CY + 60, Math.PI);
  placePlayer(b[1], PITCH.x + PITCH.w - 180, PITCH_CY - 70, Math.PI);
  placePlayer(b[2], PITCH.x + PITCH.w - 230, PITCH_CY + 120, Math.PI);
  placePlayer(b[3], PITCH.x + PITCH.w - 380, PITCH_CY - 30, Math.PI);
  placePlayer(b[4], PITCH.x + PITCH.w - 460, PITCH_CY + 80, Math.PI);
  game.ball.owner = null;
  game.ball.x = PITCH.x + PITCH.w + 12;
  game.ball.y = PITCH_CY - 38;
  game.ball.z = 0;
  game.ball.vx = 0;
  game.ball.vy = 0;
  game.ball.lastTouch = a[4];
  game.controlled = a[4];
  for (const p of [...a, ...b]) p.controlled = false;
  a[4].controlled = true;
}

// 4 — Full time: the final whistle has gone, 3-1 to amber.
export function shotFullTime(game) {
  restartMatch(game);
  game.phase = 'fulltime';
  game.elapsed = 120;
  game.score = { amber: 3, blue: 1 };
  game.stats = { shotsAmber: 9, shotsBlue: 6, passes: 41, tackles: 12 };
  game.time = 12.4;
  const a = game.squads.amber;
  const b = game.squads.blue;
  placePlayer(a[0], PITCH.x + 26, PITCH_CY, 0);
  placePlayer(a[1], PITCH.x + 300, PITCH_CY - 120, 0);
  placePlayer(a[2], PITCH.x + 320, PITCH_CY + 130, 0);
  placePlayer(a[3], PITCH.x + 560, PITCH_CY - 60, 0);
  placePlayer(a[4], PITCH.x + 600, PITCH_CY + 70, 0);
  placePlayer(b[0], PITCH.x + PITCH.w - 26, PITCH_CY, Math.PI);
  placePlayer(b[1], PITCH.x + PITCH.w - 280, PITCH_CY - 110, Math.PI);
  placePlayer(b[2], PITCH.x + PITCH.w - 300, PITCH_CY + 120, Math.PI);
  placePlayer(b[3], PITCH.x + PITCH.w - 560, PITCH_CY - 50, Math.PI);
  placePlayer(b[4], PITCH.x + PITCH.w - 600, PITCH_CY + 60, Math.PI);
  game.ball.owner = null;
  game.ball.x = PITCH_CX + 40;
  game.ball.y = PITCH_CY + 90;
  game.ball.vx = 0;
  game.ball.vy = 0;
}

export const SHOTS = {
  kickoff: shotKickoff,
  attack: shotAttack,
  goal: shotGoal,
  fulltime: shotFullTime,
};

export function setupShot(game, name) {
  const fn = SHOTS[name];
  if (!fn) return false;
  fn(game);
  game.shotMode = name;
  return true;
}
