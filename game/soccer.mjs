// Striker Cup — 11v11 soccer: 3 modes, 12 teams, 12 stadiums.
// Pure module: no DOM, no network, no Date. Runs in the browser and in Node 22.
// The browser boot (boot.mjs) wires input/audio/rAF; main.ts renders screenshots
// from this same code through a small canvas interface (see drawText/drawMatch).

export const PITCH_W = 105;
export const PITCH_H = 68;
export const GOAL_HALF = 3.68; // goal mouth half-width (7.36 m)
export const GOAL_DEPTH = 2.4;

// ---------------------------------------------------------------- RNG (seeded, deterministic)
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- 5x7 bitmap font
// Each glyph: 7 rows of 5 bits, written as strings. One vivid pixel-art face for
// every letter, digit and the punctuation the game needs.
const GLYPHS = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '>': ['10000', '01000', '00100', '00010', '00100', '01000', '10000'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '*': ['00000', '10101', '01110', '10101', '00000', '00000', '00000'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '@': ['01110', '10001', '10111', '10101', '10110', '10000', '01110'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
};

/** Pixel width of a string at unit scale (5 px per glyph + 1 px gap). */
export function textWidth(str, scale = 1) {
  return str.length * 6 * scale - scale;
}

/**
 * Draw text with the bitmap font. ctx needs only: fillStyle + fillRect.
 * align: 'left' | 'center' | 'right' on the x anchor.
 */
export function drawText(ctx, str, x, y, scale, color, align = 'left') {
  const s = String(str).toUpperCase();
  const w = textWidth(s, scale);
  let cx = x;
  if (align === 'center') cx = x - w / 2;
  if (align === 'right') cx = x - w;
  ctx.fillStyle = color;
  for (let gi = 0; gi < s.length; gi++) {
    const g = GLYPHS[s[gi]] || GLYPHS['?'];
    const gx = cx + gi * 6 * scale;
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === '1') ctx.fillRect(gx + c * scale, y + r * scale, scale, scale);
      }
    }
  }
}

// ---------------------------------------------------------------- data: 12 teams
// Formation spots are [x, y] in 0..1 pitch coords, attacking to the right.
export const FORMATIONS = {
  '4-4-2': [[0.03, 0.5], [0.16, 0.12], [0.16, 0.37], [0.16, 0.63], [0.16, 0.88], [0.4, 0.12], [0.4, 0.37], [0.4, 0.63], [0.4, 0.88], [0.66, 0.35], [0.66, 0.65]],
  '4-3-3': [[0.03, 0.5], [0.16, 0.12], [0.16, 0.37], [0.16, 0.63], [0.16, 0.88], [0.4, 0.25], [0.4, 0.5], [0.4, 0.75], [0.66, 0.18], [0.68, 0.5], [0.66, 0.82]],
  '3-5-2': [[0.03, 0.5], [0.16, 0.2], [0.16, 0.5], [0.16, 0.8], [0.38, 0.1], [0.38, 0.3], [0.4, 0.5], [0.38, 0.7], [0.38, 0.9], [0.66, 0.35], [0.66, 0.65]],
  '4-2-3-1': [[0.03, 0.5], [0.16, 0.12], [0.16, 0.37], [0.16, 0.63], [0.16, 0.88], [0.34, 0.35], [0.34, 0.65], [0.52, 0.2], [0.54, 0.5], [0.52, 0.8], [0.7, 0.5]],
};

export const TEAMS = [
  { name: 'Azure Falcons', short: 'AZF', color: '#2f7fe0', dark: '#174a8f', rating: 88, formation: '4-3-3' },
  { name: 'Crimson Wolves', short: 'CRW', color: '#d92b2b', dark: '#7d1414', rating: 91, formation: '4-4-2' },
  { name: 'Golden Eagles', short: 'GLE', color: '#e0a800', dark: '#8a6500', rating: 90, formation: '4-2-3-1' },
  { name: 'Emerald Vipers', short: 'EMV', color: '#1fae5f', dark: '#0b5c30', rating: 86, formation: '3-5-2' },
  { name: 'Violet Storm', short: 'VIS', color: '#7b4fd0', dark: '#452381', rating: 87, formation: '4-3-3' },
  { name: 'Amber Comets', short: 'AMC', color: '#e8762a', dark: '#8f4410', rating: 84, formation: '4-4-2' },
  { name: 'Silver Knights', short: 'SIK', color: '#c8ccd4', dark: '#6e7480', rating: 85, formation: '4-2-3-1' },
  { name: 'Onyx Panthers', short: 'ONP', color: '#2b2f36', dark: '#101216', rating: 89, formation: '4-4-2' },
  { name: 'Coral Sharks', short: 'COS', color: '#e05a7a', dark: '#8f2a44', rating: 82, formation: '3-5-2' },
  { name: 'Jade Dragons', short: 'JAD', color: '#0f9d8f', dark: '#065049', rating: 88, formation: '4-3-3' },
  { name: 'Scarlet Bulls', short: 'SCB', color: '#b01e3c', dark: '#5f0f20', rating: 83, formation: '4-4-2' },
  { name: 'Royal Titans', short: 'ROT', color: '#3a4fd8', dark: '#1d2a7d', rating: 92, formation: '4-2-3-1' },
];

// ---------------------------------------------------------------- data: 12 stadiums
export const STADIUMS = [
  { name: 'Falcon Nest', city: 'Harbor City', grass: '#2fae4e', grass2: '#279a43', crowd: '#e8e8e8', night: false, capacity: 52400 },
  { name: 'Wolf Den Arena', city: 'Northgate', grass: '#33b354', grass2: '#2a9c48', crowd: '#d92b2b', night: true, capacity: 61100 },
  { name: 'Eagle Peak', city: 'Summit Town', grass: '#2aa84b', grass2: '#259741', crowd: '#e0a800', night: false, capacity: 48800 },
  { name: 'Viper Pit', city: 'Greenfield', grass: '#2fb355', grass2: '#27a047', crowd: '#1fae5f', night: true, capacity: 55300 },
  { name: 'Storm Dome', city: 'Rainport', grass: '#31ad50', grass2: '#289642', crowd: '#7b4fd0', night: true, capacity: 57900 },
  { name: 'Comet Field', city: 'Ember Bay', grass: '#2cae4f', grass2: '#279b44', crowd: '#e8762a', night: false, capacity: 41200 },
  { name: "Knight's Keep", city: 'Old Castle', grass: '#30b051', grass2: '#289a45', crowd: '#c8ccd4', night: false, capacity: 63700 },
  { name: 'Panther Park', city: 'Midnight Vale', grass: '#2da94d', grass2: '#269640', crowd: '#2b2f36', night: true, capacity: 44600 },
  { name: 'Shark Tank', city: 'Coral Coast', grass: '#2fb052', grass2: '#289c46', crowd: '#e05a7a', night: false, capacity: 50100 },
  { name: 'Dragon Garden', city: 'Jade Harbor', grass: '#2eaf4f', grass2: '#279b43', crowd: '#0f9d8f', night: true, capacity: 59800 },
  { name: 'Bull Ring', city: 'Scarlet Plains', grass: '#31b254', grass2: '#299e49', crowd: '#b01e3c', night: false, capacity: 47300 },
  { name: 'Titan Colosseum', city: 'Royal City', grass: '#2dab4e', grass2: '#279842', crowd: '#3a4fd8', night: true, capacity: 68200 },
];

// ---------------------------------------------------------------- data: 3 modes
export const MODES = [
  { id: 'quick', name: 'Quick Match', desc: 'One half, 90 minutes, first to the final whistle.', halves: 1, halfRealSeconds: 120 },
  { id: 'cup', name: 'Cup Final', desc: 'Two halves of 45 minutes. A draw goes to penalties.', halves: 2, halfRealSeconds: 120 },
  { id: 'shootout', name: 'Penalty Shootout', desc: 'Five rounds each. Best penalty takers win the cup.', halves: 0, halfRealSeconds: 0 },
];

