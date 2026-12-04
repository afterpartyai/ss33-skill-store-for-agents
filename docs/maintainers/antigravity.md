# Google Antigravity: maintainer notes

How the Google Antigravity plugin is built and tested, and what was learned probing Google Antigravity. Users' install guide: [docs/agents/antigravity.md](../agents/antigravity.md). Shared design: [CLAUDE.md](../../CLAUDE.md).

**Source:** antigravity.google/docs/{plugins,build-plugins,hooks,skills,marketplace}, then **verified live with agy 1.5.23 on Linux, 2026-12-03**: `agy plugin validate --strict` passes; local-path install; headless `agy -p` runs of matching, `/ss33-search`, `/ss33-add` (preview, review, ask, then install on "yes" via `-c`), `/ss33-list`.

## Files

```
adapters/antigravity/    the Google Antigravity plugin root (`agy` CLI, IDE, App)
  plugin.json                  manifest, schema v1 (additionalProperties: false) + the Marketplace's required keys
  hooks.json                   at the plugin root (hooks/hooks.json is ignored): SessionStart → runtime prefetch; PreInvocation → ss33 hook antigravity pre-invocation
  skills/ss33-{search,add,update,list,setup}/SKILL.md   → /ss33-search, /ss33-add, …  (user-only: disable-model-invocation)
  README.md                    shown in the Marketplace before install
  scripts/ss33, lib/ss33.cjs   COPIES made by `npm run build`; never edit them here
  assets/icon.png
```

## Try it

- `agy plugin validate --strict adapters/antigravity`, then `agy plugin install "$PWD/adapters/antigravity"` (copies it; reinstall after changes). `agy plugin list --json` and `/hooks` show what loaded. Headless: `agy -p "…"` in a scratch project, `-c -p "…"` continues. Debug the hook offline: `echo '{"conversationId":"x","cwd":"'$PWD'","lastUserInput":"set up github actions ci for lint and tests","invocationNum":0}' | (cd adapters/antigravity && SS33_MATCH=1 sh ./scripts/ss33 hook antigravity pre-invocation)`.

## Notes

- **No prompt hook.** Events are `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`. `PreInvocation` runs before every model call; its payload (seen live) is `{conversationId, rootConversationId, cwd, workspacePaths, lastUserInput, invocationNum, initialNumSteps, hookEventName, modelName, transcriptPath, artifactDirectoryPath}`. `invocationNum` restarts at 0 on every turn (verified with a `-c` follow-up), so matching runs only on 0. A subagent's conversation has `conversationId` ≠ `rootConversationId` and is skipped. A slash command arrives as typed (`/ss33-search …`), so the core skips it.
- The hint goes back as `{"injectSteps":[{"systemMessage":{"systemMessage":"…"}}]}`; the model sees it, the user doesn't (`errorMessage` is the user-visible kind), so it's the `noticeShown: false` variant. Verified: the model ended its reply with the `/ss33-add` line, and didn't repeat it on the next turn.
- **Cost with matching off:** the hook still starts `sh` + Node.js once per model call to find out matching is off (~50 ms with Node on PATH), unlike Hermes/DSH/opencode, which check in-process. Accepted; if it shows, add a cheap check in the launcher before starting Node.
- The store sometimes takes longer than the hook's search timeout (`MATCH_TIMEOUT_MS`, shared with every harness): one live run logged "Skill Store request timed out" and the turn went on without a hint, as designed.
- Hook commands run with cwd = the plugin root, so hooks.json uses `sh ./scripts/ss33 …`. Hooks get `ANTIGRAVITY_CONVERSATION_ID` and the env `agy` started with (`SS33_*` reach them). Not documented how Windows runs hook commands (`sh` must be on PATH; the hook fails open if it isn't).
- Plugin skills **aren't namespaced** (`/ss33-list` works as typed), hence the `ss33-` prefix; the hint says `/ss33-add`. `disable-model-invocation: true` is honoured: the model lists only `ss33-search` as invocable. No `commands/` support. Skills locate the launcher as two folders above their SKILL.md. In headless `agy -p`, the skills' `sh` commands ran without an approval prompt (default terminal policy); the interactive CLI and IDE may ask.
- Antigravity reads project skills from `.agents/skills` (default), so `add` uses `--target agents`; a skill installed there shows up in the next conversation.
- Manifest: root `plugin.json` (a `.antigravity-plugin/plugin.json` would also work and win). Schema v1 rejects unknown keys; the Marketplace needs name, displayName, description (120–160 chars), version, logo (1:1, ≥ 128 px), suggestedPrompts (≤ 3), author, a README, and names that don't start with Antigravity/Gemini/Claude/Cursor. `test/packaging.test.ts` checks that too, since CI has no `agy`.
- No API key option: plugin variables are declared only for MCP servers (`mcp_config.json`), and the MCP isn't bundled, so the key goes through `ss33 config set apiKey` or `SS33_API_KEY`, as for Cursor.
- **Install from the GitHub subfolder URL** (verified 2026-12-03 with the pushed `antigravity` branch): `agy plugin install https://github.com/afterpartyai/ss33-skill-store-for-agents/tree/main/adapters/antigravity`. agy clones the repo and copies that folder (the launcher keeps its 0755 mode); the result was identical to the checkout. The bare repo URL fails (no plugin.json at the root; the error lists the subfolders that have one), so no root manifest or generated branch is needed. Re-running the command replaces the install; no metadata about the source is kept, so there's no automatic update: users re-run it (the README says so). A tag in place of `main` should pin a version (untested). Marketplace listing: partner intake form (https://forms.gle/2EX5RFYPoJe1UgxR9).
- Isolating a test run: the plugin installs into the real `~/.gemini/config/plugins/ss33` (read-only copy; `agy plugin uninstall ss33` removes it), so set `SS33_CONFIG_DIR`/`SS33_STATE_DIR`. A workspace `.agents/hooks.json` with a `PreInvocation` command that appends stdin to a file captures the raw payloads.
- Unverified: the interactive TUI, the IDE and App, Windows, pinning to a tag.
