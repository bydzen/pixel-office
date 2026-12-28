// Installs the office, links projects to it and takes it away again. See --help below.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { CONFIG_FILE, PORT, expand, readConfig, readyMade } from './config.mjs';
import { TEAM } from './team.mjs';

const ROOT = realpathSync(fileURLToPath(new URL('..', import.meta.url))).replace(/\/$/, '');
const UNIT = `${process.env.XDG_CONFIG_HOME || `${homedir()}/.config`}/systemd/user/pixel-office.service`;
const SKILL = `${process.env.CLAUDE_CONFIG_DIR || `${homedir()}/.claude`}/skills/pixel-office/SKILL.md`;
const MARK = '<!-- made by pixel-office -->';
const HELP = `Usage:
  ./install.sh                   asks what you want
  ./install.sh --yes             the ready-made office, without questions
  ./install.sh --uninstall       removes the office, keeps the workspace and your projects

Options:
  --mode ready|empty             a full team with roles, or an office that fills as you work
  --team frontend,qa,...         only these roles: ${Object.keys(TEAM).join(', ')}
  --workspace DIR                default: ~/pixel-office-workspace
  --no-service                   do not start the office at login
  --no-command                   do not add the /pixel-office command to Claude Code

After installing, in Claude Code: /pixel-office link, unlink or status.`;

class Problem extends Error {}
const stop = (text) => { throw new Problem(text); };
const short = (path) => (path === homedir() || path.startsWith(`${homedir()}/`) ? `~${path.slice(homedir().length)}` : path);
const quote = (text) => `'${text.replaceAll("'", "'\\''")}'`;

function write(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  // Follow a link, so a linked settings file stays one, and never leave half a file behind.
  const real = existsSync(file) ? realpathSync(file) : file;
  writeFileSync(`${real}.tmp`, text);
  renameSync(`${real}.tmp`, real);
}
const save = (config) => write(CONFIG_FILE, `${JSON.stringify(config, null, 2)}\n`);

// Hooks. Only entries with this exact command are ever added or removed.
const COMMAND = `node ${quote(`${ROOT}/hooks/send.mjs`)} >/dev/null 2>&1 || true`;
const EVENTS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest', 'Notification', 'SubagentStart', 'SubagentStop', 'Stop', 'StopFailure', 'SessionEnd'];

function readSettings(file) {
  if (!existsSync(file)) return {};
  let settings;
  try { settings = JSON.parse(readFileSync(file, 'utf8')); } catch { stop(`${file} is not valid JSON, so it was not changed.`); }
  if (typeof settings !== 'object' || !settings || Array.isArray(settings)) stop(`${file} does not hold settings, so it was not changed.`);
  return settings;
}

function withoutHooks(settings) {
  const hooks = {};
  for (const [event, groups] of Object.entries(settings.hooks ?? {})) {
    const kept = groups.map((g) => ({ ...g, hooks: g.hooks?.filter((h) => h.command !== COMMAND) })).filter((g, i) => g.hooks?.length || !groups[i].hooks?.length);
    if (kept.length) hooks[event] = kept;
  }
  const { hooks: _, ...rest } = settings;
  return Object.keys(hooks).length ? { ...rest, hooks } : rest;
}

function addHooks(file) {
  const settings = withoutHooks(readSettings(file));
  settings.hooks ??= {};
  for (const event of EVENTS) {
    // The session is closing at SessionEnd, so that one cannot run in the background.
    const hook = { type: 'command', command: COMMAND, timeout: 5, ...(event !== 'SessionEnd' && { async: true }) };
    settings.hooks[event] = [...settings.hooks[event] ?? [], { hooks: [hook] }];
  }
  write(file, `${JSON.stringify(settings, null, 2)}\n`);
}

function removeHooks(file) {
  if (!existsSync(file)) return;
  const before = readSettings(file);
  const after = withoutHooks(before);
  if (JSON.stringify(before) === JSON.stringify(after)) return;
  if (Object.keys(after).length) write(file, `${JSON.stringify(after, null, 2)}\n`);
  else rmSync(file);
}

// The workspace has its own settings. A linked project gets local ones, which are not meant for its repo.
const shared = (folder) => `${folder}/.claude/settings.json`;
const local = (folder) => `${folder}/.claude/settings.local.json`;
const workFolders = (config) => [expand(config.workspace), ...Object.values(config.desks ?? {}).map((d) => expand(d.folder))];

