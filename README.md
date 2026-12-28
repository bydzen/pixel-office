# pixel-office

Watch your Claude Code agents work in a tiny pixel office. Each one has a desk, a job and a group chat, and puts a hand up when it needs you.

**In your browser**

![The office in a browser: agents type at their desks, hand over tasks and take breaks, and the wall screen shows the group chat](assets/office.webp)

**In your terminal**

![The office in a terminal: people typing at their desks, one with a hand up, and the chat below](assets/terminal.webp)

It runs on your own computer. Your prompts, commands, file names and file contents never reach the office.

## Status

`active` since 2026-12-26.

## Install

Needs Node 20 or newer and Claude Code. It has no other dependencies and never asks for sudo.

```bash
git clone https://github.com/bydzen/pixel-office.git
cd pixel-office
./install.sh
```

It asks how the office should start:

| Choice | What you get |
|---|---|
| Ready-made | A full team: an Office Manager and 11 roles, from Frontend Developer to Librarian. Each role has its own folder with a `CLAUDE.md` that tells Claude its job |
| Empty | Nobody is in. Someone walks in for each project you open, and leaves when you close it |
| Pick the team | Ready-made, with only the roles you choose |

Everything goes in one separate folder, `~/pixel-office-workspace` unless you choose another. Your global Claude Code settings are not changed. The folder keeps things apart, but it is not a security sandbox: Claude can still reach other files when you allow it.

Then open http://pixel-office.localhost:4777 and start working:

```bash
cd ~/pixel-office-workspace && claude
```

To install without questions, see `./install.sh --help`. For example `./install.sh --yes --mode empty`.

### Link a project you already have

Start Claude Code in the project and type:

```
/pixel-office link
```

Claude picks the desk that fits. The project stays where it is: the workspace gets a link to it, and the project gets the office's hooks in `.claude/settings.local.json`, which you should not commit. Start a new session afterwards. `/pixel-office unlink` undoes it, and `/pixel-office status` lists what is linked.

### Limits

- Starting at login needs Linux with systemd. Elsewhere, start it with `npm start`.
- Opening, going to and closing agents from the page needs [herdr](docs/guide.md#open-go-to-and-close-agents). Without it, the page only shows them.

### Uninstall

```bash
./install.sh --uninstall
```

It removes the service, the hooks, the links and the command. Your workspace and projects stay.

## Run it

```bash
systemctl --user status pixel-office
systemctl --user restart pixel-office         # after changing the config, server.mjs or src/
systemctl --user disable --now pixel-office   # turn it off
npm start                                     # by hand, without the service
```

The service points to one Node version. Update `ExecStart` in `~/.config/systemd/user/pixel-office.service` when that version is removed.

Set `PIXEL_OFFICE_PORT` to use another port, for the server and for Claude Code.

Nothing is saved: after a restart everyone rests until their session does something.

## Change the team

Edit `~/.config/pixel-office/config.json`, then restart the service. Each desk can have its own `role`, `job`, `color`, `folder` and `start` (the folder a new session starts in, which needs the hooks). `quiet` is for a folder that every task reads, such as notes: only editing in it counts as work there. The desk names are fixed, see `src/team.mjs`.

## In the evening

After six the lights go down.

![The office in the evening](assets/evening.png)

## In the terminal

```bash
npm run tui    # q to quit
```

The whole team moves into your terminal. They type, sip coffee, scroll on their phones and put a hand up when they need you.

It shows the same office in a terminal, for example a herdr pane. It needs the server running and a terminal with truecolor. The desks need at least 178x40. A smaller pane shows only the faces, or one line per agent. The newest chat message is at the top left. It is view only: open, go to and close agents from the page.

## Notifications

When an agent has needed you for 5 seconds, the server shows a desktop notification with its name and project, also when the page is closed. It needs `notify-send`, and `gdbus` to take it away once answered. To turn it off, run `systemctl --user edit pixel-office` and add `Environment=PIXEL_OFFICE_NOTIFY=0` under `[Service]`, then restart the service.

## Roadmap

1. Hooks, server and a plain live chat page: done
2. The pixel office, 12 characters and their states: done
3. Hand-offs, interns and idle life: done
4. The whole team in the office, resting without a task: done

## Deploy

Not deployed. It runs on this machine only.

## Links

- How to use it, what the labels mean: [docs/guide.md](docs/guide.md)
- Rules for anyone changing this repo: [AGENTS.md](AGENTS.md)
- Changes: [CHANGELOG.md](CHANGELOG.md)

## License

[MIT](LICENSE)
