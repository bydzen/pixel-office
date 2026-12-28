// The room: where things are, the furniture and the light.
import { canvas, shade } from './sprites.js';

export const W = 480;
export const H = 270;
export const CORRIDOR = 116; // low enough to keep heads below the chat screen, which covers the room
export const SCREEN = { x: 110, y: 6, w: 264, h: 80 };

const COLS = [50, 148, 244, 336, 428];
const ROWS = [132, 182, 232];
const spot = (col, row) => ({ x: COLS[col], top: ROWS[row], ax: COLS[col] + 36 });

export const DESKS = {
  data: spot(0, 0), frontend: spot(0, 1), devops: spot(0, 2),
  hub: spot(1, 0),
  backend: spot(2, 0), researcher: spot(3, 0), mobile: spot(4, 0),
  qa: spot(2, 1), security: spot(3, 1), designer: spot(4, 1),
  writer: spot(2, 2), librarian: spot(3, 2),
};
// Visitors come in from below, up the aisle between the lobby and the personal wing.
export const DOOR = { kind: 'door', x: 184, y: H + 30, ax: 184 };
// Where visitors stand: right of the desk, then left, then further down.
export const standing = (group, slot) => {
  const { x, top, ax } = DESKS[group];
  return { kind: 'guest', x: x + (slot % 2 ? -32 : 32), y: Math.min(top + 21 + Math.floor(slot / 2) * 7, H - 2), ax };
};
// What people do when they are not working. The page and the terminal version share this.
export const ACTIVITIES = {
  coffee: { text: 'Having a coffee', arms: 'mug' },
  book: { text: 'Reading a book', arms: 'book' },
  phone: { text: 'Scrolling on the phone', arms: 'phone' },
  stretch: { text: 'Stretching', arms: 'stretch' },
  window: { text: 'Enjoying the view' },
  shelf: { text: 'Picking a book' },
  water: { text: 'Getting some water', arms: 'mug' },
  cat: { text: 'Petting the cat' },
  plant: { text: 'Watering the plants', arms: 'can' },
};
// With a session that has nothing to do, at the desk. The others are for people without one.
export const AT_DESK = ['coffee', 'book', 'phone', 'stretch'];
// Nobody holds a stretch for long.
export const armsOf = (activity, beat) => (activity === 'stretch' && beat % 24 > 9 ? 'down' : ACTIVITIES[activity]?.arms);

// Shared places to rest. x, y is where the feet go, ax is the aisle that leads there, and
// via is the height at which to cross from the aisle when the straight way is blocked.
// does lists what people do there, see ACTIVITIES. People in one area talk.
const sofa = (x) => ({ x, y: 206, ax: 184, sofa: true, area: 'sofa', does: ['phone', 'coffee', 'book'] });
export const SPOTS = [
  sofa(132), sofa(148), sofa(164),
  { x: 136, y: 252, ax: 184, area: 'counter', does: ['coffee'] }, { x: 160, y: 252, ax: 184, area: 'counter', does: ['coffee'] },
  { x: 18, y: 107, ax: 86, dir: 'back', area: 'window', does: ['window'] }, { x: 36, y: 107, ax: 86, dir: 'back', area: 'window', does: ['window'] },
  { x: 400, y: 107, ax: 372, via: CORRIDOR, dir: 'back', does: ['window'] },
  { x: 77, y: 107, ax: 86, dir: 'back', does: ['shelf'] },
  { x: 374, y: 262, ax: 372, does: ['water'] },
  { x: 416, y: 245, ax: 372, via: 216, sit: true, does: ['cat'] },
  { x: 197, y: 264, ax: 184, dir: 'right', does: ['plant'] },
];

