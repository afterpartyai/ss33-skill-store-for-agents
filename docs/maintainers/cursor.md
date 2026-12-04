# Cursor: maintainer notes

How the Cursor plugin is built and tested, and what was learned probing Cursor. Users' install guide: [docs/agents/cursor.md](../agents/cursor.md). Shared design: [CLAUDE.md](../../CLAUDE.md).

**Source:** Probed with the Cursor CLI 2026.11.22 on Linux, 2026-11-23.

## Files

```
adapters/cursor/         the Cursor plugin root (IDE and the `agent` CLI)
  .cursor-plugin/plugin.json   manifest (Cursor's schema rejects unknown keys)
  hooks/hooks.json             sessionStart → runtime prefetch (no prompt hook: see Notes)
  skills/ss33-{search,add,update,list,setup}/SKILL.md   → /ss33-search, /ss33-add, …  (user-only: disable-model-invocation)
  scripts/ss33, lib/ss33.cjs   COPIES made by `npm run build`; never edit them here
  assets/icon.png
```

## Try it

- `agent --plugin-dir ./adapters/cursor --workspace <project>` loads this checkout without installing (CLI). Set `SS33_CONFIG_DIR`/`SS33_STATE_DIR` to keep your own ss33 config clean, and when starting `agent` from inside Claude Code, unset `CLAUDECODE` and `CLAUDE_PROJECT_DIR` (they leak into Cursor's hooks and shells). There's no official validator; the JSON schemas are in `cursor/plugins` (`schemas/plugin.schema.json`, `schemas/marketplace.schema.json`). For the IDE, copy (don't symlink) the folder to `~/.cursor/plugins/local/ss33` and reload the window.

## Notes

- **No prompt matching.** `beforeSubmitPrompt` accepts only `{continue, user_message}` (no context for the model, per the docs), and the CLI never fires it, not even in the interactive TUI. `sessionStart` does fire and its `additional_context` reaches the model, but it runs before there's a prompt. So the plugin ships no prompt hook and `src/adapters/` has no Cursor file and the CLI no `hook cursor` route. If Cursor adds context to `beforeSubmitPrompt`, add a `cursor.ts` like `codex.ts` (payload: `conversation_id`, `workspace_roots[0]`, `prompt`).
- Cursor drops the **whole** hooks file if it names an event it doesn't know (a `UserPromptSubmit` key silenced `sessionStart` too). Use Cursor's event names only.
- Plugin hooks run with cwd = the plugin root and get `CURSOR_PLUGIN_ROOT`, `CURSOR_PROJECT_DIR`, and also `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR` (so `projectRoot` works unchanged).
- Plugin skills are **not namespaced** (`/<skill name>`), so the folders and `name:` carry an `ss33-` prefix to avoid clashing with the user's own `/search` or `/add`. The hint text would therefore say `/ss33-add`.
- Skills locate the launcher as "two folders above this SKILL.md" (Cursor tells the model the skill's path; no `${…}` substitution in skill bodies). Shell commands need the user's approval (allowlist); the CLI's default (non-sandboxed) shell reached `mcp.ss33.ai` fine.
- **Approvals can't be pre-granted by the plugin** (probed 2026-11-23): a `beforeShellExecution` hook answering `{"permission":"allow"}` still leaves the prompt (hooks only tighten), and allowlist entries `Shell(sh)`, `Shell(<launcher path>)` and `Shell(*/scripts/ss33)` didn't stop it either. The installed path also contains the commit SHA (`~/.cursor/plugins/cache/ss33/ss33/<sha>/`), so a path rule would break on every update. Users approve each command or use auto-review.
- Marketplaces added with `agent plugin marketplace add` and user-scope installs belong to the Cursor **account**: they show up on every machine the user is signed in on.
- Cursor reads project skills from `.agents/skills`, `.cursor/skills`, `.claude/skills` and `.codex/skills`; `add` uses `--target agents`, shared with Codex and Hermes.
- No plugin user settings: `variables` in plugin.json are set by team admins and documented only for MCP configs, so the key goes through `ss33 config set apiKey` or `SS33_API_KEY`.
- Unverified: the Cursor IDE (hooks there run through PowerShell on Windows, so `sh "${CURSOR_PLUGIN_ROOT}/…"` may not expand; the hook only prefetches Node, so a failure costs nothing), and native Windows. Installing from the GitHub marketplace was verified in the WSL CLI (2026-11-23).
- Official marketplace listing: submit at cursor.com/marketplace/publish (manual review, open source required).
