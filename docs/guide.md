# How to use the pixel office

The office shows what your Claude Code agents are doing. You can also open, go to and close agents in herdr from the page. You still give them work in the terminal.

## Quick start

1. Open http://pixel-office.localhost:4777 in a browser tab. The server already runs from login.
2. Start Claude Code from a hub:

   ```bash
   cd ~/workspace/hub && claude
   ```

   `~/workspace/work/hub` and `~/workspace/personal/hub` work too. Sessions started in any other folder do not show up.
3. The Office Manager, always at the desk, takes the session.
4. Ask for what you want, for example "fix the contact form on the Yoga Bali site".
5. When Claude starts on that project's files, the right agent picks up the task from the Office Manager and carries on at their own desk.

Close the session and the agent goes back to resting.

## Open, go to and close agents

This needs herdr to be running.

| Click | What happens |
|---|---|
| A desk or person without a session (light nameplate) | Starts Claude Code for that group in a new herdr tab and goes there |
| An agent with a session, or its nameplate | Goes to its herdr pane. An intern leads to the session that started it |
| × on a nameplate | Asks first, then ends the session and closes its herdr pane |

With two sessions at one desk, the nameplate and its × are for the session it shows. Click the second person to go to theirs.

The page only switches herdr's pane. It does not bring the terminal window to the front.

## Who does what

Claude picks the desk from the folder it works in. You do not choose an agent.

| Agent | Works in `~/workspace/` |
|---|---|
| Office Manager | the three hubs, and any session that has not reached a project yet |
| Packaging Web Lead | `work/flexypack` |
| Agency Developer | `work/breef-studio` |
| Server Engineer | `work/ops` |
| Site Builder | `personal/sultan-kautsar` |
| Client Developer | `personal/freelance` |
| App Developer | `personal/apps` |
| Toolsmith | `personal/tools` |
| SysAdmin | `personal/system` |
| Designer | `personal/creative` |
| Career Coach | `personal/career` |
| Librarian | `personal/memory`, when notes are edited |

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
| Ready | Finished, waiting for your next request | Read the answer |
| On a break | Finished more than 5 minutes ago | Nothing |
| On standby | The Office Manager has no session | Nothing |
| Having a coffee, Petting the cat, and so on (light nameplate) | No session, resting | Click to start one |

When an agent has needed you for 5 seconds you also get a desktop notification, even with the page closed. The tab title shows how many agents need you, such as `(1) Pixel office`.

## Who else walks around

- **Someone carrying a paper:** a session moved to another group, and its new agent picked up the task from the old desk.
- **People without a task:** they read, get coffee, chat, water the plants or pet the cat, and do something else every minute or so.
- **Interns:** subagents. They stand next to the desk of the session that started them and leave when done.
- **A second person at a desk:** another session in the same group, named for example "App Developer 2" in the chat. The busy one gets the chair.

## The group chat

The screen on the wall lists what each agent did, newest at the bottom, with its job description on the right. Scroll up for older lines. It keeps the last 200.

It never shows your prompts, commands, file names or file contents. Only the kind of work, the group and the project name reach the office.

## When something looks wrong

| What you see | Why, and what to do |
|---|---|
| An agent has no × | It was not started in herdr. Close it in its own terminal |
| Your session is not there | It was started outside a hub, or it has done nothing since the office restarted. Start it from a hub, or send it a request |
| "The office is closed" | The server is not running: `systemctl --user restart pixel-office` |
| Everyone is resting after a restart | Nothing is saved. Sessions come back at their next action |
| "Needs you" stays after you approved | It clears when the approved command finishes |
| An agent looks busy after you interrupted it | Claude Code does not report that. It clears at your next request, or after 15 minutes |
| A new request starts at the old desk | A session stays at its last desk. Start a new session to begin at the Office Manager |

To change the port, turn off notifications or stop the server, see the [README](../README.md).