export const rects = (g) => (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
// Lit block: bright top edge, shaded right and bottom.
export const block = (r) => (x, y, w, h, color) => {
  r(x, y, w, h, color);
  r(x, y, w, 1, shade(color, 1.22));
  r(x + w - 1, y + 1, 1, h - 1, shade(color, 0.84));
  r(x, y + h - 1, w, 1, shade(color, 0.7));
};
const noise = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

const WINDOWS = [[8, 38], [384, 46]];

function floor(r) {
  const wood = ['#c9b397', '#c4ad90', '#cdb89d', '#c0a98c'];
  for (let y = 96, row = 0; y < H; y += 8, row++) {
    let x = -Math.floor(noise(row) * 40);
    for (let i = 0; x < W; i++) {
      const w = 70 + Math.floor(noise(row * 9 + i) * 60);
      const c = wood[Math.floor(noise(row * 31 + i * 7) * 4)];
      r(x, y, w, 8, c);
      r(x, y + 7, w, 1, shade(c, 0.92)); r(x + w - 1, y, 1, 7, shade(c, 0.93));
      r(x + 6 + Math.floor(noise(i + row) * 20), y + 3, 24, 1, shade(c, 0.97));
      x += w;
    }
  }
}

// Carpet tiles with a thin edge
function carpet(r, x, y, w, h, base) {
  r(x, y, w, h, shade(base, 0.82)); r(x + 1, y + 1, w - 2, h - 2, base);
  for (let py = y + 1; py < y + h - 1; py++) for (let px = x + 1; px < x + w - 1; px++) {
    const tile = (Math.floor((px - x) / 16) + Math.floor((py - y) / 16)) % 2;
    if (tile ? (px + py * 2) % 4 === 0 : (px * 2 + py) % 4 === 0) r(px, py, 1, 1, shade(base, tile ? 0.95 : 1.05));
  }
}

function skyline(r, x, w, night) {
  const sky = night ? ['#141c40', '#1f2a5a', '#33427a', '#52639a'] : ['#7fb4e4', '#9cc8ee', '#bcdcf5', '#dceefa'];
  r(x - 2, 11, w + 4, 54, '#59627a');
  for (let y = 13; y < 63; y++) for (let i = 0; i < w; i++) {
    const t = (y - 13) / 50 * 3 + bayer(i, y) - 0.5;
    r(x + i, y, 1, 1, sky[Math.max(0, Math.min(3, Math.round(t)))]);
  }
  if (!night) for (const [cx, cy, cw] of [[5, 21, 12], [w - 17, 28, 11]]) { r(x + cx, cy, cw, 3, '#f6fbff'); r(x + cx + 3, cy - 2, cw - 6, 2, '#f6fbff'); }
  const layers = night ? [[7, 26, '#2a3560', 3], [9, 18, '#161e40', 8]] : [[7, 26, '#a3bfd8', 3], [9, 18, '#7f9dbc', 8]];
  for (const [step, tall, color, seed] of layers) {
    for (let i = 0; i * step < w; i++) {
      const h = 8 + Math.floor(noise(i + seed + x) * tall);
      const bw = Math.min(step - 1, w - i * step);
      r(x + i * step, 63 - h, bw, h, color);
      if (seed === 8) for (let y = 65 - h; y < 61; y += 3) for (let c = 1; c < bw - 1; c += 3) if (noise(y * 7 + c + i * 13) > 0.5) r(x + i * step + c, y, 1, 1, night ? '#ffdf9a' : '#c4d9ea');
    }
  }
}

function windowFrame(r, x, w) {
  r(x + Math.floor(w / 2), 13, 1, 50, '#59627a');
  // blind, rolled up
  block(r)(x - 3, 9, w + 6, 6, '#f4f6fa'); r(x - 2, 12, w + 4, 1, '#cfd5e0');
  block(r)(x - 4, 64, w + 8, 3, '#ffffff');
}

function fern(r, x, y, size = 1) {
  const leaf = ['#3f8a5a', '#56a86a', '#7cc87a'];
  for (let i = 0; i < 9 * size; i++) {
    const a = noise(i + x) * Math.PI;
    const len = 5 + noise(i * 3 + x) * 6 * size;
    for (let d = 0; d < len; d++) r(Math.round(x + Math.cos(a) * d), Math.round(y - Math.sin(a) * d * 1.3 + (d * d) / 30), 2, 1, leaf[i % 3]);
  }
}

function pot(r, x, y, size) {
  const b = block(r);
  shadow(r, x, y + 9, 8);
  fern(r, x, y, size);
  b(x - 5, y, 11, 3, '#ffffff'); b(x - 4, y + 3, 9, 6, '#dfe3ea');
}

// Soft shadow on the floor
function shadow(r, cx, cy, half) {
  for (let y = -2; y <= 2; y++) {
    const w = Math.round(half * Math.sqrt(1 - (y * y) / 7));
    r(Math.round(cx) - w, Math.round(cy) + y, w * 2, 1, 'rgba(40,44,70,.22)');
  }
}

export function drawShadow(g, x, y) { shadow(rects(g), x, y - 1, 8); }

export const background = (night) => {
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const r = rects(g);
  const b = block(r);

  // wall and skirting board
  r(0, 0, W, 96, '#dde2ea');
  for (let y = 0; y < 90; y++) for (let x = 0; x < W; x++) if (bayer(x, y) > 0.35 + y / 90) r(x, y, 1, 1, '#d3d9e3');
  // slatted panel behind the screen
  r(98, 0, 288, 90, '#8d7460');
  for (let x = 98; x < 386; x += 4) { r(x, 0, 3, 90, '#b3977c'); r(x, 0, 1, 90, '#c4a98e'); }
  r(0, 90, W, 6, '#f4f6fa'); r(0, 90, W, 1, '#b9c1cf'); r(0, 95, W, 1, '#9aa3b4');

  floor(r);
  for (let y = 96; y < 101; y++) for (let x = 0; x < W; x++) if (bayer(x, y) > (y - 95) / 6) r(x, y, 1, 1, 'rgba(40,44,70,.16)');

  carpet(r, 4, 114, 98, 152, '#8fa3bb');
  carpet(r, 204, 114, 272, 152, '#a3a9b5');
  carpet(r, 108, 176, 90, 76, '#8fb0a8');

  for (const [x, w] of WINDOWS) { skyline(r, x, w, night); windowFrame(r, x, w); }

  // radiator under the left window, cabinet under the right one
  b(8, 75, 38, 14, '#f4f6fa'); for (let x = 11; x < 44; x += 4) r(x, 77, 1, 10, '#c3cad6');
  b(386, 74, 44, 20, '#f4f6fa'); r(407, 76, 1, 16, '#c3cad6'); r(403, 82, 2, 1, '#7b8598'); r(410, 82, 2, 1, '#7b8598');
  fern(r, 420, 70, 0.8); b(416, 69, 8, 5, '#59627a');

  // bookshelf with binders and books
  shadow(r, 77, 97, 25);
  b(53, 30, 48, 67, '#f4f6fa'); r(55, 32, 44, 63, '#c3cad6');
  const books = ['#3f6fb0', '#59627a', '#4f9a8c', '#e6a23c', '#ffffff', '#8a97ad', '#c65b52'];
  for (let s = 0; s < 4; s++) {
    const base = 46 + s * 16;
    let x = 57;
    for (let i = 0; x < 95; i++) {
      const w = 3 + Math.floor(noise(i + s * 17) * 2);
      const h = 9 + Math.floor(noise(i * 3 + s) * 3);
      if (noise(i * 7 + s * 5) > 0.2) {
        const color = books[Math.floor(noise(i * 5 + s * 11) * 7)];
        r(x, base - h, w, h, color); r(x + w - 1, base - h, 1, h, shade(color, 0.82)); r(x + 1, base - h + 2, 1, 2, shade(color, 0.7));
      }
      x += w;
    }
    r(55, base, 44, 2, '#f4f6fa'); r(55, base + 2, 44, 1, '#a7b0c0');
  }
  fern(r, 90, 26, 0.8); b(86, 25, 8, 5, '#59627a');

  // server rack
  shadow(r, 456, 97, 20);
  b(437, 24, 38, 73, '#4a5266'); r(440, 27, 32, 66, '#1d2333');
  for (let i = 0; i < 8; i++) { b(441, 29 + i * 8, 30, 7, '#394156'); for (let v = 0; v < 6; v++) r(457 + v * 2, 31 + i * 8, 1, 3, '#1d2333'); }

  // clock face, the hands are drawn live
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
    const d = x * x + y * y;
    if (d < 68) r(67 + x, 14 + y, 1, 1, d > 48 ? '#4a5266' : '#ffffff');
  }
  for (const [x, y] of [[0, -5], [5, 0], [0, 5], [-5, 0]]) r(67 + x, 14 + y, 1, 1, '#9aa3b4');

  // chat screen
  const s = SCREEN;
  r(s.x - 3, s.y + s.h + 3, s.w + 6, 3, 'rgba(40,30,30,.35)');
  b(s.x - 3, s.y - 3, s.w + 6, s.h + 6, '#2a3042');

  // entrance mat
  r(164, 257, 40, 13, '#4a5266'); r(166, 259, 36, 11, '#5c657b');
  for (let x = 167; x < 201; x += 3) for (let y = 260; y < H; y += 3) r(x + (y % 2), y, 1, 1, '#747e95');
  pot(r, 154, 259, 1); pot(r, 214, 259, 1);

  // printer on its cabinet, water cooler and the cat's cushion
  shadow(r, 452, 261, 18);
  b(436, 242, 32, 19, '#f4f6fa'); r(451, 244, 1, 15, '#c3cad6'); r(447, 250, 2, 1, '#7b8598'); r(454, 250, 2, 1, '#7b8598');
  b(439, 229, 26, 13, '#59627a'); b(441, 225, 22, 5, '#e6eaf1'); r(443, 234, 18, 3, '#2a3042'); r(445, 235, 14, 4, '#ffffff'); r(460, 231, 2, 1, '#6fd08c');
  shadow(r, 390, 260, 9);
  b(384, 238, 13, 22, '#f4f6fa'); b(385, 224, 11, 14, '#a9d6f0'); r(387, 227, 2, 8, '#d8effb'); r(387, 243, 2, 2, '#4a90d9'); r(392, 243, 2, 2, '#d9605a'); r(386, 248, 9, 1, '#9aa3b4');
  shadow(r, 416, 258, 15);
  b(402, 248, 28, 10, '#6f8fae'); r(404, 247, 24, 1, '#86a5c2');
  return c;
};

