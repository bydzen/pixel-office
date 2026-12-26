import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { HOST, PORT } from './src/config.mjs';
import { lastWrite } from './src/log.mjs';
import { Notifier } from './src/notify.mjs';
import { Office } from './src/office.mjs';

const office = new Office();
const notifier = process.env.PIXEL_OFFICE_NOTIFY === '0' ? null : new Notifier();
const viewers = new Set();
const files = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/office.js': ['office.js', 'text/javascript'],
  '/room.js': ['room.js', 'text/javascript'],
  '/sprites.js': ['sprites.js', 'text/javascript'],
};
const allowedHosts = [`${HOST}:${PORT}`, `localhost:${PORT}`];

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

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4096) throw new Error('too large');
  }
  return JSON.parse(raw);
}

const server = createServer(async (req, res) => {
  const reply = (code) => res.writeHead(code).end();
  // Keeps other websites open in the browser from reading or writing the office.
  if (!allowedHosts.includes(req.headers.host)) return reply(403);

  if (req.method === 'POST' && req.url === '/event') {
    if (req.headers.origin || req.headers['content-type'] !== 'application/json') return reply(403);
    try {
      if (office.apply(await readJson(req))) broadcast();
      return reply(204);
    } catch {
      return reply(400);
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

setInterval(() => office.sweep() && broadcast(), 30_000).unref();
setInterval(async () => {
  if (await office.checkWaiting(lastWrite)) broadcast();
  await notifier?.check([...office.agents.values()]);
}, 2000).unref();
server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Is the office already open?` : err.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => console.log(`Pixel office is open: http://localhost:${PORT}`));
