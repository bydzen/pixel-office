// Claude Code hook: reads the event on stdin and passes a filtered version to the office.
// Prints nothing and always exits 0, so it can never affect a session.
import { HOST, PORT } from '../src/config.mjs';
import { toEvent } from '../src/event.mjs';

const ts = Date.now();
try {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const event = toEvent(JSON.parse(raw), ts);
  if (event) {
    await fetch(`http://${HOST}:${PORT}/event`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(500),
    });
  }
} catch {
  // Office closed or unreadable input: ignore.
}
process.exit(0);