export const ITEMS = {
  hub: (r, b) => { b(0, 0, 7, 4, '#d0405a'); r(-1, -1, 9, 2, '#f06a7a'); r(2, 2, 3, 1, '#ffd0d0'); },
  data: (r, b) => { b(0, -2, 9, 7, '#d09a60'); r(4, -2, 2, 7, '#f0d098'); r(1, 2, 2, 1, '#7a5030'); },
  frontend: (r, b) => { b(0, 0, 5, 5, '#43a6a0'); r(5, 1, 2, 1, '#43a6a0'); r(6, 2, 1, 1, '#43a6a0'); r(5, 3, 2, 1, '#43a6a0'); r(1, 0, 3, 1, '#7a4a30'); },
  devops: (r, b) => { b(0, -1, 9, 6, '#4a5280'); r(1, 1, 2, 1, '#7fe07a'); r(1, 3, 2, 1, '#ffd45e'); r(5, 1, 3, 1, '#23263e'); r(5, 3, 3, 1, '#23263e'); },
  mobile: (r, b) => { b(1, -2, 5, 8, '#3a4066'); r(2, -1, 3, 5, '#8ad8ff'); },
  qa: (r, b) => { b(0, 1, 9, 4, '#c04a40'); r(3, -1, 3, 1, '#d8dce8'); r(3, 0, 1, 1, '#d8dce8'); r(5, 0, 1, 1, '#d8dce8'); r(4, 2, 2, 1, '#ffd45e'); },
  designer: (r) => { r(0, 0, 9, 5, '#e0b880'); r(1, -1, 7, 1, '#f0d0a0'); r(1, 0, 2, 2, '#e04a5a'); r(4, 0, 2, 1, '#4a8ae0'); r(6, 2, 2, 1, '#ffd45e'); r(2, 3, 2, 1, '#50b060'); },
  writer: (r) => { r(0, 1, 9, 4, '#59627a'); r(1, 0, 7, 4, '#ffffff'); r(2, 1, 5, 1, '#8a90a8'); r(2, 2, 4, 1, '#8a90a8'); },
  librarian: (r, b) => { b(0, 2, 10, 3, '#5a80cc'); b(1, -1, 8, 3, '#c9604e'); b(0, -4, 8, 3, '#5aa47e'); },
  plant: (r, b) => { r(0, -3, 2, 4, '#56a86a'); r(3, -5, 2, 6, '#7cc87a'); r(5, -3, 2, 4, '#3f8a5a'); b(0, 1, 7, 4, '#59627a'); },
};

