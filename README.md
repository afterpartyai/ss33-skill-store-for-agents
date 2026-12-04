<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
  <img alt="SS33: Skill Store 33, agent skills for every task" src="assets/header-light.svg" width="867">
</picture>

# ss33 Skill Store for agents

[![CI](https://github.com/afterpartyai/ss33-skill-store-for-agents/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/afterpartyai/ss33-skill-store-for-agents/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/afterpartyai/ss33-skill-store-for-agents?color=2563eb&label=release)](https://github.com/afterpartyai/ss33-skill-store-for-agents/releases/latest)
[![Agents](https://img.shields.io/badge/agents-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20Hermes%20%C2%B7%20Cursor%20%C2%B7%20Copilot%20%C2%B7%20DSH%20%C2%B7%20opencode%20%C2%B7%20Antigravity-2563eb)](#install)
[![Runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-2563eb)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-2563eb)](LICENSE)

> **Public beta.** Things may change between versions, and prompt-matching suggestions are still being tuned. Feedback is welcome (see [Support](#support)).

Use the [ss33 Skill Store](https://ss33.ai) from your coding agent, without spending model tokens on searching:

- **Search** finds skills that fit *this* project: a short summary of your stack goes with each search, built from manifest files only, never your source code.
- **Add** reviews a skill with you, then installs it as a native skill, pinned in `ss33.lock` so your team gets the same version. Skill sets (several skills for one job) install the same way.
- **Update** shows what changed upstream and never overwrites your local edits without asking.
- **Prompt matching** (off by default): when a published skill clearly fits what you just asked, you get a one-line suggestion. It sends your prompt to the store (see [Privacy](#privacy)).

## Install

| Agent | Install | Guide |
|---|---|---|
| Claude Code | `/plugin marketplace add afterpartyai/ss33-skill-store-for-agents`<br>`/plugin install ss33@ss33` | [Claude Code](docs/agents/claude-code.md) |
| Codex | `codex plugin marketplace add afterpartyai/ss33-skill-store-for-agents`<br>`codex plugin add ss33@ss33` | [Codex](docs/agents/codex.md) |
| Hermes Agent | `hermes plugins install afterpartyai/ss33-skill-store-for-agents/adapters/hermes --enable` | [Hermes](docs/agents/hermes.md) |
| Cursor | `agent plugin marketplace add https://github.com/afterpartyai/ss33-skill-store-for-agents`, then install `ss33` from `/plugins` | [Cursor](docs/agents/cursor.md) |
| GitHub Copilot | `copilot plugin marketplace add afterpartyai/ss33-skill-store-for-agents`<br>`copilot plugin install ss33@ss33` | [Copilot](docs/agents/copilot.md) |
| DeepSeek Harness | `dsh plugin --profile <profile> add "github:afterpartyai/ss33-skill-store-for-agents#path:adapters/dsh"` | [DSH](docs/agents/dsh.md) |
| opencode | `opencode plugin -g github:afterpartyai/ss33-skill-store-for-agents#opencode-plugin` | [opencode](docs/agents/opencode.md) |
| Google Antigravity | `agy plugin install https://github.com/afterpartyai/ss33-skill-store-for-agents/tree/main/adapters/antigravity` | [Antigravity](docs/agents/antigravity.md) |

Then start a new session and run the `setup` command. Each guide covers versions, settings and approvals for that agent. Prompt matching isn't available in Cursor.

ss33 needs no runtime install: it uses your Node.js 22+ if you have one, and otherwise downloads the official build once (about 30 MB, checksum-pinned). On Windows, install [Git for Windows](https://git-scm.com/download/win).

## Commands

Written the Claude Code way; your agent's guide shows its form (`$ss33:add` in Codex, `/ss33-add` in Cursor, DSH, opencode and Antigravity).

| Command | What it does |
|---|---|
| `/ss33:search <task>` | Search the store (the agent may also do this on its own) |
| `/ss33:add <ref>` | Preview, review with you, and install a skill or a `skill-set/…` |
| `/ss33:update [name…]` | Check for and apply updates |
| `/ss33:list` | Installed skills, and whether they still match the lock |
| `/ss33:setup` | Settings: API key, prompt matching, and a check that the store accepts your key |

Installed skills load as ordinary skills. Commit the skill folder and `ss33.lock` so your team gets the same pinned versions. There's also a [command-line tool](docs/cli.md).

**API key** (optional): the free tier allows 5 searches a minute. Create a key at https://ss33.ai/skills/account for more, and set it as your agent's guide shows. Never paste it into the chat.

## Privacy

- **Searches** send your query plus the project summary (see it with `ss33 fingerprint`).
- **Prompt matching**, only if you turn it on, sends each prompt (cut to 600 characters) plus the summary.
- **Never sent:** source code, file contents or dependency trees.

Everything goes to the store at `mcp.ss33.ai`, under its [privacy policy](https://ss33.ai/skills/privacy). The only other connection is the one-time Node.js download from nodejs.org.

## Support

Email [support@readyai.ai](mailto:support@readyai.ai), or open a [GitHub issue](https://github.com/afterpartyai/ss33-skill-store-for-agents/issues).

## Development

```
npm install
npm test        # everything, offline
npm run build   # rebuild the bundle in every adapters/* plugin (commit them all)
```

[CLAUDE.md](CLAUDE.md) covers the layout, conventions, CI and releases; [docs/maintainers](docs/maintainers) has notes for each agent's plugin.

## License

[MIT](LICENSE)
