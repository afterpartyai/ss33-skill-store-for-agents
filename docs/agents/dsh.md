# ss33 in DeepSeek Harness (DSH)

Works in DSH 0.2.2 and later.

## Install

Add it to the profile you run (here `web`):

```
dsh plugin --profile web add "github:afterpartyai/ss33-skill-store-for-agents#path:adapters/dsh"
```

This needs `pnpm` on your PATH. Restart DSH, start a new session and run `/ss33-setup`.

**API key** (optional; the free tier allows 5 searches a minute): create one at https://ss33.ai/skills/account. Run `/ss33-setup` and it gives you the `config set apiKey` command to run in your own terminal. Never paste the key into the chat.

## Commands

`/ss33-search`, `/ss33-add`, `/ss33-update`, `/ss33-list`, `/ss33-setup`. Skills install to `.agents/skills/`.

## Good to know

- **Sandbox:** ss33 commands run in DSH's shell sandbox. Searching needs network access to `mcp.ss33.ai`. Settings commands write `~/.config/ss33`, outside your workspace, so DSH may ask you to approve them.
- **Prompt matching:** the note appears in the conversation, collapsed to one line.