export const GAME_TITLE = 'STRIKER CUP';
export const GAME_TAGLINE = '11V11 SOCCER - 3 MODES - 12 TEAMS - 12 STADIUMS';

// ---------------------------------------------------------------- helpers
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

/** Match clock text: 120 real seconds = 90 match minutes. */
export function clockText(matchSeconds) {
  const total = Math.floor(matchSeconds * 45); // match seconds
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Half label: 1ST HALF / 2ND HALF / FULL TIME. */
export function halfLabel(half, halves) {
  if (halves === 1) return '90 MIN';
  return half === 1 ? '1ST HALF' : '2ND HALF';
}

// ---------------------------------------------------------------- match state
export function createMatch({ homeIdx = 0, awayIdx = 1, stadiumIdx = 0, modeId = 'quick', seed = 20261207 } = {}) {
  const rng = mulberry32(seed);
  const home = TEAMS[homeIdx];
  const away = TEAMS[awayIdx];
  const stadium = STADIUMS[stadiumIdx];
  const mode = MODES.find((m) => m.id === modeId) || MODES[0];
  const players = [];
  for (let side = 0; side < 2; side++) {
    const team = side === 0 ? home : away;
    const spots = FORMATIONS[team.formation];
    for (let i = 0; i < 11; i++) {
      const [fx, fy] = spots[i];
      // side 0 attacks right, side 1 attacks left: mirror x for away.
      const x = side === 0 ? fx * PITCH_W : (1 - fx) * PITCH_W;
      const y = fy * PITCH_H;
      const role = i === 0 ? 'GK' : i <= 4 ? 'DF' : i <= 7 ? 'MF' : 'FW';
      players.push({
        side, idx: i, role, number: i === 0 ? 1 : i + 1,
        homeX: x, homeY: y, x, y, vx: 0, vy: 0,
        stamina: 100, speed: role === 'FW' ? 7.6 : role === 'MF' ? 7.2 : role === 'DF' ? 7.0 : 6.4,
        face: side === 0 ? 0 : Math.PI, controlled: false, diveT: 0,
      });
    }
  }
  const m = {
    home, away, stadium, mode, seed, rng,
    players,
    ball: { x: PITCH_W / 2, y: PITCH_H / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 },
    score: [0, 0],
    clock: 0, // real seconds elapsed in current half
    half: 1,
    phase: modeId === 'shootout' ? 'shootout' : 'kickoff',
    phaseT: 0,
    kickoffSide: 0,
    stats: [
      { shots: 0, onTarget: 0, passes: 0, possession: 0, fouls: 0 },
      { shots: 0, onTarget: 0, passes: 0, possession: 0, fouls: 0 },
    ],
    lastEvent: null, // {text, t}
    controlledIdx: -1,
    winner: -1,
    shootout: null,
    message: null,
  };
  if (modeId === 'shootout') {
    m.shootout = newShootout(m);
    m.phase = 'shootout'; m.phaseT = 0;
    m.ball.owner = null;
  }
  resetKickoff(m, 0);
  if (modeId === 'shootout') {
    m.phase = 'shootout'; m.phaseT = 0;
    m.ball.owner = null;
  }
  return m;
}

export function newShootout(m) {
  return {
    round: 1, kicks: [], // {side, scored, kind}
    turn: 0, // 0 = home kicks, 1 = away kicks
    aim: { x: 0.5, y: 0.35 }, // 0..1 across goal, 0..1 height
    power: 0, powerDir: 1,
    keeperDive: 0, // -1 left, 0 center, 1 right
    state: 'aim', // aim | flying | done
    stateT: 0,
    kicker: null, takerIdx: 9,
  };
}

export function resetKickoff(m, side) {
  m.kickoffSide = side;
  for (const p of m.players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.diveT = 0;
    if (p.role !== 'GK') p.stamina = Math.min(100, p.stamina + 4);
  }
  // Two forwards at the center spot for the kickoff team.
  const kickers = m.players.filter((p) => p.side === side && p.role === 'FW');
  if (kickers[0]) { kickers[0].x = PITCH_W / 2 - 1.2; kickers[0].y = PITCH_H / 2 - 1.5; }
  if (kickers[1]) { kickers[1].x = PITCH_W / 2 - 1.2; kickers[1].y = PITCH_H / 2 + 1.5; }
  m.ball.x = PITCH_W / 2; m.ball.y = PITCH_H / 2; m.ball.z = 0;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
  m.ball.owner = kickers[0] || null; m.ball.lastTouch = side;
  m.phase = 'kickoff'; m.phaseT = 0;
}

export function announce(m, text) {
  m.lastEvent = { text, t: 0 };
}

function teamOf(m, side) { return side === 0 ? m.home : m.away; }
function goalX(m, side) { return side === 0 ? 0 : PITCH_W; } // goal a side defends
function attackDir(m, side) { return side === 0 ? 1 : -1; }

export function formationAnchor(m, p) {
  // Home anchor, shifted toward the ball and toward the attacking goal.
  const ballBias = 0.22;
  const ax = p.homeX + (m.ball.x - PITCH_W / 2) * ballBias * 0.35;
  const ay = p.homeY + (m.ball.y - PITCH_H / 2) * ballBias * 0.55;
  return { x: clamp(ax, 2, PITCH_W - 2), y: clamp(ay, 2, PITCH_H - 2) };
}

// ---------------------------------------------------------------- sim step
export function stepMatch(m, input, dt) {
  // input: {mx, my (move -1..1), sprint, pass, shoot, tackle, shootPower, click:{x,y}|null, switchPlayer}
  // dt in real seconds. Returns events: array of {type, ...} for sound/UI.
  const events = [];
  m.phaseT += dt;
  if (m.lastEvent) m.lastEvent.t += dt;
  if (m.message) m.message.t += dt;

  if (m.phase === 'shootout') {
    stepShootout(m, input, dt, events);
    return events;
  }
  if (m.phase === 'fulltime' || m.phase === 'done') return events;

  // Clock runs only while the ball is live.
  if (m.phase === 'play' || m.phase === 'kickoff') {
    m.clock += dt;
    if (m.ball.owner) m.stats[m.ball.owner.side].possession += dt;
    const halfEnd = m.mode.halfRealSeconds;
    if (m.clock >= halfEnd) {
      if (m.mode.halves === 2 && m.half === 1) {
        m.phase = 'halftime'; m.phaseT = 0;
        m.half = 2; m.clock = 0;
        announce(m, 'HALF TIME');
        events.push({ type: 'whistle' });
        resetKickoff(m, 1 - m.kickoffSide);
        m.phase = 'halftime'; m.phaseT = 0;
      } else {
        endMatch(m, events);
      }
      return events;
    }
  }

  if (m.phase === 'kickoff' && m.phaseT > 1.0) { m.phase = 'play'; m.phaseT = 0; }
  if (m.phase === 'goal' && m.phaseT > 2.6) { resetKickoff(m, 1 - m.scoreSide); }
  if (m.phase === 'halftime' && m.phaseT > 3.0) { m.phase = 'kickoff'; m.phaseT = 0; }
  if (m.phase === 'deadball' && m.phaseT > 1.1) { m.phase = 'play'; m.phaseT = 0; }

  const live = m.phase === 'play' || m.phase === 'kickoff';
  if (!live) return events;

  // --- pick controlled player (nearest outfield player of user side to the ball)
  const userSide = 0; // boot may flip this; sim treats side 0 as user-controlled
  if (input && input.switchPlayer) {
    const cands = m.players.filter((p) => p.side === userSide && p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, m.ball.x, m.ball.y) - dist(b.x, b.y, m.ball.x, m.ball.y));
    const cur = m.players.findIndex((p) => p.controlled);
    const next = cands[(cands.indexOf(m.players[cur]) + 1) % cands.length];
    m.players.forEach((p) => { p.controlled = false; });
    if (next) next.controlled = true;
  }
  if (!m.players.some((p) => p.controlled)) {
    const cands = m.players.filter((p) => p.side === userSide && p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, m.ball.x, m.ball.y) - dist(b.x, b.y, m.ball.x, m.ball.y));
    if (cands[0]) cands[0].controlled = true;
  }

  // --- AI decisions (throttled by per-player timer)
  for (const p of m.players) {
    p.aiT = (p.aiT || 0) - dt;
    if (p.aiT <= 0) {
      p.aiT = 0.12 + m.rng() * 0.08;
      decidePlayer(m, p, events);
    }
  }

  // --- move players
  for (const p of m.players) {
    let tx = p.tx ?? p.homeX, ty = p.ty ?? p.homeY;
    let want = p.wantSpeed ?? 0.55;
    if (p.controlled && input) {
      const mx = input.mx || 0, my = input.my || 0;
      const len = Math.hypot(mx, my) || 1;
      const sp = p.speed * (input.sprint && p.stamina > 5 ? 1.35 : 1);
      p.vx = (mx / len) * sp * (mx || my ? 1 : 0);
      p.vy = (my / len) * sp * (mx || my ? 1 : 0);
      if ((mx || my) && input.sprint && p.stamina > 0) p.stamina = Math.max(0, p.stamina - 9 * dt);
      else p.stamina = Math.min(100, p.stamina + 4 * dt);
      p.face = (mx || my) ? Math.atan2(my, mx) : p.face;
    } else {
      const d = dist(p.x, p.y, tx, ty);
      const carrying = m.ball.owner === p;
      const sp = p.speed * want * (p.role === 'GK' ? 1.15 : 1) * (carrying ? 0.92 : 1);
      if (d > 0.4) {
        p.vx = ((tx - p.x) / d) * Math.min(sp, d * 3);
        p.vy = ((ty - p.y) / d) * Math.min(sp, d * 3);
        p.face = Math.atan2(p.vy, p.vx);
      } else { p.vx = 0; p.vy = 0; }
      p.stamina = Math.min(100, p.stamina + 5 * dt);
    }
    if (p.diveT > 0) {
      p.diveT -= dt;
      p.vx *= 1.6; p.vy *= 1.6;
    }
    p.x = clamp(p.x + p.vx * dt, 1, PITCH_W - 1);
    p.y = clamp(p.y + p.vy * dt, 1, PITCH_H - 1);
  }

  // --- ball carrier dribble
  const owner = m.ball.owner;
  if (owner) {
    const fx = Math.cos(owner.face), fy = Math.sin(owner.face);
    m.ball.x = owner.x + fx * 0.9;
    m.ball.y = owner.y + fy * 0.9;
    m.ball.vx = owner.vx; m.ball.vy = owner.vy;
    m.ball.z = 0;
    // user actions with the ball
    if (owner.controlled && input) {
      if (input.pass) doPass(m, owner, input, events);
      else if (input.shoot) doShoot(m, owner, input, events);
      else if (input.click) doPassToPoint(m, owner, input.click, events);
    }
  }

  // --- tackles: controlled player or AI presser near the carrier
  for (const p of m.players) {
    p.tackleCd = Math.max(0, (p.tackleCd || 0) - dt);
    if (m.ball.owner && m.ball.owner.side !== p.side && !p.controlled) {
      const d = dist(p.x, p.y, m.ball.x, m.ball.y);
      if (d < 2.0 && p.role !== 'GK') {
        // Press: steal chance grows as the carrier is crowded.
        if (m.rng() < 0.10 * dt * 60 * 0.22) {
          stealBall(m, p, events);
        }
      }
    }
    if (p.controlled && input && input.tackle && p.tackleCd <= 0 && m.ball.owner && m.ball.owner.side !== p.side) {
      const d = dist(p.x, p.y, m.ball.x, m.ball.y);
      if (d < 2.2) {
        p.tackleCd = 0.9; // one tackle attempt per 0.9s: no spam
        if (m.rng() < 0.55) stealBall(m, p, events);
        else {
          // Mistimed tackle: foul, free kick for the other side.
          m.stats[p.side].fouls++;
          announce(m, 'FOUL - FREE KICK');
          events.push({ type: 'whistle' });
          placeDeadBall(m, m.ball.x, m.ball.y, 1 - p.side, 'freekick');
        }
        input.tackle = false;
      }
    }
  }

  // --- free ball physics
  if (!m.ball.owner) {
    m.ball.x += m.ball.vx * dt;
    m.ball.y += m.ball.vy * dt;
    m.ball.z += m.ball.vz * dt;
    if (m.ball.z > 0) m.ball.vz -= 22 * dt;
    if (m.ball.z <= 0) { m.ball.z = 0; m.ball.vz = Math.abs(m.ball.vz) > 3 ? -m.ball.vz * 0.42 : 0; }
    const fr = Math.max(0, 1 - 0.9 * dt);
    m.ball.vx *= fr; m.ball.vy *= fr;
    if (Math.hypot(m.ball.vx, m.ball.vy) < 0.4) { m.ball.vx = 0; m.ball.vy = 0; }
    // trap by nearest player when the ball is slow and low
    const speed = Math.hypot(m.ball.vx, m.ball.vy);
    if (m.ball.z < 1.0 && speed < 14) {
      let best = null, bd = 1.15;
      for (const p of m.players) {
        const d = dist(p.x, p.y, m.ball.x, m.ball.y);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) {
        m.ball.owner = best; m.ball.lastTouch = best.side;
        m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
        events.push({ type: 'trap' });
      }
    }
    // goalkeeper dive save on fast shots
    for (const p of m.players) {
      if (p.role !== 'GK' || p.diveT > 0) continue;
      const gx = goalX(m, p.side);
      const towardGoal = (p.side === 0 && m.ball.vx < -6) || (p.side === 1 && m.ball.vx > 6);
      const close = Math.abs(m.ball.x - gx) < 24;
      const onLine = Math.abs(m.ball.y - PITCH_H / 2) < 9;
      if (towardGoal && close && onLine && m.ball.z < 2.2) {
        const iy = clamp(m.ball.y + (m.ball.vy / Math.max(1, Math.abs(m.ball.vx))) * Math.abs(m.ball.x - gx), PITCH_H / 2 - 4.5, PITCH_H / 2 + 4.5);
        p.tx = gx + attackDir(m, p.side) * 2.5; p.ty = iy; p.wantSpeed = 1.9; p.diveT = 0.55;
        if (dist(p.x, p.y, m.ball.x, m.ball.y) < 2.6) {
          // Parried: ball pops out.
          m.ball.vx = -m.ball.vx * 0.35 + attackDir(m, p.side) * 6;
          m.ball.vy = (m.rng() - 0.5) * 10;
          m.ball.vz = 3;
          events.push({ type: 'save' });
          announce(m, 'GREAT SAVE');
        }
      }
    }
  }

  // --- goals and out of bounds
  checkBallOut(m, events);
  return events;
}

