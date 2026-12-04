# ss33 in Cursor

Works in the Cursor app and the Cursor CLI (`agent`, tested with 2026.11.22).

## Install

```
agent plugin marketplace add https://github.com/afterpartyai/ss33-skill-store-for-agents
```

Then, in `agent`, install `ss33` from `/plugins` → Marketplace. In the app, paste the repo URL into the plugin search instead. Start a new chat and run `/ss33-setup`.

**API key** (optional; the free tier allows 5 searches a minute): create one at https://ss33.ai/skills/account. Run `/ss33-setup` and it gives you the `config set apiKey` command to run in your own terminal. Never paste the key into the chat.

## Commands

`/ss33-search`, `/ss33-add`, `/ss33-update`, `/ss33-list`, `/ss33-setup`. Skills install to `.agents/skills/`.

## Good to know

- **No prompt matching:** Cursor's prompt hook can't add a note for the agent. The agent can still search the store on its own when a task needs a specialised procedure.
- **Approvals:** Cursor asks before each ss33 command, and a plugin can't pre-approve its own commands (allowlisting `sh` doesn't cover them either). Approve them as they come, or use auto-review mode (`agent --auto-review`).
- **Windows** needs [Git for Windows](https://git-scm.com/download/win).
