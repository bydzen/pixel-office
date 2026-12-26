// The room: where things are, the furniture and the light.
import { canvas, shade } from './sprites.js';

export const W = 480;
export const H = 270;
export const CORRIDOR = 107;
export const SCREEN = { x: 110, y: 6, w: 264, h: 80 };

const COLS = [50, 148, 244, 336, 428];
const ROWS = [132, 182, 232];
const spot = (col, row) => ({ x: COLS[col], top: ROWS[row], ax: COLS[col] + 36 });

export const DESKS = {
  'work/flexypack': spot(0, 0), 'work/breef-studio': spot(0, 1), 'work/ops': spot(0, 2),
  hub: spot(1, 0),
  'personal/sultan-kautsar': spot(2, 0), 'personal/freelance': spot(3, 0), 'personal/apps': spot(4, 0),
  'personal/tools': spot(2, 1), 'personal/system': spot(3, 1), 'personal/creative': spot(4, 1),
  'personal/career': spot(2, 2), 'personal/memory': spot(3, 2),
};
// Visitors come in from below, up the aisle between the lobby and the personal wing.
export const DOOR = { kind: 'door', x: 184, y: H + 30, ax: 184 };
// Where visitors stand: right of the desk, then left, then further down.
export const standing = (group, slot) => {
  const { x, top, ax } = DESKS[group];
  return { kind: 'guest', x: x + (slot % 2 ? -32 : 32), y: Math.min(top + 21 + Math.floor(slot / 2) * 7, H - 2), ax };
};
// Shared places. x, y is where the feet go, ax is the aisle that leads there.
export const SPOTS = {
  shelf: [66, 88, 77].map((x) => ({ x, y: CORRIDOR, ax: x })),
  rack: [446, 466, 456].map((x) => ({ x, y: CORRIDOR, ax: x })),
  lounge: [
    { x: 132, y: 206, ax: 184, sofa: true }, { x: 164, y: 206, ax: 184, sofa: true },
    { x: 136, y: 252, ax: 184 }, { x: 148, y: 206, ax: 184, sofa: true }, { x: 160, y: 252, ax: 184 },
  ],
};

