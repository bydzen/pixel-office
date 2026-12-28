import { LOOKS, canvas, sprite, visitorLook } from './sprites.js';
import { CORRIDOR, DESKS, DOOR, H, SPOTS, W, background, beside, drawChair, drawCounter, drawDesk, drawEvening, drawHands, drawLive, drawLounge, drawShadow, drawSteam, standing } from './room.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls ?? '', textContent: text ?? '' });
const art = canvas(W, H); // everything is drawn here at its real size, then scaled up
const g = art.getContext('2d');
const view = $('room').getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const SPEED = 60; // pixels per second
const HURRY = 130; // with a task waiting
const REST_MS = [30_000, 90_000]; // how long someone without a task keeps doing the same thing
const BEAT_MS = 180; // everything except walking moves on this beat
const HOLD_MS = 4000; // tools are often over in an instant, so show the last one a little longer
const HANDOFF_MS = 2500; // time spent handing over a task
const BREAK_AFTER_MS = 5 * 60_000; // finished this long ago: off to rest
const STATUS = {
  idle: 'Ready', break: 'On a break', thinking: 'Thinking', working: 'Working', reading: 'Reading files', editing: 'Editing files', running: 'Running a command',
  browsing: 'Searching the web', delegating: 'Briefing an intern', connecting: 'Using an app', waiting: 'Needs you', error: 'Hit a problem',
};
// What people do when there is no task.
const ACTIVITIES = {
  coffee: { text: 'Having a coffee', arms: 'mug' },
  book: { text: 'Reading a book', arms: 'book' },
  phone: { text: 'Scrolling on the phone', arms: 'phone' },
  window: { text: 'Enjoying the view' },
  shelf: { text: 'Picking a book' },
  water: { text: 'Getting some water', arms: 'mug' },
  cat: { text: 'Petting the cat' },
  plant: { text: 'Watering the plants', arms: 'can' },
  chat: { text: 'Chatting' },
};
const AT_DESK = ['coffee', 'book', 'phone'];
const TOOLS = ['reading', 'editing', 'running', 'browsing', 'delegating', 'connecting'];

// What to show for an agent: between two steps it is still working, not back to square one.
function shown(a) {
  const now = Date.now();
  if (a.state === 'idle') return a.group !== 'hub' && now - a.ts > BREAK_AFTER_MS ? 'break' : 'idle';
  if (a.state !== 'thinking' || !a.doing) return a.state;
  return TOOLS.includes(a.doing) && now - a.doingAt < HOLD_MS ? a.doing : 'working';
}

let cast = {};
let opened = false; // the first snapshot is in
const people = new Map(); // id -> person
const labels = new Map(); // group -> label elements
let staff = []; // the agents in the last snapshot
const desks = new Map(); // session -> group, to notice hand-offs

let noteTimer;
function note(text, ms = 6000) {
  clearTimeout(noteTimer);
  $('note').textContent = text;
  $('note').hidden = !text;
  if (text && ms) noteTimer = setTimeout(note, ms, '');
}

