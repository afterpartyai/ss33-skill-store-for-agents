# GitHub Copilot: maintainer notes

How the GitHub Copilot plugin is built and tested, and what was learned probing GitHub Copilot. Users' install guide: [docs/agents/copilot.md](../agents/copilot.md). Shared design: [CLAUDE.md](../../CLAUDE.md).

**Source:** Probed with the Copilot CLI 1.0.114 on Linux, 2026-11-23.

## Files

```
adapters/copilot/        the GitHub Copilot plugin root (Copilot CLI; VS Code agent plugins read the same format)
  plugin.json                  Agent Plugins v1.0.0 manifest (awesome-copilot accepts only its keys; no skills/hooks paths)
  com.github.copilot/hooks/hooks.json   Copilot's own format: sessionStart → runtime prefetch; userPromptSubmitted → ss33 hook copilot user-prompt-submitted
  skills/{search,add,update,list,setup}/SKILL.md   → /ss33:search, /ss33:add, …  (user-only: disable-model-invocation)
  scripts/ss33, lib/ss33.cjs   COPIES made by `npm run build`; never edit them here
```

## Try it

- `copilot --plugin-dir ./adapters/copilot` loads this checkout without installing (`-p "…" -s` for headless runs). Set `COPILOT_HOME` to a scratch folder to try `copilot plugin install`/`marketplace add` without touching your own setup; `plugin install` reports manifest fields it ignores. Same env caveats as Cursor when starting it from inside Claude Code.

## Notes

- Copilot reads Claude Code plugins (`.claude-plugin/`) and Claude-style hook names, but ignores Claude Code's hook output (`hookSpecificOutput`, `systemMessage`), so it gets its own plugin and adapter. Its prompt hook (`userPromptSubmitted`, or `UserPromptSubmit`) does add a top-level `{"additionalContext"}` to the model's context, despite the docs saying command-hook output is dropped. `sessionStart` takes the same shape.
- The hooks file uses Copilot's own format (camelCase events, `bash` + `powershell` commands, `timeoutSec`), so Windows gets a PowerShell command. Git for Windows' default install leaves `sh` off PATH (only `Git\cmd` is on it; seen in VS Code's terminal, 2026-11-23), so the PowerShell commands look for `sh` on PATH, else `bin\sh.exe` above `git.exe` or in Git's default folders (as the Hermes shim does), and do nothing without it. The skills tell the agent the same. Windows PowerShell 5.1 prepends a UTF-8 BOM (and appends CRLF) when it pipes `$input` to `sh`, so the CLI's `readStdin` strips a leading BOM; before that, every Windows prompt hook failed silently. The lookup and hook were checked on Windows by running the hooks.json command through `powershell.exe -EncodedCommand` (`-Command "<string>"` from PowerShell 5.1 mangles the embedded quotes) with only `Git\cmd`, or no Git, on PATH, then in VS Code's Copilot chat on Windows 11 (2026-11-23). Copilot sets `CLAUDE_PLUGIN_DATA`, so the hook log is `~/.copilot/plugin-data/ss33/ss33/hook.log`, not `~/.local/state/ss33/`. Hooks run with cwd = the plugin root and get `PLUGIN_ROOT`, `COPILOT_PLUGIN_ROOT`, `CLAUDE_PLUGIN_ROOT`, `COPILOT_PROJECT_DIR` and `CLAUDE_PROJECT_DIR`. The native payload is camelCase (`sessionId`); Claude-style names switch it to snake_case, and the adapter accepts both.
- **The user never sees a notice**, so the hint is the `noticeShown: false` variant (`match.ts formatHint`): it tells the model the user can't see it and to end its reply with one line about the skill only if it clearly fits. In live runs the model passed it on when the prompt allowed it.
- Copilot expands a skill slash command before the prompt hook, starting with `The user explicitly invoked the "/<skill>" skill`; the adapter maps it back to `/<skill>` so the core skips it.
- Plugin skills are namespaced (`/ss33:search`, like Claude Code). Skill bodies get `$ARGUMENTS` but not `${CLAUDE_PLUGIN_ROOT}`; the model is given the SKILL.md path, so skills locate the launcher as "two folders above this SKILL.md".
- Copilot asks for path access to the plugin folder (outside the workspace) before the first ss33 command, then for each shell command; it offers no "always allow" for `sh`.
- Copilot reads project skills from `.github/skills`, `.agents/skills` and `.claude/skills`; `add` uses `--target agents`.
- Direct installs (`copilot plugin install <path or repo>`) are deprecated; document marketplace installs only.
- **The manifest is Agent Plugins v1.0.0** (`$schema` set, only the spec's keys) because awesome-copilot's intake rejects anything else. For such manifests Copilot finds `skills/` at the plugin root but reads hooks only from `com.github.copilot/hooks/hooks.json` (CLI 1.0.114 changelog: "Agent Plugins spec plugins now read commands/, agents/, rules/, hooks/hooks.json, lsp.json, and extensions/ only under com.github.copilot/"). With the hooks left at the root the prompt hook silently never ran. Verified 2026-11-24 with `--plugin-dir` and a clean-home `marketplace add` + `plugin install` (5 skills, no ignored-field warnings, the hook logs to hook.log). Not yet re-checked in VS Code.
- awesome-copilot listing: issue form "External plugin submission" in github/awesome-copilot (plugin path `adapters/copilot`, pinned to a release tag and/or full SHA). Intake runs the manifest check, `vally lint` on `skills/`, a Copilot CLI install smoke test and a version match. Each release needs an update PR to `plugins/external.json` there, and listings are re-reviewed every six months.
- VS Code: `/plugin marketplace add …` in Copilot chat ran the `copilot` CLI, and the plugin landed in `~/.copilot/installed-plugins/ss33/ss33` (the Copilot version). Search works on Windows from the CLI and VS Code, and so does prompt matching (with the BOM fix above).
- Git for Windows' `usr\bin\sh.exe` started from PowerShell lacks `dirname`/`uname` on PATH; the launcher adds `/usr/bin:/bin` itself. `Git\bin\sh.exe` (a wrapper) sets PATH up already.