const rects = (g) => (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
// Lit block: bright top edge, shaded right and bottom.
const block = (r) => (x, y, w, h, color) => {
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
  const wood = ['#6a5064', '#644b5f', '#70566a', '#5f475b'];
  for (let y = 96, row = 0; y < H; y += 8, row++) {
    let x = -Math.floor(noise(row) * 40);
    for (let i = 0; x < W; i++) {
      const w = 70 + Math.floor(noise(row * 9 + i) * 60);
      const c = wood[Math.floor(noise(row * 31 + i * 7) * 4)];
      r(x, y, w, 8, c);
      r(x, y, w, 1, shade(c, 1.1)); r(x, y + 7, w, 1, shade(c, 0.8)); r(x + w - 1, y, 1, 7, shade(c, 0.84));
      r(x + 6 + Math.floor(noise(i + row) * 20), y + 3, 24, 1, shade(c, 0.92)); r(x + 40, y + 2, 14, 1, shade(c, 1.05));
      if (noise(row * 3 + i) > 0.6) r(x + 14, y + 5, 12, 1, shade(c, 0.92));
      x += w;
    }
  }
}

function rug(r, x, y, w, h, base, trim) {
  for (let i = x + 1; i < x + w; i += 3) { r(i, y - 2, 1, 2, shade(trim, 1.2)); r(i, y + h, 1, 2, shade(trim, 0.8)); }
  r(x, y, w, h, trim); r(x, y, w, 1, shade(trim, 1.2)); r(x, y + h - 1, w, 1, shade(trim, 0.7));
  r(x + 3, y + 3, w - 6, h - 6, shade(base, 0.8)); r(x + 4, y + 4, w - 8, h - 8, base);
  r(x + 7, y + 7, w - 14, 1, trim); r(x + 7, y + h - 8, w - 14, 1, trim); r(x + 7, y + 7, 1, h - 14, trim); r(x + w - 8, y + 7, 1, h - 14, trim);
  // woven diamonds
  for (let py = y + 9; py < y + h - 9; py++) for (let px = x + 9; px < x + w - 9; px++) {
    const d = Math.abs(((px - x) % 24) - 12) + Math.abs(((py - y) % 24) - 12);
    if (d === 11 || d === 3) r(px, py, 1, 1, shade(base, 1.13));
    else if ((px + py) % 2 && d < 3) r(px, py, 1, 1, shade(trim, 0.95));
    else if ((px + py * 3) % 7 === 0) r(px, py, 1, 1, shade(base, 0.94));
  }
}

function skyline(r, x, w) {
  r(x - 3, 11, w + 6, 54, '#8a6248'); r(x - 3, 11, w + 6, 1, '#b98a64'); r(x - 1, 13, w + 2, 50, '#3a2830');
  for (let y = 14; y < 62; y++) for (let i = 0; i < w; i++) {
    const t = (y - 14) / 48 * 3 + bayer(i, y) - 0.5;
    r(x + i, y, 1, 1, ['#0e1540', '#1c2560', '#3a357c', '#6a4a8c'][Math.max(0, Math.min(3, Math.round(t)))]);
  }
  for (const [step, tall, color, seed] of [[7, 26, '#262a5c', 3], [9, 18, '#0d1130', 8]]) {
    for (let i = 0; i * step < w; i++) {
      const h = 8 + Math.floor(noise(i + seed + x) * tall);
      const bw = Math.min(step - 1, w - i * step);
      r(x + i * step, 62 - h, bw, h, color);
      if (seed === 8) for (let y = 64 - h; y < 60; y += 3) for (let c = 1; c < bw - 1; c += 3) if (noise(y * 7 + c + i * 13) > 0.5) r(x + i * step + c, y, 1, 1, '#ffd98a');
    }
  }
}

function windowFrame(r, x, w) {
  const mid = x + Math.floor(w / 2);
  r(mid, 14, 1, 48, '#8a6248'); r(x, 36, w, 1, '#8a6248');
  for (let i = 0; i < 9; i++) { r(x + 4 + i, 22 - i, 1, 2, 'rgba(255,255,255,.10)'); r(x + 7 + i, 24 - i, 1, 3, 'rgba(255,255,255,.07)'); }
  // curtains
  for (const [cx, flip] of [[x - 5, 0], [x + w - 2, 1]]) for (let i = 0; i < 7; i++) r(cx + i, 12, 1, 46 + ((i + flip) % 3), ['#8c4a62', '#a85a74', '#74394f'][i % 3]);
  r(x - 7, 9, w + 14, 2, '#c99468'); r(x - 8, 8, 2, 4, '#e8b888'); r(x + w + 6, 8, 2, 4, '#e8b888');
  block(r)(x - 5, 64, w + 10, 4, '#a87a58');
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
  b(x - 5, y, 11, 3, '#d08058'); b(x - 4, y + 3, 9, 6, '#b8683f');
}

// Soft shadow on the floor
function shadow(r, cx, cy, half) {
  for (let y = -2; y <= 2; y++) {
    const w = Math.round(half * Math.sqrt(1 - (y * y) / 7));
    r(Math.round(cx) - w, Math.round(cy) + y, w * 2, 1, 'rgba(20,10,34,.32)');
  }
}

export function drawShadow(g, x, y) { shadow(rects(g), x, y - 1, 8); }

export const background = () => {
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const r = rects(g);
  const b = block(r);

  // wall: wallpaper, panelling and skirting board
  for (let y = 0; y < 72; y++) for (let x = 0; x < W; x += 1) {
    const lit = y / 72 + bayer(x, y) * 0.5 > 0.62;
    r(x, y, 1, 1, x % 16 < 8 ? (lit ? '#4a5390' : '#424a84') : (lit ? '#454d88' : '#3d457c'));
  }
  for (let y = 6; y < 70; y += 12) for (let x = 4; x < W; x += 16) { r(x, y, 1, 3, '#5a64a4'); r(x - 1, y + 1, 3, 1, '#5a64a4'); }
  r(0, 72, W, 24, '#5c4660'); r(0, 72, W, 2, '#8a6a80'); r(0, 74, W, 1, '#3e2e48');
  for (let x = 2; x < W; x += 24) { r(x, 77, 20, 12, '#4c3a54'); r(x + 1, 78, 19, 11, '#6a5270'); r(x + 1, 88, 19, 1, '#7c627f'); }
  r(0, 91, W, 5, '#3e2e48'); r(0, 91, W, 1, '#7c627f');

  floor(r);
  for (let y = 96; y < 104; y++) for (let x = 0; x < W; x++) if (bayer(x, y) > (y - 96) / 8) r(x, y, 1, 1, 'rgba(20,10,34,.35)');

  rug(r, 4, 116, 96, 148, '#3f6896', '#7fb0d8');
  rug(r, 204, 116, 272, 148, '#94596a', '#dca080');
  rug(r, 108, 178, 88, 74, '#6a58a4', '#b8a0e0');

  for (const [x, w] of WINDOWS) skyline(r, x, w);
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y < 27 && (x - 3) ** 2 + (y + 2) ** 2 > 18) r(396 + x, 24 + y, 1, 1, '#fff3c4');
  for (const [x, w] of WINDOWS) windowFrame(r, x, w);

  // radiator under the left window
  b(10, 75, 34, 17, '#c8c4d0'); for (let x = 13; x < 42; x += 4) r(x, 77, 1, 13, '#8e8a9c');
  // cabinet under the right window
  b(386, 74, 42, 20, '#8a5a40'); b(388, 77, 18, 14, '#a06c4c'); b(408, 77, 18, 14, '#a06c4c'); r(403, 83, 1, 3, '#f0c878'); r(410, 83, 1, 3, '#f0c878');
  b(414, 69, 8, 5, '#d0506a'); r(416, 68, 4, 1, '#f4ead4');

  // bookshelf
  shadow(r, 77, 98, 25);
  b(53, 30, 48, 68, '#7c4c38'); r(55, 32, 44, 64, '#2e1c26');
  const books = ['#c9604e', '#e8b04e', '#5aa47e', '#5a80cc', '#a870ba', '#e4dcc8', '#d8789a'];
  for (let s = 0; s < 4; s++) {
    const base = 46 + s * 16;
    let x = 57;
    for (let i = 0; x < 95; i++) {
      const w = 2 + Math.floor(noise(i + s * 17) * 3);
      const h = 7 + Math.floor(noise(i * 3 + s) * 5);
      if (noise(i * 7 + s * 5) > 0.16) {
        const color = books[Math.floor(noise(i * 5 + s * 11) * 7)];
        r(x, base - h, w, h, color); r(x, base - h, 1, h, shade(color, 1.25)); r(x, base - h + 2, w, 1, shade(color, 0.7));
      }
      x += w;
    }
    r(55, base, 44, 2, '#99624a'); r(55, base + 2, 44, 1, '#1e121a');
  }
  b(82, 57, 7, 5, '#f0c878'); fern(r, 62, 29); b(58, 25, 8, 5, '#d08058'); b(86, 23, 9, 7, '#7fb0d8'); r(88, 25, 5, 3, '#e8f4ff');

  // server rack
  shadow(r, 456, 98, 20);
  b(437, 24, 38, 74, '#3a4066'); r(440, 27, 32, 67, '#161a30');
  for (let i = 0; i < 8; i++) { b(441, 29 + i * 8, 30, 7, '#333a5e'); for (let v = 0; v < 6; v++) r(457 + v * 2, 31 + i * 8, 1, 3, '#161a30'); }
  b(442, 14, 28, 9, '#d8dce8'); r(444, 19, 24, 1, '#9aa0b8'); r(444, 21, 24, 1, '#9aa0b8');

  // clock face, the hands are drawn live
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
    const d = x * x + y * y;
    if (d < 68) r(77 + x, 12 + y, 1, 1, d > 44 ? '#8a5a40' : '#f8f0dc');
  }
  for (const [x, y] of [[0, -5], [5, 0], [0, 5], [-5, 0]]) r(77 + x, 12 + y, 1, 1, '#8a5a40');

  // chat screen
  const s = SCREEN;
  r(s.x + 40, 0, 4, 6, '#23263e'); r(s.x + s.w - 44, 0, 4, 6, '#23263e');
  r(s.x - 3, s.y + s.h + 4, s.w + 8, 3, 'rgba(20,10,34,.4)');
  b(s.x - 5, s.y - 5, s.w + 10, s.h + 10, '#2c3050'); r(s.x - 2, s.y - 2, s.w + 4, s.h + 4, '#0a0d20');

  // entrance
  shadow(r, 184, 266, 26);
  r(166, 254, 36, 16, '#7a4a3a'); r(168, 256, 32, 14, '#c8905a'); r(170, 258, 28, 12, '#a06a42');
  for (let x = 172; x < 197; x += 3) for (let y = 259; y < H; y += 3) r(x + (y % 2), y, 1, 1, '#c8905a');
  pot(r, 156, 258, 1); pot(r, 211, 258, 1);

  // corner to relax: arcade cabinet and a beanbag
  shadow(r, 452, 260, 14); b(441, 220, 22, 40, '#5a3a8a'); b(439, 216, 26, 8, '#e0507a');
  for (let i = 0; i < 5; i++) r(443 + i * 4, 219, 2, 2, '#ffe08a');
  r(444, 226, 16, 12, '#0c1024'); b(441, 240, 22, 5, '#7a52b4'); r(445, 238, 1, 4, '#d8dce8'); r(444, 237, 3, 2, '#ff6a6a'); r(453, 241, 2, 2, '#ffd45e'); r(457, 241, 2, 2, '#6ad8a0');
  b(446, 249, 12, 7, '#3e2866'); r(451, 251, 2, 2, '#ffd45e');
  shadow(r, 414, 258, 17);
  for (let y = 0; y < 17; y++) { const w = Math.round(16 * Math.sqrt(1 - ((y - 10) / 11) ** 2)); r(414 - w, 242 + y, w * 2, 1, y < 4 ? '#e0a05a' : y < 11 ? '#c8803e' : '#a0602e'); }
  pot(r, 385, 246, 1.4);
  return c;
};

