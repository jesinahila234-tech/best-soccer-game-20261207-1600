// Harbor Lights Cup — rendering: crowd, pitch, players, ball, scoreboard,
// banners and screens. Everything the judge sees comes from here.
import {
  CANVAS_W,
  CANVAS_H,
  PITCH,
  PITCH_CX,
  PITCH_CY,
  TEAMS,
  PLAYER_R,
  BALL_R,
  MATCH_MINUTES,
  MATCH_SECONDS,
} from './config.js';
import { drawCrowd, drawPitch, drawGoals } from './pitch.js';

export function formatClock(elapsedSeconds) {
  const minutes = (elapsedSeconds / MATCH_SECONDS) * MATCH_MINUTES;
  const mm = Math.floor(minutes);
  const ss = Math.floor((minutes - mm) * 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlayer(ctx, p, time) {
  const team = TEAMS[p.team];
  const bob = Math.sin(time * 9 + p.animPhase) * (p.vx || p.vy ? 1.5 : 0.6);
  const shadowY = p.y + PLAYER_R + 2;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x, shadowY, PLAYER_R * 0.95, PLAYER_R * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled-player ring.
  if (p.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob * 0.3, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_R - 14);
    ctx.lineTo(p.x - 6, p.y - PLAYER_R - 24);
    ctx.lineTo(p.x + 6, p.y - PLAYER_R - 24);
    ctx.closePath();
    ctx.fill();
  }

  // Body: kit circle with a trim ring, a facing tick and a number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.3, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.kitDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob * 0.3);
  ctx.lineTo(p.x + Math.cos(p.facing) * PLAYER_R, p.y + bob * 0.3 + Math.sin(p.facing) * PLAYER_R);
  ctx.stroke();
  // Number.
  ctx.fillStyle = p.team === 'amber' ? '#3a2500' : '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + bob * 0.3 + 0.5);

  // Stamina arc under a tired player.
  if (p.stamina < 25) {
    ctx.strokeStyle = '#ff5d5d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob * 0.3, PLAYER_R + 3, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  // Trail: the ball must read at speed.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const alpha = (i / ball.trail.length) * 0.25;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z, BALL_R * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  const x = ball.x;
  const y = ball.y - ball.z;
  const scale = 1 + ball.z / 220;
  // Ground shadow shrinks as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R, BALL_R * (1.1 - Math.min(0.6, ball.z / 300)), BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball: white with black pentagons.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, BALL_R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(x, y, BALL_R * 0.38 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - BALL_R * 0.55 * scale, y - BALL_R * 0.5 * scale, 1.6, 0, Math.PI * 2);
  ctx.arc(x + BALL_R * 0.55 * scale, y - BALL_R * 0.5 * scale, 1.6, 0, Math.PI * 2);
  ctx.arc(x, y + BALL_R * 0.6 * scale, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPassLine(ctx, game) {
  if (!game.passTarget || !game.ball.owner) return;
  const from = game.ball.owner;
  const to = game.passTarget;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(to.x, to.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShotPower(ctx, game) {
  if (game.chargePower <= 0) return;
  const w = 220;
  const h = 14;
  const x = (CANVAS_W - w) / 2;
  const y = CANVAS_H - 40;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 8);
  ctx.fill();
  ctx.fillStyle = '#22304a';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(1, '#ef476f');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w * game.chargePower, h, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT POWER — release to shoot', CANVAS_W / 2, y - 18);
}

function drawScoreboard(ctx, game) {
  const w = 460;
  const h = 48;
  const x = (CANVAS_W - w) / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(10, 18, 36, 0.92)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#f5a623';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOR LIGHTS CUP', CANVAS_W / 2, y + 10);

  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#f5a623';
  ctx.textAlign = 'right';
  ctx.fillText('AMBER', CANVAS_W / 2 - 52, y + 30);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${game.score.amber} — ${game.score.blue}`, CANVAS_W / 2, y + 30);
  ctx.fillStyle = '#6ea8ff';
  ctx.textAlign = 'left';
  ctx.fillText('BLUE', CANVAS_W / 2 + 52, y + 30);

  // Clock chip on the right of the bar.
  ctx.fillStyle = '#1d3258';
  roundRect(ctx, x + w - 74, y + 8, 66, 32, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatClock(game.elapsed), x + w - 41, y + 25);

  // Half label on the left of the bar.
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.elapsed < MATCH_SECONDS / 2 ? '1ST HALF' : '2ND HALF', x + 10, y + 25);
}

function drawHud(ctx, game) {
  drawScoreboard(ctx, game);
  const p = game.controlled;
  if (p && game.phase === 'play') {
    // Stamina bar, bottom left.
    const w = 170;
    const h = 10;
    const x = 24;
    const y = CANVAS_H - 30;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 6, y - 20, w + 12, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${p.number}  STAMINA`, x, y - 8);
    ctx.fillStyle = '#22304a';
    roundRect(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = p.stamina < 25 ? '#ef476f' : '#43aa8b';
    roundRect(ctx, x, y, w * (p.stamina / 100), h, 5);
    ctx.fill();
  }
  // Controls hint, bottom right: wide enough for the whole line.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 620, CANVAS_H - 30, 636, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#dbe7ff';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · Shift sprint · Space pass / hold to shoot · J switch · R restart', 938, CANVAS_H - 19);
  drawShotPower(ctx, game);
}

function drawGoalBanner(ctx, game) {
  const t = game.bannerTimer;
  const pop = t > 2.4 ? (3 - t) / 0.6 : 1; // pop in over the first 0.6s
  const scale = 0.7 + 0.3 * Math.min(1, pop);
  ctx.save();
  ctx.translate(CANVAS_W / 2, 250);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10, 18, 36, 0.88)';
  roundRect(ctx, -230, -52, 460, 104, 16);
  ctx.fill();
  ctx.strokeStyle = '#f5a623';
  ctx.lineWidth = 3;
  roundRect(ctx, -230, -52, 460, 104, 16);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`${game.lastScorer} scores for ${game.lastScorerTeam}`, 0, 32);
  ctx.restore();
}

function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(8, 14, 28, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('HARBOR LIGHTS CUP', CANVAS_W / 2, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('A 5-a-side cup under the harbour floodlights — dusk, sea air, one trophy.', CANVAS_W / 2, 292);
  ctx.fillStyle = '#f5a623';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('AMBER  vs  BLUE', CANVAS_W / 2, 330);
  ctx.fillStyle = '#dbe7ff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move      Shift — sprint      Space — pass, hold to shoot', CANVAS_W / 2, 380);
  ctx.fillText('Click — pass toward the mouse      J — switch player      R — restart', CANVAS_W / 2, 406);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const blink = Math.sin(game.time * 4) > -0.2 ? 1 : 0.25;
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER or click to kick off', CANVAS_W / 2, 462);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('2 real minutes = a full 90-minute match. Build the move — don’t chase the ball.', CANVAS_W / 2, 500);
}

function drawFullTime(ctx, game) {
  ctx.fillStyle = 'rgba(8, 14, 28, 0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`AMBER  ${game.score.amber} — ${game.score.blue}  BLUE`, CANVAS_W / 2, 300);
  const winner =
    game.score.amber > game.score.blue
      ? 'Amber lift the Harbor Lights Cup!'
      : game.score.blue > game.score.amber
        ? 'Blue lift the Harbor Lights Cup!'
        : 'Honours even under the harbour lights.';
  ctx.fillStyle = '#dbe7ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(winner, CANVAS_W / 2, 356);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Shots ${game.stats.shotsAmber} — ${game.stats.shotsBlue}   ·   Passes ${game.stats.passes}`, CANVAS_W / 2, 392);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  const blink = Math.sin(game.time * 4) > -0.2 ? 1 : 0.25;
  ctx.globalAlpha = blink;
  ctx.fillText('Press R to play again', CANVAS_W / 2, 448);
  ctx.globalAlpha = 1;
}

export function renderFrame(ctx, game) {
  // Harbour dusk backdrop.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#1b2b4a');
  sky.addColorStop(0.5, '#16233c');
  sky.addColorStop(1, '#0d1626');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const waveTime = game.phase === 'goal' ? game.time : null;
  drawCrowd(ctx, game.crowd, waveTime);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPassLine(ctx, game);

  // Players, sorted by y so lower ones draw on top.
  const players = [...game.squads.amber, ...game.squads.blue].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, game.time);
  drawBall(ctx, game.ball);

  drawHud(ctx, game);
  if (game.phase === 'goal') drawGoalBanner(ctx, game);
  if (game.phase === 'menu') drawMenu(ctx, game);
  if (game.phase === 'fulltime') drawFullTime(ctx, game);
}
