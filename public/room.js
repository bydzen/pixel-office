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

export const background = () => {
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

  // wall
  r(0, 0, W, 96, '#39406e');
  for (let x = 0; x < W; x += 24) r(x, 0, 1, 90, '#343a65');
  r(0, 90, W, 6, '#232848'); r(0, 90, W, 1, '#525b94');

  // floor
  r(0, 96, W, H - 96, '#4b4a68');
  for (let y = 96; y < H; y += 10) {
    r(0, y, W, 1, '#434260');
    for (let x = (y / 2) % 40; x < W; x += 40) r(x, y, 1, 10, '#434260');
  }
  const rug = (x, y, w, h, a, b) => { r(x, y, w, h, b); r(x + 2, y + 2, w - 4, h - 4, a); };
  rug(4, 114, 96, 152, '#35557c', '#4a75a4');
  rug(204, 114, 272, 152, '#6f4a56', '#96636a');
  rug(108, 176, 86, 88, '#5a4a86', '#7c69b0');

  // entrance
  r(166, 254, 36, 16, '#2c2f4e'); r(168, 256, 32, 14, '#c79a5a'); r(170, 258, 28, 12, '#a87a44');
  for (let x = 172; x < 196; x += 4) r(x, 262, 2, 5, '#c79a5a');
  r(160, 250, 6, 20, '#5a4038'); r(202, 250, 6, 20, '#5a4038'); r(160, 250, 6, 2, '#8a6450'); r(202, 250, 6, 2, '#8a6450');

  // windows with a night skyline
  for (const [x, w] of [[8, 38], [384, 46]]) {
    r(x - 2, 12, w + 4, 52, '#1d2140'); r(x, 14, w, 48, '#10183c'); r(x, 40, w, 22, '#18234f');
    for (let i = 0; i < 9; i++) r(x + (i * 17) % w, 16 + (i * 11) % 22, 1, 1, '#cfd8ff');
    for (let i = 0; i * 9 < w; i++) {
      const h = 10 + (i * 13) % 17;
      const bw = Math.min(8, w - i * 9);
      r(x + i * 9, 62 - h, bw, h, '#0a0f28');
      for (let y = 64 - h; y < 60; y += 4) if ((i + y) % 3 && bw > 4) r(x + i * 9 + 2, y, 2, 1, '#ffd98a');
    }
    r(x + w / 2, 14, 1, 48, '#1d2140'); r(x - 3, 64, w + 6, 3, '#525b94');
  }
  r(401, 19, 5, 7, '#fff3c4'); r(400, 20, 7, 5, '#fff3c4'); r(403, 19, 4, 4, '#10183c');

  // bookshelf
  r(54, 30, 46, 68, '#4a2f28');
  const books = ['#c0594b', '#e0a84a', '#5a9a7a', '#5a7ac0', '#a06ab0', '#d8d0c0'];
  for (let s = 0; s < 4; s++) {
    r(56, 33 + s * 16, 42, 13, '#2a1a1c');
    for (let i = 0; i < 13; i++) {
      const h = 7 + (i * 5 + s * 3) % 5;
      if ((i + s * 4) % 9) r(57 + i * 3, 46 + s * 16 - h, 3, h, books[(i * 3 + s) % 6]);
    }
  }

  // server rack
  r(438, 26, 36, 72, '#1a1d30'); r(440, 28, 32, 66, '#282d48');
  for (let i = 0; i < 8; i++) { r(442, 30 + i * 8, 28, 6, '#141728'); r(456, 32 + i * 8, 12, 1, '#39406a'); }

  // chat screen frame
  const s = SCREEN;
  r(s.x - 4, s.y - 4, s.w + 8, s.h + 8, '#171a30'); r(s.x - 2, s.y - 2, s.w + 4, s.h + 4, '#0c1024');
  return c;
};

