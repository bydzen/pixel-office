import { ACTIVITIES, AT_DESK, DESKS, ITEMS, armsOf, block, drawHands, rects } from '../public/room.js';
import { LOOKS, sprite } from '../public/sprites.js';

// The labels and timings match public/office.js. Change them in both places.
const HOLD_MS = 4000;
const BREAK_AFTER_MS = 5 * 60_000;
const STATUS = {
  idle: 'Ready', break: 'On a break', thinking: 'Thinking', working: 'Working', reading: 'Reading files', editing: 'Editing files', running: 'Running a command',
  browsing: 'Searching the web', delegating: 'Briefing an intern', connecting: 'Using an app', waiting: 'Needs you', error: 'Hit a problem',
};
const ARMS = { waiting: 'up', thinking: 'chin' };
const FREE = Object.keys(ACTIVITIES);
const REST_MS = 60_000;
export const BEAT_MS = 250; // slower than the page: every beat is work for the terminal too

// Pictures in pixels: someone at their desk, or head and shoulders in a smaller pane.
const DESK_W = 27;
const DESK_H = 28;
const BUST_W = 20;
const BUST_H = 18;
// Half a character is a bit taller than wide, so these rows are left out to keep people from looking stretched:
// one of hair, the chin and two of the lower body.
const SKIP = [6, 13, 19, 20];
const rowsOf = (h) => [...Array(h).keys()].filter((y) => !SKIP.includes(y));
const TOP = 2; // empty rows at the top of a sprite
const SEAT = 23; // the sprite row where the desk begins
const GAP = 2; // between cards
const LABEL_H = 3; // name, status, gap
const MIN_CHAT = 6;
const CHAT_W = 56; // the narrowest a chat column can be when there are two
const CHAT_GAP = 4;
const MARGIN = 2;

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const YELLOW = '#ffd45e';
const RED = '#f28b82';
const TEXT = '#d4d4d4';
const GRAY = '#8a8a8a';
const LINE = '#3a3a3a';
const TILE = '#2b2b2b'; // behind the portraits, light enough for dark hair to stand out

// Just enough of a canvas for sprites.js to draw on without a browser.
class Canvas {
  width = 0;
  height = 0;
  fillStyle = '#000000';
  getContext() { return this; }
  get pixels() { return this.data ??= new Uint8ClampedArray(this.width * this.height * 4); }
  #fill(x, y, w, h, rgba) {
    for (let j = Math.max(0, y); j < Math.min(this.height, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(this.width, x + w); i++) this.pixels.set(rgba, (j * this.width + i) * 4);
    }
  }
  fillRect(x, y, w, h) { this.#fill(x, y, w, h, [...rgb(this.fillStyle), 255]); }
  clearRect(x, y, w, h) { this.#fill(x, y, w, h, [0, 0, 0, 0]); }
  getImageData() { return { data: this.pixels.slice() }; }
}
globalThis.document ??= { createElement: () => new Canvas() };

const rgb = (color) => (color[0] === '#' ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) : color.match(/\d+/g).map(Number));
const fg = (color) => `\x1b[38;2;${rgb(color).join(';')}m`;
const paint = (color, text) => `${fg(color)}${text}${RESET}`;
const cut = (text, w) => (text.length > w ? `${text.slice(0, Math.max(0, w - 1))}…`.slice(0, w) : text);
const cell = (text, w) => cut(text, w).padEnd(w);
const center = (text, w) => { const t = cut(text, w); return t.padStart(Math.floor((w + t.length) / 2)).padEnd(w); };
const mix = (a, b, part) => a.map((v, i) => Math.round(v * (1 - part) + b[i] * part));

// What someone is doing with their hands at this moment. The same moves as in public/office.js.
function pose(d, beat) {
  const blink = (beat + d.group.length * 7) % 23 === 0;
  if (d.activity) {
    const arms = armsOf(d.activity, beat + d.group.length * 5);
    return { arms: arms === 'can' ? 'down' : arms, blink }; // a can is only drawn from the side
  }
  if (ARMS[d.state]) return { arms: ARMS[d.state], blink };
  // The hands take turns: fast while writing, slower while reading or between steps.
  const slow = ['reading', 'working'].includes(d.state);
  const typing = !['delegating', 'error'].includes(d.state);
  return { arms: 'desk', blink, keys: !typing ? null : !slow ? beat % 2 : beat % 12 < 8 ? Math.floor(beat / 2) % 2 : null };
}

const isOn = (d) => !d.activity;

