# pixel-office

Live office view of Claude Code agents: one character per workspace group, with a group chat of what each is doing. Runs locally

![The office by day, with agents at work and others resting](assets/day.png)

![The office in the evening](assets/evening.png)

## Status

`active` since 2026-12-26.

## Run it

```bash
npm start    # then open http://pixel-office.localhost:4777
```

On this machine it already starts at login, as the systemd user service `~/.config/systemd/user/pixel-office.service`:

```bash
systemctl --user status pixel-office
systemctl --user restart pixel-office         # after changing server.mjs or src/
systemctl --user disable --now pixel-office   # turn it off
```

The service points to one nvm Node version. Update `ExecStart` when that version is removed.

To open it without the port, at http://pixel-office.localhost, install the port 80 forwarder once:

```bash
sudo cp system/pixel-office-web.* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pixel-office-web.socket
```

To undo it: `sudo systemctl disable --now pixel-office-web.socket pixel-office-web.service`, then delete the two files from `/etc/systemd/system/`.

Needs Node 20 or newer and has no dependencies. Set `PIXEL_OFFICE_PORT` to use another port, for the server and for Claude Code.

Only Claude Code sessions started in one of the three hubs (`~/workspace/hub`, `~/workspace/work/hub`, `~/workspace/personal/hub`) show up. Nothing is saved: after a restart everyone rests until their session does something.

## In the terminal

![The office in a terminal: people typing at their desks, one with a hand up, and the chat below](assets/terminal.png)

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
