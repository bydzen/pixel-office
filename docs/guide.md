# How to use the pixel office

The office shows what your Claude Code agents are doing. You still give them work in the terminal. If you use herdr, you can also open, go to and close agents from the page.

## Install

You need Git, Node 20 or newer and Claude Code. The office has no other dependencies and never asks for sudo.

```bash
curl -fsSL https://pixel-office.sultankautsar.com/install.sh | bash
```

This downloads the office to `~/.local/share/pixel-office` and asks how it should start:

| Choice | What you get |
|---|---|
| Ready-made | A full team: an Office Manager and 11 roles, from Frontend Developer to Librarian. Each role has its own folder with a `CLAUDE.md` that tells Claude its job |
| Empty | There are no roles. Twelve people hang around, and one takes a desk for each Claude Code session you open |
| Pick the team | Ready-made, with only the roles you choose |

Your work goes in one separate folder, the workspace: `~/pixel-office-workspace` unless you choose another. Your global Claude Code settings don't change. The folder keeps things apart, but it isn't a security sandbox: Claude can still reach other files when you allow it.

### Install without questions

Options go after `bash -s --`:

```bash
curl -fsSL https://pixel-office.sultankautsar.com/install.sh | bash -s -- --yes --mode empty
```

| Option | What it does |
|---|---|
| `--yes` | Asks nothing. The ready-made office, unless you add other options |
| `--mode ready` or `--mode empty` | A full team, or an office that fills as you work |
| `--team frontend,qa` | Only these roles |
| `--workspace DIR` | Another folder for the workspace |
| `--no-service` | Does not start the office at login |
| `--no-command` | Does not add the `/pixel-office` command to Claude Code |

### Install from a clone

```bash
git clone https://github.com/bydzen/pixel-office.git
cd pixel-office
./install.sh
```

The office then runs from that folder, so keep it. Where this guide says `~/.local/share/pixel-office`, use your own folder.

### Update

Run the install command again without options. For a clone, run `git pull` in its folder and restart the office.

### Uninstall

```bash
~/.local/share/pixel-office/install.sh --uninstall
```

It removes the service, the hooks, the links and the command. Your workspace and projects stay. Afterwards you can delete `~/.local/share/pixel-office` too.

## Quick start

1. Open http://pixel-office.localhost:4777 in a browser tab. If you didn't choose to start the office at login, start it first: `cd ~/.local/share/pixel-office && npm start`.
2. Start Claude Code in the workspace:

   ```bash
   cd ~/pixel-office-workspace && claude
   ```

   A role's folder works too, such as `frontend/`.
3. The Office Manager goes to the desk and takes the session.
4. Ask for what you want, for example "fix the contact form on my shop".
5. When Claude starts on that project's files, the right agent picks up the task from the Office Manager and carries on at their own desk.

There is one person per desk. They sit at it only while a Claude Code session is open there. Close the session and they are free again.

