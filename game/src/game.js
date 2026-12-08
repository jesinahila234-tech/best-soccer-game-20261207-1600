// Harbor Lights Cup — the match: state machine, clock, control, passing,
// shooting, goals and restarts.
import {
  PITCH,
  PITCH_CX,
  PITCH_CY,
  MATCH_SECONDS,
  TEAMS,
  SPEEDS,
  BALL,
  PLAYER_R,
  goalLineX,
  goalMouthRange,
  clamp,
  dist,
  angleTo,
} from './config.js';
import { createSquads, allPlayers, opponentKey, moveToward, applySprint, currentSpeed, clampToPitch, separatePlayers, tickCooldowns } from './players.js';
import { createBall, resetBallToCentre, kickBall, giveBall, releaseBall, updateBall, nearestToBall } from './ball.js';
import { updateAiPlayer, aiCarrierDecision, bestPassTarget } from './ai.js';
import { buildCrowd } from './pitch.js';
import { playKick, playPass, playWhistle, playGoalCheer, unlockAudio } from './audio.js';

export function createGame(audio) {
  const squads = createSquads();
  const game = {
    phase: 'menu', // menu | play | goal | fulltime
    time: 0,
    elapsed: 0,
    score: { amber: 0, blue: 0 },
    squads,
    ball: createBall(),
    controlled: squads.amber[4],
    crowd: buildCrowd(20261208),
    bannerTimer: 0,
    lastScorer: '',
    lastScorerTeam: '',
    chargePower: 0,
    charging: false,
    passTarget: null,
    kickoffTeam: 'amber',
    stats: { shotsAmber: 0, shotsBlue: 0, passes: 0, tackles: 0 },
    audio,
    shotMode: null,
  };
  squads.amber[4].controlled = true;
  resetKickoff(game, 'amber');
  return game;
}

export function resetKickoff(game, teamKey) {
  game.kickoffTeam = teamKey;
  const fresh = createSquads();
  game.squads = fresh;
  const carrier = teamKey === 'amber' ? fresh.amber[4] : fresh.blue[4];
  // The kickoff taker stands beside the ball at the centre spot.
  carrier.x = PITCH_CX - TEAMS[teamKey].attacks * 26;
  carrier.y = PITCH_CY;
  carrier.facing = TEAMS[teamKey].attacks > 0 ? 0 : Math.PI;
  resetBallToCentre(game.ball);
  game.ball.x = PITCH_CX;
  game.ball.y = PITCH_CY;
  giveBall(game.ball, carrier);
  game.controlled = teamKey === 'amber' ? carrier : nearestAmberToBall(game);
  for (const p of allPlayers(fresh)) p.controlled = false;
  game.controlled.controlled = true;
  game.passTarget = null;
  game.chargePower = 0;
  game.charging = false;
}

