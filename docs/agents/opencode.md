# ss33 in opencode

Works in opencode 1.19 (tested with 1.19.6).

## Install

For all your projects (drop `-g` for the current project only):

```
opencode plugin -g github:afterpartyai/ss33-skill-store-for-agents#opencode-plugin
```

This needs `git`. It adds the plugin to `~/.config/opencode/opencode.jsonc` (or `.opencode/opencode.json` without `-g`). Restart opencode and run `/ss33-setup`. opencode picks up new versions the next time it starts.

**API key** (optional; the free tier allows 5 searches a minute): create one at https://ss33.ai/skills/account. Run `/ss33-setup` and it gives you the `config set apiKey` command to run in your own terminal. Never paste the key into the chat.

## Commands

`/ss33-search` is a skill, so the agent can also search on its own. `/ss33-add`, `/ss33-update`, `/ss33-list` and `/ss33-setup` are commands only you can run. Skills install to `.agents/skills/`.

## Good to know

- **Prompt matching:** opencode doesn't show plugin notes, so when a published skill clearly fits, the agent mentions it in one line at the end of its reply.
- **No Node.js needed:** without Node.js 22, ss33 runs on opencode's own runtime, so nothing is downloaded.
