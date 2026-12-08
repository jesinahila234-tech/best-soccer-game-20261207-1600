// Harbor Lights Cup — players: creation, movement, stamina, dribbling.
import {
  PITCH,
  PITCH_CX,
  PITCH_CY,
  FORMATION,
  TEAMS,
  SPEEDS,
  STAMINA,
  PLAYER_R,
  clamp,
} from './config.js';

let nextId = 1;

export function createTeam(teamKey, seedOffset) {
  const team = TEAMS[teamKey];
  return FORMATION.map((slot, i) => {
    // fx is measured from the team's own goal line; amber attacks right,
    // blue attacks left, so blue's x is mirrored.
    const fx = team.attacks > 0 ? slot.fx : 1 - slot.fx;
    return {
      id: nextId++,
      team: teamKey,
      role: slot.role,
      number: i + 1,
      x: PITCH.x + fx * PITCH.w,
      y: PITCH_CY + slot.fy * PITCH.h,
      vx: 0,
      vy: 0,
      homeX: PITCH.x + fx * PITCH.w,
      homeY: PITCH_CY + slot.fy * PITCH.h,
      facing: team.attacks > 0 ? 0 : Math.PI,
      stamina: 100,
      sprinting: false,
      hasBall: false,
      tackleCooldown: 0,
      kickCooldown: 0,
      animPhase: seedOffset + i * 1.7,
      controlled: false,
    };
  });
}

export function createSquads() {
  nextId = 1;
  return { amber: createTeam('amber', 0), blue: createTeam('blue', 3.1) };
}

export function allPlayers(squads) {
  return [...squads.amber, ...squads.blue];
}

export function teamOf(squads, teamKey) {
  return squads[teamKey];
}

export function opponentKey(teamKey) {
  return teamKey === 'amber' ? 'blue' : 'amber';
}

// Move a player toward (tx, ty) at the given speed for dt seconds.
export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) {
    p.vx = 0;
    p.vy = 0;
    return true;
  }
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.facing = Math.atan2(dy, dx);
  return d - step < 2;
}

export function applySprint(p, wantSprint, dt) {
  if (wantSprint && p.stamina > 1) {
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  } else {
    p.sprinting = false;
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
  }
}

export function currentSpeed(p, withBall) {
  let base = SPEEDS.walk;
  if (p.sprinting) base = SPEEDS.sprint;
  if (p.stamina < STAMINA.tiredBelow) base = Math.min(base, SPEEDS.tired);
  if (withBall) base = Math.min(base, SPEEDS.dribble);
  if (p.role === 'GK') base = Math.max(base, SPEEDS.gk * 0.8);
  return base;
}

// Keep a player inside the pitch (goalkeepers may step into their net mouth).
export function clampToPitch(p) {
  p.x = clamp(p.x, PITCH.x - 6, PITCH.x + PITCH.w + 6);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

// Simple circle separation so players do not stack on each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function tickCooldowns(p, dt) {
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  p.kickCooldown = Math.max(0, p.kickCooldown - dt);
}
