import { execFile } from 'node:child_process';
import { homedir } from 'node:os';
import { CAST, PLACES } from './config.mjs';

// Runs one herdr command and resolves to its result. No shell is involved.
const within = (timeout) => (...args) => new Promise((done, fail) => {
  execFile('herdr', args, { timeout }, (err, out, stderr) => {
    if (err) return fail(new Error(stderr.trim() || err.message));
    try { done(out.trim() ? JSON.parse(out).result : null); } catch (e) { fail(e); }
  });
});
const herdr = within(45_000); // starting Claude Code takes a while
export const quick = within(2000);

const hasClaude = (pane, run) => run('agent', 'get', pane).then((r) => r?.agent?.agent === 'claude', () => false);

// Starts Claude Code for a group in a new herdr tab, then goes there.
export async function openAgent(group, run = herdr) {
  // Sessions only show up in the office when they start in a folder with its hooks.
  const { start: cwd, folder } = PLACES[group];
  const label = CAST[group].role.toLowerCase().replaceAll(' ', '-');
  const { root_pane: { pane_id: pane } } = await run('tab', 'create', '--cwd', cwd, '--label', label, '--env', `PIXEL_OFFICE_DESK=${group}`, '--no-focus');
  const about = group === 'hub' ? [] : ['--', '--append-system-prompt', `The user opened this session for work in ${folder.replace(homedir(), '~')}. Ask which project when it is unclear.`];
  try {
    await run('agent', 'start', `office-${Date.now().toString(36)}`, '--kind', 'claude', '--pane', pane, ...about);
  } catch (err) {
    // Claude may be there with a question of its own, so keep the tab in that case.
    if (!await hasClaude(pane, run)) {
      await run('pane', 'close', pane).catch(() => {});
      throw err;
    }
  }
  await run('agent', 'focus', pane);
}

// Both resolve to false when Claude Code is no longer in that pane.
export async function focusAgent(pane, run = herdr) {
  if (!await hasClaude(pane, run)) return false;
  await run('agent', 'focus', pane);
  return true;
}

export async function closeAgent(pane, run = herdr) {
  if (!await hasClaude(pane, run)) return false;
  await run('pane', 'close', pane);
  return true;
}