async function act(body) {
  try {
    const res = await fetch('/act', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    note(res.ok ? '' : res.status === 409 ? await res.text() : 'Herdr could not do that. Is it running?');
  } catch {
    note('The office did not answer.');
  }
}

// Goes to an agent in herdr. Interns live in the terminal of the session that started them.
const visitAgent = (a) => act({ action: 'focus', id: a.boss ?? a.id });

// Goes to the agent at a desk, or starts one when the desk is empty.
function useDesk(group) {
  const a = atDesk(group);
  if (a) return visitAgent(a);
  note(`Starting the ${cast[group].role}...`, 0);
  act({ action: 'open', group });
}

function askClose(group) {
  const a = staff.find((s) => s.id === (atDesk(group)?.boss ?? atDesk(group)?.id));
  if (!a) return;
  const box = $('close');
  const busy = !['idle', 'error'].includes(a.state);
  $('close-title').textContent = `Close ${a.name}${a.project ? ` (${a.project})` : ''}? ${busy ? 'It is still busy. ' : ''}This ends the session and closes its herdr pane.`;
  box.returnValue = '';
  box.onclose = () => { if (box.returnValue === 'close') act({ action: 'close', id: a.id }); };
  box.showModal();
}

const seat = (group) => ({ kind: 'desk', x: DESKS[group].x, y: DESKS[group].top + 5, ax: DESKS[group].ax });

// Adds the walk to a place, starting from wherever the current walk ends.
function goTo(p, to) {
  const from = p.at;
  let start = p.path.at(-1) ?? [p.x, p.y];
  if (from.via) p.path.push(start = [start[0], from.via]);
  const y = to.via ?? to.y;
  p.path.push(...(from.ax === to.ax
    ? [[from.ax, start[1]], [to.ax, y], [to.x, y]]
    : [[from.ax, start[1]], [from.ax, CORRIDOR], [to.ax, CORRIDOR], [to.ax, y], [to.x, y]]));
  if (to.via) p.path.push([to.x, to.y]);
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
    // Whoever gets the task picks it up, unless they are busy at their desk already.
    const p = people.get(a.group);
    const giver = people.get(from);
    if (giver && !giver.leaving && from !== a.group && p && !onDuty(p) && !document.hidden) {
      const { x, ax, top } = DESKS[from];
      p.errand = { kind: 'errand', x: x - 32, y: top + 21, ax, dir: 'right', from };
    }
    desks.set(a.id, a.group);
  }
  const now = new Set(agents.map((a) => a.id));
  for (const id of desks.keys()) if (!now.has(id)) desks.delete(id);
}

// Adds who is new and sends out who left. Only an empty office changes after the first time.
function roster(newCast, instant) {
  cast = newCast;
  for (const [group, { li, role }] of labels) {
    if (cast[group]?.role === role) continue;
    li.remove();
    labels.delete(group);
    const p = people.get(group);
    if (instant) { people.delete(group); continue; }
    Object.assign(p, { leaving: true, agent: null, errand: null, carry: false });
    goTo(p, DOOR);
  }
  for (const [group, c] of Object.entries(cast)) {
    if (labels.has(group)) continue;
    const li = el('li');
    li.style.cssText = `--c:${c.color};--x:${DESKS[group].x};--y:${DESKS[group].top + 19}`;
    const status = el('span', 'status');
    const go = el('button', 'go');
    go.append(el('span', 'name', c.role), status);
    go.onclick = () => useDesk(group);
    const close = el('button', 'close', '×');
    close.ariaLabel = `Close ${c.role}`;
    close.title = 'Close this agent';
    close.onclick = () => askClose(group);
    li.append(go, close);
    $('desks').append(li);
    labels.set(group, { role: c.role, li, status, go, close });
    // A fixed team is always in, with or without a session. In an empty office people come in by the door.
    const from = instant ? seat(group) : DOOR;
    people.set(group, { id: group, group, look: LOOKS[group], color: c.color, agent: null, at: from, path: [], x: from.x, y: from.y, dir: 'front', since: 0, until: 0 });
    if (!instant) goTo(people.get(group), seat(group));
  }
}

// Puts the busiest session of a group at its desk.
function staffDesk(group, agents, instant) {
  const here = agents.filter((a) => !a.boss && a.group === group);
  const p = people.get(group);
  const current = here.find((a) => a.id === p.agent?.id);
  const next = [current, ...here].find((a) => a && a.state !== 'idle') ?? current ?? here[0] ?? null;
  // Two sessions trade places without anyone walking around.
  if (current && next !== current && people.has(next.id)) {
    const guest = people.get(next.id);
    people.delete(next.id);
    guest.id = current.id;
    people.set(current.id, guest);
  }
  p.agent = next;
  if (instant) {
    p.errand = null;
    p.carry = false;
    if (onDuty(p)) p.at = seat(group);
    else rest(p, performance.now());
    Object.assign(p, { x: p.at.x, y: p.at.y, dir: p.at.dir ?? 'front', path: [] });
  }
  return next;
}

