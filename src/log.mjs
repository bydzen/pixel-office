import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';

const ROOT = `${homedir()}/.claude/projects`;
const found = new Map(); // session -> path

// When Claude Code last wrote to a session's log, in ms, or 0 when unknown.
// Only the modified time is used. The log holds the whole conversation: never open it.
export async function lastWrite(session) {
  if (!/^[0-9a-f-]{36}$/.test(session)) return 0;
  const time = (path) => stat(path).then((s) => s.mtimeMs, () => 0);
  if (found.has(session)) return time(found.get(session));
  for (const dir of await readdir(ROOT).catch(() => [])) {
    const path = `${ROOT}/${dir}/${session}.jsonl`;
    const at = await time(path);
    if (at) { found.set(session, path); return at; }
  }
  return 0;
}
