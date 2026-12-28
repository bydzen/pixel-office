import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKSPACE } from '../src/config.mjs';
import { toEvent } from '../src/event.mjs';
import { closeAgent, openAgent } from '../src/herdr.mjs';
import { Notifier } from '../src/notify.mjs';
import { Office } from '../src/office.mjs';

const yes = () => true;
const hook = (event, extra = {}) => ({ session_id: 's1', cwd: `${WORKSPACE}/hub`, hook_event_name: event, ...extra });

test('only safe fields leave the hook', () => {
  const e = toEvent(hook('PreToolUse', {
    tool_name: 'Bash',
    tool_input: { command: 'cd ~/workspace/qa/moncli && TOKEN=hunter2 make' },
    prompt: 'hunter2',
  }), 1, yes, { HERDR_PANE_ID: 'w1:p2', TOKEN: 'hunter2' });
  assert.deepEqual(e, { ts: 1, session: 's1', agent: null, type: null, event: 'PreToolUse', state: 'running', group: 'qa', project: 'moncli', pane: 'w1:p2' });
});

test('hubs, unknown folders and unreal projects are handled', () => {
  const at = (file_path, exists) => {
    const { group, project } = toEvent(hook('PreToolUse', { cwd: '/tmp', tool_name: 'Read', tool_input: { file_path } }), 1, exists);
    return [group, project];
  };
  assert.deepEqual(at(`${WORKSPACE}/hub/AGENTS.md`, yes), ['hub', null]);
  assert.deepEqual(at(`${WORKSPACE}/archive/code/x`, yes), [null, null]);
  assert.deepEqual(at(`${WORKSPACE}/devops/nope`, () => false), ['devops', null]);
  assert.deepEqual(at('/etc/hosts', yes), [null, null]);
});

test('a session is handed off to the right desk and stays there', () => {
  const o = new Office();
  const send = (ts, state, group, project = null) => o.apply({ ts, session: 's1', event: 'PreToolUse', state, group, project });
  send(1, 'reading', 'hub');
  assert.equal(o.agents.get('s1').name, 'Office Manager');
  send(2, 'reading', 'librarian', 'obsidian');
  assert.equal(o.agents.get('s1').group, 'hub');
  send(3, 'editing', 'qa', 'moncli');
  assert.equal(o.agents.get('s1').name, 'QA Tester');
  assert.ok(o.messages.some((m) => m.name === 'Office Manager' && m.text === 'QA Tester, this one is yours: moncli'));
  send(4, 'reading', 'hub');
  assert.equal(o.agents.get('s1').group, 'qa');
});

test('late events are ignored, also after leaving', () => {
  const o = new Office();
  const send = (ts, state) => o.apply({ ts, session: 's1', event: 'x', state, group: 'hub' });
  send(5, 'idle');
  assert.equal(send(4, 'running'), false);
  send(6, 'gone');
  assert.equal(send(5, 'running'), false);
  assert.equal(o.agents.size, 0);
});

test('interns join their boss and leave with them', () => {
  const o = new Office();
  o.apply({ ts: 1, session: 's1', event: 'x', state: 'thinking', group: 'devops' });
  o.apply({ ts: 2, session: 's1', agent: 'a1', type: 'Explore', event: 'SubagentStart', state: 'thinking', group: null });
  assert.equal(o.agents.get('s1/a1').group, 'devops');
  o.apply({ ts: 3, session: 's1', event: 'SessionEnd', state: 'gone' });
  assert.equal(o.agents.size, 0);
});

test('bad events are rejected and quiet sessions are swept', () => {
  const o = new Office();
  assert.equal(o.apply(null), false);
  assert.equal(o.apply({ ts: 1, session: 's1', state: '<b>', group: 'hub' }), false);
  o.apply({ ts: 1, session: 's1', event: 'x', state: 'running', group: 'constructor' });
  assert.equal(o.agents.get('s1').group, 'hub');
  o.sweep(16 * 60_000);
  assert.equal(o.agents.get('s1').state, 'idle');
  o.sweep(3 * 60 * 60_000);
  assert.equal(o.agents.size, 0);
});

test('the last tool is remembered while thinking', () => {
  const o = new Office();
  const send = (ts, event, state) => o.apply({ ts, session: 's1', event, state, group: 'hub' });
  send(1, 'PreToolUse', 'reading');
  send(2, 'PostToolUse', 'thinking');
  assert.equal(o.agents.get('s1').doing, 'reading');
  send(3, 'UserPromptSubmit', 'thinking');
  assert.equal(o.agents.get('s1').doing, null);
});

test('a project beats the vault and the hub in one command', () => {
  const command = 'cat ~/workspace/hub/AGENTS.md ~/workspace/librarian/obsidian/Home.md ~/workspace/devops/wp-ops/README.md';
  assert.equal(toEvent(hook('PreToolUse', { tool_name: 'Bash', tool_input: { command } }), 1, yes).group, 'devops');
});

test('the same line is not said twice in a row, except when waiting', () => {
  const o = new Office();
  const send = (min, state) => o.apply({ ts: min * 60_000 + 1, session: 's1', event: 'PreToolUse', state, group: 'devops' });
  send(0, 'running'); send(5, 'running');
  assert.equal(o.messages.length, 1);
  send(6, 'waiting'); send(9, 'waiting');
  assert.equal(o.messages.length, 3);
});