export function drawChair(g, group, color) {
  const { x, top } = DESKS[group];
  const b = block((dx, dy, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, top + dy, w, h); });
  b(-8, -11, 16, 13, '#3c4458'); b(-6, -9, 12, 9, shade(color, 0.6));
}

export function drawDesk(g, group, color, on, beat) {
  const { x, top } = DESKS[group];
  const r = (dx, dy, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, top + dy, w, h); };
  const b = block(r);
  r(-24, 17, 49, 3, 'rgba(40,44,70,.24)');
  r(-24, 0, 48, 9, '#eef1f5'); r(-24, 0, 48, 1, '#ffffff'); r(-24, 8, 48, 2, '#c3cad6');
  // front panel, drawers and legs
  r(-22, 10, 44, 7, '#a9b2c1'); r(-22, 10, 44, 1, '#8a94a6'); r(-22, 16, 44, 1, '#8a94a6');
  b(9, 10, 13, 8, '#dfe4ec'); r(9, 13, 13, 1, '#a9b2c1'); r(14, 11, 3, 1, '#7b8598'); r(14, 15, 3, 1, '#7b8598');
  r(-23, 10, 2, 9, '#59627a'); r(22, 10, 1, 9, '#59627a');
  r(-19, 12, 10, 2, color);

  r(-6, 3, 13, 4, '#59627a'); r(-5, 3, 11, 1, '#c3cad6'); r(-5, 5, 11, 1, '#aab3c3');
  // monitor, seen from behind
  r(-17, 1, 4, 4, '#7b8598'); r(-20, 4, 10, 2, '#9aa3b4');
  b(-23, -10, 16, 12, '#3c4458'); r(-16, -5, 2, 2, on ? shade(color, 1.2) : '#59627a');
  if (on) { r(-7, -9, 1, 10, '#d5ecff'); r(-22, -11, 15, 1, beat % 5 ? '#d5ecff' : '#b4d8f5'); }
  const item = ITEMS[group] ?? ITEMS.plant;
  const move = (f) => (dx, dy, w, h, c) => f(12 + dx, 3 + dy, w, h, c);
  item(move(r), move(b));
}