// The desk in front of someone, with their screen and their own things on the right.
function drawDesk(scene, d, { arms, keys }, beat) {
  const top = SEAT - TOP;
  const r = rects(scene);
  const b = block(r);
  const on = isOn(d);
  b(21, top - 9, 6, 9, '#4a5368');
  r(20, top - 9, 1, 9, !on ? '#2a3042' : beat % 5 ? '#d5ecff' : '#a4cdf0');
  r(23, top - 5, 2, 2, on ? d.color : '#7b8598');
  r(0, top, DESK_W, 6, '#c3cad6'); r(0, top, DESK_W, 1, '#e6eaf1'); r(0, top + 6, DESK_W, 1, '#7b8598');
  r(5, top + 3, 11, 3, '#59627a'); r(6, top + 3, 9, 1, '#aab3c3');
  const move = (f) => (x, y, w, h, color) => f(17 + x, top + 1 + y, w, h, color);
  ITEMS[d.group]?.(move(r), move(b));
  if (arms === 'desk') {
    // drawHands works in room positions
    const { x, top: y } = DESKS[d.group];
    drawHands({ set fillStyle(c) { scene.fillStyle = c; }, fillRect: (hx, hy, w, h) => scene.fillRect(hx - x + 10, hy - y + top, w, h) }, d.group, LOOKS[d.group], d.color, keys);
  }
  // Above the screen: needs you, a problem, or thinking.
  if (d.state === 'waiting' && beat % 8 < 6) { r(23, 2, 2, 6, YELLOW); r(23, 9, 2, 2, YELLOW); }
  if (d.state === 'error') for (const [x, y] of [[21, 3], [25, 3], [23, 5], [21, 8], [25, 8]]) r(x, y, 2, y === 5 ? 3 : 2, RED); // row 6 is skipped
  if (d.state === 'thinking') for (let n = 0; n <= Math.floor(beat / 3) % 3; n++) r(20 + n * 2, 7, 1, 2, TEXT);
}

// Someone on a tile, at their desk when there is room for it. Two pixels per character:
// the upper half is the text color, the lower half the background.
// Free people are faded, and not at a desk.
const drawn = new Map(); // finished pictures, because the same few moves keep coming back
function picture(d, beat, atWork) {
  const { keys, ...now } = pose(d, beat);
  // Everything in drawDesk that depends on the beat has to be in the key.
  const lit = atWork && isOn(d) && beat % 5 === 0;
  const sign = !atWork ? 0 : d.state === 'waiting' ? beat % 8 < 6 : d.state === 'thinking' ? Math.floor(beat / 3) % 3 : 0;
  const key = JSON.stringify([d.group, d.free, d.color, d.state, now, keys, atWork, lit, sign]);
  if (drawn.has(key)) return drawn.get(key);

  const w = atWork ? DESK_W : BUST_W;
  const h = atWork ? DESK_H : BUST_H;
  const scene = new Canvas();
  Object.assign(scene, { width: w, height: h });
  const tile = d.free ? rgb(TILE) : mix(rgb(TILE), rgb(d.color), 0.22);
  scene.fillStyle = `rgb(${tile.join()})`;
  scene.fillRect(0, 0, w, h);
  const person = sprite(LOOKS[d.group], d.color, now);
  for (let y = 0; y < Math.min(h, person.height - TOP); y++) {
    for (let x = 0; x < person.width; x++) {
      const i = ((y + TOP) * person.width + x) * 4;
      if (person.pixels[i + 3]) scene.pixels.set(person.pixels.subarray(i, i + 4), (y * w + x) * 4);
    }
  }
  if (atWork && !d.free) drawDesk(scene, d, { arms: now.arms, keys }, beat);

  const at = (x, y) => {
    if ((x === 0 || x === w - 1) && (y === 0 || y === h - 1)) return null; // rounded corners
    const i = (y * w + x) * 4;
    const color = [...scene.pixels.subarray(i, i + 3)];
    if (!d.free) return color.join(';');
    const light = color[0] * 0.3 + color[1] * 0.59 + color[2] * 0.11;
    return mix(mix(color, [light, light, light], 0.65), tile, 0.5).join(';');
  };
  const lines = [];
  const rows = rowsOf(h);
  for (let n = 0; n < rows.length; n += 2) {
    let line = '';
    let last = '';
    for (let x = 0; x < w; x++) {
      const [up, down] = [at(x, rows[n]), at(x, rows[n + 1])];
      const style = up && down ? `\x1b[38;2;${up};48;2;${down}m` : `${RESET}\x1b[38;2;${up ?? down}m`;
      line += (style === last ? '' : style) + (up ? '▀' : '▄');
      last = style;
    }
    lines.push(line + RESET);
  }
  if (drawn.size > 500) drawn.clear();
  drawn.set(key, lines);
  return lines;
}

// Between two steps an agent is still working, not back to square one.
export function shown(a, now) {
  if (a.state === 'idle') return a.group !== 'hub' && now - a.ts > BREAK_AFTER_MS ? 'break' : 'idle';
  if (a.state !== 'thinking' || !a.doing) return a.state;
  return !['waiting', 'error'].includes(a.doing) && now - a.doingAt < HOLD_MS ? a.doing : 'working';
}