function stealBall(m, p, events) {
  const prev = m.ball.owner;
  m.ball.owner = p; m.ball.lastTouch = p.side;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
  events.push({ type: 'steal' });
  if (prev) { prev.vx = 0; prev.vy = 0; }
}

function decidePlayer(m, p, events) {
  const ball = m.ball;
  const owner = ball.owner;
  const myGoal = goalX(m, p.side);
  const oppGoal = goalX(m, 1 - p.side);
  const dir = attackDir(m, p.side);
  if (p.controlled) return;
  if (p.role === 'GK') {
    const gx = myGoal + dir * (Math.abs(ball.x - myGoal) < 25 ? 3.5 : 2.2);
    p.tx = gx;
    p.ty = clamp(ball.y, PITCH_H / 2 - 5, PITCH_H / 2 + 5);
    p.wantSpeed = 0.9;
    return;
  }
  if (owner && owner.side === p.side) {
    if (owner === p) {
      // Carrier: dribble at goal, shoot in range, pass when crowded.
      const gd = dist(p.x, p.y, oppGoal, PITCH_H / 2);
      const nearDef = m.players.filter((q) => q.side !== p.side && dist(q.x, q.y, p.x, p.y) < 3.5).length;
      if (gd < 22 && m.rng() < (gd < 12 ? 0.5 : 0.35)) { doShoot(m, p, { shootPower: 0.6 + m.rng() * 0.4 }, events); return; }
      if (nearDef >= 2 && m.rng() < 0.45) { doPass(m, p, {}, events); return; }
      p.tx = clamp(p.x + dir * 10, 4, PITCH_W - 4);
      p.ty = clamp(p.y + (PITCH_H / 2 - p.y) * 0.25 + (m.rng() - 0.5) * 6, 3, PITCH_H - 3);
      p.wantSpeed = 0.95;
    } else {
      // Support: push up into space ahead of the ball.
      const a = formationAnchor(m, p);
      p.tx = clamp(a.x + dir * 9, 3, PITCH_W - 3);
      p.ty = clamp(a.y + (ball.y - PITCH_H / 2) * 0.3, 3, PITCH_H - 3);
      p.wantSpeed = 0.7;
    }
    return;
  }
  // Defending.
  const dBall = dist(p.x, p.y, ball.x, ball.y);
  const pressers = m.players.filter((q) => q.side === p.side && q.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  const rank = pressers.indexOf(p);
  if (owner && rank < 2) {
    p.tx = ball.x; p.ty = ball.y;
    p.wantSpeed = dist(p.x, p.y, ball.x, ball.y) < 8 ? 1.25 : 1.0; // pressers sprint in close
  } else if (!owner && rank === 0) {
    p.tx = ball.x; p.ty = ball.y; p.wantSpeed = 1.0;
  } else {
    // Goal-side: between ball and own goal, near formation anchor.
    const a = formationAnchor(m, p);
    const t = 0.35;
    p.tx = clamp(a.x + (ball.x - a.x) * t * 0.4, 3, PITCH_W - 3);
    p.ty = clamp(a.y * 0.7 + ball.y * 0.3, 3, PITCH_H - 3);
    p.wantSpeed = 0.65;
  }
  void dBall;
}

function doPass(m, from, input, events) {
  // Pick the best teammate: ahead, open, and reachable.
  const dir = attackDir(m, from.side);
  let best = null, bestScore = -1e9;
  for (const q of m.players) {
    if (q.side !== from.side || q === from) continue;
    const dx = q.x - from.x, dy = q.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 2 || d > 42) continue;
    const ahead = dx * dir;
    const open = Math.min(...m.players.filter((o) => o.side !== from.side).map((o) => dist(o.x, o.y, q.x, q.y)));
    const score = ahead * 0.9 + open * 1.4 - d * 0.55 + (q.role === 'FW' ? 4 : 0);
    if (score > bestScore) { bestScore = score; best = q; }
  }
  if (!best) return;
  kickBall(m, from, best.x + best.vx * 0.35, best.y + best.vy * 0.35, 15 + dist(from.x, from.y, best.x, best.y) * 0.55, 0);
  m.stats[from.side].passes++;
  events.push({ type: 'kick' });
}

