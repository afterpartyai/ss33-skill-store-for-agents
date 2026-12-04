# ss33 in Google Antigravity

Works in the Antigravity CLI (`agy`, tested with 1.5.23), the app and the IDE.

## Install

```
agy plugin install https://github.com/afterpartyai/ss33-skill-store-for-agents/tree/main/adapters/antigravity
```

This needs `git`. Start a new conversation and run `/ss33-setup`. To update, run the same command again (it replaces the installed copy). `agy plugin uninstall ss33` removes it.

**API key** (optional; the free tier allows 5 searches a minute): create one at https://ss33.ai/skills/account. Run `/ss33-setup` and it gives you the `config set apiKey` command to run in your own terminal. Never paste the key into the chat.

## Commands

`/ss33-search` is a skill the agent can also use on its own. `/ss33-add`, `/ss33-update`, `/ss33-list` and `/ss33-setup` are skills only you can run. Skills install to `.agents/skills/`.

## Good to know

- **Prompt matching:** Antigravity doesn't show plugin notes, so when a published skill clearly fits, the agent mentions it in one line at the end of its reply.
- **Windows** needs [Git for Windows](https://git-scm.com/download/win), with `sh` on your PATH. Not yet tested on Windows.

The plugin's own [README](../../adapters/antigravity/README.md) lists everything it runs, sends and fetches.
