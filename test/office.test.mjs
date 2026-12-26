import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKSPACE } from '../src/config.mjs';
import { toEvent } from '../src/event.mjs';
import { Office } from '../src/office.mjs';

const yes = () => true;
const hook = (event, extra = {}) => ({ session_id: 's1', cwd: `${WORKSPACE}/hub`, hook_event_name: event, ...extra });

test('only safe fields leave the hook', () => {
  const e = toEvent(hook('PreToolUse', {
    tool_name: 'Bash',
    tool_input: { command: 'cd ~/workspace/personal/tools/moncli && TOKEN=hunter2 make' },
    prompt: 'hunter2',
  }), 1, yes);
  assert.deepEqual(e, { ts: 1, session: 's1', agent: null, type: null, event: 'PreToolUse', state: 'running', group: 'personal/tools', project: 'moncli' });
});

test('hubs, unknown folders and unreal projects are handled', () => {
  const at = (file_path, exists) => {
    const { group, project } = toEvent(hook('PreToolUse', { cwd: '/tmp', tool_name: 'Read', tool_input: { file_path } }), 1, exists);
    return [group, project];
  };
  assert.deepEqual(at(`${WORKSPACE}/work/hub/AGENTS.md`, yes), ['hub', null]);
  assert.deepEqual(at(`${WORKSPACE}/archive/code/x`, yes), [null, null]);
  assert.deepEqual(at(`${WORKSPACE}/work/ops/nope`, () => false), ['work/ops', null]);
  assert.deepEqual(at('/etc/hosts', yes), [null, null]);
});

test('a session is handed off to the right desk and stays there', () => {
  const o = new Office();
  const send = (ts, state, group, project = null) => o.apply({ ts, session: 's1', event: 'PreToolUse', state, group, project });
  send(1, 'reading', 'hub');
  assert.equal(o.agents.get('s1').name, 'Office Manager');
  send(2, 'reading', 'personal/memory', 'obsidian');
  assert.equal(o.agents.get('s1').group, 'hub');
  send(3, 'editing', 'personal/tools', 'moncli');
  assert.equal(o.agents.get('s1').name, 'Toolsmith');
  assert.ok(o.messages.some((m) => m.name === 'Office Manager' && m.text === 'Toolsmith, this one is yours: moncli'));
  send(4, 'reading', 'hub');
  assert.equal(o.agents.get('s1').group, 'personal/tools');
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
  o.apply({ ts: 1, session: 's1', event: 'x', state: 'thinking', group: 'work/ops' });
  o.apply({ ts: 2, session: 's1', agent: 'a1', type: 'Explore', event: 'SubagentStart', state: 'thinking', group: null });
  assert.equal(o.agents.get('s1/a1').group, 'work/ops');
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
