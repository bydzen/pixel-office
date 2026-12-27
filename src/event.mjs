import { existsSync } from 'node:fs';
import { CAST, WORKSPACE } from './config.mjs';

const TOOL_STATE = {
  Read: 'reading', Grep: 'reading', Glob: 'reading', LSP: 'reading',
  Edit: 'editing', Write: 'editing', NotebookEdit: 'editing',
  Bash: 'running', Monitor: 'running',
  WebSearch: 'browsing', WebFetch: 'browsing',
  Agent: 'delegating', Task: 'delegating',
  AskUserQuestion: 'waiting', ExitPlanMode: 'waiting',
};
const NEEDS_USER = ['permission_prompt', 'agent_needs_input', 'elicitation_dialog', 'elicitation_url_dialog'];

// Path -> { group, project }, or null when it is not in a known group.
export function locate(path, exists = existsSync) {
  if (!path?.startsWith(`${WORKSPACE}/`)) return null;
  const [space, group, project] = path.slice(WORKSPACE.length + 1).split('/');
  if (space === 'hub' || group === 'hub') return { group: 'hub', project: null };
  const key = `${space}/${group}`;
  if (!Object.hasOwn(CAST, key)) return null;
  const real = project && /^[a-z0-9-]+$/.test(project) && exists(`${WORKSPACE}/${key}/${project}`);
  return { group: key, project: real ? project : null };
}

function place(input, exists) {
  const tool = input.tool_input ?? {};
  const paths = [tool.file_path, tool.notebook_path, tool.path];
  if (typeof tool.command === 'string') {
    for (const m of tool.command.matchAll(/(?:~|\$HOME|\$\{HOME\}|\/home\/[\w.-]+)\/workspace(\/[\w./-]+)/g)) {
      paths.push(WORKSPACE + m[1]);
    }
  }
  const found = paths.filter((p) => typeof p === 'string').map((p) => locate(p, exists)).filter(Boolean);
  // The hub and the vault are looked up in every task, so a project beats them.
  return found.find((p) => !['hub', 'personal/memory'].includes(p.group)) ?? found.find((p) => p.group !== 'hub') ?? found[0] ?? locate(input.cwd, exists);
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
export function toEvent(input, ts = Date.now(), exists = existsSync, env = process.env) {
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
