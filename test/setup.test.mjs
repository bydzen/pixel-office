import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { test } from 'node:test';

const root = new URL('..', import.meta.url).pathname;

// Everything happens in a home folder of its own, without systemd.
function home(t) {
  const dir = realpathSync(mkdtempSync(`${tmpdir()}/office home-`));
  t.after(() => rmSync(dir, { recursive: true }));
  const env = { PATH: process.env.PATH, HOME: dir };
  const run = (cmd, args, input) => spawnSync(cmd, args, { env, input, cwd: dir, encoding: 'utf8' });
  return {
    dir,
    install: (...args) => run(`${root}install.sh`, args),
    setup: (...args) => run('node', [`${root}src/setup.mjs`, ...args]),
    // What a hook run would send for a session in this folder.
    seen: (cwd) => JSON.parse(run('node', ['--input-type=module', '-e', `
      const { toEvent } = await import(${JSON.stringify(`${root}src/event.mjs`)});
      const { group, project } = toEvent({ session_id: 's', hook_event_name: 'Stop', cwd: ${JSON.stringify(cwd)} });
      console.log(JSON.stringify([group, project]));`]).stdout),
    json: (path) => JSON.parse(readFileSync(`${dir}/${path}`, 'utf8')),
  };
}

test('ready-made: install, link a project, unlink and uninstall', (t) => {
  const h = home(t);
  const ws = `${h.dir}/pixel-office-workspace`;
  const shop = `${h.dir}/code/My Shop`;
  mkdirSync(`${shop}/.claude`, { recursive: true });
  const own = { model: 'opus', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'mine' }] }] } };
  writeFileSync(`${shop}/.claude/settings.local.json`, JSON.stringify(own));

  const done = h.install('--yes');
  assert.equal(done.status, 0, done.stderr);
  assert.match(readFileSync(`${ws}/qa/CLAUDE.md`, 'utf8'), /You are the QA Tester/);
  assert.ok(h.json('pixel-office-workspace/qa/.claude/settings.json').hooks.SessionStart);
  assert.ok(!existsSync(`${h.dir}/.claude/settings.json`));
  assert.equal(h.install('--yes').status, 1);

  assert.match(h.setup('link', shop).stderr, /Which desk/);
  assert.match(h.setup('link', shop, '--desk', 'frontend').stdout, /Linked My-Shop to the Frontend Developer/);
  assert.ok(lstatSync(`${ws}/frontend/My-Shop`).isSymbolicLink());
  assert.equal(h.json('code/My Shop/.claude/settings.local.json').hooks.Stop.length, 2);
  assert.deepEqual(h.seen(shop), ['frontend', 'My-Shop']);
  assert.deepEqual(h.seen(`${ws}/frontend/My-Shop`), ['frontend', 'My-Shop']);
  assert.deepEqual(h.seen(ws), ['hub', null]);
  assert.match(h.setup('link', shop, '--desk', 'qa').stderr, /already linked/);

  assert.equal(h.setup('unlink', shop).status, 0);
  assert.deepEqual(h.json('code/My Shop/.claude/settings.local.json'), own);
  assert.ok(!existsSync(`${ws}/frontend/My-Shop`));

  h.setup('link', shop, '--desk', 'qa');
  assert.equal(h.install('--uninstall').status, 0);
  assert.deepEqual(h.json('code/My Shop/.claude/settings.local.json'), own);
  assert.ok(existsSync(`${ws}/qa/CLAUDE.md`));
  for (const gone of ['pixel-office-workspace/qa/.claude/settings.json', '.claude/skills/pixel-office', '.config/pixel-office/config.json']) assert.ok(!existsSync(`${h.dir}/${gone}`), gone);
});

test('empty: no roles, and each project is known by its name', (t) => {
  const h = home(t);
  assert.equal(h.install('--yes', '--mode', 'empty', '--workspace', '~/work').status, 0);
  assert.ok(!existsSync(`${h.dir}/work/frontend`));
  mkdirSync(`${h.dir}/code/shop`, { recursive: true });
  mkdirSync(`${h.dir}/work/blog`);
  assert.equal(h.setup('link', `${h.dir}/code/shop`).status, 0);
  assert.deepEqual(h.seen(`${h.dir}/code/shop`), ['hub', 'shop']);
  assert.deepEqual(h.seen(`${h.dir}/work/blog`), ['hub', 'blog']);
  assert.deepEqual(h.seen(`${h.dir}/work`), ['hub', null]);
});

test('a broken settings file or a bad choice changes nothing', (t) => {
  const h = home(t);
  mkdirSync(`${h.dir}/ws/qa/.claude`, { recursive: true });
  writeFileSync(`${h.dir}/ws/qa/.claude/settings.json`, '{ nope');
  assert.match(h.install('--yes', '--workspace', '~/ws').stderr, /not valid JSON/);
  assert.match(h.install('--yes', '--workspace', '~').stderr, /folder of its own/);
  assert.match(h.install('--yes', '--team', 'qa,chef').stderr, /no role "chef"/);
  assert.match(h.install().stderr, /--yes/);
  assert.ok(!existsSync(`${h.dir}/.config/pixel-office`));
  assert.ok(!existsSync(`${h.dir}/ws/.claude`));
});
