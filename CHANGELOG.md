# Changelog

All notable changes to pixel-office. Format: Keep a Changelog, newest first.

## [Unreleased]
### Fixed
- "Needs you" ends when the question is cancelled, instead of staying for up to two hours. (2026-12-27)
- The desk label shows the session that is working when a group has more than one. (2026-12-27)
- Interns of an interrupted turn leave after 15 minutes. (2026-12-27)
- A command that touches the vault and a project counts for the project. (2026-12-27)
- The chat no longer repeats the same line from the same agent. (2026-12-27)

### Added
- Desktop notification when an agent has needed you for 5 seconds. It goes away once answered. Turn it off with `PIXEL_OFFICE_NOTIFY=0`. (2026-12-27)
- Starts at login as a systemd user service, `pixel-office.service`. (2026-12-27)
- Hand-offs: when a session moves to another group, its character walks over with the task. Interns and second sessions come and go through the entrance. People on a break talk, and now and then someone without a session gets a coffee. (2026-12-26)
- Pixel office: 12 characters at their desks who walk to the bookshelf, server rack and sofa by what they are doing, with the group chat on the back wall. (2026-12-26)
- Claude Code hook, local server and a plain live page with the agents and their group chat. (2026-12-26)
- Project created. (2026-12-26)

### Changed
- Redrew the office: shaded characters with side views, blinking and a sitting pose, soft colored light, wood floor, woven rugs, windows with a skyline, a working clock, an arcade corner and a cat. It now fills the window. (2026-12-26)
