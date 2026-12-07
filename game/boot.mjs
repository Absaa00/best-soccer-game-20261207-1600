// Striker Cup — browser boot: canvas, keyboard + mouse, WebAudio sounds,
// menus (mode / team / stadium), the game loop. All match logic lives in soccer.mjs.
import {
  TEAMS, STADIUMS, MODES, GAME_TITLE, GAME_TAGLINE,
  createMatch, stepMatch, drawMatch, drawText, textWidth, clockText, shootoutScore,
  PITCH_W, PITCH_H,
} from './soccer.mjs';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(canvas.clientWidth * dpr);
  canvas.height = Math.floor(canvas.clientHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- audio (synthesized, no assets)
let ac = null;
function audio() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq0, freq1, dur, type = 'sine', gain = 0.15) {
  try {
    const a = audio();
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq0, a.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), a.currentTime + dur);
    g.gain.setValueAtTime(gain, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
    o.connect(g).connect(a.destination);
    o.start(); o.stop(a.currentTime + dur);
  } catch { /* audio unavailable: play on silently */ }
}
function noise(dur, gain = 0.2, freq = 800) {
  try {
    const a = audio();
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq;
    const g = a.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(a.destination);
    src.start();
  } catch { /* ignore */ }
}
function playEvent(ev) {
  if (!ev) return;
  if (ev.type === 'kick') tone(160, 70, 0.09, 'sine', 0.18);
  else if (ev.type === 'shoot') { tone(200, 60, 0.16, 'sine', 0.22); noise(0.08, 0.08, 1200); }
  else if (ev.type === 'trap') tone(120, 90, 0.05, 'sine', 0.08);
  else if (ev.type === 'steal') tone(300, 140, 0.08, 'triangle', 0.12);
  else if (ev.type === 'save') { noise(0.25, 0.2, 900); tone(500, 300, 0.15, 'triangle', 0.1); }
  else if (ev.type === 'goal') {
    tone(880, 880, 0.12, 'square', 0.1);
    setTimeout(() => tone(1174, 1174, 0.18, 'square', 0.1), 120);
    noise(1.2, 0.25, 700);
  } else if (ev.type === 'whistle') {
    tone(2350, 2250, 0.28, 'square', 0.07);
    setTimeout(() => tone(2350, 2250, 0.4, 'square', 0.07), 320);
  }
}

// ---------------------------------------------------------------- input
const keys = {};
const input = { mx: 0, my: 0, sprint: false, pass: false, shoot: false, tackle: false, click: null, switchPlayer: false };
let mouse = { x: 0, y: 0, clicked: false };
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  audio();
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
});
canvas.addEventListener('mousedown', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  mouse.clicked = true;
  audio();
});

// ---------------------------------------------------------------- screens
// screen: title | mode | teams | stadium | play | help
let screen = 'title';
let modeIdx = 0, homeIdx = 0, awayIdx = 1, stadiumIdx = 0;
let match = null;
let hover = -1;

function menuList(items, y0, rowH, W) {
  // Returns hovered index for a vertical list centered on screen.
  const out = [];
  items.forEach((it, i) => {
    const y = y0 + i * rowH;
    const w = Math.min(680, W - 80);
    const x = (W - w) / 2;
    const isHover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + rowH - 8;
    out.push({ ...it, x, y, w, h: rowH - 8, hover: isHover });
  });
  return out;
}

function drawMenu(W, H) {
  ctx.fillStyle = '#0d1a2e';
  ctx.fillRect(0, 0, W, H);
  // Subtle pitch stripes in the background.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#12351d' : '#0f2f19';
    ctx.fillRect(0, (i * H) / 12, W, H / 12 + 1);
  }
  const small = H < 600;
  const titleScale = small ? 6 : 8;
  const titleY = small ? 52 : 70;
  const tagY = small ? 108 : 150;
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(W / 2 - 220, titleY - 24, 440, 4);
  drawText(ctx, GAME_TITLE, W / 2, titleY, titleScale, '#ffffff', 'center');
  drawText(ctx, GAME_TAGLINE, W / 2, tagY, 2, '#ffd94d', 'center');
  // A small pitch doodle with two teams.
  const pw = small ? 360 : 420, ph = small ? 104 : 180;
  const px0 = (W - pw) / 2, py0 = small ? 138 : 190;
  ctx.fillStyle = '#2fae4e';
  ctx.fillRect(px0, py0, pw, ph);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(px0, py0, pw, ph);
  ctx.beginPath(); ctx.moveTo(px0 + pw / 2, py0); ctx.lineTo(px0 + pw / 2, py0 + ph); ctx.stroke();
  ctx.beginPath(); ctx.arc(px0 + pw / 2, py0 + ph / 2, small ? 20 : 32, 0, Math.PI * 2); ctx.stroke();
  const rngx = (i) => ((i * 2654435761) % 1000) / 1000;
  for (let i = 0; i < 22; i++) {
    const side = i < 11 ? 0 : 1;
    ctx.fillStyle = side === 0 ? '#2f7fe0' : '#d92b2b';
    ctx.beginPath();
    ctx.arc(px0 + 30 + rngx(i) * (pw - 60), py0 + 16 + rngx(i + 40) * (ph - 32), 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px0 + pw / 2, py0 + ph / 2, 6, 0, Math.PI * 2); ctx.fill();
  return { W, H, small };
}

