# Changelog

All notable changes to pixel-office. Format: Keep a Changelog, newest first.

## [Unreleased]
### Changed
- In an empty office a desk is named after the session's herdr space, and follows a new name of the space. Outside herdr it keeps the folder name. The line below adds the project, or else the folder the session was started in, when the name doesn't say it. (2026-12-28)
- Sessions without hooks are linked to their herdr pane too, so the page can go to them and close them. (2026-12-28)
- There is one person per desk again, but only those with an open session sit at one. The others are free: on the sofa, at the coffee machine, by the window, with the cat and so on, never working. The terminal version shows them faded after the desks. When a session is idle, its person has a coffee, reads, stretches or looks at their phone. (2026-12-28)
- An empty office has one desk per open session instead of one per project, named after the folder it started in and numbered when there are more. There are 12 desks, and sessions no longer gather at an Office Manager. Offices with roles work as before. (2026-12-28)
- A desk has someone only while a Claude Code session is open there, idle ones included, on the page and in the terminal. Breaks are taken at the desk instead of on the sofa. An empty desk keeps its nameplate on the page, to start a session. (2026-12-28)
- Open sessions also show up when they started before the office or in a folder without its hooks, and killed ones leave within seconds. The office reads Claude Code's own list of open sessions for this. (2026-12-28)
- Install with one `curl` command from pixel-office.sultankautsar.com. The README is shorter, and everything about using the office is in `docs/guide.md`, which the site shows as its docs. (2026-12-28)
- The team and its folders come from `~/.config/pixel-office/config.json`. Without it, the office has a general team. (2026-12-28)
- The terminal version sends only the characters that changed, and moves 4 times a second instead of 5 to 6, so herdr and the terminal have less to draw. (2026-12-27)

### Fixed
- A session that starts while the office is asking herdr for the spaces no longer disappears until its next action. (2026-12-28)
- People walking past the chat screen no longer have their heads cut off. (2026-12-27)
- Agents work at their desk, with their hands on the keyboard. They no longer stand at the server rack or bookshelf while running commands or reading. (2026-12-27)
- A desk without a session is empty, instead of showing someone asleep. Characters come in when a session starts and leave when it ends. (2026-12-27)
- Between two steps an agent shows "Working" instead of flickering back to "Thinking". Finished agents show "Ready" at their desk, and "On a break" on the sofa after 5 minutes. (2026-12-27)
- With two sessions in one group, the busy one gets the desk. (2026-12-27)
- The chat stays at the newest message when the window is resized. (2026-12-27)
- "Needs you" ends when the question is cancelled, instead of staying for up to two hours. (2026-12-27)
- The desk label shows the session that is working when a group has more than one. (2026-12-27)
- Interns of an interrupted turn leave after 15 minutes. (2026-12-27)
- A command that touches the vault and a project counts for the project. (2026-12-27)
- The chat no longer repeats the same line from the same agent. (2026-12-27)

### Added
- Animations of the browser and terminal office at the top of the README. (2026-12-28)
- MIT license. (2026-12-28)
- `install.sh` for other people: a ready-made office, an empty one that fills with the projects you open, or a team you pick, in a workspace folder of its own. `--uninstall` undoes it. (2026-12-28)
- `/pixel-office link` in Claude Code adds a project you already have. (2026-12-28)
- The office also opens at `http://pixel-office.localhost:4777`. `localhost:4777` still works. (2026-12-28)
- Animated screenshot of the terminal version in the README, with made-up projects. (2026-12-27)
- Terminal version, `npm run tui`: the characters working at their desks, their states and the group chat in a herdr pane or any truecolor terminal. View only. (2026-12-27)
- The whole team is always in the office. Without a session they rest at their desk, on the sofa, at the coffee counter, the windows, the bookshelf or the water cooler, chat with each other, water the plants or pet the cat. The nameplate says what they are doing. (2026-12-27)
- Pointing at a person in the room shows who it is. (2026-12-27)
- Screenshots in the README. (2026-12-27)
- Open, go to and close agents in herdr from the page: click an empty desk to start one, an agent to go to its pane, or × to close it after a question. New tabs are named in kebab case, such as `office-manager`. (2026-12-27)
- User guide, `docs/guide.md`. (2026-12-27)
- Desktop notification when an agent has needed you for 5 seconds. It goes away once answered. Turn it off with `PIXEL_OFFICE_NOTIFY=0`. (2026-12-27)
- Starts at login as a systemd user service, `pixel-office.service`. (2026-12-27)
- Hand-offs: when a session moves to another group, its character walks over with the task. Interns and second sessions come and go through the entrance. People on a break talk, and now and then someone without a session gets a coffee. (2026-12-26)
- Pixel office: 12 characters at their desks who walk to the bookshelf, server rack and sofa by what they are doing, with the group chat on the back wall. (2026-12-26)
- Claude Code hook, local server and a plain live page with the agents and their group chat. (2026-12-26)
- Project created. (2026-12-26)

### Changed
- The Office Manager stays at the desk. Whoever gets a task comes to pick it up, then hurries to their own desk. (2026-12-27)
- New look: a bright modern office with white desks, carpet tiles, nameplates, an icon for the kind of work, and daylight or evening by the clock. Empty desks show the job description. (2026-12-27)
- Redrew the office: shaded characters with side views, blinking and a sitting pose, soft colored light, wood floor, woven rugs, windows with a skyline, a working clock, an arcade corner and a cat. It now fills the window. (2026-12-26)