const ITEMS = {
  hub: (r, b) => { b(0, 0, 7, 4, '#d0405a'); r(-1, -1, 9, 2, '#f06a7a'); r(2, 2, 3, 1, '#ffd0d0'); },
  'work/flexypack': (r, b) => { b(0, -2, 9, 7, '#d09a60'); r(4, -2, 2, 7, '#f0d098'); r(1, 2, 2, 1, '#7a5030'); },
  'work/breef-studio': (r, b) => { b(0, 0, 5, 5, '#f4f4f8'); r(5, 1, 2, 1, '#f4f4f8'); r(6, 2, 1, 1, '#f4f4f8'); r(5, 3, 2, 1, '#f4f4f8'); r(1, 0, 3, 1, '#7a4a30'); },
  'work/ops': (r, b) => { b(0, -1, 9, 6, '#4a5280'); r(1, 1, 2, 1, '#7fe07a'); r(1, 3, 2, 1, '#ffd45e'); r(5, 1, 3, 1, '#23263e'); r(5, 3, 3, 1, '#23263e'); },
  'personal/apps': (r, b) => { b(1, -2, 5, 8, '#3a4066'); r(2, -1, 3, 5, '#8ad8ff'); },
  'personal/tools': (r, b) => { b(0, 1, 9, 4, '#c04a40'); r(3, -1, 3, 1, '#d8dce8'); r(3, 0, 1, 1, '#d8dce8'); r(5, 0, 1, 1, '#d8dce8'); r(4, 2, 2, 1, '#ffd45e'); },
  'personal/creative': (r) => { r(0, 0, 9, 5, '#e0b880'); r(1, -1, 7, 1, '#f0d0a0'); r(1, 0, 2, 2, '#e04a5a'); r(4, 0, 2, 1, '#4a8ae0'); r(6, 2, 2, 1, '#ffd45e'); r(2, 3, 2, 1, '#50b060'); },
  'personal/career': (r) => { r(0, 1, 8, 4, '#d8d4e0'); r(1, 0, 8, 4, '#ffffff'); r(2, 1, 5, 1, '#8a90a8'); r(2, 2, 4, 1, '#8a90a8'); },
  'personal/memory': (r, b) => { b(0, 2, 10, 3, '#5a80cc'); b(1, -1, 8, 3, '#c9604e'); b(0, -4, 8, 3, '#5aa47e'); },
  plant: (r, b) => { r(0, -3, 2, 4, '#56a86a'); r(3, -5, 2, 6, '#7cc87a'); r(5, -3, 2, 4, '#3f8a5a'); b(0, 1, 7, 4, '#d08058'); },
};

