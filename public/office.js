import { LOOKS, canvas, sprite, visitorLook } from './sprites.js';
import { CORRIDOR, DESKS, DOOR, H, SPOTS, W, background, drawChair, drawCounter, drawDesk, drawLive, drawLounge, drawNight, drawShadow, drawSteam, standing } from './room.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls ?? '', textContent: text ?? '' });
const art = canvas(W, H); // everything is drawn here at its real size, then scaled up
const g = art.getContext('2d');
const view = $('room').getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const SPEED = 70; // pixels per second
const BEAT_MS = 180; // everything except walking moves on this beat
const STAY_MS = 4000; // time at one place before moving to the next
const HANDOFF_MS = 2500; // time spent handing over a task
const BREAK_MS = 12000; // how long someone without work stays at the sofa
const STATUS = {
  idle: 'On a break', thinking: 'Thinking', reading: 'Reading files', editing: 'Editing files', running: 'Running a command',
  browsing: 'Searching the web', delegating: 'Briefing an intern', connecting: 'Using an app', waiting: 'Needs you', error: 'Hit a problem',
};

let cast = {};
const people = new Map(); // id -> person
const labels = new Map(); // group -> label elements
const desks = new Map(); // session -> group, to notice hand-offs

const seat = (group) => ({ kind: 'desk', x: DESKS[group].x, y: DESKS[group].top + 5, ax: DESKS[group].ax });

// Adds the walk to a place, starting from wherever the current walk ends.
function goTo(p, to) {
  const from = p.at;
  const start = p.path.at(-1) ?? [p.x, p.y];
  p.path.push(...(from.ax === to.ax
    ? [[from.ax, start[1]], [to.ax, to.y], [to.x, to.y]]
    : [[from.ax, start[1]], [from.ax, CORRIDOR], [to.ax, CORRIDOR], [to.ax, to.y], [to.x, to.y]]));
  p.at = to;
}