function drawTitle(W, H) {
  const { small } = drawMenu(W, H);
  const y0 = small ? 268 : 400;
  const rowH = small ? 46 : 56;
  const items = menuList([
    { label: 'PLAY - QUICK MATCH', sub: '2:00 - ONE HALF OF 90 MINUTES' },
    { label: 'CUP FINAL', sub: 'TWO HALVES - DRAW GOES TO PENALTIES' },
    { label: 'PENALTY SHOOTOUT', sub: 'FIVE ROUNDS EACH - BEST TAKERS WIN' },
    { label: 'HOW TO PLAY', sub: 'KEYBOARD + MOUSE - 2 MINUTES TO LEARN' },
  ], y0, rowH, W);
  items.forEach((it, i) => {
    ctx.fillStyle = it.hover ? '#1d3a5f' : 'rgba(8,16,30,0.85)';
    ctx.fillRect(it.x, it.y, it.w, it.h);
    ctx.fillStyle = it.hover ? '#ffd94d' : '#ffffff';
    ctx.fillRect(it.x, it.y, 5, it.h);
    drawText(ctx, it.label, it.x + 20, it.y + 12, 2, '#ffffff');
    drawText(ctx, it.sub, it.x + 20, it.y + 32, 1, '#9fb4d8');
    if (it.hover) hover = i;
  });
  if (mouse.clicked) {
    mouse.clicked = false;
    const hit = items.findIndex((it) => it.hover);
    if (hit === 0) { startMatch('quick'); }
    else if (hit === 1) { startMatch('cup'); }
    else if (hit === 2) { startMatch('shootout'); }
    else if (hit === 3) { screen = 'help'; }
  }
  drawText(ctx, 'CLICK A MODE - OR PRESS 1 2 3', W / 2, H - 14, 1, '#9fb4d8', 'center');
}

function drawHelp(W, H) {
  const { small } = drawMenu(W, H);
  const lines = [
    'MOVE - WASD OR ARROW KEYS',
    'PASS - X OR CLICK A SPOT',
    'SHOOT - SPACE - HOLD FOR POWER',
    'SPRINT - SHIFT - DRAINS STAMINA',
    'SLIDE TACKLE - C - MISTIME IT AND IT IS A FOUL',
    'SWITCH PLAYER - Q OR TAB',
    'PENALTIES - ARROWS AIM - SPACE SHOOTS',
    'A MATCH LASTS 2:00 - THE CLOCK SHOWS 90 MINUTES',
    'FULL TIME SHOWS SHOTS - PASSES - POSSESSION',
  ];
  const y0 = small ? 268 : 400;
  const gap = small ? 22 : 30;
  lines.forEach((l, i) => drawText(ctx, l, W / 2, y0 + i * gap, small ? 1 : 2, i === 0 ? '#ffd94d' : '#ffffff', 'center'));
  drawText(ctx, 'CLICK ANYWHERE TO GO BACK', W / 2, H - 14, 1, '#9fb4d8', 'center');
  if (mouse.clicked) { mouse.clicked = false; screen = 'title'; }
}

function pickGrid(W, H, cellW, cellH, gapX, gapY) {
  const cols = 4;
  const x0 = W / 2 - (cols * cellW + (cols - 1) * gapX) / 2;
  return { cols, x0, cellW, cellH, gapX, gapY };
}