export function drawChair(g, group, color) {
  const { x, top } = DESKS[group];
  const b = block((dx, dy, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, top + dy, w, h); });
  b(-8, -11, 16, 13, shade(color, 0.55)); b(-6, -9, 12, 9, shade(color, 0.7));
}

export function drawDesk(g, group, color, on, beat) {
  const { x, top } = DESKS[group];
  const r = (dx, dy, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, top + dy, w, h); };
  const b = block(r);
  r(-24, 17, 49, 3, 'rgba(20,10,34,.38)');
  r(-24, 0, 48, 9, '#c08a5c'); r(-24, 0, 48, 1, '#e8b888'); r(-24, 8, 48, 1, '#dca878');
  r(-20, 3, 14, 1, '#b07c50'); r(4, 6, 16, 1, '#b07c50'); r(-10, 6, 9, 1, '#b07c50');
  r(-24, 9, 48, 10, '#84543e'); r(-24, 9, 48, 1, '#5c382e'); r(-24, 18, 48, 1, '#4a2c2a');
  r(-8, 11, 16, 7, '#724634'); r(-8, 11, 16, 1, '#5c382e');
  for (const dx of [-22, 10]) { b(dx, 11, 12, 6, '#9c6a4c'); r(dx + 4, 13, 4, 1, '#f0c878'); }
  r(-1, 13, 3, 3, color); r(-1, 13, 3, 1, shade(color, 1.3));

  r(-6, 3, 13, 4, '#3a4066'); r(-5, 3, 11, 1, '#aab4dc'); r(-5, 5, 11, 1, '#8890b8');
  // monitor, seen from behind
  r(-17, 1, 4, 4, '#3a4066'); r(-20, 4, 10, 2, '#4e5688');
  b(-23, -11, 16, 13, '#4e5688'); r(-22, -10, 14, 10, '#3a4066'); r(-16, -6, 3, 3, on ? shade(color, 1.2) : '#5a6290');
  if (on) { r(-7, -10, 1, 11, shade(color, 1.3)); r(-22, -12, 15, 1, shade(color, beat % 5 ? 1.2 : 1)); }
  // lamp
  r(15, 5, 7, 2, '#3a4066'); r(18, -5, 1, 10, '#8890b8'); r(15, -8, 6, 2, shade(color, 1.1)); r(13, -6, 9, 3, color); r(14, -3, 7, 1, on ? '#fff6c0' : '#6a6e90');
  const item = ITEMS[group] ?? ITEMS.plant;
  const move = (f) => (dx, dy, w, h, c) => f(8 + dx, 3 + dy, w, h, c);
  item(move(r), move(b));
}

