// Characters, drawn from rectangles into small cached canvases.
export const LOOKS = {
  hub: { skin: '#e9b48a', hair: '#3b2a24', style: 'short', extra: 'tie' },
  data: { skin: '#c98a5e', hair: '#241c1c', style: 'short', extra: 'cap' },
  frontend: { skin: '#f0c4a0', hair: '#7a3f22', style: 'long', extra: 'headphones' },
  devops: { skin: '#b5764a', hair: '#1f1a1a', style: 'short', extra: 'hardhat' },
  backend: { skin: '#dca377', hair: '#1d1a22', style: 'spiky', extra: 'glasses' },
  researcher: { skin: '#f3cba8', hair: '#c9853c', style: 'long' },
  mobile: { skin: '#a86a42', hair: '#17151c', style: 'spiky' },
  qa: { skin: '#e3ab80', hair: '#8a4b2a', style: 'short', extra: 'goggles' },
  security: { skin: '#d79b6e', hair: '#5a3a22', style: 'short', extra: 'beard' },
  designer: { skin: '#f0c4a0', hair: '#4a2a4a', style: 'long', extra: 'beret' },
  writer: { skin: '#c98a5e', hair: '#b8bcc8', style: 'short', extra: 'tie' },
  librarian: { skin: '#e9b48a', hair: '#6b4a8a', style: 'bun', extra: 'glasses' },
};
const HAIR = ['#2a2024', '#7a4a2a', '#c9a050', '#8a3a2a', '#40405a'];
const SKIN = ['#f0c4a0', '#dca377', '#b5764a', '#8f5a38'];

export function visitorLook(id) {
  let n = 0;
  for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return { skin: SKIN[n % 4], hair: HAIR[n % 5], style: ['short', 'long', 'spiky'][n % 3] };
}

