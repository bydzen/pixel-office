import { get } from 'node:http';
import { HOST, PORT } from './src/config.mjs';
import { BEAT_MS, render } from './src/tui.mjs';

const { stdin, stdout } = process;
if (!stdin.isTTY || !stdout.isTTY) {
  console.error('The terminal office needs a terminal.');
  process.exit(1);
}

let snapshot = null;
let closed = false;
let before = []; // the lines on screen, so only changed ones are sent

function draw(all) {
  if (all) before = [];
  const lines = render(snapshot, stdout.columns, stdout.rows, { closed });
  let out = '';
  lines.forEach((line, i) => { if (line !== before[i]) out += `\x1b[${i + 1};1H\x1b[2K${line}`; });
  before = lines;
  if (out) stdout.write(`\x1b[?2026h${out}\x1b[?2026l`);
}

function connect() {
  let ended = false;
  const retry = () => {
    if (ended) return;
    ended = true;
    closed = true;
    draw();
    setTimeout(connect, 2000);
  };
  get({ host: HOST, port: PORT, path: '/stream' }, (res) => {
    res.on('close', retry).on('error', retry);
    if (res.statusCode !== 200) return res.destroy();
    let buffer = '';
    res.setEncoding('utf8').on('data', (chunk) => {
      const frames = (buffer + chunk).split('\n\n');
      buffer = frames.pop();
      if (!frames.length) return;
      snapshot = JSON.parse(frames.at(-1).slice('data: '.length));
      closed = false;
      draw();
    });
  }).on('error', retry);
}

process.on('exit', () => {
  stdin.setRawMode(false);
  stdout.write('\x1b[?7h\x1b[?25h\x1b[?1049l');
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit());
stdin.setRawMode(true).on('data', (key) => { if (['q', '\x03'].includes(String(key))) process.exit(); });
stdout.write('\x1b[?1049h\x1b[?25l\x1b[?7l\x1b[2J');
stdout.on('resize', () => { stdout.write('\x1b[2J'); draw(true); });
setInterval(draw, BEAT_MS);
draw();
connect();
