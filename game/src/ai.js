// Harbor Lights Cup — AI: teammates run into space, opponents press and
// mark, goalkeepers hold their line and dive at shots.
import {
  PITCH,
  PITCH_CX,
  PITCH_CY,
  SPEEDS,
  PLAYER_R,
  TEAMS,
  goalLineX,
  ownGoalLineX,
  goalMouthRange,
  clamp,
  dist,
} from './config.js';
import { moveToward, opponentKey, currentSpeed } from './players.js';
import { kickBall, giveBall } from './ball.js';

// Where a player should stand when their team does NOT have the ball:
// home position shifted toward the ball, so the shape stays compact.
export function defensiveSpot(p, ball) {
  const shift = 0.35;
  const sx = p.homeX + (ball.x - PITCH_CX) * shift * 0.35;
  const sy = p.homeY + (ball.y - PITCH_CY) * shift * 0.35;
  return { x: clamp(sx, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(sy, PITCH.y + 24, PITCH.y + PITCH.h - 24) };
}

// Where a teammate should run when their team HAS the ball: push up and
// spread wide so a pass has somewhere to go.
export function attackingSpot(p, ball, teamKey) {
  const dir = TEAMS[teamKey].attacks;
  const push = p.role === 'FW' ? 170 : p.role === 'DF' ? 70 : 0;
  const tx = clamp(p.homeX + dir * push + (ball.x - p.homeX) * 0.25, PITCH.x + 24, PITCH.x + PITCH.w - 24);
  const ty = clamp(p.homeY + (p.homeY - PITCH_CY) * 0.25, PITCH.y + 24, PITCH.y + PITCH.h - 24);
  return { x: tx, y: ty };
}

// Goalkeeper: stand on the line between the ball and the centre of the goal
// they defend, a few steps off the line; rush out when the ball is close.
export function goalkeeperSpot(gk, ball) {
  const goalX = ownGoalLineX(gk.team);
  const mouth = goalMouthRange();
  const t = clamp((ball.x - goalX) / (PITCH.w * 0.5), -1, 1);
  const offLine = ballNearGoal(ball, gk.team) ? 34 : 16;
  const gx = goalX + (TEAMS[gk.team].attacks > 0 ? -offLine : offLine);
  const gy = clamp(PITCH_CY + (ball.y - PITCH_CY) * 0.45, mouth.top + 12, mouth.bottom - 12);
  return { x: gx, y: gy };
}

function ballNearGoal(ball, teamKey) {
  const goalX = ownGoalLineX(teamKey);
  return Math.abs(ball.x - goalX) < 260;
}

// A goalkeeper dives at a fast ball heading for their goal.
export function goalkeeperSave(gk, ball, dt) {
  if (ball.owner || Math.hypot(ball.vx, ball.vy) < 380) return false;
  const goalX = ownGoalLineX(gk.team);
  const headingHere = TEAMS[gk.team].attacks > 0 ? ball.vx < 0 : ball.vx > 0;
  if (!headingHere) return false;
  const distToGoal = Math.abs(ball.x - goalX);
  if (distToGoal > 320) return false;
  // Where will the ball cross the goal line?
  const t = distToGoal / Math.abs(ball.vx);
  const crossY = ball.y + ball.vy * t;
  const mouth = goalMouthRange();
  if (crossY < mouth.top - 10 || crossY > mouth.bottom + 10) return false;
  const reach = 74;
  if (Math.abs(crossY - gk.y) > reach) return false;
  // Dive: parry the ball away from goal, out toward the wing.
  const away = TEAMS[gk.team].attacks > 0 ? 1 : -1;
  const up = crossY < PITCH_CY ? -1 : 1;
  kickBall(ball, Math.atan2(up * 0.9, away * 0.45), 520, 60);
  gk.x += away * 14;
  gk.y += up * 20;
  return true;
}

// One AI tick for a single non-controlled player.
export function updateAiPlayer(p, game, dt) {
  const { squads, ball } = game;
  const myTeam = squads[p.team];
  const oppTeam = squads[opponentKey(p.team)];
  const weHaveBall = ball.owner && ball.owner.team === p.team;
  const iHaveBall = ball.owner === p;

  if (p.role === 'GK') {
    // A keeper holding the ball distributes it upfield after a beat.
    if (ball.owner === p) {
      if (p.kickCooldown <= 0) {
        const mates = squads[p.team].filter((m) => m.role === 'DF');
        const target = mates.length > 0 ? mates[Math.floor(Math.random() * mates.length)] : null;
        if (target) {
          const angle = Math.atan2(target.y - p.y, target.x - p.x);
          kickBall(ball, angle, 460, 0);
          game.onPass(p, target);
          p.kickCooldown = 0.8;
        }
      }
      return;
    }
    const spot = goalkeeperSpot(p, ball);
    const speed = SPEEDS.gk;
    moveToward(p, spot.x, spot.y, speed, dt);
    if (goalkeeperSave(p, ball, dt)) game.onSave(p);
    // A keeper who catches a slow ball near them claims it.
    if (!ball.owner && dist(p.x, p.y, ball.x, ball.y) < PLAYER_R + 10 && Math.hypot(ball.vx, ball.vy) < 200) {
      giveBall(ball, p);
    }
    return;
  }

  if (iHaveBall) return; // the carrier is driven by input or by team AI below

  if (weHaveBall) {
    const spot = attackingSpot(p, ball, p.team);
    moveToward(p, spot.x, spot.y, SPEEDS.ai * 0.85, dt);
    return;
  }

  // A pass is on its way to this player: run onto the ball.
  if (!ball.owner && game.passTarget === p) {
    moveToward(p, ball.x, ball.y, SPEEDS.ai * 1.1, dt);
    return;
  }

  // Opponents have the ball: the closest outfield player presses the carrier.
  const carrier = ball.owner;
  if (!carrier) {
    const spot = defensiveSpot(p, ball);
    moveToward(p, spot.x, spot.y, SPEEDS.ai * 0.9, dt);
    return;
  }
  const presser = nearestOutfield(oppTeam, carrier);
  if (presser === p) {
    const speed = SPEEDS.ai * 1.06;
    moveToward(p, carrier.x, carrier.y, speed, dt);
    // Tackle: win the ball when close enough, with a cooldown.
    if (dist(p.x, p.y, ball.x, ball.y) < PLAYER_R + 12 && p.tackleCooldown <= 0) {
      p.tackleCooldown = 0.9;
      carrier.hasBall = false;
      giveBall(ball, p);
      game.onTackle(p);
    }
    return;
  }

  // Everyone else: drop into a compact defensive shape.
  const spot = defensiveSpot(p, ball);
  moveToward(p, spot.x, spot.y, SPEEDS.ai * 0.9, dt);
}

function nearestOutfield(team, target) {
  let best = null;
  let bestD = Infinity;
  for (const p of team) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, target.x, target.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// When the AI has the ball (the user is controlling the other team, or the
// blue team attacks): pick a pass or a shot.
export function aiCarrierDecision(carrier, game, dt) {
  const team = game.squads[carrier.team];
  const goalX = goalLineX(carrier.team);
  const mouth = goalMouthRange();
  const dGoal = Math.abs(goalX - carrier.x);
  const inShootingRange = dGoal < 300 && carrier.y > PITCH.y + 60 && carrier.y < PITCH.y + PITCH.h - 60;

  // Shoot when close and roughly central.
  if (inShootingRange && Math.abs(carrier.y - PITCH_CY) < 170) {
    const aimY = PITCH_CY + (carrier.y < PITCH_CY ? -52 : 52);
    const angle = Math.atan2(aimY - carrier.y, goalX - carrier.x);
    kickBall(game.ball, angle, 760 + Math.random() * 120, 90);
    game.onShot(carrier, 0.7);
    return;
  }

  // Otherwise dribble toward goal, veering away from the nearest presser.
  const presser = nearestOutfield(game.squads[opponentKey(carrier.team)], carrier);
  let dirX = TEAMS[carrier.team].attacks;
  let dirY = 0;
  if (presser && dist(presser.x, presser.y, carrier.x, carrier.y) < 60) {
    dirY = carrier.y < presser.y ? -1 : 1;
  }
  const speed = currentSpeed(carrier, true) * 0.9;
  carrier.x += dirX * speed * dt * 0.8;
  carrier.y += dirY * speed * dt * 0.7;
  carrier.facing = Math.atan2(dirY * 0.7, dirX * 0.8);
  carrier.x = clamp(carrier.x, PITCH.x + 16, PITCH.x + PITCH.w - 16);
  carrier.y = clamp(carrier.y, PITCH.y + 16, PITCH.y + PITCH.h - 16);

  // Pass when a presser is right on top of us and a teammate is open.
  if (presser && dist(presser.x, presser.y, carrier.x, carrier.y) < 46) {
    const mate = bestPassTarget(carrier, team, game.squads[opponentKey(carrier.team)]);
    if (mate) {
      const angle = Math.atan2(mate.y - carrier.y, mate.x - carrier.x);
      kickBall(game.ball, angle, 430, 0);
      game.onPass(carrier, mate);
    }
  }
}

// The teammate best placed to receive: most open, in the direction of attack.
export function bestPassTarget(carrier, team, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team) {
    if (mate === carrier || mate.role === 'GK') continue;
    const d = dist(carrier.x, carrier.y, mate.x, mate.y);
    if (d < 40) continue;
    const forward = (mate.x - carrier.x) * TEAMS[carrier.team].attacks;
    let nearestOpp = Infinity;
    for (const opp of opponents) {
      nearestOpp = Math.min(nearestOpp, dist(opp.x, opp.y, mate.x, mate.y));
    }
    const openness = Math.min(nearestOpp, 120);
    const score = forward * 0.6 - d * 0.35 + openness * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