// Multiplies a color: below 1 is darker, above 1 is lighter.
export function shade(color, by) {
  const rgb = color[0] === '#'
    ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    : color.match(/\d+/g).map(Number);
  return `rgb(${rgb.map((v) => Math.min(255, Math.round(v * by))).join()})`;
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const EYE = '#1c1a2c';
const PANTS = '#434b7a';
const SHOE = '#23253c';

// r is a flat rectangle, b is one with light from above and shade on the right and bottom.
function drawFront(r, b, look, shirt, pose) {
  const { dir, step = 0, arms = 'down', blink, sit } = pose;
  const { skin, hair, style, extra } = look;
  const back = dir === 'back';
  const dark = shade(shirt, 0.78);
  const o = sit ? 2 : step === 2 || step === 4 ? -1 : 0;

  if (sit) {
    b(3, 18, 4, 3, shade(PANTS, 1.15)); b(9, 18, 4, 3, shade(PANTS, 1.15));
    r(4, 21, 3, 2, PANTS); r(9, 21, 3, 2, PANTS); r(4, 22, 3, 2, SHOE); r(9, 22, 3, 2, SHOE);
  } else {
    for (const [x, up] of [[4, step === 1 ? 2 : 0], [9, step === 3 ? 2 : 0]]) {
      b(x, 18, 3, 4 - up, PANTS); r(x, 22 - up, 3, 2, SHOE); r(x, 22 - up, 3, 1, shade(SHOE, 1.5));
    }
  }

  b(4, 12 + o, 8, sit ? 6 : 8, shirt);
  if (!sit) r(4, 18 + o, 8, 1, shade(shirt, 0.6));
  if (!back) {
    r(6, 12 + o, 4, 1, shade(skin, 0.8));
    if (extra === 'tie') { r(6, 12 + o, 4, 2, '#f4f4f8'); r(7, 13 + o, 2, 4, '#c0394b'); r(7, 13 + o, 1, 4, '#e05a6a'); }
  }

  const y = o;
  const arm = (x, top, h) => { b(x, top + o, 2, h, dark); r(x, top + h + o, 2, 2, skin); };
  const swing = step === 1 ? 1 : step === 3 ? -1 : 0;
  if (['down', 'up', 'mug'].includes(arms)) arm(2, 12, 4 + swing);
  if (arms === 'down') arm(12, 12, 4 - swing);
  if (arms === 'stretch') { for (const [a, h] of [[1, 0], [12, 14]]) { r(a, 11, 3, 3, dark); b(h, 5, 2, 8, dark); r(h, 3, 2, 2, skin); } }
  if (arms === 'up') { r(12, 11, 3, 3, dark); b(14, 5, 2, 8, dark); r(14, 3, 2, 2, skin); }

  // head
  b(3, 3 + y, 10, 9, skin);
  if (back) {
    b(3, 1 + y, 10, 10, hair); r(5, 2 + y, 4, 1, shade(hair, 1.6));
  } else {
    b(3, 1 + y, 10, 4, hair); r(5, 2 + y, 4, 1, shade(hair, 1.6));
    r(3, 5 + y, 1, 3, hair); r(12, 5 + y, 1, 3, shade(hair, 0.8)); r(4, 5 + y, 8, 1, shade(skin, 0.82));
    r(5, 5 + y, 2, 1, hair); r(10, 5 + y, 1, 1, hair);
    for (const x of [5, 9]) {
      if (blink) r(x, 8 + y, 2, 1, shade(skin, 0.5));
      else { r(x, 7 + y, 2, 2, EYE); r(x, 7 + y, 1, 1, '#ffffff'); }
    }
    r(4, 9 + y, 1, 1, '#e88a7c'); r(11, 9 + y, 1, 1, '#e88a7c');
    r(7, 10 + y, 2, 1, shade(skin, 0.6));
    if (extra === 'glasses') { r(4, 6 + y, 8, 1, '#e8eefc'); r(4, 7 + y, 1, 2, '#e8eefc'); r(11, 7 + y, 1, 2, '#e8eefc'); r(7, 7 + y, 2, 1, '#e8eefc'); }
    if (extra === 'beard') { b(3, 9 + y, 10, 3, hair); r(7, 10 + y, 2, 1, shade(skin, 0.7)); }
  }
  r(3, 1 + y, 1, 1, null); r(12, 1 + y, 1, 1, null); r(3, 11 + y, 1, 1, null); r(12, 11 + y, 1, 1, null);

  if (style === 'long') { b(2, 3 + y, 2, 11, hair); b(12, 3 + y, 2, 11, hair); }
  if (style === 'spiky') for (const x of [4, 7, 10]) { r(x, y, 2, 1, hair); r(x, y - 1, 1, 1, hair); }
  if (style === 'bun') { b(6, -2 + y, 4, 3, hair); r(7, -2 + y, 1, 1, shade(hair, 1.6)); }
  if (extra === 'cap') { b(3, y, 10, 3, shirt); r(7, y - 1, 2, 1, dark); if (!back) { r(2, 3 + y, 12, 1, dark); r(7, 1 + y, 2, 1, '#ffffff'); } }
  if (extra === 'hardhat') { b(3, y, 10, 3, '#ffd23e'); r(2, 3 + y, 12, 1, '#c9921c'); r(7, y - 1, 2, 4, '#fff0a0'); }
  if (extra === 'beret') { b(3, y, 11, 3, '#d04a5a'); r(8, y - 1, 2, 1, '#a03444'); }
  if (extra === 'goggles') { r(3, 3 + y, 10, 1, '#4a3a2a'); if (!back) for (const x of [4, 9]) { r(x, 2 + y, 3, 3, '#5ab8d0'); r(x, 2 + y, 2, 1, '#d8f8ff'); } }
  if (extra === 'headphones') { r(4, y, 8, 1, '#e8e8f0'); b(1, 5 + y, 2, 4, '#e8e8f0'); b(13, 5 + y, 2, 4, '#e8e8f0'); }

  // things held in front
  if (arms === 'mug') { b(12, 12 + o, 2, 3, dark); r(10, 14 + o, 3, 2, skin); b(7, 12 + o, 3, 4, '#f4f4f8'); r(7, 12 + o, 3, 1, '#7a4a30'); }
  if (arms === 'book') { arm(2, 12, 2); arm(12, 12, 2); b(3, 12, 10, 5, '#c0594b'); r(4, 12, 8, 4, '#f4ead4'); r(8, 12, 1, 5, '#a89878'); r(5, 13, 2, 1, '#a89878'); r(9, 14, 2, 1, '#a89878'); }
  if (arms === 'paper') { arm(2, 12, 2); arm(12, 12, 2); b(5, 12, 6, 6, '#f8f8fc'); r(6, 13, 4, 1, '#8a90a8'); r(6, 15, 3, 1, '#8a90a8'); }
  if (arms === 'phone') { arm(2, 12, 4); b(12, 12 + o, 2, 4, dark); r(9, 14 + o, 4, 2, skin); b(8, 11 + o, 3, 5, '#2a3042'); r(8, 12 + o, 2, 3, '#8ad8ff'); }
  if (arms === 'laptop') { arm(2, 12, 3); arm(12, 12, 3); b(4, 12, 8, 5, '#6a74a0'); r(7, 14, 2, 1, '#d8e4ff'); r(3, 17, 10, 1, '#9aa4cc'); }
  // the hands are drawn on top of the desk, see drawHands in room.js
  if (arms === 'desk') { b(2, 12, 2, 7, dark); b(12, 12, 2, 7, dark); }
  if (arms === 'chin') { b(2, 12, 2, 7, dark); b(11, 13, 3, 4, dark); r(9, 11, 3, 3, skin); r(9, 13, 3, 1, shade(skin, 0.75)); }
}

// Drawn facing right. The left side is the same picture mirrored.
function drawSide(r, b, look, shirt, pose) {
  const { step = 0, arms = 'down', blink } = pose;
  const { skin, hair, style, extra } = look;
  const dark = shade(shirt, 0.78);
  const o = step === 2 || step === 4 ? -1 : 0;

  const far = shade(PANTS, 0.7);
  const leg = (x, color) => { r(x, 18, 3, 4, color); r(x, 22, 4, 2, SHOE); };
  if (step === 1) { leg(3, far); leg(9, PANTS); } else if (step === 3) { leg(9, far); leg(3, PANTS); } else { leg(6, far); leg(5, PANTS); }

  b(5, 12 + o, 6, 8, shirt); r(5, 18 + o, 6, 1, shade(shirt, 0.6));
  if (extra === 'tie') r(10, 13 + o, 1, 4, '#c0394b');
  if (arms === 'paper') { b(7, 13 + o, 5, 2, dark); r(11, 13 + o, 2, 2, skin); b(12, 10 + o, 4, 6, '#f8f8fc'); r(13, 12 + o, 2, 1, '#8a90a8'); } else if (arms === 'can') { b(7, 13 + o, 5, 2, dark); r(11, 13 + o, 2, 2, skin); b(12, 13 + o, 4, 4, '#4a90d9'); r(16, 13 + o, 1, 1, '#4a90d9'); r(17, 14 + o, 1, 2, '#a9d6f0'); } else {
    const x = step === 1 ? 5 : step === 3 ? 9 : 7;
    b(x, 13 + o, 2, 4, dark); r(x, 17 + o, 2, 2, skin);
  }

  const y = o;
  b(3, 3 + y, 10, 9, skin); r(13, 8 + y, 1, 1, skin);
  b(3, 1 + y, 10, 4, hair); b(3, 3 + y, 4, 7, hair); r(5, 2 + y, 4, 1, shade(hair, 1.6)); r(7, 5 + y, 1, 2, hair);
  if (blink) r(10, 8 + y, 2, 1, shade(skin, 0.5)); else { r(10, 7 + y, 2, 2, EYE); r(10, 7 + y, 1, 1, '#ffffff'); }
  r(8, 9 + y, 2, 1, '#e88a7c'); r(11, 10 + y, 1, 1, shade(skin, 0.6));
  if (extra === 'glasses') { r(7, 6 + y, 6, 1, '#e8eefc'); r(9, 7 + y, 1, 2, '#e8eefc'); }
  if (extra === 'beard') b(7, 9 + y, 6, 3, hair);
  r(3, 1 + y, 1, 1, null); r(12, 1 + y, 1, 1, null); r(3, 11 + y, 1, 1, null); r(12, 11 + y, 1, 1, null);

  if (style === 'long') b(2, 3 + y, 4, 11, hair);
  if (style === 'spiky') for (const x of [3, 6, 9]) { r(x, y, 2, 1, hair); r(x, y - 1, 1, 1, hair); }
  if (style === 'bun') b(0, 2 + y, 4, 4, hair);
  if (extra === 'cap') { b(3, y, 10, 3, shirt); r(9, 3 + y, 6, 1, dark); }
  if (extra === 'hardhat') { b(3, y, 10, 3, '#ffd23e'); r(2, 3 + y, 13, 1, '#c9921c'); r(6, y - 1, 4, 1, '#fff0a0'); }
  if (extra === 'beret') { b(2, y, 11, 3, '#d04a5a'); r(6, y - 1, 2, 1, '#a03444'); }
  if (extra === 'goggles') { r(3, 3 + y, 10, 1, '#4a3a2a'); r(10, 2 + y, 3, 3, '#5ab8d0'); r(10, 2 + y, 2, 1, '#d8f8ff'); }
  if (extra === 'headphones') { r(4, y, 7, 1, '#e8e8f0'); b(5, 5 + y, 3, 4, '#e8e8f0'); }
}

const cache = new Map();

// pose: { dir: front|back|left|right, step: 0-4, arms: down|desk|chin|up|mug|book|paper|laptop|phone,
//         or can from the side,
//         blink, sit }
export function sprite(look, shirt, pose) {
  const key = JSON.stringify([look, shirt, pose]);
  if (cache.has(key)) return cache.get(key);
  const c = canvas(20, 30);
  const g = c.getContext('2d', { willReadFrequently: true });
  const r = (x, y, w, h, color) => {
    if (!color) return g.clearRect(x + 2, y + 4, w, h);
    g.fillStyle = color;
    g.fillRect(x + 2, y + 4, w, h);
  };
  const b = (x, y, w, h, color) => {
    r(x, y, w, h, color);
    r(x, y, w, 1, shade(color, 1.18));
    r(x + w - 1, y, 1, h, shade(color, 0.82));
    if (h > 2) r(x, y + h - 1, w, 1, shade(color, 0.76));
  };
  const side = pose.dir === 'left' || pose.dir === 'right';
  (side ? drawSide : drawFront)(r, b, look, shirt, pose);

  // One pixel outline in a dark version of the color next to it.
  const { data } = g.getImageData(0, 0, c.width, c.height);
  const at = (x, y) => (y * c.width + x) * 4;
  const solid = (x, y) => x >= 0 && y >= 0 && x < c.width && y < c.height && data[at(x, y) + 3] > 0;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (solid(x, y)) continue;
      const near = [[x, y + 1], [x, y - 1], [x + 1, y], [x - 1, y]].find(([nx, ny]) => solid(nx, ny));
      if (!near) continue;
      const i = at(...near);
      g.fillStyle = `rgb(${[0, 1, 2].map((n) => Math.round(data[i + n] * 0.2 + [12, 11, 28][n])).join()})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  let out = c;
  if (pose.dir === 'left') {
    out = canvas(20, 30);
    const f = out.getContext('2d');
    f.translate(20, 0);
    f.scale(-1, 1);
    f.drawImage(c, 0, 0);
  }
  cache.set(key, out);
  return out;
}