export function drawLounge(g) {
  const r = rects(g);
  const b = block(r);
  r(112, 206, 72, 3, 'rgba(20,10,34,.38)');
  b(118, 181, 60, 18, '#3f8f8a'); for (const x of [120, 140, 160]) b(x, 183, 18, 13, '#4aa49c');
  b(118, 196, 60, 8, '#5ab8ae'); r(138, 197, 1, 6, '#3a807c'); r(158, 197, 1, 6, '#3a807c');
  b(118, 203, 60, 4, '#357874');
  b(112, 188, 8, 19, '#4aa49c'); b(176, 188, 8, 19, '#4aa49c');
  b(121, 187, 9, 9, '#f0b45e'); r(123, 190, 5, 1, '#fbe0a0'); b(166, 187, 9, 9, '#d8708a'); r(168, 190, 5, 1, '#ffc0d0');
}

export function drawCounter(g) {
  const r = rects(g);
  const b = block(r);
  r(121, 241, 54, 3, 'rgba(20,10,34,.38)');
  b(122, 225, 52, 7, '#e8e0d8'); b(123, 232, 50, 10, '#7a5a8a'); for (const x of [125, 141, 157]) { b(x, 234, 14, 7, '#8f6ca2'); r(x + 5, 236, 4, 1, '#f0c878'); }
  b(141, 211, 16, 16, '#4e5688'); r(142, 212, 14, 4, '#d0405a'); r(143, 213, 5, 1, '#ff9aa8'); r(143, 218, 12, 6, '#1a1e36'); b(147, 220, 4, 4, '#f4f4f8'); r(153, 213, 1, 1, '#7fe07a');
  b(161, 222, 4, 4, '#f4f4f8'); b(167, 222, 4, 4, '#ffb0b8'); b(126, 218, 9, 8, '#a8d8e8'); r(127, 217, 7, 1, '#d08058'); r(128, 221, 5, 4, '#c8905a');
}