const keep = (file, text) => { if (!existsSync(file)) write(file, text); };

function managerNotes(config) {
  const desks = Object.entries(config.desks);
  const team = desks.length
    ? `## The team\n\nEach folder is one role. Put a project in the folder of the role that fits best, for example \`${desks[0][0]}/my-project\`, and read that folder's \`CLAUDE.md\` before working there.\n\n${desks.map(([id, d]) => `- \`${id}/\`: ${d.role}. ${d.job}.`).join('\n')}\n`
    : '## Projects\n\nEach folder here is one project. Give a new project its own folder.\n';
  return `# Pixel office workspace\n\nYou are the Office Manager. Find out which project a request is about, then do the work in that project's folder. Ask when it is unclear.\n\n${team}\nSome projects can be links to folders elsewhere. Follow their own rules.\n`;
}

const roleNotes = (id, d) => `# ${d.role}\n\nYou are the ${d.role}. ${TEAM[id].focus}\n\n- Each folder in here is one project. Give a new project its own folder.\n- Follow a project's own rules when it has them.\n- Ask before anything destructive or hard to undo.\n`;

const commandNotes = () => `---
name: pixel-office
description: Link this project to the pixel office, unlink it, or show what is linked.
argument-hint: link | unlink | status
disable-model-invocation: true
---
${MARK}

The user typed \`/pixel-office $ARGUMENTS\`. The tool is:

\`\`\`bash
node ${quote(`${ROOT}/src/setup.mjs`)} status
\`\`\`

- **link**: run \`status\` first. When it lists desks, pick the one that fits this project best, from its files. Then run the tool with \`link <the project's root folder> --desk <desk>\`, and leave out \`--desk\` when there are no desks. Use the desk the user names, if any.
- **unlink**: run the tool with \`unlink <the project's root folder>\`.
- **status**, or nothing: run \`status\`.

Quote the folder. Do not edit the office's files or any settings yourself. Tell the user in one or two sentences what the tool said.
`;

function needConfig() {
  const config = readConfig();
  if (!config) stop('The office is not installed yet. Run ./install.sh first.');
  return config;
}

// Makes a project part of the workspace. The project itself stays where it is.
function link(config, path, { desk, name } = {}) {
  const wanted = resolve(expand(path));
  if (!existsSync(wanted) || !lstatSync(realpathSync(wanted)).isDirectory()) stop(`${path} is not a folder.`);
  const folder = realpathSync(wanted);
  const workspace = expand(config.workspace);
  if ([homedir(), '/', workspace, ...workFolders(config)].includes(folder)) stop(`${short(folder)} is not a project.`);
  if (workspace.startsWith(`${folder}/`)) stop(`${short(folder)} holds the workspace itself.`);
  if (config.links?.some((l) => expand(l.folder) === folder)) stop(`${short(folder)} is already linked.`);

  const home = Object.entries(config.desks ?? {}).find(([, d]) => folder.startsWith(`${expand(d.folder)}/`));
  if (config.empty) desk = undefined;
  else {
    desk ??= home?.[0];
    if (!desk || !Object.hasOwn(config.desks, desk)) stop(`Which desk? Use --desk with one of: ${Object.keys(config.desks).join(', ')}`);
  }
  name = (name ?? basename(folder)).replace(/[^\w.-]+/g, '-').replace(/^[^\w]+/, '').slice(0, 64);
  if (!name) stop('This folder needs a name: use --name.');
  if (config.links?.some((l) => l.name === name)) stop(`Another linked project is called ${name}. Use --name to give this one another name.`);

  // A project that is already in the workspace only needs the hooks.
  let at = null;
  if (!folder.startsWith(`${workspace}/`)) {
    at = `${desk ? expand(config.desks[desk].folder) : workspace}/${name}`;
    if (lstatSync(at, { throwIfNoEntry: false })) stop(`${short(at)} already exists. Use --name to give this project another name.`);
  }
  addHooks(local(folder));
  if (at) { mkdirSync(dirname(at), { recursive: true }); symlinkSync(folder, at); }
  config.links = [...config.links ?? [], { folder: short(folder), name, ...(desk && { desk }), ...(at && { at: short(at) }) }];
  save(config);
  return `Linked ${name}${desk ? ` to the ${config.desks[desk].role ?? TEAM[desk].role}` : ''}${at ? `, as ${short(at)}` : ''}. Sessions started in ${short(folder)} from now on show up in the office.`;
}

