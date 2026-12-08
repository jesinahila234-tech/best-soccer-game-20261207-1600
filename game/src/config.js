// Harbor Lights Cup — shared constants: canvas, pitch geometry, teams, rules.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch sits between the crowd stands (top/bottom) and the scoreboard.
export const PITCH = { x: 80, y: 96, w: 1120, h: 528 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;
export const GOAL_MOUTH = 150; // goal mouth height in px
export const GOAL_DEPTH = 26; // net depth drawn outside the pitch
export const CENTER_CIRCLE_R = 80;
export const PENALTY_BOX = { w: 150, h: 300 };
export const GOAL_BOX = { w: 70, h: 190 };

// A real match is 120 seconds; the clock shows it as a 90-minute game.
export const MATCH_SECONDS = 120;
export const MATCH_MINUTES = 90;

export const PLAYER_R = 13;
export const BALL_R = 7;

export const TEAMS = {
  amber: {
    name: 'AMBER',
    short: 'AMB',
    kit: '#f5a623',
    kitDark: '#c47f0e',
    trim: '#fff3d6',
    socks: '#7a4d00',
    attacks: 1, // attacks the right-hand goal
  },
  blue: {
    name: 'BLUE',
    short: 'BLU',
    kit: '#2456c8',
    kitDark: '#173a8a',
    trim: '#dbe7ff',
    socks: '#0f2350',
    attacks: -1, // attacks the left-hand goal
  },
};

export const TEAM_ORDER = ['amber', 'blue'];

// Formation slots, given as fractions of the pitch from the team's own goal
// line (fx) and from the pitch centre line (fy). 5-a-side: GK + 2 defenders + 2 forwards.
export const FORMATION = [
  { role: 'GK', fx: 0.03, fy: 0.0 },
  { role: 'DF', fx: 0.22, fy: -0.30 },
  { role: 'DF', fx: 0.22, fy: 0.30 },
  { role: 'FW', fx: 0.42, fy: -0.22 },
  { role: 'FW', fx: 0.42, fy: 0.22 },
];

export const SPEEDS = {
  walk: 165, // px per second
  sprint: 238,
  tired: 118, // below 25 stamina
  dribble: 150,
  ai: 178,
  gk: 205,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 26, // per second while sprinting
  regen: 9, // per second while not sprinting
  tiredBelow: 25,
};

export const BALL = {
  passSpeed: 430,
  shotMin: 620,
  shotMax: 980,
  friction: 1.35, // exponential damping per second
  stopSpeed: 12,
};

export function goalLineX(teamKey) {
  // The x of the goal line the given team attacks.
  return TEAMS[teamKey].attacks > 0 ? PITCH.x + PITCH.w : PITCH.x;
}

export function ownGoalLineX(teamKey) {
  return TEAMS[teamKey].attacks > 0 ? PITCH.x : PITCH.x + PITCH.w;
}

export function goalMouthRange() {
  return { top: PITCH_CY - GOAL_MOUTH / 2, bottom: PITCH_CY + GOAL_MOUTH / 2 };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
