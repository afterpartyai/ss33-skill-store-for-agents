# ss33 in GitHub Copilot

Works in the Copilot CLI (tested with 1.0.114) and Copilot chat in VS Code.

## Install

```
copilot plugin marketplace add afterpartyai/ss33-skill-store-for-agents
copilot plugin install ss33@ss33
```

In VS Code, run the same `/plugin marketplace add` in Copilot chat. Start a new session and run `/ss33:setup`.

**API key** (optional; the free tier allows 5 searches a minute): create one at https://ss33.ai/skills/account. Run `/ss33:setup` and it gives you the `config set apiKey` command to run in your own terminal. Never paste the key into the chat.

## Commands

`/ss33:search`, `/ss33:add`, `/ss33:update`, `/ss33:list`, `/ss33:setup`. Skills install to `.agents/skills/`.

## Good to know

- **Prompt matching:** Copilot can't show you a note from a plugin, so when a published skill clearly fits, the agent mentions it in one line at the end of its reply.
- **Approvals:** Copilot asks for access to the plugin's folder (choose to remember it for the session), then before each ss33 command.
- **Windows** needs [Git for Windows](https://git-scm.com/download/win). ss33 finds its `sh.exe` even when it isn't on your PATH (tested on Windows 11, CLI and VS Code).
