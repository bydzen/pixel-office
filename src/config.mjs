import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { MANAGER, TEAM } from './team.mjs';

export const HOST = '127.0.0.1';
export const PORT = Number(process.env.PIXEL_OFFICE_PORT) || 4777;
export const CONFIG_FILE = process.env.PIXEL_OFFICE_CONFIG || `${process.env.XDG_CONFIG_HOME || `${homedir()}/.config`}/pixel-office/config.json`;

export const expand = (path) => path.replace(/^~(?=\/|$)/, homedir()).replace(/(?<=.)\/+$/, '');

// The config file, or null when there is none.
export function readConfig() {
  let raw;
  try { raw = readFileSync(CONFIG_FILE, 'utf8'); } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
  try { return JSON.parse(raw); } catch (err) { throw new Error(`${CONFIG_FILE} is not valid JSON: ${err.message}`); }
}

// The ready-made office, also used without a config file.
export const readyMade = (workspace, ids = Object.keys(TEAM)) => ({
  workspace,
  manager: [workspace],
  desks: Object.fromEntries(ids.map((id) => [id, { role: TEAM[id].role, job: TEAM[id].job, folder: `${workspace}/${id}`, ...(TEAM[id].quiet && { quiet: true }) }])),
  links: [],
});

const config = readConfig() ?? readyMade('~/pixel-office-workspace');
const desks = Object.entries(config.desks ?? {}).filter(([id]) => Object.hasOwn(TEAM, id));

// An empty office has no fixed team: each project gets a free desk while it has a session.
export const EMPTY = config.empty === true;
export const WORKSPACE = expand(config.workspace);
export const MANAGER_FOLDERS = (config.manager ?? [config.workspace]).map(expand);
export const LINKS = (config.links ?? []).map((l) => ({ ...l, folder: expand(l.folder) }));

// Who works here: desk -> role, job and color. "hub" is the manager.
export const CAST = { hub: { ...MANAGER } };
// Where they work: desk -> folder, the folder a new session starts in, and quiet.
export const PLACES = { hub: { start: MANAGER_FOLDERS[0] } };
if (!EMPTY) {
  for (const [id, d] of desks) {
    CAST[id] = { role: d.role ?? TEAM[id].role, job: d.job ?? TEAM[id].job, color: d.color ?? TEAM[id].color };
    PLACES[id] = { folder: expand(d.folder), start: expand(d.start ?? d.folder), quiet: d.quiet === true };
  }
}

export const STATES = ['idle', 'thinking', 'reading', 'editing', 'running', 'browsing', 'delegating', 'connecting', 'waiting', 'error'];
