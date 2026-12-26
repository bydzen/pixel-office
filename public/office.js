import { LOOKS, sprite, visitorLook } from './sprites.js';
import { CORRIDOR, DESKS, H, SPOTS, W, background, drawCounter, drawDesk, drawLounge, drawNight } from './room.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls ?? '', textContent: text ?? '' });
const g = $('room').getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const SPEED = 70; // pixels per second
const STAY_MS = 4000; // time at one place before moving to the next
const STATUS = {
  idle: 'On a break', thinking: 'Thinking', reading: 'Reading files', editing: 'Editing files', running: 'Running a command',
  browsing: 'Searching the web', delegating: 'Briefing an intern', connecting: 'Using an app', waiting: 'Needs you', error: 'Hit a problem',
};

let cast = {};
const people = new Map(); // id -> person
const labels = new Map(); // group -> label elements

const seat = (group) => ({ kind: 'desk', x: DESKS[group].x, y: DESKS[group].top + 5, ax: DESKS[group].ax });

function setup(newCast) {
  cast = newCast;
  for (const [group, c] of Object.entries(cast)) {
    people.set(group, { id: group, group, look: LOOKS[group], color: c.color, agent: null, at: seat(group), path: [], x: seat(group).x, y: seat(group).y, dir: 'front', since: -STAY_MS });
    const li = el('li');
    li.style.cssText = `--c:${c.color};--x:${DESKS[group].x};--y:${DESKS[group].top + 19}`;
    li.title = c.job;
    const status = el('span', 'status');
    li.append(el('span', 'name', c.role), status);
    $('desks').append(li);
    labels.set(group, { li, status });
  }
}

function update({ cast: newCast, agents, messages }) {
  if (!labels.size) setup(newCast);
  const seen = new Set();
  const guests = {};
  const main = {};
  for (const a of agents) {
    if (!a.boss && !main[a.group]) { main[a.group] = a; continue; }
    // Interns and second sessions stand next to the desk.
    seen.add(a.id);
    const n = guests[a.group] = (guests[a.group] ?? 0) + 1;
    const { x, top } = DESKS[a.group];
    const old = people.get(a.id);
    people.set(a.id, { ...old, id: a.id, group: a.group, guest: true, look: old?.look ?? visitorLook(a.id), color: a.boss ? '#c8cede' : cast[a.group].color, agent: a, at: { kind: 'guest' }, path: [], x: x + 32 - ((n - 1) % 3) * 32, y: top + 22 + ((n - 1) % 3 ? 4 : 0), dir: 'front' });
  }
  for (const [id, p] of people) if (p.guest && !seen.has(id)) people.delete(id);

  for (const [group, { li, status }] of labels) {
    const a = main[group];
    people.get(group).agent = a ?? null;
    const here = agents.filter((x) => x.group === group);
    const urgent = here.find((x) => x.state === 'waiting') ?? here.find((x) => x.state === 'error');
    const show = urgent ?? a ?? here[0];
    li.className = show ? show.state : 'away';
    status.textContent = show ? STATUS[show.state] + (show.project ? `: ${show.project}` : '') : 'Away';
  }
  chat(messages);
  const waiting = agents.filter((a) => a.state === 'waiting').length;
  document.title = waiting ? `(${waiting}) Pixel office` : 'Pixel office';
}