function drawTeamPick(W, H) {
  const { small } = drawMenu(W, H);
  const headY = small ? 258 : 380;
  drawText(ctx, 'PICK YOUR TEAMS - CLICK HOME THEN AWAY', W / 2, headY, 2, '#ffffff', 'center');
  const cellW = 250, cellH = small ? 52 : 74, gapX = 12, gapY = small ? 8 : 14;
  const g = pickGrid(W, H, cellW, cellH, gapX, gapY);
  const y0 = headY + 36;
  const items = [];
  TEAMS.forEach((t, i) => {
    const col = i % g.cols, row = Math.floor(i / g.cols);
    const x = g.x0 + col * (cellW + gapX), y = y0 + row * (cellH + gapY);
    const isHover = mouse.x >= x && mouse.x <= x + cellW && mouse.y >= y && mouse.y <= y + cellH;
    items.push({ t, i, x, y, w: cellW, h: cellH, hover: isHover });
  });
  items.forEach((it) => {
    const picked = it.i === homeIdx || it.i === awayIdx;
    ctx.fillStyle = it.hover ? '#1d3a5f' : picked ? '#27395a' : 'rgba(8,16,30,0.85)';
    ctx.fillRect(it.x, it.y, it.w, it.h);
    ctx.fillStyle = it.t.color;
    ctx.fillRect(it.x, it.y, 10, it.h);
    drawText(ctx, it.t.name.toUpperCase(), it.x + 22, it.y + 8, small ? 1 : 2, '#ffffff');
    drawText(ctx, `${it.t.formation} - RATING ${it.t.rating}`, it.x + 22, it.y + (small ? 28 : 38), 1, '#9fb4d8');
    if (it.i === homeIdx) drawText(ctx, 'HOME', it.x + it.w - 8, it.y + 10, 1, '#ffd94d', 'right');
    if (it.i === awayIdx) drawText(ctx, 'AWAY', it.x + it.w - 8, it.y + 10, 1, '#ffd94d', 'right');
  });
  if (mouse.clicked) {
    mouse.clicked = false;
    const hit = items.find((it) => it.hover);
    if (hit) {
      if (pickStage === 0) { homeIdx = hit.i; pickStage = 1; }
      else if (hit.i !== homeIdx) { awayIdx = hit.i; screen = 'stadium'; }
    }
  }
  drawText(ctx, pickStage === 0 ? 'CLICK YOUR HOME TEAM' : 'CLICK THE AWAY TEAM', W / 2, H - 14, 1, '#ffd94d', 'center');
}

let pickStage = 0;

function drawStadiumPick(W, H) {
  const { small } = drawMenu(W, H);
  const headY = small ? 258 : 380;
  drawText(ctx, 'PICK A STADIUM - 12 GROUNDS - 6 UNDER LIGHTS', W / 2, headY, 2, '#ffffff', 'center');
  const cellW = 250, cellH = small ? 52 : 74, gapX = 12, gapY = small ? 8 : 14;
  const g = pickGrid(W, H, cellW, cellH, gapX, gapY);
  const y0 = headY + 36;
  const items = [];
  STADIUMS.forEach((s, i) => {
    const col = i % g.cols, row = Math.floor(i / g.cols);
    const x = g.x0 + col * (cellW + gapX), y = y0 + row * (cellH + gapY);
    const isHover = mouse.x >= x && mouse.x <= x + cellW && mouse.y >= y && mouse.y <= y + cellH;
    items.push({ s, i, x, y, w: cellW, h: cellH, hover: isHover });
  });
  items.forEach((it) => {
    ctx.fillStyle = it.hover ? '#1d3a5f' : 'rgba(8,16,30,0.85)';
    ctx.fillRect(it.x, it.y, it.w, it.h);
    ctx.fillStyle = it.s.night ? '#ffd94d' : '#37d67a';
    ctx.fillRect(it.x, it.y, 10, it.h);
    drawText(ctx, it.s.name.toUpperCase(), it.x + 22, it.y + 8, small ? 1 : 2, '#ffffff');
    drawText(ctx, `${it.s.city.toUpperCase()} - ${it.s.capacity.toLocaleString('en-US')} SEATS${it.s.night ? ' - NIGHT' : ''}`, it.x + 22, it.y + (small ? 28 : 38), 1, '#9fb4d8');
  });
  if (mouse.clicked) {
    mouse.clicked = false;
    const hit = items.find((it) => it.hover);
    if (hit) {
      stadiumIdx = hit.i;
      match = createMatch({ homeIdx, awayIdx, stadiumIdx, modeId: MODES[modeIdx].id, seed: (Date.now() % 2147483647) || 7 });
      screen = 'play';
    }
  }
  drawText(ctx, 'CLICK A STADIUM TO KICK OFF', W / 2, H - 14, 1, '#ffd94d', 'center');
}

function startMatch(modeId) {
  modeIdx = MODES.findIndex((m) => m.id === modeId);
  pickStage = 0;
  screen = 'teams';
}