// Forearms and hands on top of the desk, so it is clear who is working.
// keys: 0 or 1 while typing (the hands take turns), null while resting.
export function drawHands(g, group, look, color, keys) {
  const { x, top } = DESKS[group];
  const r = (dx, dy, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, top + dy, w, h); };
  const sleeve = shade(color, 0.78);
  const edge = shade(color, 0.45);
  for (const [side, up] of [[-1, keys === 1], [1, keys === 0]]) {
    const y = up ? 1 : 2;
    const out = side < 0 ? -7 : 4;
    const hand = keys === null ? (side < 0 ? -4 : 1) : side < 0 ? -5 : 2;
    r(out, -2, 3, y + 2, sleeve); r(side < 0 ? out - 1 : out + 3, -2, 1, y + 2, edge);
    r(hand, y, 3, 3, look.skin); r(hand, y + 2, 3, 1, shade(look.skin, 0.75));
  }
}

export function drawLounge(g) {
  const r = rects(g);
  const b = block(r);
  r(112, 206, 72, 3, 'rgba(40,44,70,.24)');
  b(118, 183, 60, 16, '#55627c'); for (const x of [120, 140, 160]) b(x, 185, 18, 11, '#647390');
  b(118, 196, 60, 8, '#7484a3'); r(138, 197, 1, 6, '#55627c'); r(158, 197, 1, 6, '#55627c');
  b(118, 203, 60, 4, '#4a556c');
  b(112, 189, 8, 18, '#647390'); b(176, 189, 8, 18, '#647390');
  b(121, 188, 9, 8, '#e6a23c'); b(166, 188, 9, 8, '#dfe4ec');
}

