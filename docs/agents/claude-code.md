# ss33 in Claude Code

## Install

```
/plugin marketplace add afterpartyai/ss33-skill-store-for-agents
/plugin install ss33@ss33
```

Claude Code asks for two optional settings when you install. Change them later with `/plugin configure ss33@ss33`:
- **API key:** without one you get the free tier (5 searches a minute). Create one at https://ss33.ai/skills/account. It's stored in your OS keychain.
- **Prompt matching:** off by default.

## Commands

`/ss33:search`, `/ss33:add`, `/ss33:update`, `/ss33:list`, `/ss33:setup`. Claude may also search on its own when a task needs a specialised procedure. Skills install to `.claude/skills/`.

## Updates

Claude Code updates the plugin when a new version is released, if auto-update is on for the `ss33` marketplace: `/plugin` → Marketplaces. It's off by default for marketplaces other than Anthropic's.

The plugin's own [README](../../adapters/claude-code/README.md) lists everything it runs, sends and fetches.
