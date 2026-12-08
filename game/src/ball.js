// Harbor Lights Cup — the ball: physics, dribbling, passes, shots, goals.
import {
  PITCH,
  PITCH_CY,
  GOAL_MOUTH,
  BALL,
  BALL_R,
  goalLineX,
  goalMouthRange,
  clamp,
} from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH_CY,
    z: 0, // height above the ground: a shot rises, then drops
    vz: 0,
    vx: 0,
    vy: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null,
    trail: [],
  };
}

export function resetBallToCentre(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH_CY;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.trail.length = 0;
}

// Kick the ball in a direction (angle) with a speed; it leaves the owner's feet.
export function kickBall(ball, angle, speed, rise) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = rise || 0;
}

export function giveBall(ball, player) {
  ball.owner = player;
  player.hasBall = true;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

export function releaseBall(ball) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
}

// Advance the ball one tick. Returns 'goal-amber' | 'goal-blue' | null.
export function updateBall(ball, dt) {
  if (ball.owner) {
    const p = ball.owner;
    ball.x = p.x + Math.cos(p.facing) * 15;
    ball.y = p.y + Math.sin(p.facing) * 15;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    pushTrail(ball);
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Height: a shot rises and falls back to the ground.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 260 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  pushTrail(ball);

  const mouth = goalMouthRange();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;
  // Crossed the right goal line inside the mouth: amber scores.
  if (ball.x > PITCH.x + PITCH.w + 4 && inMouth && ball.z < 26) return 'goal-amber';
  // Crossed the left goal line inside the mouth: blue scores.
  if (ball.x < PITCH.x - 4 && inMouth && ball.z < 26) return 'goal-blue';

  // Bounce off the touchlines and the goal line outside the mouth.
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  if (!inMouth) {
    if (ball.x < PITCH.x + BALL_R) {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x > PITCH.x + PITCH.w - BALL_R) {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  } else {
    // Inside the mouth the ball may enter the net a little, then stop.
    ball.x = clamp(ball.x, PITCH.x - 24, PITCH.x + PITCH.w + 24);
  }
  return null;
}

function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 10) ball.trail.shift();
}

// Who is closest to a loose ball, within reach?
export function nearestToBall(players, ball, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
