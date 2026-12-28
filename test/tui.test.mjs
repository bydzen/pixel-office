import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Office } from '../src/office.mjs';
import { BEAT_MS, patch, render, shown } from '../src/tui.mjs';

const plain = (lines) => lines.map((l) => l.replace(/\x1b\[[\d;]*m/g, ''));
const ts = Date.now();
function office() {
  const o = new Office();
  o.apply({ ts, session: 's1', event: 'PermissionRequest', state: 'waiting', group: 'mobile', project: 'demo' });
  return o.snapshot();
}

test('every size fits the screen', () => {
  for (const [w, h] of [[200, 60], [100, 60], [80, 24], [40, 20], [10, 5], [1, 1]]) {
    const lines = plain(render(office(), w, h, { now: ts }));
    assert.equal(lines.length, h);
    for (const line of lines) assert.ok(line.length <= w, `${w}x${h}: ${line.length}`);
  }
});

test('shows characters when there is room, and a list when not', () => {
  assert.match(plain(render(office(), 160, 50)).join('\n'), /▀/);
  const small = plain(render(office(), 80, 14)).join('\n');
  assert.doesNotMatch(small, /▀/);
  assert.match(small, /● Mobile Developer +Needs you: demo/);
  assert.match(small, /1 needs you/);
  assert.doesNotMatch(small, /Designer|Office Manager/); // no session, so no name
  assert.match(small, /○ 11 free: [a-z ]+, /);
  assert.match(small, /Mobile Developer {2}I need you on demo/);
});

test('the grid has full rows and the chat does not repeat names', () => {
  const full = new Office();
  Object.keys(full.snapshot().cast).forEach((group, i) => full.apply({ ts, session: `s${i}`, event: 'PreToolUse', state: 'waiting', group, project: 'demo' }));
  const o = full.snapshot();
  const m = o.messages.find((l) => l.name === 'Mobile Developer');
  const messages = [m, { ...m, id: 2, text: 'Next line' }];
  const lines = plain(render({ ...o, messages }, 179, 44, { now: ts }));
  assert.equal(lines.filter((l) => /Office Manager|Designer/.test(l)).length, 2);
  assert.match(lines.find((l) => l.includes('Next line')), /^ +\d\d:\d\d +Mobile Developer +Next line *$/);
  assert.match(lines[lines.findIndex((l) => l.includes('Next line')) + 1], /^ +I need you on demo *$/);
});

test('free people come after the desks, do different things and are not counted', () => {
  const o = new Office({ empty: true });
  o.sync([{ ts, session: 's1', state: 'idle', group: null, project: null, folder: 'shop' }], ts);
  const lines = plain(render(o.snapshot(), 198, 51, { now: ts }));
  const names = lines.filter((l) => /Free/.test(l)).join(' ').trim().split(/ {2,}/);
  assert.deepEqual(names, ['shop', ...Array(11).fill('Free')]);
  assert.match(lines[0], /1 ready$/);
  assert.doesNotMatch(lines[0], /working|11|12/);
  const doing = lines.join('\n').match(/Having a coffee|Reading a book|Scrolling on the phone|Stretching|Enjoying the view|Picking a book|Getting some water|Petting the cat|Watering the plants/g);
  assert.equal(doing.length, 11);
  assert.ok(new Set(doing).size >= 6);
  assert.notEqual(plain(render(o.snapshot(), 198, 51, { now: ts + 60_000 })).join('\n'), lines.join('\n'));
});

test('people at their desk move, and only then the screen changes', () => {
  const o = new Office();
  o.apply({ ts, session: 's1', event: 'PreToolUse', state: 'editing', group: 'mobile', project: 'demo' });
  const at = (beat, h) => render(o.snapshot(), 179, h, { now: Math.ceil(ts / BEAT_MS) * BEAT_MS + beat * BEAT_MS }).join('\n');
  assert.notEqual(at(0, 44), at(1, 44));
  assert.equal(at(0, 20), at(1, 20));
});

test('the newest message is at the top left, the oldest at the bottom right', () => {
  const o = office();
  const messages = Array.from({ length: 50 }, (_, i) => ({ ...o.messages[0], id: i, text: `Line ${i}.` }));
  const chat = (w, h) => plain(render({ ...o, messages }, w, h, { now: ts })).map((l) => l.match(/Line \d+/g)).filter(Boolean);
  const wide = chat(179, 44);
  assert.deepEqual(wide[0], ['Line 49', `Line ${49 - wide.length}`]);
  assert.deepEqual(wide.at(-1), [`Line ${50 - wide.length}`, `Line ${50 - wide.length * 2}`]);
  assert.deepEqual(chat(80, 24)[0], ['Line 49']);
});

// Plays what is sent on a small pretend screen.
function play(screen, sent) {
  let [x, y, style] = [0, 0, ''];
  for (const part of sent.split(/(\x1b\[[\d;]*[mH])/)) {
    const move = part.match(/^\x1b\[(\d+);(\d+)H$/);
    if (move) [y, x] = [move[1] - 1, move[2] - 1];
    else if (part === '\x1b[0m') style = '';
    else if (part.startsWith('\x1b')) style = part.includes(';48;') ? part : style + part;
    else for (const char of part) {
      if (style || char !== ' ') screen.set(`${y},${x}`, style + char);
      else screen.delete(`${y},${x}`);
      x++;
    }
  }
  return screen;
}
const sorted = (screen) => [...screen].sort(([a], [b]) => (a < b ? -1 : 1));

test('sending only what changed gives the same screen as sending everything', () => {
  const o = new Office();
  const screen = new Map();
  let before = [];
  const states = ['thinking', 'editing', 'waiting', 'error', 'reading', 'idle'];
  for (let beat = 0; beat < 60; beat++) {
    const now = ts + beat * BEAT_MS;
    if (beat % 10 === 0) o.apply({ ts: now, session: 's1', event: 'PreToolUse', state: states[beat / 10], group: 'mobile', project: beat % 20 ? 'demo' : 'a-longer-name' });
    const lines = render(o.snapshot(), 179, 44, { now, closed: beat === 35 });
    play(screen, patch(before, lines));
    assert.deepEqual(sorted(screen), sorted(play(new Map(), patch([], lines))), `beat ${beat}`);
    before = lines;
  }
  assert.equal(patch(before, before), '');
});

test('between two steps an agent is working', () => {
  const a = { state: 'thinking', doing: 'reading', doingAt: ts, ts, group: 'hub' };
  assert.equal(shown(a, ts + 1000), 'reading');
  assert.equal(shown(a, ts + 5000), 'working');
});