// Small things that move: server lights, clock, stars, steam, the arcade and the cat.
export function drawLive(g, beat) {
  const r = rects(g);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    const on = noise(i * 7 + j * 3 + Math.floor(beat / (2 + j))) > 0.35;
    r(443 + j * 3, 31 + i * 8, 2, 2, on ? ['#7fe07a', '#7fe07a', i % 3 ? '#5ac8ff' : '#ffb347'][j] : '#23304a');
  }
  for (const [x, w] of WINDOWS) for (let i = 0; i < 12; i++) {
    const sx = x + 5 + Math.floor(noise(i + x) * (w - 10));
    r(sx, 16 + Math.floor(noise(i * 5 + x) * 16), 1, 1, noise(i + Math.floor(beat / 6)) > 0.25 ? '#e8ecff' : '#5a68b0');
  }
  const now = new Date();
  const hand = (turn, len, color) => { for (let d = 0; d <= len; d++) r(77 + Math.round(Math.sin(turn * Math.PI * 2) * d), 12 - Math.round(Math.cos(turn * Math.PI * 2) * d), 1, 1, color); };
  hand((now.getHours() % 12 + now.getMinutes() / 60) / 12, 3, '#3a2830');
  hand(now.getMinutes() / 60, 5, '#c0394b');
  // arcade game
  r(444, 226, 16, 12, '#141a48'); r(446 + Math.abs((beat % 20) - 10), 235, 4, 1, '#5ac8ff'); r(446 + Math.abs(((beat * 2) % 22) - 11), 228 + Math.abs((beat % 12) - 6), 1, 1, '#ffffff');
  for (let i = 0; i < 4; i++) r(446 + i * 3, 227, 2, 1, ['#ff6a8a', '#ffd45e', '#6ad8a0', '#a88aff'][i]);
  // cat asleep on the beanbag
  const up = Math.floor(beat / 8) % 2;
  r(407, 242 - up, 13, 6 + up, '#e8955a'); r(408, 241 - up, 11, 1, '#ffc08a'); r(404, 243, 6, 5, '#e8955a'); r(404, 241, 2, 2, '#e8955a'); r(408, 241, 2, 2, '#e8955a');
  r(405, 245, 1, 1, '#5a3020'); r(408, 245, 1, 1, '#5a3020'); r(406, 246, 2, 1, '#e88a9c');
  for (const x of [411, 414, 417]) r(x, 242 - up, 1, 3, '#b8683f');
  const tail = Math.floor(beat / 5) % 4 === 0 ? 1 : 0;
  r(419, 246, 3, 2, '#e8955a'); r(421, 243 - tail, 2, 4 + tail, '#e8955a');
}

