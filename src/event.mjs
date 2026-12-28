import { statSync } from 'node:fs';
import { CAST, EMPTY, LINKS, MANAGER_FOLDERS, PLACES, expand } from './config.mjs';

const TOOL_STATE = {
  Read: 'reading', Grep: 'reading', Glob: 'reading', LSP: 'reading',
  Edit: 'editing', Write: 'editing', NotebookEdit: 'editing',
  Bash: 'running', Monitor: 'running',
  WebSearch: 'browsing', WebFetch: 'browsing',
  Agent: 'delegating', Task: 'delegating',
  AskUserQuestion: 'waiting', ExitPlanMode: 'waiting',
};
const NEEDS_USER = ['permission_prompt', 'agent_needs_input', 'elicitation_dialog', 'elicitation_url_dialog'];

const isDirectory = (path) => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
const inside = (path, folder) => path === folder || path.startsWith(`${folder}/`);

// Every folder that belongs to someone, the deepest first.
const AREAS = [
  ...LINKS.map((l) => ({ folder: l.folder, group: EMPTY || !Object.hasOwn(CAST, l.desk) ? 'hub' : l.desk, project: l.name })),
  ...Object.entries(PLACES).filter(([, p]) => p.folder).map(([group, p]) => ({ folder: p.folder, group })),
  ...MANAGER_FOLDERS.map((folder) => ({ folder, group: 'hub' })),
].sort((a, b) => b.folder.length - a.folder.length);

// Path -> { group, project }, or null when it is not in a known folder.
// Only names of real folders count as a project, so no file name gets out.
export function locate(path, exists = isDirectory) {
  const area = path && AREAS.find((a) => inside(path, a.folder));
  if (!area) return null;
  const { group } = area;
  if (area.project) return { group, project: area.project };
  if (group === 'hub' && !EMPTY) return { group, project: null };
  const [project] = path.slice(area.folder.length + 1).split('/');
  const real = /^\w[\w.-]{0,63}$/.test(project) && exists(`${area.folder}/${project}`);
  return { group, project: real ? project : null };
}

function place(input, exists) {
  const tool = input.tool_input ?? {};
  const paths = [tool.file_path, tool.notebook_path, tool.path];
  if (typeof tool.command === 'string') {
    for (const [path] of tool.command.matchAll(/(?:~|\$HOME|\$\{HOME\}|(?<![\w.~}/-]))\/[\w./-]+/g)) {
      paths.push(expand(path.replace(/^\$(HOME|\{HOME\})/, '~')));
    }
  }
  const found = paths.filter((p) => typeof p === 'string').map((p) => locate(p, exists)).filter(Boolean);
  // The manager's folders and the notes are looked up in every task, so a project beats them.
  const work = found.filter((p) => p.group !== 'hub' || p.project);
  return work.find((p) => !PLACES[p.group].quiet) ?? work[0] ?? found[0] ?? locate(input.cwd, exists);
}

function stateOf(input) {
  switch (input.hook_event_name) {
    case 'SessionStart': return input.source === 'compact' ? null : 'idle';
    case 'UserPromptSubmit':
    case 'PostToolUse':
    case 'PostToolUseFailure':
    case 'SubagentStart': return 'thinking';
    case 'PreToolUse':
      if (input.tool_name?.startsWith('mcp__')) return 'connecting';
      return TOOL_STATE[input.tool_name] ?? 'thinking';
    case 'PermissionRequest': return 'waiting';
    case 'Notification':
      if (NEEDS_USER.includes(input.notification_type)) return 'waiting';
      return input.notification_type === 'idle_prompt' ? 'idle' : null;
    case 'Stop': return 'idle';
    case 'StopFailure': return 'error';
    case 'SubagentStop':
    case 'SessionEnd': return 'gone';
    default: return null;
  }
}

// Hook input -> the only fields that ever leave the hook. Prompts, commands, file names,
// file contents and tool results must never be added here.
export function toEvent(input, ts = Date.now(), exists = isDirectory, env = process.env) {
  const state = stateOf(input);
  if (!state || !input.session_id) return null;
  // A session opened from an empty desk starts at that desk.
  const desk = input.hook_event_name === 'SessionStart' && Object.hasOwn(CAST, env.PIXEL_OFFICE_DESK ?? '') ? env.PIXEL_OFFICE_DESK : null;
  const at = desk ? { group: desk, project: null } : place(input, exists);
  return {
    ts,
    session: input.session_id,
    agent: input.agent_id ?? null,
    type: input.agent_id ? input.agent_type ?? null : null,
    event: input.hook_event_name,
    state,
    group: at?.group ?? null,
    project: at?.project ?? null,
    pane: env.HERDR_PANE_ID ?? null,
  };
}
