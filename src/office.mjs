import { CAST, EMPTY, PLACES, STATES } from './config.mjs';
import { TEAM } from './team.mjs';

const MAX_MESSAGES = 200;
const REPEAT_MS = 60_000; // do not repeat a line within this time, even with others in between
const ANSWER_MS = 1000; // the question itself is also written to the log, just after it opens
const STALE_MS = 15 * 60_000; // busy with no events: the turn was probably interrupted
const GONE_MS = 2 * 60 * 60_000; // no events at all: the session was probably killed

const LINES = {
  thinking: (on) => `Thinking${on}`,
  reading: (on) => `Reading files${on}`,
  editing: (on) => `Editing files${on}`,
  running: (on) => `Running a command${on}`,
  browsing: (on) => `Looking something up on the web${on}`,
  delegating: () => 'Asking an intern for help',
  connecting: (on) => `Using a connected app${on}`,
  waiting: (on) => `I need you${on}`,
  error: (on) => `Hit a problem${on}`,
};

const isId = (v) => typeof v === 'string' && /^[\w.:@-]{1,128}$/.test(v);
const isPane = (v) => typeof v === 'string' && /^w\w{1,16}:p\w{1,16}$/.test(v);
const isName = (v) => typeof v === 'string' && /^\w[\w.-]{0,63}$/.test(v);

export class Office {
  agents = new Map();
  messages = [];
  #left = new Map();
  #seats = new Map(); // in an empty office: desk -> project
  #nextId = 1;

  constructor({ empty = EMPTY } = {}) {
    this.empty = empty;
  }