function unlink(config, path) {
  const wanted = resolve(expand(path));
  const folder = existsSync(wanted) ? realpathSync(wanted) : wanted;
  const found = config.links?.find((l) => expand(l.folder) === folder);
  if (!found) stop(`${short(folder)} is not linked.`);
  removeHooks(local(folder));
  dropLink(found);
  config.links = config.links.filter((l) => l !== found);
  save(config);
  return `Unlinked ${found.name}. The project itself was not touched.`;
}

// Only ever removes the link, never a real folder.
function dropLink({ at }) {
  if (at && lstatSync(expand(at), { throwIfNoEntry: false })?.isSymbolicLink()) rmSync(expand(at));
}

function status() {
  const config = needConfig();
  const lines = [`Workspace: ${config.workspace}`, `Office: http://pixel-office.localhost:${PORT}`];
  if (config.empty) lines.push('Desks: none, every open session gets its own');
  else lines.push('Desks:', ...Object.entries(config.desks).map(([id, d]) => `  ${id}: ${d.role ?? TEAM[id].role}. ${d.job ?? TEAM[id].job}`));
  lines.push(config.links?.length ? 'Linked projects:' : 'Linked projects: none', ...(config.links ?? []).map((l) => `  ${l.name}: ${l.folder}${l.desk ? ` (${l.desk})` : ''}`));
  return lines.join('\n');
}