const ITEMS = {
  hub: (r) => { r(0, 3, 7, 3, '#c0394b'); r(1, 1, 5, 2, '#e05a6a'); },
  'work/flexypack': (r) => { r(0, 0, 8, 6, '#c9935a'); r(3, 0, 2, 6, '#e8c890'); },
  'work/breef-studio': (r) => { r(0, 1, 4, 5, '#f4f4f8'); r(4, 2, 2, 3, '#f4f4f8'); },
  'work/ops': (r) => { r(0, 0, 7, 6, '#20243c'); r(1, 1, 2, 1, '#7fe07a'); r(1, 3, 2, 1, '#7fe07a'); },
  'personal/tools': (r) => { r(0, 4, 8, 2, '#a8b0c4'); r(6, 2, 3, 4, '#a8b0c4'); },
  'personal/creative': (r) => { r(0, 1, 8, 5, '#d8b080'); r(1, 2, 2, 1, '#e04a5a'); r(4, 2, 2, 1, '#4a8ae0'); r(3, 4, 2, 1, '#50b060'); },
  'personal/career': (r) => { r(0, 2, 7, 4, '#f4f4f8'); r(1, 3, 5, 1, '#8a90a8'); },
  'personal/memory': (r) => { r(0, 4, 8, 2, '#5a7ac0'); r(1, 2, 7, 2, '#c0594b'); r(0, 0, 7, 2, '#5a9a7a'); },
  plant: (r) => { r(1, 3, 4, 3, '#c9704a'); r(0, 0, 2, 3, '#5ab06a'); r(2, -2, 2, 5, '#6ac87a'); r(4, 0, 2, 3, '#5ab06a'); },
};

export function drawDesk(g, group, color, on) {
  const { x, top } = DESKS[group];
  const r = (dx, dy, w, h, c) => { g.fillStyle = c; g.fillRect(x + dx, top + dy, w, h); };
  r(-23, 0, 46, 9, '#a8744e'); r(-23, 0, 46, 1, '#c99468');
  r(-23, 9, 46, 9, '#6e4636'); r(-23, 9, 46, 1, '#54342c'); r(-23, 17, 46, 1, '#3c2424');
  r(-20, 12, 8, 4, color); r(12, 12, 8, 4, '#7e5442');
  // monitor, seen from behind
  r(-21, -9, 14, 11, '#20243c'); r(-20, -8, 12, 9, '#343a5c'); r(-15, 2, 3, 3, '#20243c'); r(-18, 4, 9, 1, '#20243c');
  r(-15, -4, 2, 2, on ? color : '#4a5078');
  // lamp
  r(17, 5, 5, 1, '#20243c'); r(19, -4, 1, 9, '#20243c'); r(14, -7, 7, 3, shade(color, 0.85)); r(15, -4, 5, 1, on ? '#fff3b0' : '#565a78');
  (ITEMS[group] ?? ITEMS.plant)((dx, dy, w, h, c) => r(6 + dx, 1 + dy, w, h, c));
}

export function drawLounge(g) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r(118, 184, 60, 14, '#3f7a78'); r(118, 184, 60, 2, '#5aa09c');
  r(114, 190, 6, 16, '#4c908c'); r(176, 190, 6, 16, '#4c908c');
  r(120, 197, 56, 7, '#5aa09c'); r(120, 204, 56, 4, '#2c5654'); r(138, 198, 1, 6, '#3f7a78'); r(157, 198, 1, 6, '#3f7a78');
}

export function drawCounter(g) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r(124, 226, 48, 5, '#d8d0c8'); r(124, 231, 48, 10, '#6a5a78'); r(124, 240, 48, 1, '#4a3c58');
  r(141, 214, 14, 13, '#2a2c40'); r(142, 215, 12, 3, '#c0394b'); r(145, 221, 6, 4, '#8a5a3a');
  r(160, 223, 3, 3, '#f4f4f8'); r(165, 223, 3, 3, '#f4f4f8');
}

function disc(g, cx, cy, radius) {
  for (let y = -radius; y <= radius; y++) {
    const w = Math.floor(Math.sqrt(radius * radius - y * y));
    g.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2, 1);
  }
}

const dark = canvas(W, H);
// lights: [x, y, radius]. Everything else stays in the dark.
export function drawNight(g, lights) {
  const d = dark.getContext('2d');
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, W, H);
  d.fillStyle = 'rgba(10,12,44,.56)';
  d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  for (const [x, y, radius] of lights) {
    for (const part of [1, 0.8, 0.6]) { d.fillStyle = 'rgba(0,0,0,.42)'; disc(d, x, y, Math.round(radius * part)); }
  }
  d.fillStyle = '#000';
  d.fillRect(SCREEN.x - 4, 0, SCREEN.w + 8, SCREEN.y + SCREEN.h + 4);
  g.drawImage(dark, 0, 0);
}
