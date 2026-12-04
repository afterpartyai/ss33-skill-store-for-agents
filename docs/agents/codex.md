# ss33 in Codex

Needs Codex 0.164 or newer (tested with 0.164 and 0.167).

## Install

```
codex plugin marketplace add afterpartyai/ss33-skill-store-for-agents
codex plugin add ss33@ss33
```

Start a new session. Codex says **"Hooks need review"**: trust the two ss33 hooks (or review them in `/hooks`), otherwise prompt matching can't run. Codex asks again after every plugin update. Then run `$ss33:setup`.

**API key** (optional; the free tier allows 5 searches a minute): create one at https://ss33.ai/skills/account. Run `$ss33:setup` and it gives you the `config set apiKey` command to run in your own terminal. Never paste the key into the chat. Codex runs hooks in a background server, which may have started before you exported `SS33_API_KEY`, so prefer the config command.

## Commands

`$ss33:search`, `$ss33:add`, `$ss33:update`, `$ss33:list`, `$ss33:setup`. Skills install to `.agents/skills/`.

## Good to know

- **Approvals:** Codex's sandbox blocks network access and keeps `.agents/` read-only, so Codex asks before each ss33 command. Allow the `sh …/scripts/ss33` prefix to stop being asked.
- **OpenAI directory edition:** a lighter plugin, `adapters/openai`, is being prepared for OpenAI's plugin directory (ChatGPT and Codex). It connects straight to the store's MCP server, with no key, and has `search`, `use` and `save` (Codex only) skills, but no prompt matching, lockfile or updates. The plugin above is the full one.
