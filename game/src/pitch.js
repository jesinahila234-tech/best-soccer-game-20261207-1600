// Harbor Lights Cup — the pitch: striped grass, marked lines, goals and nets.
import {
  PITCH,
  PITCH_CX,
  PITCH_CY,
  GOAL_MOUTH,
  GOAL_DEPTH,
  CENTER_CIRCLE_R,
  PENALTY_BOX,
  GOAL_BOX,
} from './config.js';
import { mulberry32, pickInRange } from './rng.js';

// The crowd: fixed dots in the stands above and below the pitch, seeded so
// every run draws the same harbour crowd.
export function buildCrowd(seed) {
  const rng = mulberry32(seed);
  const palette = ['#ffd166', '#ef476f', '#8ecae6', '#ffffff', '#ffb703', '#90be6d', '#f3722c', '#43aa8b'];
  const dots = [];
  const bands = [
    { y0: 62, y1: 90, x0: 40, x1: 1240 },
    { y0: 632, y1: 700, x0: 40, x1: 1240 },
  ];
  for (const band of bands) {
    for (let x = band.x0; x < band.x1; x += 7) {
      for (let y = band.y0; y < band.y1; y += 9) {
        if (rng() < 0.42) continue; // gaps between heads
        dots.push({
          x: x + pickInRange(rng, -2, 2),
          y: y + pickInRange(rng, -2, 2),
          r: pickInRange(rng, 2.2, 3.6),
          color: palette[Math.floor(rng() * palette.length)],
          wave: rng() * Math.PI * 2,
        });
      }
    }
  }
  return dots;
}

export function drawCrowd(ctx, dots, waveTime) {
  // Stands: dark harbour-blue bands with a light rail.
  ctx.fillStyle = '#101c33';
  ctx.fillRect(28, 58, 1224, 36);
  ctx.fillRect(28, 628, 1224, 76);
  ctx.fillStyle = '#1d3258';
  ctx.fillRect(28, 58, 1224, 4);
  ctx.fillRect(28, 700, 1224, 4);
  for (const d of dots) {
    let y = d.y;
    if (waveTime !== null) {
      // The Mexican wave rolls across the stands after a goal.
      const w = Math.sin((d.x - waveTime * 420) / 55 + d.wave * 0.15);
      y += w > 0.55 ? -9 * w : 0;
    }
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floodlight glow at the corners.
  ctx.fillStyle = 'rgba(255, 240, 190, 0.10)';
  ctx.beginPath();
  ctx.arc(60, 60, 90, 0, Math.PI * 2);
  ctx.arc(1220, 60, 90, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mown stripes.
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    ctx.fillRect(x + (i * w) / 14, y, w / 14 + 1, h);
  }
  // Surround apron.
  ctx.strokeStyle = '#2c6e38';
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, y);
  ctx.lineTo(PITCH_CX, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, CENTER_CIRCLE_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty and goal boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - PENALTY_BOX.w;
    ctx.strokeRect(bx, PITCH_CY - PENALTY_BOX.h / 2, PENALTY_BOX.w, PENALTY_BOX.h);
    const gx = side === 0 ? x : x + w - GOAL_BOX.w;
    ctx.strokeRect(gx, PITCH_CY - GOAL_BOX.h / 2, GOAL_BOX.w, GOAL_BOX.h);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(side === 0 ? x + 105 : x + w - 105, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? x : x + w;
    const cyTop = y;
    const cyBot = y + h;
    ctx.beginPath();
    ctx.arc(cx, cyTop, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cyBot, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

export function drawGoals(ctx) {
  const mouthTop = PITCH_CY - GOAL_MOUTH / 2;
  const mouthBottom = PITCH_CY + GOAL_MOUTH / 2;
  for (const side of [0, 1]) {
    const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const netX = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
    // Net: white mesh on a dark backing.
    ctx.fillStyle = '#0e1a2e';
    ctx.fillRect(Math.min(lineX, netX), mouthTop, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let gx = Math.min(lineX, netX); gx <= Math.max(lineX, netX); gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, mouthTop);
      ctx.lineTo(gx, mouthBottom);
      ctx.stroke();
    }
    for (let gy = mouthTop; gy <= mouthBottom; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(Math.min(lineX, netX), gy);
      ctx.lineTo(Math.max(lineX, netX), gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, mouthTop);
    ctx.lineTo(lineX, mouthBottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, mouthTop, 4, 0, Math.PI * 2);
    ctx.arc(lineX, mouthBottom, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