function update({ cast: newCast, agents, messages }) {
  // On first load, or in a background tab, everyone is simply already there.
  const instant = !opened || document.hidden;
  opened = true;
  roster(newCast, instant);
  staff = agents;
  handOffs(agents);
  const seated = new Set();
  for (const group of labels.keys()) seated.add(staffDesk(group, agents, instant)?.id);
  const seen = new Set();
  for (const a of agents) {
    if (seated.has(a.id)) continue;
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
  label();
  chat(messages);
  const waiting = agents.filter((a) => a.state === 'waiting').length;
  document.title = waiting ? `(${waiting}) Pixel office` : 'Pixel office';
}

// The agent a nameplate shows, and the one its buttons act on.
function atDesk(group) {
  const here = staff.filter((a) => a.group === group);
  return here.find((a) => a.state === 'waiting') ?? here.find((a) => a.state === 'error')
    ?? here.find((a) => !a.boss && a.state !== 'idle') ?? here.find((a) => !a.boss) ?? here[0];
}

function label() {
  for (const [group, { li, status, go, close }] of labels) {
    const show = atDesk(group);
    close.hidden = !show?.pane;
    const state = show ? shown(show) : 'away';
    // Without a session it says what its owner is up to.
    const text = show ? STATUS[state] + (show.project ? `: ${show.project}` : '') : group === 'hub' ? 'On standby' : ACTIVITIES[people.get(group).activity]?.text ?? '';
    if (li.className === state && status.textContent === text) continue;
    li.className = state;
    go.title = `${cast[group].job}. ${show ? 'Click to go to it in herdr' : 'Click to start it in herdr'}`;
    status.textContent = text;
  }
}

const chatAtEnd = () => { const box = $('chat'); return box.scrollHeight - box.scrollTop - box.clientHeight < 40; };

function chat(messages) {
  const box = $('chat');
  const atEnd = chatAtEnd();
  box.replaceChildren(...messages.map((m) => {
    const li = el('li', m.state);
    li.style.setProperty('--c', m.color);
    const time = el('time', '', new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    li.append(time, el('span', 'name', m.name), el('span', 'text', m.text), el('span', 'job', m.job));
    return li;
  }));
  if (!messages.length) box.append(el('li', 'empty', 'Quiet night so far. Start Claude Code in your workspace.'));
  if (atEnd) box.scrollTop = box.scrollHeight;
}

// The manager is always on duty, the others when their session is not on a break.
const onDuty = (p) => p.group === 'hub' || Boolean(p.agent && shown(p.agent) !== 'break');
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const restTime = () => REST_MS[0] + Math.random() * (REST_MS[1] - REST_MS[0]);
// Someone at their desk with nothing to do, so with time for a chat.
const hasTime = (p) => p && !p.agent && !p.errand && !p.path.length && p.at.kind === 'desk';

// Finds something to do for someone without a task, and something else after a while.
function rest(p, now) {
  const bored = now > p.until && !(calm.matches && p.activity);
  const alone = p.at.host && !hasTime(people.get(p.at.host));
  if (p.activity && !bored && !alone) return;
  p.until = now + restTime();
  const others = [...people.values()].filter((o) => o !== p);
  const hosts = others.filter((o) => hasTime(o) && o.activity && !others.some((v) => v.at.host === o.group));
  const dice = Math.random();
  if (dice < 0.2 && hosts.length) {
    const host = pick(hosts);
    host.until = Math.max(host.until, p.until);
    p.activity = 'chat';
    return goTo(p, { ...beside(host.group), kind: 'rest' });
  }
  const free = SPOTS.filter((s) => s !== p.at.spot && !others.some((o) => o.at.spot === s));
  if (dice < 0.6 || !free.length) {
    p.activity = pick(AT_DESK);
    if (p.at.kind !== 'desk') goTo(p, seat(p.group));
    return;
  }
  const spot = pick(free);
  p.activity = pick(spot.does);
  goTo(p, { ...spot, kind: 'rest', spot });
}

function send(p, now) {
  if (p.guest || p.leaving || p.path.length) return;
  if (p.errand && p.agent && p.agent.state !== 'waiting') {
    if (p.at !== p.errand) return goTo(p, p.errand);
    if (now - p.since < HANDOFF_MS) return;
    p.carry = true;
  }
  p.errand = null;
  if (!onDuty(p)) return rest(p, now);
  p.activity = null;
  if (p.at.kind !== 'desk') goTo(p, seat(p.group));
}

function walk(p, dt, now) {
  let left = calm.matches ? Infinity : (!p.guest && onDuty(p) ? HURRY : p.guest ? 100 : SPEED) * dt;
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
    if (!p.path.length) { p.since = now; p.dir = p.at.dir ?? 'front'; if (p.at.kind === 'desk') p.carry = false; }
  }
}

const typing = (p) => p.agent && ['working', ...TOOLS].includes(shown(p.agent)) && shown(p.agent) !== 'delegating';

function pose(p, beat) {
  if (p.path.length) return { dir: p.dir, step: 1 + (beat % 4), ...(p.carry && p.dir !== 'back' && { arms: 'paper' }) };
  if (p.at.kind === 'errand') return { dir: 'right' };
  const blink = (beat + p.id.length * 7) % 23 === 0;
  if (!onDuty(p) && !p.guest) return { dir: p.at.dir, arms: ACTIVITIES[p.activity]?.arms, blink, sit: Boolean(p.at.sofa || p.at.sit) };
  // The manager on standby: a coffee, some notes, or just looking around.
  if (!p.agent) return { arms: ['mug', 'desk', 'book', 'desk'][Math.floor(beat / 80) % 4], blink };
  const state = shown(p.agent);
  if (state === 'waiting') return { arms: 'up', blink };
  if (p.guest) return { arms: state === 'reading' ? 'book' : typing(p) ? 'laptop' : 'down', blink };
  if (state === 'thinking') return { arms: 'chin', blink };
  if (state === 'idle') return { arms: 'mug', blink };
  return { arms: 'desk', blink };
}

// Which hand is up: fast while writing, slower while reading or between steps.
const keys = (p, beat) => {
  if (!typing(p)) return null;
  const slow = ['reading', 'working'].includes(shown(p.agent));
  return slow ? (beat % 12 < 8 ? Math.floor(beat / 2) % 2 : null) : beat % 2;
};

const INK = '#2a3042';
const ICONS = {
  waiting: ['#ffd45e', INK, [[3, 1, 2, 4], [3, 6, 2, 2]]],
  error: ['#f28b82', INK, [[1, 1, 2, 2], [5, 1, 2, 2], [3, 3, 2, 3], [1, 6, 2, 2], [5, 6, 2, 2]]],
  // a page, a pencil, a prompt, a magnifier, a plug, a person
  reading: ['#ffffff', '#3f6fb0', [[1, 0, 6, 1], [1, 8, 6, 1], [1, 0, 1, 9], [6, 0, 1, 9], [3, 2, 2, 1], [3, 4, 2, 1], [3, 6, 2, 1]]],
  editing: ['#ffffff', '#b8741a', [[5, 1, 2, 2], [4, 2, 2, 2], [3, 3, 2, 2], [2, 4, 2, 2], [1, 6, 1, 1], [4, 7, 3, 1]]],
  running: ['#2a3042', '#7fe0a0', [[1, 2, 1, 1], [2, 3, 1, 1], [3, 4, 1, 1], [2, 5, 1, 1], [1, 6, 1, 1], [4, 6, 3, 1]]],
  browsing: ['#ffffff', '#2f7fb8', [[2, 0, 3, 1], [2, 4, 3, 1], [1, 1, 1, 3], [5, 1, 1, 3], [5, 5, 1, 1], [6, 6, 2, 2]]],
  connecting: ['#ffffff', '#7a55b8', [[2, 1, 1, 2], [5, 1, 1, 2], [1, 3, 6, 2], [2, 5, 4, 1], [3, 6, 2, 2]]],
  delegating: ['#ffffff', '#3b8a7c', [[3, 1, 2, 3], [1, 5, 6, 3], [2, 4, 4, 1]]],
};
const HEART = [[1, 1, 2, 1], [5, 1, 2, 1], [0, 2, 8, 2], [1, 4, 6, 1], [2, 5, 4, 1], [3, 6, 2, 1]];
function bubble(p, beat, talking) {
  // Beside the head and below the nameplate of the desk behind.
  const x = Math.round(p.x) + 17;
  const y = Math.round(p.y) - 22;
  const happy = p.activity === 'cat' && beat % 40 < 14;
  if (p.path.length || (!p.agent && !talking && !happy)) return;
  const state = p.agent && shown(p.agent);
  const lift = calm.matches ? 0 : Math.floor(beat / 3) % 2;
  const box = (color) => {
    g.fillStyle = INK; g.fillRect(x - 6, y - 1 + lift, 12, 11); g.fillRect(x - 8, y + 4 + lift, 2, 4);
    g.fillStyle = color; g.fillRect(x - 5, y + lift, 10, 9); g.fillRect(x - 7, y + 5 + lift, 2, 2);
  };
  if (talking) {
    box('#ffffff');
    g.fillStyle = '#5a6290';
    g.fillRect(x - 4, y + 2 + lift, 7, 1); g.fillRect(x - 4, y + 4 + lift, 5, 1); g.fillRect(x - 4, y + 6 + lift, 6, 1);
  } else if (happy) {
    box('#ffffff');
    g.fillStyle = '#e0566a';
    for (const [dx, dy, w, h] of HEART) g.fillRect(x - 4 + dx, y + lift + dy, w, h);
  } else if (ICONS[state]) {
    const [color, ink, parts] = ICONS[state];
    box(color);
    g.fillStyle = ink;
    for (const [dx, dy, w, h] of parts) g.fillRect(x - 4 + dx, y + lift + dy, w, h);
  } else if (state === 'thinking') {
    box('#ffffff');
    g.fillStyle = '#5a6290';
    for (let i = 0; i <= Math.floor(beat / 3) % 3; i++) g.fillRect(x - 4 + i * 3, y + 4 + lift, 2, 2);
  }
}

// Who is talking: whoever hands over a task, and people resting together, in turns with a pause.
function speakers(now) {
  const here = [...people.values()].filter((p) => !p.path.length);
  const talking = new Set();
  const circles = new Map();
  const join = (key, p) => circles.set(key, [...circles.get(key) ?? [], p]);
  for (const p of here) {
    if (p.at.kind === 'errand') {
      const giver = people.get(p.at.from);
      talking.add(giver && !giver.path.length && giver.at.kind === 'desk' ? giver : p);
    }
    if (p.at.area) join(p.at.area, p);
    if (p.at.host && hasTime(people.get(p.at.host))) { join(p.at.host, people.get(p.at.host)); join(p.at.host, p); }
  }
  let i = 0;
  for (const circle of circles.values()) {
    const turn = Math.floor(now / 2500 + i++ * 0.4) % (circle.length + 1);
    if (circle.length > 1 && circle[turn]) talking.add(circle[turn]);
  }
  return talking;
}

const rooms = {}; // day and evening
function draw(now) {
  const beat = calm.matches ? 0 : Math.floor(now / BEAT_MS);
  const hour = new Date().getHours();
  const evening = hour < 6 || hour >= 18;
  g.drawImage(rooms[evening] ??= background(evening), 0, 0);
  drawLive(g, beat);

  const things = [
    { z: 207, draw: () => drawLounge(g) },
    { z: 241, draw: () => { drawCounter(g); drawSteam(g, 148, 218, beat); } },
  ];
  for (const [group, desk] of Object.entries(DESKS)) {
    const p = people.get(group);
    const color = cast[group]?.color ?? '#888888';
    const seated = p?.agent && !p.path.length && p.at.kind === 'desk';
    const on = Boolean(seated && p.agent.state !== 'idle');
    things.push({ z: desk.top, draw: () => drawChair(g, group, color) });
    things.push({ z: desk.top + 18, draw: () => {
      drawDesk(g, group, color, on, beat);
      if (seated && pose(p, beat).arms === 'desk') drawHands(g, group, p.look, color, keys(p, beat));
    } });
  }
  for (const p of people.values()) {
    const seated = !p.path.length && p.at.kind === 'desk';
    const sofa = !p.path.length && p.at.sofa;
    things.push({
      z: p.y + (sofa ? 2 : 0) + (p.guest ? 0.5 : 0),
      draw: () => {
        if (!seated && !sofa) drawShadow(g, p.x, p.y);
        g.drawImage(sprite(p.look, p.color, pose(p, beat)), Math.round(p.x) - 10, Math.round(p.y) - 28);
      },
    });
  }
  things.sort((a, b) => a.z - b.z).forEach((t) => t.draw());
  if (evening) drawEvening(g);
  const talking = speakers(now);
  for (const p of people.values()) bubble(p, beat, talking.has(p));

  view.imageSmoothingEnabled = false;
  view.drawImage(art, 0, 0, view.canvas.width, view.canvas.height);
}

let drawn = -1; // the last beat on screen

// Drawn at the next whole scale up and shrunk to fit, so it fills the window and stays crisp.
function fit() {
  const atEnd = chatAtEnd();
  const k = innerWidth < 800 ? innerWidth / W : Math.min(innerWidth / W, innerHeight / H);
  const whole = Math.min(8, Math.max(1, Math.ceil(k * (devicePixelRatio || 1))));
  view.canvas.width = W * whole;
  view.canvas.height = H * whole;
  drawn = -1;
  document.documentElement.style.setProperty('--k', k);
  if (atEnd) $('chat').scrollTop = $('chat').scrollHeight;
}

// Clicking a character or a desk in the room does the same as its nameplate.
function hit(e) {
  const x = e.offsetX * W / e.target.clientWidth;
  const y = e.offsetY * H / e.target.clientHeight;
  const p = [...people.values()].filter((o) => !o.leaving && Math.abs(x - o.x) <= 9 && y <= o.y && y >= o.y - 28).sort((a, b) => b.y - a.y)[0];
  if (p) return { name: p.agent?.name ?? cast[p.group].role, go: () => (p.agent ? visitAgent(p.agent) : useDesk(p.group)) };
  const group = Object.keys(DESKS).find((k) => Math.abs(x - DESKS[k].x) <= 24 && y >= DESKS[k].top - 8 && y <= DESKS[k].top + 19);
  return group && labels.has(group) ? { name: cast[group].role, go: () => useDesk(group) } : null;
}
$('room').onclick = (e) => hit(e)?.go();
$('room').onmousemove = (e) => {
  const found = hit(e);
  e.target.style.cursor = found ? 'pointer' : '';
  e.target.title = found?.name ?? ''; // people walk around, so say who it is
};

addEventListener('resize', fit);
fit();

let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (now - last < 45) return; // about 20 frames a second is plenty for pixel art
  const dt = Math.min((now - last) / 1000, 0.2);
  // Back from a background tab: do not let everyone get up at once.
  if (now - last > 5000) for (const p of people.values()) p.until = now + restTime();
  last = now;
  for (const p of [...people.values()]) {
    send(p, now);
    walk(p, dt, now);
    if (p.leaving && !p.path.length) people.delete(p.id);
  }
  // Between beats there is only something new to show when someone is walking.
  const beat = Math.floor(now / BEAT_MS);
  if (beat === drawn && ![...people.values()].some((p) => p.path.length)) return;
  drawn = beat;
  label();
  draw(now);
}
requestAnimationFrame(loop);

const stream = new EventSource('/stream');
stream.onopen = () => { $('link').hidden = true; };
stream.onerror = () => { $('link').hidden = false; };
stream.onmessage = (e) => update(JSON.parse(e.data));
