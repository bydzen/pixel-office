import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { WORKSPACE } from '../src/config.mjs';
import { toEvent } from '../src/event.mjs';
import { closeAgent, openAgent } from '../src/herdr.mjs';
import { Notifier } from '../src/notify.mjs';
import { Office } from '../src/office.mjs';
import { folderName, openSessions } from '../src/sessions.mjs';
import { Spaces } from '../src/spaces.mjs';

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

test('in an empty office every session has its own desk, named after its folder', () => {
  const o = new Office({ empty: true });
  const open = (n, folder) => ({ ts: 1, session: `s${n}`, state: 'idle', group: 'hub', project: null, folder });
  const team = () => Object.values(o.snapshot().cast).map((c) => c.role);
  assert.deepEqual(team(), []);
  assert.equal(Object.keys(o.snapshot().people).length, 12); // one person per desk, also without a session
  const all = [open(1, 'team-hub'), open(2, 'team-hub'), open(3, 'shop')];
  o.sync(all, 2);
  assert.deepEqual(team(), ['team-hub', 'team-hub 2', 'shop']);
  assert.equal(new Set([...o.agents.values()].map((a) => a.group)).size, 3);
  // Work in another project shows in the status, and the desk stays.
  const before = o.agents.get('s2').group;
  const send = (ts, event, project) => o.apply({ ts, session: 's2', event, state: 'thinking', group: 'hub', project });
  send(3, 'PreToolUse', 'shop');
  send(4, 'PreToolUse', 'team-hub');
  assert.deepEqual([o.agents.get('s2').group, o.agents.get('s2').project], [before, 'shop']);
  send(5, 'UserPromptSubmit', 'team-hub');
  assert.equal(o.agents.get('s2').project, null);
  o.sync(all.slice(1), 6);
  assert.deepEqual(team(), ['team-hub 2', 'shop']);
});

test('a desk is named after the herdr space, and the line below adds what the name does not say', () => {
  const o = new Office({ empty: true });
  const open = (n, space) => ({ ts: 1, session: `s${n}`, state: 'idle', group: 'hub', project: null, folder: 'team-hub', space, pane: `w${n}a:p1` });
  const shows = () => o.snapshot().agents.map((a) => [a.name, a.project]);
  o.sync([open(1, 'team-hub'), open(2, 'Shop work'), open(3, 'Shop work'), open(4, null)], 2);
  assert.deepEqual(shows(), [['team-hub', null], ['Shop work', 'team-hub'], ['Shop work 2', 'team-hub'], ['team-hub 2', null]]);
  assert.equal(o.agents.get('s2').pane, 'w2a:p1');
  o.apply({ ts: 3, session: 's2', event: 'PreToolUse', state: 'editing', group: 'hub', project: 'shop', pane: 'w2a:p1' });
  assert.equal(o.messages.at(-1).name, 'Shop work');
  assert.equal(o.sync([open(1, 'shop'), open(2, 'shop'), open(3, 'Shop work'), open(4, null)], 4), true);
  assert.deepEqual(shows(), [['shop', 'team-hub'], ['shop 2', null], ['Shop work 2', 'team-hub'], ['team-hub 2', null]]);
});

test('sessions are matched to their pane once, and a new name of a space is picked up', async () => {
  const log = [];
  let label = 'shop';
  const s = new Spaces(async (...args) => {
    log.push(args.slice(0, 2).join(' '));
    if (args[0] === 'workspace') return { workspaces: [{ workspace_id: 'w1', label }] };
    if (args[1] === 'list') return { panes: [{ pane_id: 'w1:p1', workspace_id: 'w1' }, { pane_id: 'w1:p2', workspace_id: 'w1', agent: 'claude' }, { pane_id: 'w1:p3', workspace_id: 'w1', agent: 'codex' }] };
    return { process_info: { foreground_processes: [{ pid: 7 }] } };
  });
  const open = [{ pid: 7 }, { pid: 8 }]; // 8 is not in herdr
  await s.refresh(open, 0);
  assert.deepEqual(s.addTo(open), [{ pid: 7, pane: 'w1:p2', space: 'shop' }, { pid: 8, pane: null, space: null }]);
  assert.deepEqual(log.splice(0), ['workspace list', 'pane list', 'pane process-info']);
  label = 'store\x1b';
  await s.refresh(open, 5000);
  assert.deepEqual(log, []);
  await s.refresh(open, 11_000);
  assert.deepEqual(log, ['workspace list', 'pane list']);
  assert.equal(s.addTo(open)[0].space, 'store');
});

