// Characters, drawn from rectangles into small cached canvases.
export const LOOKS = {
  hub: { skin: '#e9b48a', hair: '#3b2a24', style: 'short', extra: 'tie' },
  'work/flexypack': { skin: '#c98a5e', hair: '#241c1c', style: 'short', extra: 'cap' },
  'work/breef-studio': { skin: '#f0c4a0', hair: '#7a3f22', style: 'long', extra: 'headphones' },
  'work/ops': { skin: '#b5764a', hair: '#1f1a1a', style: 'short', extra: 'hardhat' },
  'personal/sultan-kautsar': { skin: '#dca377', hair: '#1d1a22', style: 'spiky', extra: 'glasses' },
  'personal/freelance': { skin: '#f3cba8', hair: '#c9853c', style: 'long' },
  'personal/apps': { skin: '#a86a42', hair: '#17151c', style: 'spiky' },
  'personal/tools': { skin: '#e3ab80', hair: '#8a4b2a', style: 'short', extra: 'goggles' },
  'personal/system': { skin: '#d79b6e', hair: '#5a3a22', style: 'short', extra: 'beard' },
  'personal/creative': { skin: '#f0c4a0', hair: '#4a2a4a', style: 'long', extra: 'beret' },
  'personal/career': { skin: '#c98a5e', hair: '#b8bcc8', style: 'short', extra: 'tie' },
  'personal/memory': { skin: '#e9b48a', hair: '#6b4a8a', style: 'bun', extra: 'glasses' },
};
const HAIR = ['#2a2024', '#7a4a2a', '#c9a050', '#8a3a2a', '#40405a'];
const SKIN = ['#f0c4a0', '#dca377', '#b5764a', '#8f5a38'];

export function visitorLook(id) {
  let n = 0;
  for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return { skin: SKIN[n % 4], hair: HAIR[n % 5], style: ['short', 'long', 'spiky'][n % 3] };
}

