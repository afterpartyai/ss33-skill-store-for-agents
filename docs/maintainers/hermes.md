# Hermes Agent: maintainer notes

How the Hermes Agent plugin is built and tested, and what was learned probing Hermes Agent. Users' install guide: [docs/agents/hermes.md](../agents/hermes.md). Shared design: [CLAUDE.md](../../CLAUDE.md).

## Files

```
adapters/hermes/         the Hermes plugin root (`hermes plugins install afterpartyai/ss33-skill-store-for-agents/adapters/hermes`)
  plugin.yaml                  manifest: requires_hermes, declared tool and hooks, api_key secret (config_schema)
  __init__.py                  stdlib-only Python shim: pre_llm_call → ss33 CLI → {"context"} + ctx.post_message(notice);
                               on_session_start → runtime prefetch; the ss33_search tool; registers the skills
  skills/{search,add,update,list,setup}/SKILL.md   → /ss33:search, … (hidden from the model by fallback_for_toolsets)
  scripts/ss33, lib/ss33.cjs   COPIES made by `npm run build`; never edit them here
```

## Try it

- `hermes plugins validate adapters/hermes` (the catalog's admission checks). Try it with a throwaway Hermes (its own checkout and `HERMES_HOME`, plus `SS33_CONFIG_DIR`/`SS33_STATE_DIR`) so your own setup stays clean: `hermes plugins install "file://$PWD#adapters/hermes" --ref $(git rev-parse HEAD) --enable` installs a committed checkout. Hermes runs plugins inside its gateway, which keeps the environment it started with: run `hermes gateway stop` before testing with different `SS33_*` variables. Plugin commands (`/ss33:*`) only exist in the interactive CLI, TUI and desktop, not in `hermes chat -q`.

## Notes

- Hermes skips `.claude-plugin/` and `.codex-plugin/`, can't ship shell hooks in a plugin, and has no `UserPromptSubmit`, so it gets a native plugin with a Python shim. The hint text is the Claude Code one, because Hermes plugin skills are also `/ss33:<skill>`.
- The cwd comes from `ctx.session_cwd()`, never `os.getcwd()` (one gateway process serves every client). Matching skips chat apps (`match.chatApps` turns them on) and sessions with no project.
- Hermes passes a skill slash command to `pre_llm_call` already expanded into the skill body, starting with `[IMPORTANT: The user has invoked the `; `match.ts` treats that as a slash command.
- Hermes ignores `disable-model-invocation`, so the user-only skills use `fallback_for_toolsets: [ss33]` (hidden while the plugin is on), and `search` uses `fallback_for_tools: [ss33_search]`.
- `requires_hermes: ">=0.22.3"`: `session_cwd`, `session_surface` and `post_message` first shipped there.
- The shim passes Hermes's own Node.js (`<HERMES_HOME>/node`) as `SS33_HOST_NODE`, and the plugin's `api_key` secret as `SS33_PLUGIN_API_KEY`.
- The key is read only with `agent.secret_scope.get_secret`, and the shim drops `SS33_API_KEY` from the CLI's environment (catalog rule 11): a multi-profile gateway's `os.environ` can hold another profile's key, and the CLI would prefer it. No lookup available means no key (free tier), never an `os.environ` fallback.
- Hermes's own Node.js lives in `<root>/tools/node-<version>-<platform>/` (`bin/node`; `node.exe` on Windows), or `<home>/node` in older releases. `<root>` is `HERMES_HOME`, the folder above `profiles/` for a profile, `~/.hermes`, or `%LOCALAPPDATA%\hermes` on Windows.
- `/ss33:*` commands run the CLI in Hermes's terminal, where the shim can't set `SS33_HOST_NODE`. Hermes's Node is on that PATH, but after the user's own tools, so the launcher takes the first `node` on PATH that is v22 or newer, not just the first `node`.
- Hermes on Windows sets `MSYS_NO_PATHCONV=1`, so Git Bash passes `/c/Users/…` to Windows programs untranslated and `node.exe` reads it as `C:\c\Users\…`. The launcher hands Windows programs `C:/…` paths (`native_path`, via `pwd -W`); CI runs it that way on Windows.
- Native Windows: the shim runs the launcher with `sh`/`bash` from PATH, else Git Bash found next to `git.exe` or in Git for Windows' default folders. Hermes's own resolver (`pm.shell`) is a private core module, which the catalog warns about (rule 9), so it isn't used.
- Per turn, the shim checks whether matching is on (`SS33_MATCH`, then `match.enabled` in config.json, the CLI's precedence) before starting any process, so with matching off (the default) a turn costs nothing. The key copy and the `doctor` record that the prompt hook does in Claude Code and Codex run at session start in Hermes (`ss33 hook hermes session-start`, `onSessionStarted`). Keep the Python check in step with `loadConfig` if the precedence changes.
- Hermes plugin catalog: the entry lives in `NousResearch/hermes-agent` at `plugin-catalog/ss33.yaml`, pinned to a full commit SHA; every release needs a SHA-bump PR there. The Node.js download in `scripts/ss33` is allowed under rules 3 and 17 (third-party runtime, official source, pinned checksum, never touches plugin files) and passes the CI self-updater gate because it never fetches from GitHub. Keep it that way.
