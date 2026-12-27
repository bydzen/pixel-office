# pixel-office

Part of `personal / tools / pixel-office`. Read the workspace rules first: `~/workspace/hub/AGENTS.md`.

## What this is

Live office view of Claude Code agents: one character per workspace group, with a group chat of what each is doing. Runs locally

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
| Test | `npm test` |

## Rules

- `src/event.mjs` decides what leaves a hook: session id, agent id and type, event name, state, group, project and herdr pane id. Never add prompts, commands, file names, file contents or tool results.
- The hook prints nothing and always exits 0, so it cannot affect a session.
- Keep the server on `127.0.0.1`, with its Host, Origin and content type checks. `/act` starts and closes agents, so it accepts only the office page's own origin.

## Facts and gotchas

- The hooks are in `~/workspace/hub/.claude/settings.json`. After changing them there, run `~/workspace/hub/scripts/space-hubs.sh` to copy them to the space hubs. Global settings are not used.
- Hooks run in the background, so events can arrive out of order. The office drops any event older than the agent's last one. `SessionEnd` is not in the background, because the session is closing.
- The group comes from the paths a tool touches, then from the session's folder. Touching a hub, or reading the vault, does not move an agent, because every task does that.
- Cancelling a permission prompt sends no event either. `src/log.mjs` notices it from the modified time of the session's log in `~/.claude/projects`. It must never open that file.
- Interrupting a turn sends no event. A busy agent with no events for 15 minutes becomes idle.

- The room is drawn at 480x270, copied to the page canvas at the next whole scale up, then shrunk to fit. It redraws on a 180 ms beat, and more often only while someone walks. The chat and desk labels are HTML placed over it with `--k`, so the `#chat` position in `style.css` must match `SCREEN` in `room.js`.
- All work is drawn at the desk. The 12 characters are always in, so a person at a desk does not mean a session: the nameplate does. Without a session, or on a break, `rest()` gives them something from `SPOTS` (places, `room.js`) and `ACTIVITIES` (`office.js`). The Office Manager never leaves the desk. `shown()` in `public/office.js` picks what to display: the last tool stays up for 4 seconds, then `Working` until the next one, and `Ready` becomes `On a break` after 5 minutes, except for the Office Manager.
- Hand-offs, breaks and walks are worked out in the page (`public/office.js`) from changes between snapshots. The server only knows agents, states and messages. The one who gets the task picks it up at the other desk. A character walking with a paper is a hand-off, not work.
- The page controls herdr through `/act`. The hook sends `HERDR_PANE_ID`, which links a session to its pane. A session opened from a desk starts in the space's hub, or its hooks would not run, and `PIXEL_OFFICE_DESK` puts it at that desk.
- The terminal version draws with `public/sprites.js` and parts of `public/room.js` on a small stand-in canvas. Its labels and timings are a copy of those in `public/office.js`: change both.
- A new file in `public/` must be added to `files` in `server.mjs`.
- A new group needs an entry in `CAST`, `DESKS` and `LOOKS`.

## Where things are

| What | Where |
|---|---|
| Characters, colors, port | `src/config.mjs` |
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
