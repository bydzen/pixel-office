import { execFile } from 'node:child_process';

const DELAY_MS = 5000; // no notification when the question is answered right away

const run = (cmd, args) => new Promise((done) => execFile(cmd, args, { timeout: 5000 }, (err, out) => done(err ? '' : out.trim())));

const desktop = {
  // Resolves to the notification's id, or '' when it could not be shown.
  show: (title, body) => run('notify-send', ['--print-id', '--app-name=Pixel office', '--icon=dialog-question', title, body]),
  close: (id) => run('gdbus', ['call', '--session', '--dest', 'org.freedesktop.Notifications', '--object-path', '/org/freedesktop/Notifications', '--method', 'org.freedesktop.Notifications.CloseNotification', id]),
};

// One desktop notification for each agent that needs the user, taken away once it is answered.
export class Notifier {
  #waiting = new Map(); // agent id -> { since, note }

  constructor({ show, close } = desktop) {
    this.show = show;
    this.close = close;
  }

  async check(agents, now = Date.now()) {
    const open = new Map(agents.filter((a) => a.state === 'waiting').map((a) => [a.id, a]));
    for (const [id, w] of this.#waiting) {
      if (open.has(id)) continue;
      this.#waiting.delete(id);
      const note = await w.note;
      if (note) await this.close(note);
    }
    for (const [id, agent] of open) {
      const w = this.#waiting.get(id) ?? { since: now, note: null };
      this.#waiting.set(id, w);
      if (!w.note && now - w.since >= DELAY_MS) w.note = this.show(`${agent.name} needs you`, agent.project ?? 'Go back to the terminal');
    }
  }
}