// The agent to show for a group: whoever needs attention first, then whoever is busy.
export function atDesk(agents, group) {
  const here = agents.filter((a) => a.group === group);
  return here.find((a) => a.state === 'waiting') ?? here.find((a) => a.state === 'error')
    ?? here.find((a) => !a.boss && a.state !== 'idle') ?? here.find((a) => !a.boss) ?? here[0];
}

// Everyone does something else, and switches now and then.
const pastime = (list, turn, now) => list[Math.floor(now / REST_MS + turn * 1.3) % list.length];

function freePerson(group, color, turn, now) {
  const activity = pastime(FREE, turn, now);
  return { group, color, free: true, activity, state: 'free', name: 'Free', status: ACTIVITIES[activity].text, tone: GRAY };
}

function desk(group, { cast, agents }, now) {
  const a = atDesk(agents, group);
  const { role, color } = cast[group];
  const more = agents.filter((o) => o.group === group).length - 1;
  const state = shown(a, now);
  return {
    group, color, state,
    activity: ['idle', 'break'].includes(state) ? pastime(AT_DESK, Object.keys(DESKS).indexOf(group), now) : null,
    name: role + (more > 0 ? ` +${more}` : ''),
    status: STATUS[state] + (a.project ? `: ${a.project}` : ''),
    tone: state === 'waiting' ? YELLOW : state === 'error' ? RED : ['idle', 'break'].includes(state) ? GRAY : TEXT,
  };
}

function card(d, w, beat, atWork) {
  const lines = picture(d, beat, atWork);
  const width = atWork ? DESK_W : BUST_W;
  const left = Math.floor((w - width) / 2);
  return [
    ...lines.map((l) => ' '.repeat(left) + l + ' '.repeat(w - width - left)),
    (d.free ? '' : BOLD) + paint(d.free ? GRAY : d.color, center(d.name, w - 2)) + '  ',
    paint(d.tone, center(d.status, w - 2)) + '  ',
    ' '.repeat(w),
  ];
}

function row(d, w) {
  const nameW = Math.min(26, Math.floor(w / 2));
  return paint(d.free ? GRAY : d.color, cell(`${d.free ? '○' : '●'} ${d.name}`, nameW)) + paint(d.tone, cut(d.status, w - nameW));
}

// The newest line is at the top left and the oldest at the bottom right, in two columns when there is room.
function chat(messages, w, h) {
  const columns = w >= CHAT_W * 2 + CHAT_GAP ? 2 : 1;
  const columnW = Math.floor((w - CHAT_GAP * (columns - 1)) / columns);
  const recent = messages.slice(-h * columns).reverse();
  const nameW = Math.min(Math.max(0, ...recent.map((m) => m.name.length)), Math.floor(columnW / 3));
  const textW = columnW - nameW - 9;
  if (textW < 1) return [];
  const lines = [];
  let last;
  recent.forEach((m, i) => {
    if (i % h === 0) last = {}; // a new column starts with the time and name
    const time = new Date(m.ts).toTimeString().slice(0, 5);
    // The time and name are left out when they are the same as on the line above.
    const sameName = m.agent === last.agent && m.name === last.name;
    const line = paint(GRAY, sameName && time === last.time ? ' '.repeat(5) : time) + '  '
      + paint(m.color, cell(sameName ? '' : m.name, nameW)) + '  '
      + paint(m.state === 'waiting' ? YELLOW : m.state === 'error' ? RED : TEXT, i < h && columns > 1 ? cell(m.text, textW) : cut(m.text, textW));
    last = { agent: m.agent, name: m.name, time };
    if (i < h) lines.push(line);
    else lines[i - h] += ' '.repeat(CHAT_GAP) + line;
  });
  return lines;
}

// The title on the left and how many sessions are doing what on the right.
function header(snapshot, w, now, closed) {
  if (closed || !snapshot) return paint(closed ? RED : GRAY, cut(closed ? 'The office is closed. Trying again...' : 'Opening the office...', w));
  const states = snapshot.agents.filter((a) => !a.boss || a.state === 'waiting').map((a) => shown(a, now));
  const waiting = states.filter((s) => s === 'waiting').length;
  const errors = states.filter((s) => s === 'error').length;
  const free = states.filter((s) => s === 'idle' || s === 'break').length;
  const busy = states.length - waiting - errors - free;
  const counts = [
    [waiting, waiting === 1 ? 'needs you' : 'need you', YELLOW],
    [errors, errors === 1 ? 'problem' : 'problems', RED],
    [busy, 'working', TEXT],
    [free, 'ready', GRAY],
  ].filter(([n]) => n).map(([n, text, color]) => [`${n} ${text}`, color]);
  if (!counts.length) counts.push(['No sessions', GRAY]);
  const title = 'Pixel office';
  const gap = w - title.length - counts.map(([text]) => text).join('   ').length;
  if (gap < 2) return paint(counts[0][1], cut(counts[0][0], w)); // too narrow: what matters most
  return BOLD + paint(TEXT, title) + ' '.repeat(gap) + counts.map(([text, color]) => paint(color, text)).join('   ');
}

