# ss33 Skill Store for Antigravity

Find, review and install published agent skills from the [ss33 Skill Store](https://ss33.ai/skills) without leaving Antigravity. Skills are installed as ordinary `SKILL.md` files in your project's `.agents/skills/` and pinned by content hash in `ss33.lock`, so your team gets the same version when you commit them.

## Install

```
agy plugin install https://github.com/afterpartyai/ss33-skill-store-for-agents/tree/main/adapters/antigravity
```

This needs `git`. To update, run the same command again. The plugin needs `sh`: on Windows, install [Git for Windows](https://git-scm.com/download/win).

Settings are optional. Run `/ss33-setup` to see them:
- **API key:** without one you get the free tier (5 searches a minute). Create a key at https://ss33.ai/skills/account, then run `sh <plugin folder>/scripts/ss33 config set apiKey <key>` in your own terminal, or export `SS33_API_KEY`.
- **Prompt matching:** off by default. `/ss33-setup` explains it and can turn it on.

## Commands

| Command | What it does |
|---|---|
| `/ss33-search <task>` | Search the store. The agent may also use this on its own for specialised tasks. |
| `/ss33-add <ref>` | Preview a skill, review it with you, then install it, or every skill in a set (`skill-set/…` ref) |
| `/ss33-update [name…]` | Check for and apply updates, showing you the changes first |
| `/ss33-list` | List installed skills, and whether their files still match the lock |
| `/ss33-setup` | Show settings, check that the store accepts your key, and explain any problems |

Nothing is installed without your confirmation. Store content is written by third parties: the plugin shows it to you for review before writing it, and never passes it to the agent as instructions.

## What this plugin runs, sends and fetches

**What runs on your machine**
- `scripts/ss33` is a POSIX `sh` launcher. It looks for Node.js 22 or newer: first `$SS33_NODE`, then your `PATH`, then a copy it downloaded earlier.
  - If there is none, it downloads the official Node.js build once from `https://nodejs.org/dist` (about 30 MB) into `~/.cache/ss33/runtime`.
  - Before using the download, it checks it against the SHA-256 hash pinned in the script for your platform. A download that doesn't match is deleted and never run.
  - It never changes the plugin's own files.
- `lib/ss33.cjs` is the ss33 command-line tool. It's a single unminified file bundled with esbuild from the TypeScript in [`src/`](https://github.com/afterpartyai/ss33-skill-store-for-agents/tree/main/src) of this repository, and it has no third-party runtime dependencies. CI checks that the committed bundle matches the source.

**Hooks**
- **`SessionStart`:** starts the one-time Node.js download in the background if it's needed. Otherwise it does nothing.
- **`PreInvocation`:** prompt matching. It is **off by default** and makes no network call while off.
  - Antigravity has no prompt-submit hook, so this runs before each model call and only acts on the first call of a turn.
  - When you turn it on, it sends your latest prompt (cut to 600 characters) and a short project summary to the store.
  - If a skill clearly fits, it adds a one-line note for the agent, which mentions it to you. That's at most 3 per conversation.
  - Hook errors are swallowed, so a failure never interrupts your session.

**Network**
- The plugin connects to only two hosts:
  - `mcp.ss33.ai`, the Skill Store, run by ReadyAI;
  - `nodejs.org`, only for the one-time download above.
- **What is sent:** your search text plus a project summary.
  - The summary is built only from manifest and lockfile names (for example "TypeScript, npm, React"). Run `ss33 fingerprint` to see it.
  - Source code, file contents and dependency trees are never sent.

**Files written**
- **Skills you approve:** `.agents/skills/<name>/` and `ss33.lock` in your project.
- **Settings:** `~/.config/ss33/config.json`, readable only by you (mode 0600).
- **State and debug log:** `~/.local/state/ss33/`.
- **Downloaded Node.js:** `~/.cache/ss33/runtime`.

**Environment variables:** all optional, for advanced setups.
- `SS33_API_KEY` sets the API key.
- `SS33_MATCH` turns prompt matching on (`1`) or off (`0`). `SS33_MATCH_CHAT_APPS` lets it run in chat apps too.
- `SS33_ENDPOINT` points the plugin at a different store server (used for testing).
- `SS33_CONFIG_DIR` and `SS33_STATE_DIR` move the settings and state folders.
- `SS33_PLUGIN_API_KEY` passes the key from a host plugin.
- `SS33_NODE`, `SS33_HOST_NODE` and `SS33_NO_SYSTEM_NODE` choose which Node.js runs the tool. The launcher is shared with the plugin's other editions, so it also reads `DSH_NODE_EXECUTABLE` and `OPENCODE_SS33_BUN`, which only DeepSeek Harness and the opencode plugin set.
- `SS33_RUNTIME_DIR` moves the downloaded Node.js.
- `SS33_NODE_DIST` sets the download mirror. It must be `https://`, and the pinned hash is always checked.

## Privacy, terms and support

- **Privacy policy:** https://ss33.ai/skills/privacy
- **Terms:** https://ss33.ai/skills/terms
- **Support:** [support@readyai.ai](mailto:support@readyai.ai), or [GitHub issues](https://github.com/afterpartyai/ss33-skill-store-for-agents/issues).
- **Source and other agents** (Claude Code, Codex, Hermes, Cursor, Copilot, DSH, opencode): https://github.com/afterpartyai/ss33-skill-store-for-agents

MIT licensed. See `LICENSE`.