function chat(messages) {
  const box = $('chat');
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.replaceChildren(...messages.map((m) => {
    const li = el('li', m.state);
    li.style.setProperty('--c', cast[m.group].color);
    const time = el('time', '', new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    const intern = m.name.startsWith('Intern');
    li.append(time, el('span', 'name', m.name), el('span', 'text', m.text), el('span', 'job', intern ? 'Helps out' : cast[m.group].job));
    return li;
  }));
  if (!messages.length) box.append(el('li', 'empty', 'Quiet night so far. Send a prompt from one of the hubs.'));
  if (atEnd) box.scrollTop = box.scrollHeight;
}

function wantedKind(p) {
  if (!p.agent) return 'desk';
  const { state, doing } = p.agent;
  if (state === 'idle') return 'lounge';
  if (state === 'waiting' || state === 'error') return 'desk';
  return { reading: 'shelf', running: 'rack' }[state === 'thinking' ? doing : state] ?? 'desk';
}

function send(p, now) {
  if (p.guest || p.path.length) return;
  const kind = wantedKind(p);
  if (kind === p.at.kind) return;
  if (p.agent?.state !== 'waiting' && now - p.since < STAY_MS) return;
  let to = seat(p.group);
  if (kind !== 'desk') {
    const taken = new Set([...people.values()].map((o) => o.at.spot));
    const free = SPOTS[kind].find((s) => !taken.has(s));
    if (!free) { if (p.at.kind === 'desk') return; } else to = { ...free, kind, spot: free };
  }
  const from = p.at;
  p.path = from.ax === to.ax
    ? [[from.ax, p.y], [to.ax, to.y], [to.x, to.y]]
    : [[from.ax, p.y], [from.ax, CORRIDOR], [to.ax, CORRIDOR], [to.ax, to.y], [to.x, to.y]];
  p.at = to;
}

function walk(p, dt, now) {
  let left = calm.matches ? Infinity : SPEED * dt;
  while (p.path.length && left > 0) {
    const [tx, ty] = p.path[0];
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'back' : 'front';
    if (dist <= left) { p.x = tx; p.y = ty; p.path.shift(); left -= dist; } else {
      p.x += (dx / dist) * left;
      p.y += (dy / dist) * left;
      left = 0;
    }
    if (!p.path.length) { p.since = now; p.dir = ['shelf', 'rack'].includes(p.at.kind) ? 'back' : 'front'; }
  }
}

function pose(p, beat) {
  if (p.path.length) return { dir: p.dir, step: 1 + (beat % 2) };
  const state = p.agent?.state;
  if (!p.agent) return { arms: 'type1', asleep: true };
  if (state === 'waiting') return { arms: 'up' };
  if (p.guest) return state === 'reading' ? { arms: 'book' } : {};
  if (p.at.kind === 'lounge') return { arms: 'mug' };
  if (p.at.kind === 'shelf' || p.at.kind === 'rack') return { dir: 'back', arms: beat % 8 < 3 ? 'up' : 'down' };
  if (['editing', 'browsing', 'connecting', 'running'].includes(state)) return { arms: `type${beat % 2}` };
  return {};
}

const ICONS = {
  waiting: ['#ffd45e', [[3, 1, 2, 4], [3, 6, 2, 2]]],
  error: ['#ff7a7a', [[1, 1, 2, 2], [5, 1, 2, 2], [3, 3, 2, 3], [1, 6, 2, 2], [5, 6, 2, 2]]],
};
function bubble(p, beat) {
  // Beside the head, so it never covers the label of the desk behind.
  const x = Math.round(p.x) + 17;
  const y = Math.round(p.y) - 27;
  const state = p.agent?.state;
  if (!p.agent) {
    g.fillStyle = '#aab4e0';
    const up = Math.floor(beat / 4) % 3;
    for (const [dx, dy, s] of [[-8, 10 - up, 3], [-3, 4 - up, 4]]) {
      g.fillRect(x + dx, y + dy, s, 1); g.fillRect(x + dx, y + dy + s, s, 1);
      for (let i = 1; i < s; i++) g.fillRect(x + dx + s - 1 - i + (s === 3 ? 1 : 0), y + dy + i, 1, 1);
    }
    return;
  }
  if (p.path.length) return;
  const lift = calm.matches ? 0 : Math.floor(beat / 3) % 2;
  const box = (color) => {
    g.fillStyle = '#12132a'; g.fillRect(x - 6, y - 1 + lift, 12, 11); g.fillRect(x - 8, y + 4 + lift, 2, 4);
    g.fillStyle = color; g.fillRect(x - 5, y + lift, 10, 9); g.fillRect(x - 7, y + 5 + lift, 2, 2);
  };
  if (ICONS[state]) {
    const [color, parts] = ICONS[state];
    box(color);
    g.fillStyle = '#12132a';
    for (const [dx, dy, w, h] of parts) g.fillRect(x - 4 + dx, y + lift + dy, w, h);
  } else if (state === 'thinking' && p.at.kind === 'desk') {
    box('#f4f4f8');
    g.fillStyle = '#5a6290';
    for (let i = 0; i <= Math.floor(beat / 3) % 3; i++) g.fillRect(x - 4 + i * 3, y + 4 + lift, 2, 2);
  }
}

let room;
function draw(now) {
  const beat = calm.matches ? 0 : Math.floor(now / 180);
  room ??= background();
  g.drawImage(room, 0, 0);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    g.fillStyle = (beat + i * 5 + j * 3) % 7 < 4 ? '#7fe07a' : '#2f5a4a';
    g.fillRect(443 + j * 3, 32 + i * 8, 2, 2);
  }

  const things = [{ z: 205, draw: () => drawLounge(g) }, { z: 241, draw: () => drawCounter(g) }];
  const lights = [[27, 40, 34], [407, 40, 38], [456, 62, 30]];
  for (const [group, desk] of Object.entries(DESKS)) {
    const p = people.get(group);
    const on = Boolean(p?.agent && p.agent.state !== 'idle');
    things.push({ z: desk.top + 18, draw: () => drawDesk(g, group, cast[group]?.color ?? '#888888', on) });
    if (on) lights.push([desk.x + 2, desk.top - 2, 36 + (p.agent.state === 'editing' ? beat % 2 : 0)]);
  }
  for (const p of people.values()) {
    const lift = !p.path.length && p.at.spot?.sofa ? 4 : 0;
    things.push({ z: p.y + (p.guest ? 0.5 : 0), draw: () => g.drawImage(sprite(p.look, p.color, pose(p, beat)), Math.round(p.x) - 10, Math.round(p.y) - 28 - lift) });
    if (p.agent && (p.path.length || p.guest || p.at.kind !== 'desk')) lights.push([p.x, p.y - 12, 20]);
  }
  things.sort((a, b) => a.z - b.z).forEach((t) => t.draw());
  drawNight(g, lights);
  for (const p of people.values()) bubble(p, beat);
}

// Whole device pixels only, so every art pixel has the same size.
function fit() {
  const narrow = innerWidth < 800;
  const dpr = devicePixelRatio || 1;
  const room = Math.min(innerWidth / W, narrow ? Infinity : innerHeight / H);
  const k = narrow ? room : Math.max(1, Math.floor(room * dpr) / dpr);
  document.documentElement.style.setProperty('--k', k);
}
addEventListener('resize', fit);
fit();

let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (now - last < 45) return; // about 20 frames a second is plenty for pixel art
  const dt = Math.min((now - last) / 1000, 0.2);
  last = now;
  for (const p of people.values()) { send(p, now); walk(p, dt, now); }
  draw(now);
}
requestAnimationFrame(loop);

const stream = new EventSource('/stream');
stream.onopen = () => { $('link').hidden = true; };
stream.onerror = () => { $('link').hidden = false; };
stream.onmessage = (e) => update(JSON.parse(e.data));