export function shade(hex, by) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * by)).join()})`;
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const cache = new Map();

// pose: { dir: front|back|left|right, step: 0-2, arms: down|type0|type1|up|mug|book|paper|laptop, asleep }
export function sprite(look, shirt, pose) {
  const key = JSON.stringify([look, shirt, pose]);
  if (cache.has(key)) return cache.get(key);
  const c = canvas(20, 30);
  const g = c.getContext('2d');
  const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x + 2, y + 4, w, h); };
  const { dir = 'front', step = 0, arms = 'down', asleep = false } = pose;
  const { skin, hair, style, extra } = look;
  const back = dir === 'back';
  const dark = shade(shirt, 0.72);

  // legs and shoes
  const [l, rt] = [[0, 0], [2, 0], [0, 2]][step];
  r(4, 19, 3, 4 - l, '#39406a'); r(4, 22 - l, 3, 2, '#1b1d30');
  r(9, 19, 3, 4 - rt, '#39406a'); r(9, 22 - rt, 3, 2, '#1b1d30');

  // body
  r(4, 12, 8, 8, shirt); r(4, 18, 8, 2, dark);
  if (!back && extra === 'tie') { r(6, 12, 4, 2, '#f4f4f8'); r(7, 13, 2, 5, '#c0394b'); }

  // arms
  const arm = (x, y, h) => { r(x, y, 2, h, dark); r(x, y + h, 2, 2, skin); };
  if (arms === 'down' || arms === 'up' || arms === 'mug') arm(2, 12, 5);
  if (arms === 'down') arm(12, 12, 5);
  if (arms === 'up') { r(12, 11, 3, 3, dark); r(14, 5, 2, 8, dark); r(14, 3, 2, 2, skin); }
  if (arms === 'mug') { r(12, 12, 2, 3, dark); r(10, 14, 3, 2, skin); r(8, 12, 3, 4, '#f4f4f8'); }
  if (arms === 'book') { arm(2, 12, 2); arm(12, 12, 2); r(4, 11, 8, 5, '#c0594b'); r(7, 11, 2, 5, '#f0e6d0'); }
  if (arms === 'paper') { arm(2, 12, 2); arm(12, 12, 2); r(5, 11, 6, 7, '#f4f4f8'); r(6, 13, 4, 1, '#8a90a8'); r(6, 15, 4, 1, '#8a90a8'); }
  if (arms === 'laptop') { arm(2, 12, 3); arm(12, 12, 3); r(4, 12, 8, 5, '#5a6288'); r(7, 14, 2, 1, '#c8d4ff'); r(3, 17, 10, 1, '#8a92b8'); }
  if (arms.startsWith('type')) {
    const up = arms === 'type0' ? 1 : 0;
    r(2, 12, 2, 3, dark); r(12, 12, 2, 3, dark);
    r(4, 15 - up, 3, 2, skin); r(9, 14 + up, 3, 2, skin);
  }

  // head, lower when asleep
  const y = asleep ? 4 : 0;
  r(3, 3 + y, 10, 9, skin);
  if (back) {
    r(3, 1 + y, 10, 9, hair);
  } else {
    r(3, 1 + y, 10, 4, hair); r(3, 5 + y, 1, 3, hair); r(12, 5 + y, 1, 3, hair);
    const look2 = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const eye = '#1c1a2c';
    if (asleep) { r(5, 8 + y, 2, 1, eye); r(9, 8 + y, 2, 1, eye); }
    else { r(5 + look2, 7 + y, 2, 2, eye); r(9 + look2, 7 + y, 2, 2, eye); }
    r(4, 9 + y, 1, 1, '#e08a7a'); r(11, 9 + y, 1, 1, '#e08a7a');
    if (extra === 'glasses' && !asleep) {
      g.strokeStyle = '#f4f4f8';
      r(4, 6 + y, 8, 1, '#dfe6f5'); r(7, 7 + y, 2, 1, '#dfe6f5');
    }
    if (extra === 'beard') { r(3, 9 + y, 10, 3, hair); r(6, 9 + y, 4, 1, skin); }
  }
  if (style === 'long') { r(2, 3 + y, 2, 10, hair); r(12, 3 + y, 2, 10, hair); }
  if (style === 'spiky') for (const x of [3, 6, 9, 12]) r(x, y, 1, 1, hair);
  if (style === 'bun') r(6, -2 + y, 4, 3, hair);
  if (extra === 'cap') { r(3, y, 10, 3, shirt); if (!back) r(2, 3 + y, 12, 1, dark); }
  if (extra === 'hardhat') { r(3, y, 10, 3, '#ffd23e'); r(2, 3 + y, 12, 1, '#d9a820'); r(7, -1 + y, 2, 3, '#fff0a0'); }
  if (extra === 'beret') { r(3, y, 11, 3, '#d04a5a'); r(8, -1 + y, 2, 1, '#d04a5a'); }
  if (extra === 'goggles') { r(3, 3 + y, 10, 1, '#4a3a2a'); if (!back) { r(4, 2 + y, 3, 3, '#7fe0f0'); r(9, 2 + y, 3, 3, '#7fe0f0'); } }
  if (extra === 'headphones') { r(3, y, 10, 1, '#e8e8f0'); r(1, 5 + y, 2, 4, '#e8e8f0'); r(13, 5 + y, 2, 4, '#e8e8f0'); }

  // one pixel outline
  const img = g.getImageData(0, 0, c.width, c.height);
  const solid = (x, yy) => x >= 0 && yy >= 0 && x < c.width && yy < c.height && img.data[(yy * c.width + x) * 4 + 3] > 0;
  g.fillStyle = '#12132a';
  for (let yy = 0; yy < c.height; yy++) {
    for (let x = 0; x < c.width; x++) {
      if (!solid(x, yy) && (solid(x - 1, yy) || solid(x + 1, yy) || solid(x, yy - 1) || solid(x, yy + 1))) g.fillRect(x, yy, 1, 1);
    }
  }
  cache.set(key, c);
  return c;
}
