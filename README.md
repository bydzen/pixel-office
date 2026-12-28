# pixel-office

Watch your Claude Code agents work in a tiny pixel office. They type at their desks, post what they are doing in the group chat, and put a hand up when they need you.

**In your browser**

![The office in a browser: agents type at their desks, hand over tasks and take breaks, and the wall screen shows the group chat](assets/office.webp)

**In your terminal**

![The office in a terminal: people typing at their desks, one with a hand up, and the chat below](assets/terminal.webp)

It runs on your own computer. Your prompts, commands, file names and file contents never reach the office.

**[Try the live demo](https://pixel-office.sultankautsar.com)** or **[read the docs](https://pixel-office.sultankautsar.com/docs)**.

## Install

Needs Git, Node 20 or newer and Claude Code. It has no other dependencies and never asks for sudo.

```bash
curl -fsSL https://pixel-office.sultankautsar.com/install.sh | bash
```

It asks whether you want a full team, an empty office that fills as you work, or a team you pick. Run it again to update. You can also [install from a clone](https://pixel-office.sultankautsar.com/docs#install-from-a-clone).

Then open http://pixel-office.localhost:4777 and start working:

```bash
cd ~/pixel-office-workspace && claude
```

To add a project you already have, start Claude Code in it and type `/pixel-office link`.

Your global Claude Code settings don't change. To remove the office and keep your projects, run `~/.local/share/pixel-office/install.sh --uninstall`.

### Limits

- Starting at login needs Linux with systemd. Elsewhere, start it with `npm start`.
- Opening, going to and closing agents from the page needs [herdr](https://pixel-office.sultankautsar.com/docs#open-go-to-and-close-agents). Without it, the page only shows them.
- Desktop notifications need `notify-send`, so Linux.

## In the evening

After six the lights go down.

![The office in the evening](assets/evening.png)

## In the terminal

```bash
npm run tui    # q to quit
```

The whole team also fits in your terminal, coffee breaks included.

The office has to be running, and your terminal needs truecolor.

## Links

- Docs: [pixel-office.sultankautsar.com/docs](https://pixel-office.sultankautsar.com/docs), written in [docs/guide.md](docs/guide.md)
- Rules for anyone changing this repo: [AGENTS.md](AGENTS.md)
- Changes: [CHANGELOG.md](CHANGELOG.md)

## License

[MIT](LICENSE)
