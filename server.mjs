import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { CAST, HOST, PORT } from './src/config.mjs';
import { closeAgent, focusAgent, openAgent } from './src/herdr.mjs';
import { lastWrite } from './src/log.mjs';
import { Notifier } from './src/notify.mjs';
import { Office } from './src/office.mjs';
import { openSessions } from './src/sessions.mjs';
import { Spaces } from './src/spaces.mjs';

const office = new Office();
const notifier = process.env.PIXEL_OFFICE_NOTIFY === '0' ? null : new Notifier();
const spaces = new Spaces();
const viewers = new Set();
const files = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/office.js': ['office.js', 'text/javascript'],
  '/room.js': ['room.js', 'text/javascript'],
  '/sprites.js': ['sprites.js', 'text/javascript'],
};
const allowedHosts = [`${HOST}:${PORT}`, `localhost:${PORT}`, `pixel-office.localhost:${PORT}`];

const opening = new Set(); // groups with an agent on its way

const frame = () => `data: ${JSON.stringify(office.snapshot())}\n\n`;
let queued = false;
function broadcast() {
  if (queued) return;
  queued = true;
  setTimeout(() => {
    queued = false;
    const data = frame();
    for (const res of viewers) res.write(data);
  }, 50);
}

// Matches the office to the open sessions. Resolves to true when something changed.
async function sync() {
  await spaces.refresh(openSessions());
  // Read again: a session can start or end while herdr answers.
  return office.sync(spaces.addTo(openSessions()));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4096) throw new Error('too large');
  }
  return JSON.parse(raw);
}

// What the page can ask for. Resolves to a problem to show, or nothing when it worked.
async function act({ action, group, id }) {
  if (action === 'open') {
    if (typeof group !== 'string' || !Object.hasOwn(CAST, group)) return 'Unknown desk.';
    if (opening.has(group)) return 'Already starting that agent.';
    opening.add(group);
    try { await openAgent(group); } finally { opening.delete(group); }
    return;
  }
  const agent = office.agents.get(id);
  if (!agent || agent.boss) return 'That agent has left.';
  if (!agent.pane) return 'That agent is not running in herdr.';
  if (action === 'focus') return await focusAgent(agent.pane) ? undefined : 'That agent is no longer in its herdr pane.';
  if (action !== 'close') return 'Unknown action.';
  if (!await closeAgent(agent.pane)) return 'That agent is no longer in its herdr pane.';
  office.apply({ ts: Date.now(), session: agent.id, event: 'SessionEnd', state: 'gone' });
  broadcast();
}

const server = createServer(async (req, res) => {
  const reply = (code) => res.writeHead(code).end();
  // Keeps other websites open in the browser from reading or writing the office.
  if (!allowedHosts.includes(req.headers.host)) return reply(403);

  if (req.method === 'POST' && req.url === '/event') {
    if (req.headers.origin || req.headers['content-type'] !== 'application/json') return reply(403);
    try {
      const event = await readJson(req);
      // A new session gets its name from the list of open sessions.
      const added = !office.agents.has(event?.session) && await sync();
      if (office.apply(event) || added) broadcast();
      return reply(204);
    } catch {
      return reply(400);
    }
  }
  if (req.method === 'POST' && req.url === '/act') {
    // Only the office page itself may start or close agents.
    if (req.headers.origin !== `http://${req.headers.host}` || req.headers['content-type'] !== 'application/json') return reply(403);
    let body;
    try { body = await readJson(req); } catch { return reply(400); }
    try {
      const problem = await act(body ?? {});
      return problem ? res.writeHead(409, { 'content-type': 'text/plain; charset=utf-8' }).end(problem) : reply(204);
    } catch (err) {
      console.error(`herdr: ${err.message}`);
      return reply(502);
    }
  }
  if (req.method === 'GET' && req.url === '/stream') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(frame());
    viewers.add(res);
    req.on('close', () => viewers.delete(res));
    return;
  }
  if (req.method === 'GET' && Object.hasOwn(files, req.url)) {
    const [name, type] = files[req.url];
    const body = await readFile(new URL(`./public/${name}`, import.meta.url));
    return res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }).end(body);
  }
  reply(404);
});

await sync();
setInterval(() => office.sweep() && broadcast(), 30_000).unref();
setInterval(async () => {
  if (await sync()) broadcast();
  if (await office.checkWaiting(lastWrite)) broadcast();
  await notifier?.check([...office.agents.values()]);
}, 2000).unref();
server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Is the office already open?` : err.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => console.log(`Pixel office is open: http://pixel-office.localhost:${PORT}`));