function visit(a, instant) {
  let p = people.get(a.id);
  if (p?.leaving) p = null;
  if (!p || p.group !== a.group) {
    const used = new Set([...people.values()].filter((o) => o.guest && !o.leaving && o !== p && o.group === a.group).map((o) => o.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    const place = standing(a.group, slot);
    p ??= { id: a.id, guest: true, look: visitorLook(a.id), path: [], at: DOOR, x: DOOR.x, y: DOOR.y, dir: 'back', since: 0 };
    p.slot = slot;
    if (instant) Object.assign(p, { at: place, x: place.x, y: place.y, dir: 'front', path: [] });
    else goTo(p, place);
  }
  Object.assign(p, { group: a.group, color: a.boss ? '#c8cede' : cast[a.group].color, agent: a });
  people.set(a.id, p);
}

function handOffs(agents) {
  for (const a of agents) {
    if (a.boss) continue;
    const from = desks.get(a.id);
    if (from && from !== a.group && !document.hidden) {
      const { x, ax, top } = DESKS[a.group];
      people.get(from).errand = { kind: 'errand', x: x - 32, y: top + 21, ax };
    }
    desks.set(a.id, a.group);
  }
  const now = new Set(agents.map((a) => a.id));
  for (const id of desks.keys()) if (!now.has(id)) desks.delete(id);
}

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
  // On first load, or in a background tab, everyone is simply already there.
  const instant = !labels.size || document.hidden;
  if (!labels.size) setup(newCast);
  handOffs(agents);
  const seen = new Set();
  const main = {};
  for (const a of agents) {
    if (!a.boss && !main[a.group]) { main[a.group] = a; continue; }
    // Interns and second sessions stand next to the desk.
    seen.add(a.id);
    visit(a, instant);
  }
  for (const [id, p] of people) {
    if (!p.guest || p.leaving || seen.has(id)) continue;
    if (instant) { people.delete(id); continue; }
    p.leaving = true;
    goTo(p, DOOR);
  }

  for (const [group, { li, status }] of labels) {
    const a = main[group];
    people.get(group).agent = a ?? null;
    const here = agents.filter((x) => x.group === group);
    const urgent = here.find((x) => x.state === 'waiting') ?? here.find((x) => x.state === 'error');
    const show = urgent ?? here.find((x) => !x.boss && x.state !== 'idle') ?? a ?? here[0];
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
  if (!p.agent) return p.onBreak ? 'lounge' : 'desk';
  const { state, doing } = p.agent;
  if (state === 'idle') return 'lounge';
  if (state === 'waiting' || state === 'error') return 'desk';
  return { reading: 'shelf', running: 'rack' }[state === 'thinking' ? doing : state] ?? 'desk';
}

function send(p, now) {
  if (p.guest || p.path.length) return;
  if (p.agent) p.onBreak = false;
  if (p.onBreak && p.at.kind === 'lounge' && now - p.since > BREAK_MS) p.onBreak = false;
  const urgent = p.agent?.state === 'waiting';

  if (p.errand && !urgent) {
    if (p.at !== p.errand) return goTo(p, p.errand);
    if (now - p.since < HANDOFF_MS) return;
  }
  p.errand = null;

  const kind = wantedKind(p);
  if (kind === p.at.kind) return;
  if (!urgent && p.at.kind !== 'errand' && now - p.since < STAY_MS) return;
  if (kind !== 'desk') {
    const taken = new Set([...people.values()].map((o) => o.at.spot));
    const free = SPOTS[kind].find((s) => !taken.has(s));
    if (free) return goTo(p, { ...free, kind, spot: free });
    if (p.at.kind === 'desk') return;
  }
  goTo(p, seat(p.group));
}

// Now and then someone without work gets up for a coffee.
let nextBreak = 15000;
function idleLife(now) {
  if (calm.matches || now < nextBreak) return;
  nextBreak = now + 20000 + Math.random() * 20000;
  const away = [...people.values()].filter((p) => !p.guest && !p.agent && !p.errand && p.at.kind === 'desk' && !p.path.length);
  const busy = [...people.values()].filter((p) => p.at.kind === 'lounge').length;
  if (away.length && busy < SPOTS.lounge.length - 1) away[Math.floor(Math.random() * away.length)].onBreak = true;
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
    if (!p.path.length) { p.since = now; p.dir = ['shelf', 'rack'].includes(p.at.kind) ? 'back' : p.at.kind === 'errand' ? 'right' : 'front'; }
  }
}

function pose(p, beat) {
  if (p.path.length) return { dir: p.dir, step: 1 + (beat % 4), ...(p.at.kind === 'errand' && p.dir !== 'back' && { arms: 'paper' }) };
  const state = p.agent?.state;
  if (p.at.kind === 'errand') return { dir: 'right', arms: 'paper' };
  const blink = (beat + p.id.length * 7) % 23 === 0;
  if (p.at.kind === 'lounge') return { arms: 'mug', blink, sit: Boolean(p.at.spot.sofa) };
  if (!p.agent) return { asleep: true, breathe: Math.floor((beat + p.id.length * 3) / 6) % 2 === 1 };
  if (state === 'waiting') return { arms: 'up', blink };
  if (p.guest) return { arms: state === 'reading' ? 'book' : ['editing', 'running', 'browsing', 'connecting'].includes(state) ? 'laptop' : 'down' };
  if (p.at.kind === 'shelf' || p.at.kind === 'rack') return { dir: 'back', arms: beat % 8 < 3 ? 'up' : 'down' };
  if (['editing', 'browsing', 'connecting', 'running'].includes(state)) return { arms: `type${beat % 2}` };
  return {};
}

const ICONS = {
  waiting: ['#ffd45e', [[3, 1, 2, 4], [3, 6, 2, 2]]],
  error: ['#ff7a7a', [[1, 1, 2, 2], [5, 1, 2, 2], [3, 3, 2, 3], [1, 6, 2, 2], [5, 6, 2, 2]]],
};
function bubble(p, beat, speaker) {
  // Beside the head, so it never covers the label of the desk behind.
  const x = Math.round(p.x) + 17;
  const y = Math.round(p.y) - 27;
  const state = p.agent?.state;
  const talking = !p.path.length && (p === speaker || p.at.kind === 'errand');
  if (!p.agent && !talking) {
    if (p.path.length || p.at.kind !== 'desk') return;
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
  if (talking) {
    box('#f4f4f8');
    g.fillStyle = '#5a6290';
    g.fillRect(x - 4, y + 2 + lift, 7, 1); g.fillRect(x - 4, y + 4 + lift, 5, 1); g.fillRect(x - 4, y + 6 + lift, 6, 1);
  } else if (ICONS[state]) {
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
  const beat = calm.matches ? 0 : Math.floor(now / BEAT_MS);
  room ??= background();
  g.drawImage(room, 0, 0);
  drawLive(g, beat);

  const things = [
    { z: 207, draw: () => drawLounge(g) },
    { z: 241, draw: () => { drawCounter(g); drawSteam(g, 148, 218, beat); } },
  ];
  // windows, chat screen, server rack, coffee corner, arcade, entrance
  const lights = [
    { x: 27, y: 38, radius: 40, color: '#8aa4ff', squash: 1 }, { x: 407, y: 38, radius: 42, color: '#8aa4ff', squash: 1 },
    { x: 242, y: 96, radius: 150, color: '#6a86ff', squash: 0.3, glow: 0.14 }, { x: 456, y: 62, radius: 38, color: '#6affc0', squash: 1, glow: 0.07 },
    { x: 148, y: 212, radius: 52, color: '#ffc890', glow: 0.1 }, { x: 452, y: 236, radius: 30, color: '#b08aff', squash: 1, glow: 0.16 },
    { x: 412, y: 246, radius: 26, color: '#ffc890', glow: 0.06 }, { x: 184, y: 272, radius: 34, color: '#ffc890', glow: 0.14 },
  ];
  for (const [group, desk] of Object.entries(DESKS)) {
    const p = people.get(group);
    const color = cast[group]?.color ?? '#888888';
    const on = Boolean(p?.agent && p.agent.state !== 'idle');
    things.push({ z: desk.top, draw: () => drawChair(g, group, color) });
    things.push({ z: desk.top + 18, draw: () => drawDesk(g, group, color, on, beat) });
    if (!on) continue;
    lights.push({ x: desk.x + 8, y: desk.top + 2, radius: 46, glow: 0.08 });
    lights.push({ x: desk.x - 8, y: desk.top - 6, radius: 22, color, glow: p.agent.state === 'editing' && beat % 3 === 0 ? 0.16 : 0.11 });
  }
  for (const p of people.values()) {
    const seated = !p.path.length && p.at.kind === 'desk';
    const sofa = !p.path.length && p.at.spot?.sofa;
    things.push({
      z: p.y + (sofa ? 2 : 0) + (p.guest ? 0.5 : 0),
      draw: () => {
        if (!seated && !sofa) drawShadow(g, p.x, p.y);
        g.drawImage(sprite(p.look, p.color, pose(p, beat)), Math.round(p.x) - 10, Math.round(p.y) - 28);
      },
    });
    if (!seated) lights.push({ x: p.x, y: p.y - 10, radius: 24, glow: 0.08, squash: 1 });
  }
  things.sort((a, b) => a.z - b.z).forEach((t) => t.draw());
  drawNight(g, lights);
  // People on a break take turns talking when there is company.
  const lounging = [...people.values()].filter((p) => p.at.kind === 'lounge' && !p.path.length);
  const speaker = lounging.length > 1 ? lounging[Math.floor(now / 2500) % lounging.length] : null;
  for (const p of people.values()) bubble(p, beat, speaker);

  view.imageSmoothingEnabled = false;
  view.drawImage(art, 0, 0, view.canvas.width, view.canvas.height);
}

let drawn = -1; // the last beat on screen

// Drawn at the next whole scale up and shrunk to fit, so it fills the window and stays crisp.
function fit() {
  const k = innerWidth < 800 ? innerWidth / W : Math.min(innerWidth / W, innerHeight / H);
  const whole = Math.min(8, Math.max(1, Math.ceil(k * (devicePixelRatio || 1))));
  view.canvas.width = W * whole;
  view.canvas.height = H * whole;
  drawn = -1;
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
  idleLife(now);
  for (const p of [...people.values()]) {
    send(p, now);
    walk(p, dt, now);
    if (p.leaving && !p.path.length) people.delete(p.id);
  }
  // Between beats there is only something new to show when someone is walking.
  const beat = Math.floor(now / BEAT_MS);
  if (beat === drawn && ![...people.values()].some((p) => p.path.length)) return;
  drawn = beat;
  draw(now);
}
requestAnimationFrame(loop);

const stream = new EventSource('/stream');
stream.onopen = () => { $('link').hidden = true; };
stream.onerror = () => { $('link').hidden = false; };
stream.onmessage = (e) => update(JSON.parse(e.data));