// ---------------------------------------------------------------- game loop
let last = performance.now();
let shootHeld = false;

function readInput() {
  const mx = (keys['arrowright'] || keys['d'] ? 1 : 0) - (keys['arrowleft'] || keys['a'] ? 1 : 0);
  const my = (keys['arrowdown'] || keys['s'] ? 1 : 0) - (keys['arrowup'] || keys['w'] ? 1 : 0);
  input.mx = mx; input.my = my;
  input.sprint = !!(keys['shift']);
  input.pass = !!keys['x'];
  input.tackle = !!keys['c'];
  input.switchPlayer = !!keys['q'] || !!keys['tab'];
  // Shoot: edge-triggered with a power hold (hold space to charge in shootouts).
  const space = !!keys[' '];
  if (match && match.phase === 'shootout' && match.shootout && match.shootout.state === 'aim') {
    input.shoot = space && !shootHeld ? true : false;
    // Power is driven inside stepShootout by holding; here we just edge-trigger.
    if (space && !shootHeld) { /* power starts at 0 and ramps while held */ }
  } else {
    input.shoot = space && !shootHeld;
  }
  shootHeld = space;
  input.click = null;
  if (mouse.clicked) {
    mouse.clicked = false;
    // Convert screen click to world coords using the follow camera.
    const W = canvas.width, H = canvas.height;
    const s = Math.min(W / 66, H / 30);
    const b = match ? match.ball : { x: PITCH_W / 2, y: PITCH_H / 2 };
    const vw = W / s, vh = H / s;
    const cx = Math.max(vw / 2 - 8, Math.min(PITCH_W - vw / 2 + 8, b.x));
    const cy = Math.max(vh / 2 - 6, Math.min(PITCH_H - vh / 2 + 6, b.y));
    const ox = W / 2 - cx * s, oy = H / 2 - cy * s;
    input.click = { x: (mouse.x - ox) / s, y: (mouse.y - oy) / s };
  }
  if (keys['x']) keys['x'] = false;
  if (keys['c']) keys['c'] = false;
  if (keys['q'] || keys['tab']) { keys['q'] = false; keys['tab'] = false; }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const W = canvas.width, H = canvas.height;
  if (screen === 'title') {
    if (keys['1']) { keys['1'] = false; startMatch('quick'); }
    if (keys['2']) { keys['2'] = false; startMatch('cup'); }
    if (keys['3']) { keys['3'] = false; startMatch('shootout'); }
    drawTitle(W, H);
  } else if (screen === 'help') {
    drawHelp(W, H);
  } else if (screen === 'teams') {
    drawTeamPick(W, H);
  } else if (screen === 'stadium') {
    drawStadiumPick(W, H);
  } else if (screen === 'play' && match) {
    readInput();
    const events = stepMatch(match, input, dt);
    for (const ev of events) playEvent(ev);
    // Follow camera on the ball.
    const view = { kind: 'follow', cx: match.ball.x, cy: match.ball.y };
    // During full-time / shootout the camera framing is handled by drawMatch.
    drawMatch(ctx, match, W, H, view);
    // Bottom hint bar.
    ctx.fillStyle = 'rgba(8,16,30,0.85)';
    ctx.fillRect(0, H - 26, W, 26);
    const hint = match.phase === 'shootout'
      ? 'ARROWS AIM - SPACE SHOOT - CLICK A SPOT TO PASS - R REMATCH - M MENU'
      : 'WASD MOVE - X PASS - SPACE SHOOT - SHIFT SPRINT - C TACKLE - Q SWITCH - R REMATCH - M MENU';
    drawText(ctx, hint, W / 2, H - 19, 1, '#cfe0ff', 'center');
    // Stamina bar for the controlled player.
    const ctrl = match.players.find((p) => p.controlled);
    if (ctrl && match.phase !== 'shootout') {
      ctx.fillStyle = 'rgba(8,16,30,0.85)';
      ctx.fillRect(10, H - 52, 190, 20);
      drawText(ctx, 'STAMINA', 16, H - 48, 1, '#ffffff');
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(76, H - 48, 110, 10);
      ctx.fillStyle = ctrl.stamina > 30 ? '#37d67a' : '#e04040';
      ctx.fillRect(76, H - 48, 110 * (ctrl.stamina / 100), 10);
    }
    if (keys['r']) {
      keys['r'] = false;
      match = createMatch({ homeIdx, awayIdx, stadiumIdx, modeId: match.mode.id, seed: (Date.now() % 2147483647) || 7 });
    }
    if (keys['m']) { keys['m'] = false; screen = 'title'; match = null; }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