test('without herdr there are no spaces', async () => {
  const s = new Spaces(async () => { throw new Error('ENOENT'); });
  await s.refresh([{ pid: 7 }]);
  assert.deepEqual(s.addTo([{ pid: 7 }]), [{ pid: 7, pane: null, space: null }]);
});

test('an event before the list of sessions gets its name later', () => {
  const o = new Office({ empty: true });
  o.apply({ ts: 1, session: 's1', event: 'SessionStart', state: 'idle', group: null });
  assert.equal(o.agents.get('s1').name, 'Claude');
  o.sync([{ ts: 1, session: 's1', state: 'idle', group: null, project: null, folder: 'shop' }], 2);
  assert.equal(o.snapshot().cast[o.agents.get('s1').group].role, 'shop');
});

test('when all desks are taken a session stands at the last one until a desk is free', () => {
  const o = new Office({ empty: true });
  const all = Array.from({ length: 13 }, (_, i) => ({ ts: 1, session: `s${i}`, state: 'idle', group: null, project: null, folder: `p${i}` }));
  o.sync(all, 2);
  assert.equal(Object.keys(o.snapshot().cast).length, 12);
  assert.equal(o.agents.get('s12').group, o.agents.get('s11').group);
  const freed = o.agents.get('s0').group;
  o.sync(all.slice(1), 3);
  assert.equal(o.agents.get('s12').group, freed);
  assert.equal(o.snapshot().cast[freed].role, 'p12');
});

test('a session is called after its link or its repo, not a folder inside it', () => {
  const links = [{ folder: '/w/team/hub', name: 'team-hub' }];
  const name = (cwd) => folderName(cwd, links, (path) => path === '/w/shop/.git');
  assert.deepEqual(['/w/team/hub', '/w/shop/src/ui', '/w/my notes'].map(name), ['team-hub', 'shop', 'my-notes']);
});

test('a linked project belongs to its desk', () => {
  const { group, project } = toEvent(hook('PreToolUse', { tool_name: 'Bash', tool_input: { command: 'cd ~/code/shop/src && make' } }), 1, yes);
  assert.deepEqual([group, project], ['frontend', 'shop']);
});

test('open sessions are in without any event, stay while idle, and leave when closed', () => {
  const o = new Office();
  const s1 = { ts: 1, session: 's1', state: 'idle', group: 'devops', project: null };
  const s2 = { ...s1, session: 's2' };
  assert.equal(o.sync([s1, s2], 2), true);
  assert.equal(o.sync([s1, s2], 3), false);
  o.sweep(5 * 60 * 60_000);
  assert.deepEqual([...o.agents.values()].map((a) => [a.name, a.state]), [['DevOps Engineer', 'idle'], ['DevOps Engineer 2', 'idle']]);
  o.sync([{ ...s1, ts: 4, state: 'thinking' }, s2], 5);
  assert.equal(o.agents.get('s1').state, 'thinking');
  o.sync([s2], 6);
  assert.deepEqual([...o.agents.keys()], ['s2']);
});

test('hooks win over the file of a session, which wins over a missing SessionEnd', () => {
  const o = new Office();
  const file = { ts: 10, session: 's1', state: 'idle', group: 'hub', project: null };
  o.sync([file], 11);
  // Sent before the file was last written, but it is the first event.
  assert.equal(o.apply({ ts: 9, session: 's1', event: 'PreToolUse', state: 'editing', group: 'qa', project: 'moncli' }), true);
  assert.equal(o.sync([{ ...file, ts: 12 }], 13), false);
  assert.deepEqual([o.agents.get('s1').group, o.agents.get('s1').state], ['qa', 'editing']);
  o.sync([], 14);
  assert.equal(o.agents.size, 0);
});

test('only live interactive sessions count, and their title is left out', () => {
  const root = mkdtempSync(`${tmpdir()}/pixel-office-`);
  try {
    const write = (pid, extra) => writeFileSync(`${root}/${pid}.json`, JSON.stringify({ pid, sessionId: `s${pid}`, cwd: `${WORKSPACE}/qa`, kind: 'interactive', name: 'hunter2', status: 'busy', statusUpdatedAt: 5, ...extra }));
    write(1);
    write(2);
    write(3, { kind: 'bg' });
    writeFileSync(`${root}/1.abc.key`, 'hunter2');
    const open = () => openSessions(root, ({ pid }) => pid !== 2);
    const s1 = { ts: 5, pid: 1, session: 's1', state: 'thinking', group: 'qa', project: null, folder: 'qa' };
    assert.deepEqual(open(), [s1]);
    writeFileSync(`${root}/1.json`, '{"pid":'); // being written
    assert.deepEqual(open(), [s1]);
  } finally { rmSync(root, { recursive: true }); }
});