  snapshot() {
    return { cast: this.#cast(), agents: [...this.agents.values()], messages: this.messages };
  }

  // Returns true when something changed.
  apply(e) {
    if (!isId(e?.session) || !Number.isFinite(e.ts)) return false;
    if (e.state !== 'gone' && !STATES.includes(e.state)) return false;
    const intern = isId(e.agent);
    const id = intern ? `${e.session}/${e.agent}` : e.session;
    let group = typeof e.group === 'string' && Object.hasOwn(CAST, e.group) ? e.group : null;
    let project = group && isName(e.project) ? e.project : null;
    let agent = this.agents.get(id);

    // Hooks run in the background, so events can arrive out of order.
    if (e.ts < (agent?.ts ?? this.#left.get(id) ?? 0)) return false;

    if (e.state === 'gone') {
      this.#left.set(id, e.ts);
      if (!agent) return false;
      this.#leave(agent, intern ? 'Done, heading out' : 'Leaving the office');
      return true;
    }

    if (this.empty && project) {
      const desk = this.#seat(project);
      if (desk) [group, project] = [desk, null]; // the desk carries the project's name
    }

    if (!agent) {
      const boss = intern ? this.agents.get(e.session) : null;
      const start = boss ?? { group: group ?? 'hub', project };
      agent = { id, boss: intern ? e.session : null, group: start.group, project: start.project, state: 'idle', doing: null, doingAt: 0 };
      agent.name = this.#name(agent, e.type);
      this.agents.set(id, agent);
      if (intern) this.#say(agent, `Here to help ${boss?.name ?? 'out'}`, e.ts);
    }

    this.#move(agent, group, project, e);
    agent.state = e.state;
    // Tools are often over in an instant, so remember the last one until the next request.
    if (e.event === 'UserPromptSubmit' || e.state === 'idle') agent.doing = null;
    else if (e.state !== 'thinking') Object.assign(agent, { doing: e.state, doingAt: e.ts });
    agent.ts = e.ts;
    agent.pane = isPane(e.pane) ? e.pane : null;
    this.#announce(agent, e);
    return true;
  }

  // Tidies up sessions that went quiet without saying so.
  sweep(now = Date.now()) {
    let changed = false;
    for (const agent of [...this.agents.values()]) {
      if (now - agent.ts > GONE_MS) {
        this.#left.set(agent.id, agent.ts);
        this.#leave(agent);
        changed = true;
      } else if (agent.boss && now - agent.ts > STALE_MS && agent.state !== 'waiting') {
        this.#left.set(agent.id, agent.ts);
        this.#leave(agent);
        changed = true;
      } else if (now - agent.ts > STALE_MS && !['idle', 'waiting', 'error'].includes(agent.state)) {
        agent.state = 'idle';
        changed = true;
      }
    }
    for (const [id, ts] of this.#left) if (now - ts > GONE_MS * 2) this.#left.delete(id);
    return changed;
  }

  // Cancelling a question sends no event, but the session's log is written to again.
  async checkWaiting(lastWrite) {
    let changed = false;
    for (const agent of [...this.agents.values()]) {
      if (agent.boss || agent.state !== 'waiting') continue;
      const { ts } = agent;
      const wrote = await lastWrite(agent.id);
      if (wrote < ts + ANSWER_MS || agent.state !== 'waiting' || agent.ts !== ts) continue;
      agent.state = 'idle';
      agent.doing = null;
      changed = true;
    }
    return changed;
  }

  // Who is in. An empty office only has the people with a session.
  #cast() {
    if (!this.empty) return CAST;
    const used = new Set([...this.agents.values()].map((a) => a.group));
    return Object.fromEntries(['hub', ...this.#seats.keys()].filter((g) => used.has(g)).map((g) => [g, this.#who(g)]));
  }

  #who(group) {
    const project = this.#seats.get(group);
    return project ? { role: project, job: `Works on ${project}`, color: TEAM[group].color } : CAST[group];
  }

  // The desk of a project in an empty office, or undefined when all are taken.
  #seat(project) {
    const used = new Set([...this.agents.values()].map((a) => a.group));
    for (const group of this.#seats.keys()) if (!used.has(group)) this.#seats.delete(group);
    for (const [group, name] of this.#seats) if (name === project) return group;
    const free = Object.keys(TEAM).find((group) => !this.#seats.has(group));
    if (free) this.#seats.set(free, project);
    return free;
  }

  #move(agent, group, project, e) {
    if (!group || (group === agent.group && !project)) return;
    if (group !== agent.group) {
      // Every task looks things up in the manager's folders and the notes, so that alone is not a move.
      if (group === 'hub') return;
      if (PLACES[group]?.quiet && e.state !== 'editing') return;
      const before = { ...agent };
      agent.group = group;
      agent.project = project;
      if (agent.boss) return;
      agent.name = this.#name(agent);
      this.#say(before, `${agent.name}, this one is yours${project ? `: ${project}` : ''}`, e.ts);
      return;
    }
    agent.project = project;
  }

  #name(agent, type) {
    if (agent.boss) return isId(type) ? `Intern (${type})` : 'Intern';
    const { role } = this.#who(agent.group);
    const taken = new Set([...this.agents.values()].filter((a) => a !== agent).map((a) => a.name));
    let name = role;
    for (let n = 2; taken.has(name); n++) name = `${role} ${n}`;
    return name;
  }

  #announce(agent, e) {
    const on = agent.project ? ` on ${agent.project}` : '';
    if (e.event === 'SessionStart') return this.#say(agent, 'Good to go, what are we doing?', e.ts);
    if (e.event === 'UserPromptSubmit') return this.#say(agent, `Got a new request${on}`, e.ts);
    if (e.event === 'Stop') return this.#say(agent, `Finished my turn${on}`, e.ts);
    if (agent.state === 'idle' || agent.state === 'thinking') return;
    this.#say(agent, LINES[agent.state](on), e.ts);
  }

  #leave(agent, text) {
    this.agents.delete(agent.id);
    if (text) this.#say(agent, text, Date.now());
    if (agent.boss) return;
    for (const other of [...this.agents.values()]) if (other.boss === agent.id) this.agents.delete(other.id);
  }

  #say(agent, text, ts) {
    const last = this.messages.findLast((m) => m.agent === agent.id);
    if (last?.text === text && agent.state !== 'waiting') return;
    const recent = this.messages.some((m) => m.agent === agent.id && m.text === text && ts - m.ts < REPEAT_MS);
    if (recent) return;
    // Kept with the line, because in an empty office the desk can be someone else's later.
    const { color, job } = this.#who(agent.group);
    this.messages.push({ id: this.#nextId++, ts, agent: agent.id, name: agent.name, group: agent.group, state: agent.state, text, color, job: agent.boss ? 'Helps out' : job });
    if (this.messages.length > MAX_MESSAGES) this.messages.shift();
  }
}
