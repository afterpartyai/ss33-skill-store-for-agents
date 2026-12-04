# DeepSeek Harness (DSH): maintainer notes

How the DeepSeek Harness (DSH) plugin is built and tested, and what was learned probing DeepSeek Harness (DSH). Users' install guide: [docs/agents/dsh.md](../agents/dsh.md). Shared design: [CLAUDE.md](../../CLAUDE.md).

**Source:** Built against DSH 0.2.2-rc.5's packages and types, 2026-11-23.

## Files

```
adapters/dsh/            the DeepSeek Harness plugin: an npm-style bundle package (`dsh plugin add "github:…#path:adapters/dsh"`)
  package.json                 name dsh-ss33, `dsh.bundle.patch`; no dependencies
  cordis.patch.yml             the bundle layer: inserts the `ss33` row (name: dsh-ss33)
  index.js                     Cordis plugin, node: imports only: registers the skills, DSH_SS33_PLUGIN_ROOT for shells,
                               and the agent/pre-step listener → ss33 CLI → a `notice` message
  skills/ss33-{search,add,update,list,setup}/SKILL.md   → /ss33-search, /ss33-add, …  (user-only: disable-model-invocation)
  scripts/ss33, lib/ss33.cjs   COPIES made by `npm run build`; never edit them here
```

## Try it

- There's no global `dsh`; run it with `npx @deepseek-ai/dsh@<version>` or from a scratch `npm install`. Create a profile with `dsh --profile ss33 --from-default-profile headless --dump-config >/dev/null` (or `web`), link this checkout with `dsh plugin --profile ss33 add "$PWD/adapters/dsh"` (needs pnpm), and check the row with `dsh --profile ss33 --dump-config | grep -A2 dsh-ss33`. Headless: `dsh --profile ss33 "/ss33-search …"` from inside a project. A throwaway `DSH_HOME` keeps `~/.dsh` clean, but model runs then need `DEEPSEEK_API_KEY` exported (the key lives in `<DSH_HOME>/.credentials.yaml`, written by the web Models page). `index.js` is read from the linked folder at startup: restart DSH after editing it.

## Notes

- **Verified live** (headless profile, DSH 0.2.2-rc.5, Linux, 2026-11-23, plugin linked with `dsh plugin add <path>`): `/ss33-search` loads the skill, runs the CLI in the shell sandbox and reaches the store; `/ss33-add` previews and reviews without writing, then asks; with `SS33_MATCH=1` the pre-step hook suggested the right skill and the session log holds the hint as `{"kind":"ss33","form":"notice","summary":…}`, and the model didn't repeat it. The user confirmed the notice shows in the web UI. A GitHub install pinned to a commit (`github:…#<sha>&path:adapters/dsh`) fetched only that folder, and `/ss33-search` worked from it. Not yet checked: an actual install inside the sandbox, Desktop (Electron), Windows.
- Headless runs here got `MISSING_CREDENTIAL` even after the key was saved on the web Models page (both 0.2.1-rc.2 and 0.2.2-rc.5); exporting `DEEPSEEK_API_KEY` worked.
- DSH plugins are in-process Cordis modules, not shell hooks. A third-party plugin is a package with `dsh.bundle.patch`, installed per profile with pnpm (`dsh plugin --profile <p> add <spec>`, or the web Plugins page). The pnpm spec can be a git subfolder, `github:afterpartyai/ss33-skill-store-for-agents#path:adapters/dsh`; DSH can update a git install in place only when it's pinned to a full commit SHA (`#<sha>&path:adapters/dsh`). Listing: the curated catalog is `awesome-dsh-plugin/awesome-dsh-plugin` (one file per plugin, `data/plugins/afterpartyai__ss33-skill-store-for-agents--adapters-dsh.yml`, `url` pointing at the `tree/main/adapters/dsh` subfolder); dsh-market and the `dsh-plugin-catalog` index read it. npm publishing is optional there (it only adds download counts and prebuilt installs).
- `index.js` imports only `node:` modules: a profile's `node_modules` holds the packages it installed, not DSH's own, so `@deepseek-ai/*` imports could fail. The hint message is built by hand in the shape `dsh-llm`'s `createUserMessage` makes (`{id, role: 'user', content, source}`).
- `inject: ['skills']` is the only required service. `shellEnv`, `workingDirectory` and `agents` are optional (`ctx.inject([...], fn)`), so the plugin still loads in compositions without them (e.g. no shell tool).
- **Prompt matching** listens to `agent/pre-step` (a waterfall: `await next()`, then append to `messages`), only on step 1 of a turn and only for messages with `source.kind === 'user'` (not other plugins' injections or skill bodies; DSH injects a `/skill` body as a separate message, and the `/ss33-…` token in the user's text makes the core skip it as a slash command). It reads the matching setting first, as the Hermes shim does (`matchingOn`, keep in step with `loadConfig`), so with matching off a turn starts no process. Then it runs `lib/ss33.cjs` with `process.execPath` and `ELECTRON_RUN_AS_NODE=1` (DSH Desktop runs on Electron), outside the shell sandbox. Subagent sessions are skipped.
- The hint is appended as a user-role message with `source: {kind: 'ss33', form: 'notice', summary: <notice>}`. DSH documents a notice's summary as shown as a one-line row, so the hint uses the "user has been shown a note" variant (Claude Code's). The user confirmed it shows in the web UI (2026-11-23).
- cwd: `workingDirectory.ensure(agent)` (follows folder changes), else the session header's `cwd`. Never `process.cwd()`: one DSH host serves every session.
- Skills are registered at runtime (`ctx.skills.register`, `resourceBase` = the skill folder), with `invocation.modelInvocable: false` for the user-only ones. DSH doesn't namespace plugin skills, so they're `ss33-*` like Cursor's, and the hint says `/ss33-add`. A `/name` token anywhere in a user message injects that skill.
- Skills find the launcher through `DSH_SS33_PLUGIN_ROOT`, which the plugin adds to every shell command with `shellEnv.register` (contributed keys must start with `DSH_`). If it's missing, they fall back to two folders above the skill.
- DSH gives shell commands `DSH_NODE_EXECUTABLE` (the executable running DSH; Electron under Desktop). The launcher uses it as `SS33_HOST_NODE` with `ELECTRON_RUN_AS_NODE=1`, because the shell sandbox (writes only in the workspace and /tmp) would block the Node.js download into `~/.cache`.
- DSH reads project skills from `.dsh/skills`, `.agents/skills` and `~/.dsh/skills`; `add` uses `--target agents`.
- No API key option yet: plugin config lives in plain YAML (`cordis.patch.yml`), so the key goes through `ss33 config set apiKey` or `SS33_API_KEY`, as for Cursor. DSH has a credentials service (`ctx.credentials`) that could hold it later.