test('a quiet intern leaves, its boss stays', () => {
  const o = new Office();
  o.apply({ ts: 1, session: 's1', event: 'x', state: 'idle', group: 'devops' });
  o.apply({ ts: 2, session: 's1', agent: 'a1', event: 'SubagentStart', state: 'thinking' });
  o.sweep(16 * 60_000);
  assert.deepEqual([...o.agents.keys()], ['s1']);
});

test('a cancelled question stops the waiting, an open one does not', async () => {
  const o = new Office();
  o.apply({ ts: 5000, session: 's1', event: 'PermissionRequest', state: 'waiting', group: 'hub' });
  for (const wrote of [0, 5016]) assert.equal(await o.checkWaiting(async () => wrote), false);
  assert.equal(await o.checkWaiting(async () => 19_000), true);
  assert.equal(o.agents.get('s1').state, 'idle');
});

test('one notification per question, only when it stays open, closed when answered', async () => {
  const log = [];
  const n = new Notifier({ show: async (title, body) => { log.push(`${title}: ${body}`); return '7'; }, close: async (id) => log.push(`close ${id}`) });
  const agent = { id: 's1', name: 'QA Tester', project: 'moncli', state: 'waiting' };
  await n.check([agent], 0);
  await n.check([{ ...agent, state: 'thinking' }], 2000);
  assert.deepEqual(log, []);
  for (const at of [4000, 9000, 11000]) await n.check([agent], at);
  await n.check([], 13000);
  assert.deepEqual(log, ['QA Tester needs you: moncli', 'close 7']);
});

test('the last tool and its time are kept between steps, until the turn ends', () => {
  const o = new Office();
  const send = (ts, event, state) => { o.apply({ ts, session: 's1', event, state, group: 'devops' }); return o.agents.get('s1'); };
  send(1, 'PreToolUse', 'running');
  const { doing, doingAt } = send(2, 'PostToolUse', 'thinking');
  assert.deepEqual([doing, doingAt], ['running', 1]);
  assert.equal(send(3, 'Stop', 'idle').doing, null);
});

test('a session opened from a desk starts there, and only then', () => {
  const env = { PIXEL_OFFICE_DESK: 'qa' };
  assert.equal(toEvent(hook('SessionStart'), 1, yes, env).group, 'qa');
  assert.equal(toEvent(hook('UserPromptSubmit'), 1, yes, env).group, 'hub');
  assert.equal(toEvent(hook('SessionStart'), 1, yes, { PIXEL_OFFICE_DESK: 'nope' }).group, 'hub');
});

test('only real pane ids are kept', () => {
  const o = new Office();
  const pane = (ts, value) => { o.apply({ ts, session: 's1', event: 'x', state: 'idle', group: 'hub', pane: value }); return o.agents.get('s1').pane; };
  assert.equal(pane(1, 'wW:p6'), 'wW:p6');
  assert.equal(pane(2, '--help'), null);
});

// Stands in for herdr: `agent` is what runs in the pane, `fail` makes the start fail.
const fakeHerdr = ({ agent = 'claude', fail = false } = {}) => {
  const log = [];
  const run = async (...args) => {
    const cmd = args.slice(0, 2).join(' ');
    log.push(cmd);
    if (cmd === 'tab create') assert.match(args[args.indexOf('--label') + 1], /^[a-z]+(-[a-z]+)*$/);
    if (cmd === 'tab create') return { root_pane: { pane_id: 'w1:p9' } };
    if (cmd === 'agent start' && fail) throw new Error('no');
    if (cmd === 'agent get') return { agent: { agent } };
  };
  return { log, run };
};

test('opening goes to the new agent, and a failed start leaves no tab behind', async () => {
  const good = fakeHerdr();
  await openAgent('qa', good.run);
  assert.deepEqual(good.log, ['tab create', 'agent start', 'agent focus']);
  const bad = fakeHerdr({ agent: null, fail: true });
  await assert.rejects(openAgent('hub', bad.run));
  assert.equal(bad.log.at(-1), 'pane close');
});

test('a pane without Claude Code is never closed', async () => {
  const h = fakeHerdr({ agent: 'codex' });
  assert.equal(await closeAgent('w1:p9', h.run), false);
  assert.deepEqual(h.log, ['agent get']);
});

test('an empty office fills with projects, and their desks are free again afterwards', () => {
  const o = new Office({ empty: true });
  const send = (session, ts, state, project) => o.apply({ ts, session, event: 'PreToolUse', state, group: 'hub', project });
  const team = () => Object.values(o.snapshot().cast).map((c) => c.role);
  assert.deepEqual(team(), []);
  send('s1', 1, 'reading');
  assert.deepEqual(team(), ['Office Manager']);
  send('s1', 2, 'reading', 'shop');
  assert.deepEqual(team(), ['shop']);
  send('s2', 3, 'reading', 'blog');
  send('s3', 4, 'reading', 'shop');
  assert.deepEqual(team(), ['shop', 'blog']);
  for (const s of ['s1', 's3']) send(s, 5, 'gone');
  assert.deepEqual(team(), ['blog']);
  for (let i = 0; i < 12; i++) send(`t${i}`, 6, 'reading', `p${i}`);
  assert.equal(team().length, 12); // all desks taken: the rest stay with the manager
  assert.equal(o.agents.get('t11').project, 'p11');
});

test('a linked project belongs to its desk', () => {
  const { group, project } = toEvent(hook('PreToolUse', { tool_name: 'Bash', tool_input: { command: 'cd ~/code/shop/src && make' } }), 1, yes);
  assert.deepEqual([group, project], ['frontend', 'shop']);
});