In an empty office there is no team. Every open session has its own desk. In [herdr](https://herdr.dev) it is named after the session's space, and a new name for the space shows up within about 10 seconds. Elsewhere it is named after the project folder the session was started in, or after the name of its link. A second session with the same name gets a number, such as `shop 2`. The line below shows the project Claude works on, or else the folder it was started in, when the name doesn't already say it. There are 12 desks. More sessions stand at the last desk until one is free. A role team can become an empty office: set `"empty": true` in the [config](#change-the-team) and restart the office.

## Link a project you already have

Start Claude Code in the project and type:

```
/pixel-office link
```

Claude picks the desk that fits. The project stays where it is: the workspace gets a link to it, and the project gets the office's hooks in `.claude/settings.local.json`, which you shouldn't commit. Start a new session afterwards, because Claude Code reads the hooks from the folder it starts in.

`/pixel-office unlink` undoes it, and `/pixel-office status` lists what is linked.

## Open, go to and close agents

This only works while [herdr](https://herdr.dev) is running. Herdr is a terminal that keeps each agent in its own pane. Without it, the page shows the agents and nothing more.

| Click | What happens |
|---|---|
| An empty desk (light nameplate, only in an office with roles) | Starts Claude Code for that desk in a new herdr tab and goes there |
| An agent with a session, or its nameplate | Goes to its herdr pane. An intern leads to the session that started it |
| × on a nameplate | Asks first, then ends the session and closes its herdr pane |

With two sessions at one desk, the nameplate and its × are for the session it shows. Click the second person to go to theirs.

The page switches to the right pane in herdr, but it doesn't bring the terminal window to the front.

## Who does what

You don't choose an agent. The desk follows from the folder Claude works in.

| Agent | Works in the workspace's folder |
|---|---|
| Office Manager | the workspace itself, and any session that has not reached a project yet |
| Frontend Developer | `frontend` |
| Backend Developer | `backend` |
| Mobile Developer | `mobile` |
| DevOps Engineer | `devops` |
| QA Tester | `qa` |
| Security Reviewer | `security` |
| Data Analyst | `data` |
| Designer | `designer` |
| Writer | `writer` |
| Researcher | `researcher` |
| Librarian | `librarian`, when notes are edited |

This is the ready-made team. Yours can differ, see [Change the team](#change-the-team).

Point at a nameplate to see the agent's job description. Point at a person to see who it is.

## What the labels mean

| Label | Meaning | What to do |
|---|---|---|
| Needs you (yellow) | Claude asks a question or wants permission | Answer in its terminal |
| Hit a problem (red) | The turn stopped on an error | Look in its terminal |
| Thinking | Started on your request, no tool used yet | Nothing |
| Reading files, Editing files, Running a command, Searching the web, Using an app | Working. The project name follows when it is known | Nothing |
| Briefing an intern | Starting a subagent | Nothing |
| Working | Between two steps | Nothing |
| Ready | Finished, waiting for your next request. They have a coffee, read, stretch or look at their phone | Read the answer |
| On a break | The same, more than 5 minutes ago | Nothing |
| Empty (light nameplate) | No session is open at this desk | Click to start one |

When an agent has needed you for 5 seconds you also get a [desktop notification](#notifications), even with the page closed. The tab title shows how many agents need you, such as `(1) Pixel office`.

## Who else walks around

- **Someone carrying a paper:** a session moved to another desk, and its new agent picked up the task from the old desk.
- **Free people:** they have no session, so they never work. They sit on the sofa, get coffee, look out of the window, chat, water the plants or pet the cat, and do something else every minute or so.
- **Interns:** subagents. They stand next to the desk of the session that started them and leave when done.
- **A second person at a desk:** another session at the same desk, named for example "Mobile Developer 2" in the chat. The busy one gets the chair.

## The group chat

The screen on the wall lists what each agent did, newest at the bottom, with its job description on the right. Scroll up for older lines. It keeps the last 200.

It never shows your prompts, commands, file names or file contents. Only the kind of work, the desk and the project name reach the office.

## The terminal version

```bash
cd ~/.local/share/pixel-office && npm run tui
```

This shows the same office in a terminal. Press q to quit. The office has to be running, and your terminal needs truecolor.

Desks with a session come first, then the free people, faded and called "Free". When they don't all fit, the free people become one line. In a small terminal you see only the faces, or one line per agent. The newest chat message is at the top left. You can only watch here: open, go to and close agents from the page.

## Notifications

When an agent has needed you for 5 seconds, you get a desktop notification with its name and project. This works on Linux with `notify-send`. With `gdbus` too, the notification goes away once you answer. To turn it off, run `systemctl --user edit pixel-office`, add this, and restart the office:

```ini
[Service]
Environment=PIXEL_OFFICE_NOTIFY=0
```

## Change the team

Edit `~/.config/pixel-office/config.json`, then restart the office. Each desk can have:

| Setting | What it is |
|---|---|
| `role`, `job`, `color` | What the nameplate and the chat show |
| `folder` | The folder that belongs to this desk |
| `start` | The folder a new session starts in. It needs the hooks |
| `quiet` | For a folder that every task reads, such as notes: only editing in it counts as work there |

The desk names are fixed: `frontend`, `backend`, `mobile`, `devops`, `qa`, `security`, `data`, `designer`, `writer`, `researcher` and `librarian`.

## Start, stop and restart

With Linux and systemd, the office can start at login:

```bash
systemctl --user status pixel-office
systemctl --user restart pixel-office         # after changing the config
systemctl --user disable --now pixel-office   # turn it off
```

Elsewhere, run `npm start` in `~/.local/share/pixel-office`.

The service points to one Node version. When you remove that version, update `ExecStart` in `~/.config/systemd/user/pixel-office.service`.

Set `PIXEL_OFFICE_PORT` to use another port, for the office and for Claude Code. Nothing is saved: after a restart, open sessions start at the desk of the folder they were opened in, and move at their next action.

## Privacy

The office runs on your own computer, and other machines can't reach it. The hook sends the kind of work, the desk, the project's folder name, session and subagent ids, the subagent's type and the herdr pane. Prompts, commands, file names, file contents and tool results never leave the hook.

To see which sessions are open, the office reads the small files Claude Code keeps in `~/.claude/sessions`. It uses the session's id, process, kind, folder, status and time, never its title, and it never opens a conversation.

With herdr running, the office also asks herdr which pane each session's process is in and what the space is called. It doesn't use the terminal titles in herdr's answer.

## When something looks wrong

| What you see | Why, and what to do |
|---|---|
| An agent has no × | It is not in herdr, or herdr is not running. Close it in its own terminal |
| A session only shows Thinking or Ready and stays at one desk | It was started in a folder without the hooks. Start it in the workspace, or link the project with `/pixel-office link` |
| "The office is closed" | The office is not running: `systemctl --user restart pixel-office`, or `npm start` in its folder |
| Sessions are at another desk after a restart | Nothing is saved. They move to the right desk at their next action |
| "Needs you" stays after you approved | It clears when the approved command finishes |
| An agent looks busy after you interrupted it | Claude Code does not report that. It clears at your next request, or after 15 minutes |
| A new request starts at the old desk | A session stays at its last desk. Start a new session to begin at the Office Manager |
