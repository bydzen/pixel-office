import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname } from 'node:path';
import { LINKS } from './config.mjs';
import { locate } from './event.mjs';

const ROOT = `${homedir()}/.claude/sessions`;
const STATE = { busy: 'thinking', waiting: 'waiting' }; // anything else is idle
const read = new Map(); // file -> last good content, for when it is just being written

// Is this still the process that wrote the file, and not a later one with the same number?
function isAlive({ pid, procStart }) {
  try { process.kill(pid, 0); } catch (err) { if (err.code !== 'EPERM') return false; }
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    return !procStart || stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19] === String(procStart);
  } catch { return true; } // no /proc on this system
}

// What a session is called in an empty office: its link's name, or else its project's folder.
export function folderName(cwd, links = LINKS, exists = existsSync) {
  const link = links.find((l) => cwd === l.folder || cwd.startsWith(`${l.folder}/`));
  if (link) return link.name;
  let root = cwd;
  while (root !== homedir() && root !== dirname(root) && !exists(`${root}/.git`)) root = dirname(root);
  if (root === homedir() || root === dirname(root)) root = cwd; // not in a repo
  return basename(root).replace(/[^\w.-]/g, '-').replace(/^[.-]+/, '').slice(0, 64) || 'Claude';
}

// The Claude Code sessions open on this computer. Claude Code keeps one small file for each.
// Only the id, folder, status and time are used. The file also has the session's title: never pass it on.
export function openSessions(root = ROOT, alive = isAlive) {
  let names;
  try { names = readdirSync(root).filter((n) => /^\d+\.json$/.test(n)); } catch { names = []; }
  for (const name of read.keys()) if (!names.includes(name)) read.delete(name);
  const open = [];
  for (const name of names) {
    try {
      const { pid, procStart, sessionId, cwd, kind, status, startedAt, statusUpdatedAt } = JSON.parse(readFileSync(`${root}/${name}`, 'utf8'));
      read.set(name, { pid, procStart, sessionId, cwd, kind, status, ts: statusUpdatedAt ?? startedAt });
    } catch { /* keep the last good content */ }
    const s = read.get(name);
    if (!s || !Number.isInteger(s.pid) || s.pid <= 0 || (s.kind ?? 'interactive') !== 'interactive' || !alive(s)) continue;
    const at = typeof s.cwd === 'string' ? locate(s.cwd) : null;
    open.push({ ts: s.ts, pid: s.pid, session: s.sessionId, state: STATE[s.status] ?? 'idle', group: at?.group ?? null, project: at?.project ?? null, folder: typeof s.cwd === 'string' ? folderName(s.cwd) : null });
  }
  return open;
}