// The biggest pictures that leave room for the chat, or null when none do.
// Full rows when possible, so the grid is not lopsided.
function layout(count, w, h) {
  for (const atWork of [true, false]) {
    let columns = Math.min(count, Math.floor(w / ((atWork ? DESK_W : BUST_W) + GAP)));
    let even = columns;
    while (even > 1 && count % even) even--;
    if (even > 1) columns = even;
    const cardH = rowsOf(atWork ? DESK_H : BUST_H).length / 2 + LABEL_H;
    if (columns && 4 + Math.ceil(count / columns) * cardH + MIN_CHAT <= h) return { columns, atWork }; // 4: title, lines and gap
  }
  return null;
}

// The whole screen as exactly h lines. Characters when there is room, one line per agent when not.
export function render(snapshot, w, h, { now = Date.now(), closed = false } = {}) {
  const margin = w >= 40 ? MARGIN : 0;
  const inner = w - margin * 2;
  const rule = paint(LINE, '─'.repeat(inner));
  const lines = [header(snapshot, inner, now, closed), rule];
  if (snapshot) {
    const busy = Object.keys(snapshot.cast).filter((group) => atDesk(snapshot.agents, group)).map((group) => desk(group, snapshot, now));
    const free = Object.entries(snapshot.people).filter(([group]) => !atDesk(snapshot.agents, group)).map(([group, color], i) => freePerson(group, color, i, now));
    // The free people only when there is room for them, after the desks.
    let desks = [...busy, ...free];
    let grid = layout(desks.length, inner, h);
    if (!grid && busy.length) grid = layout((desks = busy).length, inner, h);
    if (grid) {
      const { columns, atWork } = grid;
      const beat = Math.floor(now / BEAT_MS);
      const cardW = Math.floor(inner / columns);
      const left = ' '.repeat(Math.floor((inner - cardW * columns) / 2));
      lines.push('');
      for (let i = 0; i < desks.length; i += columns) {
        const group = desks.slice(i, i + columns).map((d) => card(d, cardW, beat, atWork));
        for (let y = 0; y < group[0].length; y++) lines.push(left + group.map((c) => c[y]).join(''));
      }
    } else {
      desks = busy;
      lines.push(...desks.map((d) => row(d, inner)));
    }
    if (free.length && desks === busy) lines.push(paint(GRAY, cut(`○ ${free.length} free: ${free.map((d) => d.status.toLowerCase()).join(', ')}`, inner)));
    lines.push(rule);
    const room = h - lines.length;
    if (room > 0) {
      lines.push(...(snapshot.messages.length ? chat(snapshot.messages, inner, room) : [paint(GRAY, cut('Quiet so far. Start Claude Code in your workspace.', inner))]));
    }
  }
  while (lines.length < h) lines.push('');
  return lines.slice(0, h).map((line) => (line ? ' '.repeat(margin) + line : ''));
}

// A line as one [style, character] per column.
function cells(line) {
  const out = [];
  let style = '';
  for (const part of line.split(/(\x1b\[[\d;]*m)/)) {
    if (part === RESET) style = '';
    else if (part.startsWith('\x1b')) style = part.includes(';48;') ? part : style + part; // both colors replace what was there
    else for (const char of part) out.push([style, char]);
  }
  return out;
}

const BLANK = ['', ' '];
const NEAR = 6; // unchanged columns worth resending to save a cursor move

// What to send to turn the lines on screen into the new ones: only the columns that changed.
export function patch(before, lines) {
  let out = '';
  lines.forEach((line, row) => {
    if (line === before[row]) return;
    const old = cells(before[row] ?? '');
    const now = cells(line);
    const same = (x) => {
      const [a, b] = [old[x] ?? BLANK, now[x] ?? BLANK];
      return a[0] === b[0] && a[1] === b[1];
    };
    const w = Math.max(old.length, now.length);
    let sent = -Infinity; // the last column sent
    let style = '';
    for (let x = 0; x < w; x++) {
      if (same(x)) continue;
      let from = x;
      if (x - sent <= NEAR) from = sent + 1;
      else {
        out += `${RESET}\x1b[${row + 1};${x + 1}H`;
        style = '';
      }
      for (let i = from; i <= x; i++) {
        const [next, char] = now[i] ?? BLANK;
        if (next !== style) out += RESET + next;
        style = next;
        out += char;
      }
      sent = x;
    }
  });
  return out && out + RESET;
}