function doPassToPoint(m, from, pt, events) {
  const d = dist(from.x, from.y, pt.x, pt.y);
  if (d < 2) return;
  kickBall(m, from, pt.x, pt.y, 14 + d * 0.6, 0);
  m.stats[from.side].passes++;
  events.push({ type: 'kick' });
}

function doShoot(m, from, input, events) {
  const gx = goalX(m, 1 - from.side);
  const aimY = PITCH_H / 2 + (m.rng() - 0.5) * 7.0;
  const power = clamp((input && input.shootPower) || 0.75, 0.4, 1);
  kickBall(m, from, gx, aimY, 20 + power * 8, 1.0 + power * 2.6);
  m.stats[from.side].shots++;
  events.push({ type: 'shoot' });
}

function kickBall(m, from, tx, ty, speed, lift) {
  const dx = tx - m.ball.x, dy = ty - m.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  m.ball.owner = null;
  m.ball.vx = (dx / d) * speed;
  m.ball.vy = (dy / d) * speed;
  m.ball.vz = lift;
  m.ball.lastTouch = from.side;
  from.face = Math.atan2(dy, dx);
}

function checkBallOut(m, events) {
  const b = m.ball;
  if (b.owner) return;
  const inMouth = Math.abs(b.y - PITCH_H / 2) < GOAL_HALF;
  // Goal?
  if ((b.x <= 0 && inMouth) || (b.x >= PITCH_W && inMouth)) {
    const scoringSide = b.x <= 0 ? 1 : 0;
    if (b.z < 2.6) {
      m.score[scoringSide]++;
      m.scoreSide = scoringSide;
      m.phase = 'goal'; m.phaseT = 0;
      const st = m.stats[scoringSide];
      announce(m, `GOAL - ${teamOf(m, scoringSide).name.toUpperCase()} ${m.score[0]}-${m.score[1]}`);
      events.push({ type: 'goal', side: scoringSide });
      return;
    }
  }
  // Out over the goal line (not a goal): corner or goal kick.
  if (b.x < -GOAL_DEPTH || b.x > PITCH_W + GOAL_DEPTH) {
    const outLeft = b.x < 0;
    const attacking = outLeft ? 1 : 0;
    const last = b.lastTouch;
    if (last === attacking) {
      // Attacker touched last: goal kick for the defending side.
      placeDeadBall(m, goalX(m, 1 - attacking) + attackDir(m, 1 - attacking) * 9, PITCH_H / 2 + (m.rng() - 0.5) * 10, 1 - attacking, 'goalkick');
    } else {
      placeDeadBall(m, outLeft ? 0.5 : PITCH_W - 0.5, b.y < PITCH_H / 2 ? 1 : PITCH_H - 1, attacking, 'corner');
    }
    return;
  }
  // Out over a touchline: throw-in.
  if (b.y < 0 || b.y > PITCH_H) {
    const side = b.lastTouch === 0 ? 1 : 0; // the other team throws
    placeDeadBall(m, clamp(b.x, 2, PITCH_W - 2), b.y < 0 ? 0.6 : PITCH_H - 0.6, side, 'throwin');
  }
}

function placeDeadBall(m, x, y, side, kind) {
  const taker = nearestOutfield(m, x, y, side);
  m.ball.x = clamp(x, 0.5, PITCH_W - 0.5);
  m.ball.y = clamp(y, 0.5, PITCH_H - 0.5);
  m.ball.z = 0; m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
  m.ball.owner = taker; m.ball.lastTouch = side;
  if (taker) { taker.x = m.ball.x; taker.y = m.ball.y; }
  m.phase = 'deadball'; m.phaseT = 0;
  if (kind === 'throwin') announce(m, 'THROW-IN');
  if (kind === 'corner') announce(m, 'CORNER KICK');
  if (kind === 'goalkick') announce(m, 'GOAL KICK');
  if (kind === 'freekick') announce(m, 'FREE KICK');
  // Dead-ball taker auto-plays on after the pause: pass forward.
  m.deadBallKind = kind;
}