function nearestAmberToBall(game) {
  let best = game.squads.amber[1];
  let bestD = Infinity;
  for (const p of game.squads.amber) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, game.ball.x, game.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function switchControl(game) {
  // Control switches to the amber outfield player nearest the ball.
  let best = null;
  let bestD = Infinity;
  for (const p of game.squads.amber) {
    if (p.role === 'GK' || p === game.controlled) continue;
    const d = dist(p.x, p.y, game.ball.x, game.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    game.controlled.controlled = false;
    game.controlled = best;
    best.controlled = true;
  }
}

function autoSwitchControl(game) {
  // When the ball changes feet, hand control to the amber player nearest it.
  if (!game.ball.owner || game.ball.owner.team !== 'amber') return;
  if (game.controlled === game.ball.owner) return;
  game.controlled.controlled = false;
  game.controlled = game.ball.owner;
  game.controlled.controlled = true;
}

// A pass: pick the best teammate toward the mouse (or the best open one)
// and send the ball on its way.
function doPass(game, towardX, towardY) {
  const carrier = game.ball.owner;
  if (!carrier || carrier.kickCooldown > 0) return;
  const mates = game.squads[carrier.team];
  const opps = game.squads[opponentKey(carrier.team)];
  let target = null;
  if (towardX !== undefined) {
    // The teammate whose direction best matches the aim.
    const aim = Math.atan2(towardY - carrier.y, towardX - carrier.x);
    let bestScore = -Infinity;
    for (const mate of mates) {
      if (mate === carrier || mate.role === 'GK') continue;
      const a = Math.atan2(mate.y - carrier.y, mate.x - carrier.x);
      let diff = Math.abs(a - aim);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const d = dist(carrier.x, carrier.y, mate.x, mate.y);
      const score = -diff * 2 - d / 400;
      if (score > bestScore) {
        bestScore = score;
        target = mate;
      }
    }
  }
  if (!target) target = bestPassTarget(carrier, mates, opps);
  if (!target) return;
  const angle = Math.atan2(target.y - carrier.y, target.x - carrier.x);
  const d = dist(carrier.x, carrier.y, target.x, target.y);
  carrier.hasBall = false;
  kickBall(game.ball, angle, Math.min(560, 320 + d * 0.9), 0);
  carrier.kickCooldown = 0.35;
  game.ball.lastTouch = carrier;
  game.passTarget = target;
  game.stats.passes++;
  playPass(game.audio);
}

// A shot: aim at the far post the mouse points at, power from the charge.
function doShoot(game, power, towardX, towardY) {
  const carrier = game.ball.owner;
  if (!carrier || carrier.kickCooldown > 0) return;
  const goalX = goalLineX(carrier.team);
  const mouth = goalMouthRange();
  // Aim: between the posts, biased toward the side the mouse points at.
  let aimY = PITCH_CY;
  if (towardY !== undefined) {
    aimY = clamp(towardY, mouth.top + 12, mouth.bottom - 12);
  } else {
    aimY = PITCH_CY + (carrier.y < PITCH_CY ? -48 : 48);
  }
  const dGoal = Math.abs(goalX - carrier.x);
  // Accuracy: closer and calmer shots are truer; tired legs spray it.
  const tired = carrier.stamina < 25 ? 1.6 : 1;
  const spread = (dGoal / 900) * 34 * tired * (1.15 - power * 0.5);
  aimY += (Math.random() - 0.5) * 2 * spread;
  const angle = Math.atan2(aimY - carrier.y, goalX - carrier.x);
  const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * power * (carrier.stamina < 25 ? 0.8 : 1);
  carrier.hasBall = false;
  kickBall(game.ball, angle, speed, 70 + power * 90);
  carrier.kickCooldown = 0.4;
  game.ball.lastTouch = carrier;
  game.passTarget = null;
  if (carrier.team === 'amber') game.stats.shotsAmber++;
  else game.stats.shotsBlue++;
  playKick(game.audio, power);
}

export function updateGame(game, input, dt) {
  game.time += dt;
  if (game.phase === 'menu') {
    if (input.pressed.has('start') || input.mouse.clicked) {
      unlockAudio(game.audio);
      game.phase = 'play';
      playWhistle(game.audio, 1);
    }
    input.pressed.clear();
    input.mouse.clicked = false;
    return;
  }
  if (game.phase === 'fulltime') {
    if (input.pressed.has('restart')) restartMatch(game);
    input.pressed.clear();
    input.mouse.clicked = false;
    return;
  }

  // Goal celebration: freeze play, then kick off to the conceding team.
  if (game.phase === 'goal') {
    game.bannerTimer -= dt;
    if (game.bannerTimer <= 0) {
      const conceding = game.lastScorerTeam === 'AMBER' ? 'blue' : 'amber';
      resetKickoff(game, conceding);
      game.phase = 'play';
    }
    input.pressed.clear();
    input.mouse.clicked = false;
    return;
  }

  // --- play phase ---
  game.elapsed += dt;
  if (game.elapsed >= MATCH_SECONDS) {
    game.elapsed = MATCH_SECONDS;
    game.phase = 'fulltime';
    releaseBall(game.ball);
    playWhistle(game.audio, 3);
    input.pressed.clear();
    input.mouse.clicked = false;
    return;
  }

  const players = allPlayers(game.squads);
  for (const p of players) tickCooldowns(p, dt);

  // Player switching.
  if (input.pressed.has('switch')) switchControl(game);

  // --- the controlled player ---
  const ctrl = game.controlled;
  if (ctrl) {
    const mv = moveVectorOf(input);
    const wantSprint = input.keys.has('sprint');
    applySprint(ctrl, wantSprint, dt);
    const speed = currentSpeed(ctrl, game.ball.owner === ctrl);
    if (mv.x !== 0 || mv.y !== 0) {
      ctrl.x += mv.x * speed * dt;
      ctrl.y += mv.y * speed * dt;
      ctrl.facing = Math.atan2(mv.y, mv.x);
      ctrl.vx = mv.x * speed;
      ctrl.vy = mv.y * speed;
    } else {
      ctrl.vx = 0;
      ctrl.vy = 0;
    }
    clampToPitch(ctrl);

    // Pass / shoot with Space (tap = pass, hold = charge a shot).
    if (game.ball.owner === ctrl) {
      if (input.pressed.has('action') || input.mouse.clicked) {
        game.charging = true;
        game.chargePower = 0;
      }
      if (game.charging && (input.keys.has('action') || input.mouse.down)) {
        game.chargePower = Math.min(1, game.chargePower + dt / 0.8);
      } else if (game.charging) {
        // Released: a quick tap passes, a charge shoots.
        if (game.chargePower > 0.35) {
          doShoot(game, game.chargePower, input.mouse.x, input.mouse.y);
        } else {
          doPass(game, input.mouse.x, input.mouse.y);
        }
        game.charging = false;
        game.chargePower = 0;
      }
    } else {
      game.charging = false;
      game.chargePower = 0;
    }

    // Tackle when close to the carrier.
    const carrier = game.ball.owner;
    if (carrier && carrier.team !== 'amber' && ctrl.tackleCooldown <= 0) {
      if (dist(ctrl.x, ctrl.y, game.ball.x, game.ball.y) < PLAYER_R + 12) {
        ctrl.tackleCooldown = 0.9;
        carrier.hasBall = false;
        giveBall(game.ball, ctrl);
        game.stats.tackles++;
        playKick(game.audio, 0.2);
      }
    }
  }

  // --- AI ---
  for (const p of players) {
    if (p === game.controlled) continue;
    if (game.ball.owner === p && p.team === 'blue') {
      aiCarrierDecision(p, game, dt);
      continue;
    }
    if (game.ball.owner === p && p.team === 'amber') {
      // An amber teammate somehow has the ball (after a pass): dribble up.
      aiCarrierDecision(p, game, dt);
      continue;
    }
    updateAiPlayer(p, game, dt);
  }

  // Loose ball: the nearest player claims it. The designated pass receiver
  // traps it even while it is still travelling, so passes feel reliable.
  if (!game.ball.owner) {
    const ballSpeed = Math.hypot(game.ball.vx, game.ball.vy);
    let claimer = null;
    if (game.passTarget && ballSpeed < 450) {
      const d = dist(game.passTarget.x, game.passTarget.y, game.ball.x, game.ball.y);
      if (d < PLAYER_R + 24) claimer = game.passTarget;
    }
    if (!claimer && ballSpeed < 260) {
      claimer = nearestToBall(players, game.ball, PLAYER_R + 16);
    }
    if (claimer) {
      giveBall(game.ball, claimer);
      game.passTarget = null;
      autoSwitchControl(game);
    }
  }

  // Ball physics and goals.
  const goal = updateBall(game.ball, dt);
  if (goal) {
    const scoringTeam = goal === 'goal-amber' ? 'amber' : 'blue';
    game.score[scoringTeam]++;
    const scorer = game.ball.lastTouch;
    game.lastScorer = scorer ? `#${scorer.number}` : '—';
    game.lastScorerTeam = TEAMS[scoringTeam].name;
    game.phase = 'goal';
    game.bannerTimer = 3;
    game.chargePower = 0;
    game.charging = false;
    playGoalCheer(game.audio);
    playWhistle(game.audio, 1);
  }

  separatePlayers(players);
  for (const p of players) clampToPitch(p);

  // Keep control on the amber player nearest the ball when it is loose.
  if (!game.ball.owner) {
    const near = nearestAmberToBall(game);
    if (near !== game.controlled && dist(near.x, near.y, game.ball.x, game.ball.y) < 200) {
      game.controlled.controlled = false;
      game.controlled = near;
      near.controlled = true;
    }
  }

  if (input.pressed.has('restart')) restartMatch(game);
  input.pressed.clear();
  input.mouse.clicked = false;
}

function moveVectorOf(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

export function restartMatch(game) {
  game.score = { amber: 0, blue: 0 };
  game.elapsed = 0;
  game.stats = { shotsAmber: 0, shotsBlue: 0, passes: 0, tackles: 0 };
  game.bannerTimer = 0;
  game.lastScorer = '';
  game.lastScorerTeam = '';
  resetKickoff(game, 'amber');
  game.phase = 'play';
  playWhistle(game.audio, 1);
}

// Hooks the AI calls back into the match for sound and stats.
export function installGameHooks(game) {
  game.onSave = () => playKick(game.audio, 0.5);
  game.onTackle = () => {
    game.stats.tackles++;
    playKick(game.audio, 0.2);
  };
  game.onPass = () => {
    game.stats.passes++;
    playPass(game.audio);
  };
  game.onShot = (carrier) => {
    if (carrier.team === 'amber') game.stats.shotsAmber++;
    else game.stats.shotsBlue++;
    playKick(game.audio, 0.7);
  };
}