export function drawCounter(g) {
  const r = rects(g);
  const b = block(r);
  r(121, 241, 54, 3, 'rgba(40,44,70,.24)');
  b(122, 225, 52, 6, '#ffffff'); b(123, 231, 50, 11, '#b3977c'); for (const x of [139, 156]) r(x, 232, 1, 9, '#8d7460'); for (const x of [129, 146, 163]) r(x, 233, 4, 1, '#59627a');
  b(141, 211, 16, 15, '#59627a'); r(142, 212, 14, 3, '#3c4458'); r(143, 217, 12, 7, '#2a3042'); b(147, 220, 4, 4, '#ffffff'); r(153, 213, 1, 1, '#6fd08c');
  b(161, 221, 4, 4, '#ffffff'); b(167, 221, 4, 4, '#a9c4e0'); b(127, 218, 7, 7, '#5a9a6a'); r(128, 216, 5, 2, '#7cc08a');
}

// Small things that move: server lights, clock and the cat.
export function drawLive(g, beat) {
  const r = rects(g);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    const on = noise(i * 7 + j * 3 + Math.floor(beat / (4 + j))) > 0.35;
    r(443 + j * 3, 31 + i * 8, 2, 2, on ? ['#6fd08c', '#6fd08c', '#5ab0f0'][j] : '#2a3348');
  }
  const now = new Date();
  const hand = (turn, len, color) => { for (let d = 0; d <= len; d++) r(67 + Math.round(Math.sin(turn * Math.PI * 2) * d), 14 - Math.round(Math.cos(turn * Math.PI * 2) * d), 1, 1, color); };
  hand((now.getHours() % 12 + now.getMinutes() / 60) / 12, 3, '#2a3042');
  hand(now.getMinutes() / 60, 5, '#c65b52');
  // cat asleep on its cushion
  const up = Math.floor(beat / 8) % 2;
  r(409, 244 - up, 13, 6 + up, '#e8955a'); r(410, 243 - up, 11, 1, '#ffc08a'); r(406, 245, 6, 5, '#e8955a'); r(406, 243, 2, 2, '#e8955a'); r(410, 243, 2, 2, '#e8955a');
  r(407, 247, 1, 1, '#5a3020'); r(410, 247, 1, 1, '#5a3020'); r(408, 248, 2, 1, '#e88a9c');
  for (const x of [413, 416, 419]) r(x, 244 - up, 1, 3, '#b8683f');
  const tail = Math.floor(beat / 5) % 4 === 0 ? 1 : 0;
  r(421, 248, 3, 2, '#e8955a'); r(423, 245 - tail, 2, 4 + tail, '#e8955a');
}

export function drawSteam(g, x, y, beat) {
  g.fillStyle = 'rgba(240,240,255,.55)';
  for (let i = 0; i < 3; i++) g.fillRect(x + ((Math.floor(beat / 2) + i) % 2), y - i * 2 - (beat % 2), 1, 2);
}

// Evening light: a cool tint over the room, except on the chat screen.
export function drawEvening(g) {
  g.fillStyle = 'rgba(30,38,90,.24)';
  g.fillRect(0, 0, W, H);
}