const systemctl = (...args) => execFileSync('systemctl', ['--user', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
const hasSystemd = () => { try { systemctl('show-environment'); return true; } catch { return false; } };

function startService() {
  const esc = (text) => text.replaceAll('%', '%%');
  write(UNIT, `[Unit]
Description=Pixel office: live view of Claude Code agents on http://localhost:${PORT}

[Service]
WorkingDirectory=${esc(ROOT)}
ExecStart="${esc(process.execPath)}" server.mjs
Restart=on-failure
RestartSec=5

[Install]
WantedBy=default.target
`);
  systemctl('daemon-reload');
  systemctl('enable', 'pixel-office');
  systemctl('restart', 'pixel-office');
}

async function questions(o, service) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.on('close', () => { if (!o.done) { console.log('\nNothing was changed.'); process.exit(1); } });
  const ask = async (text, fallback = '') => (await rl.question(`${text}${fallback ? ` [${fallback}]` : ''}: `)).trim() || fallback;
  const yes = async (text) => !/^n/i.test(await ask(text, 'Y/n'));

  if (!o.mode && !o.team) {
    console.log(`How should the office start?
  1  Ready-made: a full team, one folder for each role
  2  Empty: nobody is in. Someone walks in for each session you open
  3  Pick the team yourself`);
    const choice = await ask('Your choice', '1');
    if (!['1', '2', '3'].includes(choice)) stop('Choose 1, 2 or 3.');
    o.mode = choice === '2' ? 'empty' : 'ready';
    if (choice === '3') {
      const ids = Object.keys(TEAM);
      ids.forEach((id, i) => console.log(`  ${String(i + 1).padStart(2)}  ${TEAM[id].role}: ${TEAM[id].job}`));
      o.team = (await ask('Numbers, with spaces in between')).split(/[\s,]+/).filter(Boolean).map((n) => ids[n - 1] ?? n).join();
      if (!o.team) stop('Pick at least one.');
    }
  }
  o.workspace ??= await ask('Folder for the workspace', '~/pixel-office-workspace');
  if (service && !o['no-service']) o['no-service'] = !await yes('Start the office at login?');
  if (!o['no-command']) o['no-command'] = !await yes('Add the /pixel-office command to Claude Code, to link projects you already have?');
  o.done = true;
  rl.close();
}

async function install(o) {
  if (readConfig()) stop(`The office is already installed (${short(CONFIG_FILE)}). To start over, run ./install.sh --uninstall first.`);
  const service = hasSystemd();
  if (!o.yes) {
    if (!process.stdin.isTTY) stop('Nobody is here to answer questions. Use --yes, see --help.');
    await questions(o, service);
  }
  if (!['ready', 'empty', undefined].includes(o.mode)) stop('--mode is ready or empty.');
  const empty = o.mode === 'empty';
  if (empty && o.team) stop('An empty office has no team, so leave out --team.');
  const ids = o.team ? [...new Set(o.team.split(',').map((t) => t.trim()))] : Object.keys(TEAM);
  const unknown = ids.find((id) => !Object.hasOwn(TEAM, id));
  if (unknown !== undefined) stop(`There is no role "${unknown}". Choose from: ${Object.keys(TEAM).join(', ')}`);

  let workspace = resolve(expand(o.workspace ?? '~/pixel-office-workspace'));
  if ([homedir(), '/', ROOT].includes(workspace) || ROOT.startsWith(`${workspace}/`) || workspace.startsWith(`${ROOT}/`)) stop('The workspace needs a folder of its own.');
  if (existsSync(SKILL) && !readFileSync(SKILL, 'utf8').includes(MARK)) o['no-command'] = true;
  if (existsSync(UNIT) && !readFileSync(UNIT, 'utf8').includes(`WorkingDirectory=${ROOT.replaceAll('%', '%%')}\n`)) stop(`${short(UNIT)} belongs to another copy of the office. Uninstall that one first.`);
  mkdirSync(workspace, { recursive: true });
  workspace = realpathSync(workspace);

  const config = { installed: true, ...readyMade(short(workspace), empty ? [] : ids), ...(empty && { empty }) };
  for (const folder of workFolders(config)) readSettings(shared(folder)); // stops on a broken file before anything is changed
  for (const folder of workFolders(config)) addHooks(shared(folder));
  keep(`${workspace}/CLAUDE.md`, managerNotes(config));
  for (const [id, d] of Object.entries(config.desks)) keep(`${expand(d.folder)}/CLAUDE.md`, roleNotes(id, d));
  save(config);
  if (!o['no-command']) write(SKILL, commandNotes());
  const started = service && !o['no-service'];
  if (started) startService();

  console.log(`
The office is ready.
  Look:  ${started ? '' : `cd ${quote(ROOT)} && npm start, then open `}http://pixel-office.localhost:${PORT}
  Work:  cd ${quote(workspace)} && claude`);
  if (!o['no-command']) console.log('  Link:  type /pixel-office link in Claude Code, inside a project you already have');
  console.log('  Undo:  ./install.sh --uninstall');
}

function uninstall() {
  const config = needConfig();
  if (!config.installed) stop(`${short(CONFIG_FILE)} was not made by the installer, so nothing was removed.`);
  const files = [...workFolders(config).map(shared), ...(config.links ?? []).map((l) => local(expand(l.folder)))];
  files.forEach(readSettings); // stops on a broken file before anything is changed
  files.forEach(removeHooks);
  (config.links ?? []).forEach(dropLink);
  if (existsSync(UNIT) && readFileSync(UNIT, 'utf8').includes(`WorkingDirectory=${ROOT.replaceAll('%', '%%')}\n`)) {
    try { systemctl('disable', '--now', 'pixel-office'); } catch { console.log('The service could not be stopped.'); }
    rmSync(UNIT);
    try { systemctl('daemon-reload'); } catch { /* no systemd */ }
  }
  if (existsSync(SKILL) && readFileSync(SKILL, 'utf8').includes(MARK)) rmSync(dirname(SKILL), { recursive: true });
  rmSync(CONFIG_FILE);
  return `The office is removed. Your workspace is still in ${config.workspace}.`;
}

async function main() {
  const { values: o, positionals: [what, path] } = parseArgs({
    allowPositionals: true,
    options: {
      mode: { type: 'string' }, team: { type: 'string' }, workspace: { type: 'string' }, desk: { type: 'string' }, name: { type: 'string' },
      yes: { type: 'boolean' }, help: { type: 'boolean' }, 'no-service': { type: 'boolean' }, 'no-command': { type: 'boolean' },
    },
  });
  if (o.help) return console.log(HELP);
  if (what === 'install') return install(o);
  if (what === 'uninstall') return console.log(uninstall());
  if (what === 'link') return console.log(link(needConfig(), path ?? '.', o));
  if (what === 'unlink') return console.log(unlink(needConfig(), path ?? '.'));
  if (what === 'status') return console.log(status());
  console.log(HELP);
}

main().catch((err) => {
  if (!(err instanceof Problem) && !err.code?.startsWith('ERR_PARSE_ARGS')) throw err;
  console.error(err.message);
  process.exit(1);
});
