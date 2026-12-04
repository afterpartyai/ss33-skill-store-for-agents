# Claude Code: maintainer notes

How the Claude Code plugin is built and tested, and what was learned probing Claude Code. Users' install guide: [docs/agents/claude-code.md](../agents/claude-code.md). Shared design: [CLAUDE.md](../../CLAUDE.md).

## Files

```
adapters/claude-code/    the Claude Code plugin root (what gets installed)
  .claude-plugin/plugin.json   manifest + userConfig (api_key, prompt_matching)
  .claude-plugin/icon.png      directory listing icon (ss33.ai's own)
  hooks/hooks.json             SessionStart → runtime prefetch; UserPromptSubmit → ss33 hook claude-code user-prompt-submit
  skills/{search,add,update,list,setup}/SKILL.md   → /ss33:search, /ss33:add, …
  scripts/ss33                 POSIX sh launcher: finds or downloads Node.js, runs lib/ss33.cjs
  lib/ss33.cjs                 BUILT bundle (committed; see CLAUDE.md)
```

## Try it

- Without installing: `claude --plugin-dir ./adapters/claude-code` (use `SS33_MATCH=1` to force matching on).
- `claude plugin validate adapters/claude-code --strict` and `claude plugin validate .`: manifest checks.

## Notes

- **The API key has two paths, because plugin options don't reach Bash.** `/plugin configure` stores it in the keychain and hooks get it as `CLAUDE_PLUGIN_OPTION_API_KEY`; the hook copies it to `~/.config/ss33/config.json` (0600) so `/ss33:*` commands can use it. `ss33 doctor` shows both views.
- **Declared hosts.** The Claude Code manifest lists `network.hosts`: `mcp.ss33.ai` (the store) and `nodejs.org` (the launcher's one-time download). `test/packaging.test.ts` derives both from `DEFAULT_ENDPOINT` and the launcher's `NODE_DIST`, so a new host must be declared there too. The other harnesses' manifests have no such field (Cursor's schema rejects unknown keys).
- **Claude directory listing** (plugin bundle at claude.ai/directory/manage, path `adapters/claude-code`; plan 2026-12-02). The directory re-scans and republishes on every push to the branch it tracks, and a reviewer checks each version, so it tracks **`directory`**, which only moves to a release tag (`tools/release.mjs` prints the push). The listing is built from `plugin.json` + `adapters/claude-code/README.md`, and the review requires the README to describe everything the plugin runs, sends and fetches; `test/packaging.test.ts` checks it names every declared host and every `SS33_*` variable the launcher or CLI reads, so document a new one there. The validator holds for a human reviewer (doesn't block) launchers that download things, hooks that run non-shell files, bundled JS and env-var credentials; it blocks minified code, files over 256 KiB, unpinned `npx`, hardcoded secrets, and hook commands using anything but `${CLAUDE_PLUGIN_ROOT}` (no `$(...)`, globs or other variables). So keep the bundle unminified and the hooks as they are. `SS33_NODE_DIST` must be `https://` (plain http only on 127.0.0.1/localhost, the only place the tests' checksum override works), so an env var can't swap the download for an unchecked one.
