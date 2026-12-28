import { quick } from './herdr.mjs';

const EVERY_MS = 10_000;
const clean = (label) => String(label ?? '').replace(/\p{C}/gu, '').trim().slice(0, 40);

// Which herdr pane and space each open session is in. Without herdr there are none.
// Herdr's lists also have terminal titles, which can say what a session is about: never use those.
export class Spaces {
  #panes = new Map(); // process id of a session -> pane, looked up once
  #names = new Map(); // pane -> name of its space
  #seen = new Set();
  #at = -Infinity;
  #busy = false;

  constructor(run = quick) {
    this.run = run;
  }

  // Two short herdr commands every 10 seconds, and at once for a new session. Only a pane that
  // is not matched yet takes another one.
  async refresh(open, now = Date.now()) {
    const pids = open.map((s) => s.pid);
    if (this.#busy || !pids.length || (now - this.#at < EVERY_MS && pids.every((pid) => this.#seen.has(pid)))) return;
    this.#busy = true;
    this.#at = now;
    this.#seen = new Set(pids);
    try {
      const [{ workspaces }, { panes }] = await Promise.all([this.run('workspace', 'list'), this.run('pane', 'list')]);
      const labels = new Map(workspaces.map((w) => [w.workspace_id, clean(w.label)]));
      this.#names = new Map(panes.map((p) => [p.pane_id, labels.get(p.workspace_id)]));
      for (const [pid, pane] of this.#panes) if (!pids.includes(pid) || !this.#names.has(pane)) this.#panes.delete(pid);
      const taken = new Set(this.#panes.values());
      for (const { pane_id: pane } of panes.filter((p) => p.agent === 'claude' && !taken.has(p.pane_id))) {
        if (pids.every((pid) => this.#panes.has(pid))) break;
        const { process_info: info } = await this.run('pane', 'process-info', '--pane', pane);
        const found = info.foreground_processes.find((p) => pids.includes(p.pid));
        if (found) this.#panes.set(found.pid, pane);
      }
    } catch { /* no herdr, or it did not answer: keep what is known */ } finally {
      this.#busy = false;
    }
  }

  // Adds the pane and space to the sessions that have one.
  addTo(open) {
    return open.map((s) => {
      const pane = this.#panes.get(s.pid) ?? null;
      return { ...s, pane, space: this.#names.get(pane) || null };
    });
  }
}
