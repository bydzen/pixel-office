import { CAST, EMPTY, PLACES, STATES } from './config.mjs';
import { MANAGER, TEAM } from './team.mjs';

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

// In an empty office every desk is the same. The manager's is used last.
const SEATS = [...Object.keys(TEAM), 'hub'];

const isId = (v) => typeof v === 'string' && /^[\w.:@-]{1,128}$/.test(v);
const isPane = (v) => typeof v === 'string' && /^w\w{1,16}:p\w{1,16}$/.test(v);
const isTitle = (v) => typeof v === 'string' && /^[^\p{C}]{1,40}$/u.test(v);
const isName = (v) => typeof v === 'string' && /^\w[\w.-]{0,63}$/.test(v);

export class Office {
  agents = new Map();
  messages = [];
  #left = new Map();
  #seats = new Map(); // in an empty office: desk -> session
  #nextId = 1;

  constructor({ empty = EMPTY } = {}) {
    this.empty = empty;
    // One person per desk, with or without a session: desk -> color.
    this.people = Object.fromEntries((empty ? SEATS : Object.keys(CAST)).map((g) => [g, (empty ? TEAM[g] ?? MANAGER : CAST[g]).color]));
  }

  snapshot() {
    return { people: this.people, cast: this.#cast(), agents: [...this.agents.values()].map((a) => ({ ...a, project: this.#about(a) })), messages: this.messages };
  }

  // Returns true when something changed.
  apply(e) {
    if (!isId(e?.session) || !Number.isFinite(e.ts)) return false;
    if (e.state !== 'gone' && !STATES.includes(e.state)) return false;
    const intern = isId(e.agent);
    const id = intern ? `${e.session}/${e.agent}` : e.session;
    const group = typeof e.group === 'string' && Object.hasOwn(CAST, e.group) ? e.group : null;
    const project = group && isName(e.project) ? e.project : null;
    let agent = this.agents.get(id);

    // Hooks run in the background, so events can arrive out of order.
    // Without an event so far, the time is only that of the session's file.
    if (e.ts < ((agent?.hooked === false ? 0 : agent?.ts) ?? this.#left.get(id) ?? 0)) return false;

    if (e.state === 'gone') {
      this.#left.set(id, e.ts);
      if (!agent) return false;
      this.#leave(agent, intern ? 'Done, heading out' : 'Leaving the office');
      return true;
    }

    if (!agent) {
      const boss = intern ? this.agents.get(e.session) : null;
      const start = boss ?? (this.empty ? { group: this.#seat(id), project: null } : { group: group ?? 'hub', project });
      agent = { id, boss: intern ? e.session : null, group: start.group, project: start.project, state: 'idle', doing: null, doingAt: 0 };
      if (this.empty && !intern) {
        agent.folder = isName(e.folder) ? e.folder : project ?? 'Claude';
        agent.title = isTitle(e.space) ? e.space : agent.folder;
      }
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
    agent.hooked = true;
    agent.pane = isPane(e.pane) ? e.pane : null;
    this.#announce(agent, e);
    return true;
  }

  // Matches the office to the sessions that are really open: also those that started before the
  // office or without its hooks, and not those that were killed. Hooks know more, so they win.
  sync(open, now = Date.now()) {
    let changed = false;
    const ids = new Set(open.map((s) => s.session));
    for (const agent of [...this.agents.values()]) {
      if (!agent.open || ids.has(agent.id)) continue;
      this.#left.set(agent.id, now);
      this.#leave(agent, 'Leaving the office');
      changed = true;
    }
    for (const s of open) {
      const agent = this.agents.get(s.session);
      if (!agent || (!agent.hooked && (agent.state !== s.state || agent.ts !== s.ts))) {
        if (!this.apply({ ...s, event: 'Open' })) continue;
        this.agents.get(s.session).hooked = false;
        changed = true;
      }
      const known = this.agents.get(s.session);
      known.open = true;
      if (isPane(s.pane) && known.pane !== s.pane) {
        known.pane = s.pane;
        changed = true;
      }
      // A hook event can come before the file, and a space can get another name.
      if (this.empty && isName(s.folder)) known.folder = s.folder;
      const title = isTitle(s.space) ? s.space : known.folder;
      if (this.empty && known.title !== title) {
        known.title = title;
        known.name = this.#name(known);
        changed = true;
      }
    }
    return changed;
  }

  // Tidies up sessions that went quiet without saying so.
  sweep(now = Date.now()) {
    let changed = false;
    for (const agent of [...this.agents.values()]) {
      if (agent.open && !agent.hooked) continue; // its file says what it does
      if (!agent.open && now - agent.ts > GONE_MS) {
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
      if (agent.boss || !agent.hooked || agent.state !== 'waiting') continue;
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
    return Object.fromEntries([...this.#seats.keys()].map((g) => [g, this.#who(g)]));
  }

  #who(group) {
    if (!this.empty) return CAST[group];
    const role = this.agents.get(this.#seats.get(group))?.name ?? 'Claude';
    return { role, job: 'Claude Code session', color: (TEAM[group] ?? MANAGER).color };
  }

  // A desk of its own for a session in an empty office. When all are taken it stands at the last one.
  #seat(session) {
    const free = SEATS.find((group) => !this.#seats.has(group));
    if (free) this.#seats.set(free, session);
    return free ?? SEATS.at(-1);
  }

  // Frees the desk of a session, for whoever is still standing.
  #unseat(session) {
    for (const [group, id] of this.#seats) if (id === session) this.#seats.delete(group);
    const seated = new Set(this.#seats.values());
    const next = [...this.agents.values()].find((a) => !a.boss && !seated.has(a.id));
    if (!next) return;
    const group = this.#seat(next.id);
    for (const a of this.agents.values()) if (a === next || a.boss === next.id) a.group = group;
  }

  #move(agent, group, project, e) {
    if (this.empty) {
      // A session keeps its desk. The project is what it works on, when that is not its own folder.
      // Tools without a path report the own folder too, so only a new request goes back to it.
      if (e.event === 'Open' || !project) return;
      if (project !== agent.folder) agent.project = project;
      else if (e.event === 'UserPromptSubmit') agent.project = null;
      return;
    }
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
    const role = this.empty ? agent.title : this.#who(agent.group).role;
    const taken = new Set([...this.agents.values()].filter((a) => a !== agent).map((a) => a.name));
    let name = role;
    for (let n = 2; taken.has(name); n++) name = `${role} ${n}`;
    return name;
  }

  // What the line below the name adds: the project, or else the folder it was started in.
  #about(agent) {
    const about = agent.project ?? agent.folder ?? null;
    return about === agent.title ? null : about;
  }

  #announce(agent, e) {
    const on = agent.project && agent.project !== agent.title ? ` on ${agent.project}` : '';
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
    if (this.empty) this.#unseat(agent.id);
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