export function drawSteam(g, x, y, beat) {
  g.fillStyle = 'rgba(240,240,255,.55)';
  for (let i = 0; i < 3; i++) g.fillRect(x + ((Math.floor(beat / 2) + i) % 2), y - i * 2 - (beat % 2), 1, 2);
}

// Light with a dithered edge, made once for each size and color.
const stamps = new Map();
function stamp(radius, color, squash) {
  const key = `${radius}${color}${squash}`;
  if (stamps.has(key)) return stamps.get(key);
  const h = Math.round(radius * squash);
  const c = canvas(radius * 2, h * 2);
  const s = c.getContext('2d');
  const levels = 6;
  for (let y = 0; y < h * 2; y++) for (let x = 0; x < radius * 2; x++) {
    const d = Math.hypot((x - radius + 0.5) / radius, (y - h + 0.5) / h);
    const v = Math.floor(Math.max(0, 1 - d) * 1.5 * levels + bayer(x, y)) / levels;
    if (v > 0) { s.globalAlpha = Math.min(1, v); s.fillStyle = color; s.fillRect(x, y, 1, 1); }
  }
  stamps.set(key, c);
  return c;
}

const dark = canvas(W, H);
const d = dark.getContext('2d');
let moon;
// lights: { x, y, radius, color, glow, squash }. Everything else stays in the dark.
export function drawNight(g, lights) {
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, W, H);
  d.fillStyle = 'rgba(16,14,58,.5)';
  d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  const place = (ctx, { x, y, radius, color = '#ffd9a0', squash = 0.8 }, alpha) => {
    const s = stamp(radius, color, squash);
    ctx.globalAlpha = alpha;
    ctx.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2));
  };
  for (const light of lights) place(d, light, 0.95);
  d.globalAlpha = 1;
  d.fillStyle = '#000';
  d.fillRect(SCREEN.x - 5, 0, SCREEN.w + 10, SCREEN.y + SCREEN.h + 5);
  g.drawImage(dark, 0, 0);

  g.globalCompositeOperation = 'lighter';
  for (const light of lights) place(g, light, light.glow ?? 0.12);
  g.globalAlpha = 1;
  if (!moon) {
    // moonlight falling through the windows
    moon = canvas(W, H);
    const r = rects(moon.getContext('2d'));
    for (const [x, w] of WINDOWS) for (let y = 97; y < 176; y++) for (let i = 0; i < w; i++) {
      const px = x + i + Math.floor((y - 97) * (x < 200 ? 0.45 : -0.45));
      if (Math.abs(i - w / 2) > 1 && Math.abs(y - 134) > 1 && bayer(px, y) > (y - 97) / 90) r(px, y, 1, 1, 'rgba(120,150,255,.13)');
    }
  }
  g.drawImage(moon, 0, 0);
  g.globalCompositeOperation = 'source-over';
}
