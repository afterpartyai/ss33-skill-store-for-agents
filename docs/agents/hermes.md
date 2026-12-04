# ss33 in Hermes Agent

Needs Hermes 0.22.3 or newer (tested with 0.23.2).

## Install

```
hermes plugins install afterpartyai/ss33-skill-store-for-agents/adapters/hermes --enable
```

Start a new session inside a project and run `/ss33:setup`. Hermes uses its own Node.js for ss33 when it has one.

**API key** (optional; the free tier allows 5 searches a minute): create one at https://ss33.ai/skills/account, then set it in the desktop app (Settings → Plugins → ss33), or as `SS33_API_KEY=<key>` in `~/.hermes/.env`.

## Commands

`/ss33:search`, `/ss33:add`, `/ss33:update`, `/ss33:list`, `/ss33:setup`. Skills install to `.agents/skills/`.

## Good to know

- **Where commands work:** the interactive terminal, the TUI and the desktop app, with the local terminal backend. Not in `hermes chat -q`, in chat apps (Telegram, Slack, …) or with the docker, modal, … backends.
- **Search tool:** the agent can also search the store itself with the `ss33_search` tool. It suggests `/ss33:add <ref>` rather than installing anything.
- **Trust:** Hermes loads project skills only from repos you trust. Run `hermes skills trust` in the repo once.
- **Prompt matching** only runs in sessions inside a project, and not for prompts from chat apps unless you also turn on `match.chatApps`.