function nearestOutfield(m, x, y, side) {
  let best = null, bd = 1e9;
  for (const p of m.players) {
    if (p.side !== side || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function endMatch(m, events) {
  m.phase = 'fulltime'; m.phaseT = 0;
  events.push({ type: 'whistle' });
  announce(m, 'FULL TIME');
  if (m.score[0] === m.score[1]) {
    if (m.mode.id === 'cup') {
      m.phase = 'shootout'; m.phaseT = 0;
      m.shootout = newShootout(m);
      announce(m, 'DRAW - PENALTIES');
      events.push({ type: 'whistle' });
    } else {
      m.winner = -1;
    }
  } else {
    m.winner = m.score[0] > m.score[1] ? 0 : 1;
  }
}

// ---------------------------------------------------------------- shootout
function stepShootout(m, input, dt, events) {
  const s = m.shootout;
  s.stateT += dt;
  const kickerSide = s.turn;
  const kicker = m.players.find((p) => p.side === kickerSide && p.idx === s.takerIdx) || m.players.find((p) => p.side === kickerSide && p.role === 'FW');
  const keeper = m.players.find((p) => p.side === 1 - kickerSide && p.role === 'GK');
  // Stage the scene (only while aiming or between kicks; never during the flight).
  const gx = goalX(m, 1 - kickerSide);
  const dir = attackDir(m, kickerSide);
  if (s.state === 'aim' || s.state === 'done') {
    if (kicker) { kicker.x = gx - dir * 11; kicker.y = PITCH_H / 2; kicker.face = dir > 0 ? 0 : Math.PI; }
    if (keeper) { keeper.x = gx + dir * 1.2; keeper.y = PITCH_H / 2; }
    m.ball.x = gx - dir * 11; m.ball.y = PITCH_H / 2; m.ball.z = 0;
    m.ball.owner = null;
  }
  if (s.state === 'aim') {
    if (input) {
      if (input.mx) s.aim.x = clamp(s.aim.x + input.mx * dt * 0.9, 0.04, 0.96);
      if (input.my) s.aim.y = clamp(s.aim.y - input.my * dt * 0.9, 0.06, 0.9);
      s.power += s.powerDir * dt * 1.6;
      if (s.power > 1) { s.power = 1; s.powerDir = -1; }
      if (s.power < 0) { s.power = 0; s.powerDir = 1; }
      if (input.shoot || input.click) {
        // Keeper picks a dive zone; better keepers read the aim more often.
        const read = 0.45 + (m.rng() * 0.3);
        let dive;
        if (m.rng() < read) dive = s.aim.x < 0.38 ? -1 : s.aim.x > 0.62 ? 1 : 0;
        else dive = Math.floor(m.rng() * 3) - 1;
        s.keeperDive = dive;
        const aimY = PITCH_H / 2 + (s.aim.x - 0.5) * 2 * (GOAL_HALF - 0.3);
        const speed = 26 + s.power * 10;
        m.ball.owner = null;
        m.ball.vx = dir * speed;
        m.ball.vy = (aimY - m.ball.y) / 11 * speed;
        m.ball.vz = 1 + s.aim.y * 2.4;
        m.ball.lastTouch = kickerSide;
        m.stats[kickerSide].shots++;
        s.state = 'flying'; s.stateT = 0;
        events.push({ type: 'shoot' });
      }
    }
    return;
  }
  if (s.state === 'flying') {
    m.ball.x += m.ball.vx * dt;
    m.ball.y += m.ball.vy * dt;
    m.ball.z += m.ball.vz * dt;
    if (m.ball.z > 0) m.ball.vz -= 22 * dt;
    if (m.ball.z < 0) { m.ball.z = 0; m.ball.vz = 0; }
    if (keeper) {
      keeper.y += s.keeperDive * 14 * dt;
      keeper.x = gx + dir * 1.2;
    }
    const reached = (dir > 0 && m.ball.x >= gx) || (dir < 0 && m.ball.x <= gx);
    if (reached || s.stateT > 1.2) {
      const inMouth = Math.abs(m.ball.y - PITCH_H / 2) < GOAL_HALF && m.ball.z < 2.6;
      const keeperZone = s.keeperDive < 0 ? 0.2 : s.keeperDive > 0 ? 0.8 : 0.5;
      const saved = inMouth && Math.abs(s.aim.x - keeperZone) < 0.22 && s.power < 0.92;
      const scored = inMouth && !saved;
      s.kicks.push({ side: kickerSide, scored, kind: scored ? 'goal' : saved ? 'saved' : 'miss' });
      m.stats[kickerSide].onTarget += inMouth ? 1 : 0;
      events.push({ type: scored ? 'goal' : 'save', side: kickerSide });
      announce(m, scored ? 'GOAL - PENALTY SCORED' : saved ? 'SAVED BY THE KEEPER' : 'OFF TARGET');
      s.state = 'done'; s.stateT = 0;
    }
    return;
  }
  // done: pause, then next kick or finish.
  if (s.stateT > 1.6) {
    const done = shootoutOver(m);
    if (done) {
      m.phase = 'done'; m.phaseT = 0;
      m.winner = shootoutWinner(m);
      announce(m, m.winner >= 0 ? `${teamOf(m, m.winner).name.toUpperCase()} WIN THE SHOOTOUT` : 'DRAW');
      events.push({ type: 'whistle' });
      return;
    }
    s.turn = 1 - s.turn;
    if (s.turn === 0) s.round++;
    s.aim = { x: 0.5, y: 0.35 };
    s.power = 0; s.powerDir = 1;
    s.state = 'aim'; s.stateT = 0;
    m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
  }
}

export function shootoutScore(m) {
  const s = m.shootout;
  if (!s) return [0, 0];
  const sc = [0, 0];
  for (const k of s.kicks) if (k.scored) sc[k.side]++;
  return sc;
}

function shootoutOver(m) {
  const s = m.shootout;
  const taken = [0, 0];
  for (const k of s.kicks) taken[k.side]++;
  const sc = shootoutScore(m);
  // After 5 kicks each (or in sudden death): over when both took the same
  // number and the scores differ; mid-pair in sudden death is never over.
  if (taken[0] >= 5 && taken[1] >= 5) {
    if (taken[0] === taken[1]) return sc[0] !== sc[1];
    return false;
  }
  // Early finish: the leader's lead exceeds the trailer's remaining kicks.
  const rem0 = 5 - taken[0];
  const rem1 = 5 - taken[1];
  if (sc[0] > sc[1] + rem1) return true;
  if (sc[1] > sc[0] + rem0) return true;
  return false;
}

function shootoutWinner(m) {
  const sc = shootoutScore(m);
  if (sc[0] === sc[1]) return -1;
  return sc[0] > sc[1] ? 0 : 1;
}

// ---------------------------------------------------------------- drawing
// ctx interface used (both the browser canvas and the Node rasterizer):
// fillStyle, strokeStyle, lineWidth, globalAlpha, fillRect, beginPath, moveTo,
// lineTo, arc, stroke, fill, closePath, save, restore, translate, scale.

function disc(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function ring(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
}
function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function rect(ctx, x, y, w, h) {
  ctx.fillRect(x, y, w, h);
}

function viewTransform(W, H, view) {
  if (view.kind === 'full') {
    const s = Math.min((W - 150) / PITCH_W, (H - 96) / PITCH_H);
    return { s, ox: (W - PITCH_W * s) / 2, oy: (H - PITCH_H * s) / 2 + 46 };
  }
  const s = Math.min(W / 66, H / 30);
  const vw = W / s, vh = H / s;
  const cx = clamp(view.cx, vw / 2 - 8, PITCH_W - vw / 2 + 8);
  const cy = clamp(view.cy, vh / 2 - 6, PITCH_H - vh / 2 + 6);
  return { s, ox: W / 2 - cx * s, oy: H / 2 - cy * s };
}

const CROWD_COLORS = ['#f2f2f2', '#ffd9d9', '#d9e6ff', '#ffe9b0', '#d9ffd9', '#e6d9ff', '#ffb0b0', '#b0d9ff'];

function drawStands(ctx, m, W, H, v) {
  const night = m.stadium.night;
  ctx.fillStyle = night ? '#0d1a2e' : '#274b2f';
  rect(ctx, 0, 0, W, H);
  // Floodlights for night games.
  if (night) {
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#fff8d0';
    for (const fx of [W * 0.12, W * 0.88]) {
      ctx.beginPath();
      ctx.moveTo(fx, 0); ctx.lineTo(fx - 70, H * 0.75); ctx.lineTo(fx + 70, H * 0.75); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Crowd: deterministic dots in the stands around the pitch.
  const rng = mulberry32(m.stadium.name.length * 7919 + 13);
  const px = (x) => v.ox + x * v.s, py = (y) => v.oy + y * v.s;
  const strips = [
    [0, 0, W, Math.max(0, py(0) - 8)],
    [0, py(PITCH_H) + 8, W, Math.max(0, H - py(PITCH_H) - 8)],
    [0, py(0), Math.max(0, px(0) - 8), PITCH_H * v.s],
    [px(PITCH_W) + 8, py(0), Math.max(0, W - px(PITCH_W) - 8), PITCH_H * v.s],
  ];
  const dots = Math.floor((W * H) / 1200);
  for (let i = 0; i < dots; i++) {
    const st = strips[i % strips.length];
    const x = st[0] + rng() * st[2];
    const y = st[1] + rng() * st[3];
    ctx.fillStyle = i % 5 === 0 ? m.stadium.crowd : CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)];
    rect(ctx, x, y, 2, 2);
  }
}

function drawPitch(ctx, m, v) {
  const px = (x) => v.ox + x * v.s, py = (y) => v.oy + y * v.s;
  // Grass with mowing stripes.
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? m.stadium.grass : m.stadium.grass2;
    rect(ctx, px((i * PITCH_W) / stripes), py(0), PITCH_W * v.s / stripes + 1, PITCH_H * v.s);
  }
  // Surround (run-off area).
  ctx.fillStyle = m.stadium.grass2;
  rect(ctx, px(-3), py(-3), (PITCH_W + 6) * v.s, 3 * v.s);
  rect(ctx, px(-3), py(PITCH_H), (PITCH_W + 6) * v.s, 3 * v.s);
  rect(ctx, px(-3), py(0), 3 * v.s, PITCH_H * v.s);
  rect(ctx, px(PITCH_W), py(0), 3 * v.s, PITCH_H * v.s);
  // Re-draw the grass over the surround's inner edge overlap.
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? m.stadium.grass : m.stadium.grass2;
    rect(ctx, px((i * PITCH_W) / stripes), py(0), PITCH_W * v.s / stripes + 1, PITCH_H * v.s);
  }
  // Line markings.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, 0.14 * v.s);
  ctx.beginPath();
  ctx.moveTo(px(0), py(0)); ctx.lineTo(px(PITCH_W), py(0)); ctx.lineTo(px(PITCH_W), py(PITCH_H)); ctx.lineTo(px(0), py(PITCH_H)); ctx.closePath();
  ctx.stroke();
  line(ctx, px(PITCH_W / 2), py(0), px(PITCH_W / 2), py(PITCH_H));
  ring(ctx, px(PITCH_W / 2), py(PITCH_H / 2), 9.15 * v.s);
  disc(ctx, px(PITCH_W / 2), py(PITCH_H / 2), Math.max(1, 0.25 * v.s));
  for (const side of [0, 1]) {
    const gx = side === 0 ? 0 : PITCH_W;
    const dir = side === 0 ? 1 : -1;
    const cy = PITCH_H / 2;
    // Penalty box 16.5m, goal box 5.5m, penalty spot 11m, arc 9.15m.
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(px(gx), py(cy - 20.15)); ctx.lineTo(px(gx + dir * 16.5), py(cy - 20.15)); ctx.lineTo(px(gx + dir * 16.5), py(cy + 20.15)); ctx.lineTo(px(gx), py(cy + 20.15));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px(gx), py(cy - 9.16)); ctx.lineTo(px(gx + dir * 5.5), py(cy - 9.16)); ctx.lineTo(px(gx + dir * 5.5), py(cy + 9.16)); ctx.lineTo(px(gx), py(cy + 9.16));
    ctx.stroke();
    disc(ctx, px(gx + dir * 11), py(cy), Math.max(1, 0.25 * v.s));
    ctx.beginPath();
    ctx.arc(px(gx + dir * 11), py(cy), 9.15 * v.s, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    for (const cy2 of [0, PITCH_H]) {
      ctx.beginPath();
      ctx.arc(px(gx), py(cy2), 1 * v.s, side === 0 ? (cy2 === 0 ? 0 : -Math.PI / 2) : (cy2 === 0 ? Math.PI / 2 : Math.PI), side === 0 ? (cy2 === 0 ? Math.PI / 2 : 0) : (cy2 === 0 ? Math.PI : Math.PI * 1.5));
      ctx.stroke();
    }
  }
  // Goals: frame + net.
  for (const side of [0, 1]) {
    const gx = side === 0 ? 0 : PITCH_W;
    const dir = side === 0 ? -1 : 1;
    const cy = PITCH_H / 2;
    // Net box (drawn as a translucent white box behind the line).
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    const nx = side === 0 ? px(gx - GOAL_DEPTH) : px(gx);
    rect(ctx, nx, py(cy - GOAL_HALF), GOAL_DEPTH * v.s, GOAL_HALF * 2 * v.s);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, 0.18 * v.s);
    ctx.beginPath();
    ctx.moveTo(px(gx), py(cy - GOAL_HALF)); ctx.lineTo(px(gx + dir * GOAL_DEPTH), py(cy - GOAL_HALF)); ctx.lineTo(px(gx + dir * GOAL_DEPTH), py(cy + GOAL_HALF)); ctx.lineTo(px(gx), py(cy + GOAL_HALF));
    ctx.stroke();
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      line(ctx, nx + (GOAL_DEPTH * v.s * i) / 5, py(cy - GOAL_HALF), nx + (GOAL_DEPTH * v.s * i) / 5, py(cy + GOAL_HALF));
    }
    for (let i = 1; i < 4; i++) {
      line(ctx, nx, py(cy - GOAL_HALF + (GOAL_HALF * 2 * v.s * i) / 4), nx + GOAL_DEPTH * v.s, py(cy - GOAL_HALF + (GOAL_HALF * 2 * v.s * i) / 4));
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    disc(ctx, px(gx), py(cy - GOAL_HALF), Math.max(2, 0.22 * v.s));
    disc(ctx, px(gx), py(cy + GOAL_HALF), Math.max(2, 0.22 * v.s));
  }
  // Ad boards along the touchlines.
  const boards = ['STRIKER CUP', 'MAKE.FUN', 'PIXEL COLA', 'GOAL! ENERGY'];
  ctx.fillStyle = '#101c2e';
  rect(ctx, px(2), py(-2.4), PITCH_W * v.s - 4 * v.s, 1.8 * v.s);
  rect(ctx, px(2), py(PITCH_H + 0.6), PITCH_W * v.s - 4 * v.s, 1.8 * v.s);
  for (let i = 0; i < 4; i++) {
    drawText(ctx, boards[i], px(PITCH_W * (0.08 + i * 0.24)), py(-2.4) + 0.35 * v.s, Math.max(1, Math.floor(v.s * 0.14)), i % 2 ? '#ffd94d' : '#ffffff');
    drawText(ctx, boards[(i + 2) % 4], px(PITCH_W * (0.08 + i * 0.24)), py(PITCH_H + 0.6) + 0.35 * v.s, Math.max(1, Math.floor(v.s * 0.14)), i % 2 ? '#ffffff' : '#ffd94d');
  }
}

function drawPlayers(ctx, m, v) {
  const px = (x) => v.ox + x * v.s, py = (y) => v.oy + y * v.s;
  const pr = Math.max(2.5, 0.62 * v.s);
  const sorted = [...m.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = teamOf(m, p.side);
    const sx = px(p.x), sy = py(p.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    disc(ctx, sx + 1, sy + 2, pr);
    // Body.
    ctx.fillStyle = team.color;
    disc(ctx, sx, sy, pr);
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = Math.max(1, 0.12 * v.s);
    ring(ctx, sx, sy, pr);
    // Shorts dot + number.
    if (v.s >= 8) {
      drawText(ctx, String(p.number), sx, sy - 3.5, 1, '#ffffff', 'center');
    }
    // Controlled player: yellow ring + marker.
    if (p.controlled) {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2;
      ring(ctx, sx, sy, pr + 3);
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy - pr - 8); ctx.lineTo(sx + 4, sy - pr - 8); ctx.lineTo(sx, sy - pr - 2); ctx.closePath(); ctx.fill();
    }
    // Diving keeper: stretched.
    if (p.diveT > 0) {
      ctx.fillStyle = team.color;
      disc(ctx, sx + (p.vx > 0 ? 3 : -3), sy, pr * 0.7);
    }
  }
}

function drawBall(ctx, m, v) {
  const px = (x) => v.ox + x * v.s, py = (y) => v.oy + y * v.s;
  const b = m.ball;
  const br = Math.max(2, 0.42 * v.s);
  // Shadow on the ground, shrinking as the ball rises.
  const shScale = Math.max(0.4, 1 - b.z * 0.12);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  disc(ctx, px(b.x), py(b.y) + 1, br * shScale);
  // Ball.
  const by = py(b.y) - b.z * v.s * 0.55;
  ctx.fillStyle = '#ffffff';
  disc(ctx, px(b.x), by, br);
  ctx.fillStyle = '#222222';
  disc(ctx, px(b.x) - br * 0.3, by - br * 0.2, br * 0.35);
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1;
  ring(ctx, px(b.x), by, br);
}

function drawScoreboard(ctx, m, W) {
  const bw = 620, bh = 54, bx = (W - bw) / 2, by = 6;
  ctx.fillStyle = 'rgba(8,16,30,0.92)';
  rect(ctx, bx, by, bw, bh);
  ctx.fillStyle = m.home.color;
  rect(ctx, bx + 8, by + 10, 26, 26);
  ctx.fillStyle = m.away.color;
  rect(ctx, bx + bw - 34, by + 10, 26, 26);
  drawText(ctx, m.home.short, bx + 42, by + 14, 2, '#ffffff');
  drawText(ctx, m.away.short, bx + bw - 42, by + 14, 2, '#ffffff', 'right');
  const inShootout = (m.phase === 'shootout' || m.phase === 'done') && m.shootout;
  const sc = inShootout ? shootoutScore(m) : m.score;
  drawText(ctx, `${sc[0]} - ${sc[1]}`, W / 2, by + 8, 3, '#ffd94d', 'center');
  const clock = inShootout ? `PENALTIES R${m.shootout.round}` : `${clockText(m.clock)} ${halfLabel(m.half, m.mode.halves)}`;
  drawText(ctx, clock, bx + bw / 2, by + 38, 1, '#cfe0ff', 'center');
  // Stadium + mode, top-left; title, top-right.
  drawText(ctx, `${m.stadium.name.toUpperCase()} - ${m.stadium.capacity.toLocaleString('en-US')} SEATS`, 10, 12, 1, '#ffffff');
  drawText(ctx, `${m.mode.name.toUpperCase()}`, 10, 26, 1, '#ffd94d');
  drawText(ctx, GAME_TITLE, W - 16, 12, 2, '#ffffff', 'right');
  drawText(ctx, GAME_TAGLINE, W - 16, 30, 1, '#9fb4d8', 'right');
}

function drawBanner(ctx, m, W, H) {
  if (!m.lastEvent || m.lastEvent.t > 3.2) return;
  const text = m.lastEvent.text;
  const scale = 4;
  const w = textWidth(text, scale) + 40;
  const x = (W - w) / 2, y = 64;
  ctx.fillStyle = 'rgba(8,16,30,0.88)';
  rect(ctx, x, y, w, 44);
  ctx.fillStyle = '#ffd94d';
  rect(ctx, x, y, 5, 44);
  drawText(ctx, text, x + 22, y + 12, scale, '#ffffff');
}

function drawShootoutPanel(ctx, m, W, H) {
  const s = m.shootout;
  if (!s) return;
  const pw = 560, ph = 74, px0 = (W - pw) / 2, py0 = H - ph - 10;
  ctx.fillStyle = 'rgba(8,16,30,0.92)';
  rect(ctx, px0, py0, pw, ph);
  drawText(ctx, `PENALTY SHOOTOUT - ROUND ${s.round} OF 5`, px0 + 14, py0 + 10, 2, '#ffd94d');
  // Kick dots per side.
  for (let side = 0; side < 2; side++) {
    drawText(ctx, m[side === 0 ? 'home' : 'away'].short, px0 + 14, py0 + 36 + side * 16, 1, '#ffffff');
    const kicks = s.kicks.filter((k) => k.side === side);
    for (let i = 0; i < 5; i++) {
      const k = kicks[i];
      const cx = px0 + 70 + i * 22, cy = py0 + 36 + side * 16;
      ctx.fillStyle = k ? (k.scored ? '#37d67a' : '#e04040') : 'rgba(255,255,255,0.25)';
      disc(ctx, cx + 4, cy + 3, 5);
      if (k) drawText(ctx, k.scored ? '1' : '0', cx, cy - 1, 1, '#ffffff');
    }
  }
  if (s.state === 'aim') {
    drawText(ctx, 'ARROWS AIM - SPACE SHOOTS - TIME THE POWER BAR', px0 + 300, py0 + 40, 1, '#cfe0ff');
    // Power bar.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rect(ctx, px0 + 300, py0 + 56, 200, 8);
    ctx.fillStyle = s.power > 0.85 ? '#e04040' : '#37d67a';
    rect(ctx, px0 + 300, py0 + 56, 200 * s.power, 8);
  }
}

function drawResultPanel(ctx, m, W, H) {
  const pw = 660, ph = 320, px0 = (W - pw) / 2, py0 = (H - ph) / 2 + 10;
  ctx.fillStyle = 'rgba(8,16,30,0.94)';
  rect(ctx, px0, py0, pw, ph);
  ctx.fillStyle = '#ffd94d';
  rect(ctx, px0, py0, pw, 4);
  const title = m.phase === 'done' || (m.phase === 'fulltime' && m.mode.id === 'cup' && m.shootout) ? 'PENALTIES - FULL TIME' : 'FULL TIME';
  drawText(ctx, title, W / 2, py0 + 18, 3, '#ffffff', 'center');
  const inShootout = m.shootout && (m.phase === 'done' || m.phase === 'shootout');
  const sc = inShootout ? shootoutScore(m) : m.score;
  drawText(ctx, `${m.home.short} ${sc[0]} - ${sc[1]} ${m.away.short}`, W / 2, py0 + 56, 4, '#ffd94d', 'center');
  let line = 'DRAW - HONOURS EVEN';
  if (m.winner === 0) line = `${m.home.name.toUpperCase()} WIN`;
  if (m.winner === 1) line = `${m.away.name.toUpperCase()} WIN`;
  if (inShootout && m.winner >= 0) line += ' ON PENALTIES';
  drawText(ctx, line, W / 2, py0 + 96, 2, '#ffffff', 'center');
  // Stats table.
  const rows = [
    ['SHOTS', 0], ['ON TARGET', 1], ['PASSES', 2], ['FOULS', 4],
  ];
  let y = py0 + 132;
  drawText(ctx, 'SHOTS', px0 + 30, y, 2, '#9fb4d8');
  drawText(ctx, String(m.stats[0].shots), px0 + 220, y, 2, '#ffffff');
  drawText(ctx, String(m.stats[1].shots), px0 + pw - 250, y, 2, '#ffffff');
  drawText(ctx, 'SHOTS', px0 + pw - 30, y, 2, '#9fb4d8', 'right');
  y += 30;
  drawText(ctx, 'ON TARGET', px0 + 30, y, 2, '#9fb4d8');
  drawText(ctx, String(m.stats[0].onTarget), px0 + 220, y, 2, '#ffffff');
  drawText(ctx, String(m.stats[1].onTarget), px0 + pw - 250, y, 2, '#ffffff');
  drawText(ctx, 'ON TARGET', px0 + pw - 30, y, 2, '#9fb4d8', 'right');
  y += 30;
  drawText(ctx, 'PASSES', px0 + 30, y, 2, '#9fb4d8');
  drawText(ctx, String(m.stats[0].passes), px0 + 220, y, 2, '#ffffff');
  drawText(ctx, String(m.stats[1].passes), px0 + pw - 250, y, 2, '#ffffff');
  drawText(ctx, 'PASSES', px0 + pw - 30, y, 2, '#9fb4d8', 'right');
  y += 30;
  const pos0 = Math.round((m.stats[0].possession / Math.max(1, m.stats[0].possession + m.stats[1].possession)) * 100);
  drawText(ctx, 'POSSESSION', px0 + 30, y, 2, '#9fb4d8');
  drawText(ctx, `${pos0}%`, px0 + 220, y, 2, '#ffffff');
  drawText(ctx, `${100 - pos0}%`, px0 + pw - 250, y, 2, '#ffffff');
  drawText(ctx, 'POSSESSION', px0 + pw - 30, y, 2, '#9fb4d8', 'right');
  y += 30;
  drawText(ctx, 'FOULS', px0 + 30, y, 2, '#9fb4d8');
  drawText(ctx, String(m.stats[0].fouls), px0 + 220, y, 2, '#ffffff');
  drawText(ctx, String(m.stats[1].fouls), px0 + pw - 250, y, 2, '#ffffff');
  drawText(ctx, 'FOULS', px0 + pw - 30, y, 2, '#9fb4d8', 'right');
  drawText(ctx, 'R REMATCH - M MENU', W / 2, py0 + ph - 22, 2, '#ffd94d', 'center');
  void rows;
}

function drawPhaseText(ctx, m, W, H) {
  if (m.phase === 'kickoff') {
    drawText(ctx, 'KICK OFF', W / 2, H / 2 - 60, 4, '#ffffff', 'center');
  } else if (m.phase === 'goal') {
    drawText(ctx, 'GOAL!', W / 2, H / 2 - 90, 6, '#ffd94d', 'center');
  } else if (m.phase === 'halftime') {
    drawText(ctx, 'HALF TIME', W / 2, H / 2 - 60, 4, '#ffffff', 'center');
    drawText(ctx, `${m.home.short} ${m.score[0]} - ${m.score[1]} ${m.away.short}`, W / 2, H / 2 - 20, 3, '#ffd94d', 'center');
  }
}

/** Draw one frame of a match. view: {kind:'full'} | {kind:'follow', cx, cy}. */
export function drawMatch(ctx, m, W, H, view) {
  const v = viewTransform(W, H, view || { kind: 'full' });
  drawStands(ctx, m, W, H, v);
  drawPitch(ctx, m, v);
  drawPlayers(ctx, m, v);
  drawBall(ctx, m, v);
  // Shootout aim target.
  if (m.phase === 'shootout' && m.shootout && m.shootout.state === 'aim') {
    const s = m.shootout;
    const gx = goalX(m, 1 - s.turn);
    const tx = v.ox + gx * v.s;
    const ty = v.oy + (PITCH_H / 2 + (s.aim.x - 0.5) * 2 * (GOAL_HALF - 0.3)) * v.s;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ring(ctx, tx, ty, 10);
    line(ctx, tx - 14, ty, tx + 14, ty);
    line(ctx, tx, ty - 14, tx, ty + 14);
  }
  drawScoreboard(ctx, m, W);
  drawBanner(ctx, m, W, H);
  if (m.phase === 'shootout') drawShootoutPanel(ctx, m, W, H);
  if (m.phase === 'fulltime' || m.phase === 'done') drawResultPanel(ctx, m, W, H);
  else drawPhaseText(ctx, m, W, H);
}

// ---------------------------------------------------------------- canned shot scenes (deterministic)
/** Place every player near its formation anchor with seeded jitter. */
function scatterPlayers(m, seed, spread = 3.5) {
  const rng = mulberry32(seed);
  for (const p of m.players) {
    const a = formationAnchor(m, p);
    p.x = clamp(a.x + (rng() - 0.5) * spread * 2, 2, PITCH_W - 2);
    p.y = clamp(a.y + (rng() - 0.5) * spread * 2, 2, PITCH_H - 2);
    p.face = p.side === 0 ? 0 : Math.PI;
  }
}

/** Build one of the 4 screenshot scenes. Returns {match, view}. */
export function shotScene(n) {
  if (n === 1) {
    const m = createMatch({ homeIdx: 0, awayIdx: 1, stadiumIdx: 0, modeId: 'quick', seed: 1101 });
    m.phase = 'play'; m.phaseT = 0.4; m.clock = 0;
    return { match: m, view: { kind: 'full' } };
  }
  if (n === 2) {
    const m = createMatch({ homeIdx: 1, awayIdx: 11, stadiumIdx: 1, modeId: 'quick', seed: 2202 });
    m.phase = 'play'; m.clock = 45.5; m.score = [1, 0];
    m.stats[0].shots = 6; m.stats[0].onTarget = 3; m.stats[0].passes = 41; m.stats[0].possession = 58;
    m.stats[1].shots = 4; m.stats[1].onTarget = 2; m.stats[1].passes = 33; m.stats[1].possession = 42;
    scatterPlayers(m, 2202, 4);
    // Attack: home carrier dribbling at the away goal, defenders closing in.
    const carrier = m.players.find((p) => p.side === 0 && p.role === 'FW' && p.idx === 10);
    carrier.x = 88; carrier.y = 30; carrier.face = 0; carrier.controlled = true;
    m.ball.owner = carrier; m.ball.lastTouch = 0;
    const gk = m.players.find((p) => p.side === 1 && p.role === 'GK');
    gk.x = 102.5; gk.y = 31;
    const df = m.players.filter((p) => p.side === 1 && p.role === 'DF');
    df[1].x = 92; df[1].y = 33; df[2].x = 90; df[2].y = 26;
    const mf = m.players.find((p) => p.side === 0 && p.role === 'MF' && p.idx === 6);
    mf.x = 78; mf.y = 40;
    announce(m, 'CRIMSON WOLVES LEAD 1-0');
    return { match: m, view: { kind: 'follow', cx: 88, cy: 32 } };
  }
  if (n === 3) {
    const m = createMatch({ homeIdx: 2, awayIdx: 10, stadiumIdx: 9, modeId: 'shootout', seed: 3303 });
    m.score = [2, 2];
    m.shootout.round = 4;
    m.shootout.kicks = [
      { side: 0, scored: true, kind: 'goal' }, { side: 1, scored: true, kind: 'goal' },
      { side: 0, scored: false, kind: 'saved' }, { side: 1, scored: true, kind: 'goal' },
      { side: 0, scored: true, kind: 'goal' }, { side: 1, scored: false, kind: 'miss' },
    ];
    m.shootout.turn = 0;
    m.shootout.aim = { x: 0.82, y: 0.3 };
    m.shootout.power = 0.72;
    const kicker = m.players.find((p) => p.side === 0 && p.idx === 9);
    kicker.x = 94; kicker.y = 34; kicker.face = 0;
    const keeper = m.players.find((p) => p.side === 1 && p.role === 'GK');
    keeper.x = 103.8; keeper.y = 34;
    m.ball.x = 94; m.ball.y = 34; m.ball.z = 0; m.ball.owner = null;
    announce(m, 'PENALTIES - ROUND 4 OF 5');
    return { match: m, view: { kind: 'follow', cx: 96, cy: 34 } };
  }
  // n === 4: full time.
  const m = createMatch({ homeIdx: 0, awayIdx: 1, stadiumIdx: 0, modeId: 'quick', seed: 4404 });
  m.phase = 'fulltime'; m.phaseT = 1; m.clock = 120; m.score = [3, 2]; m.winner = 0;
  m.stats[0].shots = 14; m.stats[0].onTarget = 7; m.stats[0].passes = 212; m.stats[0].possession = 132; m.stats[0].fouls = 6;
  m.stats[1].shots = 11; m.stats[1].onTarget = 5; m.stats[1].passes = 188; m.stats[1].possession = 108; m.stats[1].fouls = 9;
  scatterPlayers(m, 4404, 5);
  m.ball.x = PITCH_W / 2; m.ball.y = PITCH_H / 2; m.ball.owner = null;
  m.lastEvent = { text: 'FULL TIME', t: 99 }; // banner suppressed: the panel says it
  return { match: m, view: { kind: 'full' } };
}
