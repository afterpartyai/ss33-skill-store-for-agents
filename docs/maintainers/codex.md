# Codex: maintainer notes

How the Codex plugin is built and tested, and what was learned probing Codex. Users' install guide: [docs/agents/codex.md](../agents/codex.md). Shared design: [CLAUDE.md](../../CLAUDE.md).

## Files

```
adapters/codex/          the Codex plugin root
  .codex-plugin/plugin.json    manifest + interface (display name, icon, default prompt)
  hooks/hooks.json             SessionStart → runtime prefetch; UserPromptSubmit → ss33 hook codex user-prompt-submit
  skills/{search,add,update,list,setup}/SKILL.md   → $ss33:search, $ss33:add, …  (agents/openai.yaml: user-only)
  scripts/ss33, lib/ss33.cjs   COPIES made by `npm run build`; never edit them here
  assets/icon.png
```

## Try it

- `codex plugin marketplace add "$PWD" && codex plugin add ss33@ss33`, start a new session and trust the hooks. Use a throwaway `CODEX_HOME` (copy `auth.json` into it) to keep your own Codex setup clean. The TUI runs hooks in a long-lived app-server daemon that keeps the environment it started with, so stop that daemon before testing with different `SS33_*` variables.

## Notes

- Codex reads the same hook dialect as Claude Code (`src/adapters/hook-json.ts`); only the harness name and `$ss33:add` differ. User-only skills are marked in `agents/openai.yaml`.
- Codex asks users to re-trust the hooks after every plugin update, so release Codex changes less often.
