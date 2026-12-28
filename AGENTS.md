# pixel-office

Part of `personal / tools / pixel-office`. Read the workspace rules first: `~/workspace/hub/AGENTS.md`.

## What this is

Live office view of Claude Code agents: one character per role or project, with a group chat of what each is doing. Runs locally

Claude Code hooks send each event to a small local server, which streams the office to a browser page.

## Stack

- Plain JavaScript on Node 20+, no dependencies and no build step
- Hosting: none, it listens on `127.0.0.1:4777` only
- Data: in memory, nothing is saved

## Commands

| Task | Command |
|---|---|
| Run locally | Runs at login as a systemd user service. Restart it after changing `server.mjs` or `src/`: `systemctl --user restart pixel-office`. By hand: `npm start` |
| Terminal version | `npm run tui`, needs the server running |
| Test | `npm test`. It uses `test/config.json`, and the installer tests use a throwaway home |
| Install for someone else | `./install.sh`. Not needed on this machine, see below |

## Rules

- `src/event.mjs` decides what leaves a hook: session id, agent id and type, event name, state, group, project and herdr pane id. Never add prompts, commands, file names, file contents or tool results.
- `src/sessions.mjs` reads `~/.claude/sessions/<pid>.json` to know which sessions are open. Use only the fields it takes now, never the title (`name`), and never open the `.key` files beside them.
- `~/.config/pixel-office/config.json` is private. Keep its folders, roles and project names out of this repo.
- The installer only adds and removes its own hooks, links and files. In a linked project that is only the hooks in `.claude/settings.local.json`. It never changes the global Claude Code settings.
- The hook prints nothing and always exits 0, so it cannot affect a session.
- Keep the server on `127.0.0.1`, with its Host, Origin and content type checks. `/act` starts and closes agents, so it accepts only the office page's own origin.

## Facts and gotchas

- On this machine the config was written by hand, and the hooks are in `~/workspace/hub/.claude/settings.json`. After changing them there, run `~/workspace/hub/scripts/space-hubs.sh` to copy them to the space hubs. Global settings are not used.
- Hooks run in the background, so events can arrive out of order. The office drops any event older than the agent's last one. `SessionEnd` is not in the background, because the session is closing.
- A group is a desk id, such as `frontend`. The config says which folder belongs to it. It comes from the paths a tool touches, then from the session's folder. Touching a manager folder, or reading in a `quiet` one, does not move an agent, because every task does that.
- Claude Code reads the hooks only from the folder a session starts in, not from the folders above it. That is why each role folder and each linked project has them.
- In an empty office (`empty` in the config, used on this machine) `src/office.mjs` gives each session its own desk and never moves it. The desk is titled with the name of the session's herdr space. Outside herdr it is `folderName()` in `src/sessions.mjs`: the link that covers the session's folder, else its repo's folder. The project in an event only shows in the status, and `#about()` leaves it out when the title says the same. The team in a snapshot changes, so chat lines carry their own color and job.
- `Office.sync` adds and removes sessions by those files every 2 seconds, also sessions without hooks. Once a hook event arrives (`hooked`), the hooks decide the state and desk. The files are internal to Claude Code (seen in 2.1.358).
- `src/spaces.mjs` finds the herdr pane of a session by looking for its process id in `herdr pane process-info`, once per session, and reads the space names every 10 seconds. Herdr's lists also hold terminal titles, which come from the conversation: never use, log or show them. Never read a process's environment.
- Cancelling a permission prompt sends no event either. `src/log.mjs` notices it from the modified time of the session's log in `~/.claude/projects`. It must never open that file.
- Interrupting a turn sends no event. A busy agent with no events for 15 minutes becomes idle.

- The room is drawn at 480x270, copied to the page canvas at the next whole scale up, then shrunk to fit. It redraws on a 180 ms beat, and more often only while someone walks. The chat and desk labels are HTML placed over it with `--k`, so the `#chat` position in `style.css` must match `SCREEN` in `room.js`.
- There is one person per desk (`people` in a snapshot), but a person at a desk means an open session. `staffDesk()` gives them the session, and `rest()` finds something else to do: at the desk when the session is idle, at one of the `SPOTS` without a session. There must be as many spots as desks. Free people never type, have no name or project, and are not in the counts or the chat. The activities are in `public/room.js`, for the page and the terminal version. In an office with roles an empty desk keeps its nameplate, which starts a session. `shown()` in `public/office.js` picks what to display: the last tool stays up for 4 seconds, then `Working` until the next one, and `Ready` becomes `On a break` after 5 minutes, except for the Office Manager.
- Hand-offs, breaks and walks are worked out in the page (`public/office.js`) from changes between snapshots. The server only knows agents, states and messages. Whoever was free and takes the task picks it up at the old desk. A character walking with a paper is a hand-off, not work.
- The page controls herdr through `/act`. A session is linked to its pane by `src/spaces.mjs`, or by the `HERDR_PANE_ID` the hook sends. A session opened from a desk starts in the desk's `start` folder, or its hooks would not run, and `PIXEL_OFFICE_DESK` puts it at that desk.
- The terminal version draws with `public/sprites.js` and parts of `public/room.js` on a small stand-in canvas. Its labels and timings are a copy of those in `public/office.js`: change both.
- A new file in `public/` must be added to `files` in `server.mjs`.
- A new desk needs an entry in `TEAM`, `DESKS` and `LOOKS`.

## Where things are

| What | Where |
|---|---|
| The general team, colors | `src/team.mjs` |
| Config, port | `src/config.mjs` |
| Installer, `/pixel-office` command | `install.sh`, `src/setup.mjs` |
| Docs, also shown at https://pixel-office.sultankautsar.com/docs | `docs/guide.md`. After a change, run `npm run office:sync` in the site repo, `~/workspace/personal/sultan-kautsar/pixel-office/sultan-kautsar-pixel-office` |
| Herdr panes and space names | `src/spaces.mjs` |
| Which sessions are open | `src/sessions.mjs`, `sync()` in `src/office.mjs` |
| Hook | `hooks/send.mjs`, `src/event.mjs` |
| Office state and chat lines | `src/office.mjs` |
| Open, go to and close agents in herdr | `src/herdr.mjs`, `act()` in `server.mjs` |
| Desktop notification | `src/notify.mjs` |
| Page, movement and chat wall | `public/office.js`, `public/style.css` |
| Terminal version | `tui.mjs` (connection, keys), `src/tui.mjs` (drawing) |
| Room, furniture, light and positions | `public/room.js` |
| Character sprites | `public/sprites.js` |
| Screenshots in the README, with made-up projects | `assets/` |
| Registry row | `~/workspace/hub/groups/personal/tools/README.md` |
