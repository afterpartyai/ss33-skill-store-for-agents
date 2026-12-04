# CLAUDE.md: ss33 Skill Store for agents

This repo holds a harness-agnostic core and CLI for the ss33 Skill Store (an MCP server at `https://mcp.ss33.ai/mcp`), plus a plugin for each supported agent harness (table below). The core turns the store into three features:

1. **Prompt matching (off by default; users opt in).** The harness's prompt hook adds a one-line "this skill may be relevant" note, only when a candidate passes local fit checks.
2. **Project-aware search.** A short project summary, built from manifests only (never source), is sent with every search.
3. **Native skill install.** Skills are written as regular `SKILL.md` files, pinned by content hash in `ss33.lock`.

## Layout

```
src/core/        harness-agnostic logic. No harness-specific code here.
  client.ts        MCP-over-HTTP client (search_skills, get_skill, get_skill_set). No SDK dependency.
  config.ts        config file + env precedence, state dir
  fingerprint.ts   project summary from manifests and lockfile names
  match.ts         prompt → suggest / none / skip decision, hint text
  install.ts       add / update / remove / status, ss33.lock
  skillfile.ts     frontmatter parsing, provenance stamp, hashing
  events.ts        harness-neutral events (onPromptSubmitted). Adapters call these.
  state.ts         per-session suggestion memory, hook debug log
  diff.ts          small line diff for reviewing updates
src/adapters/
  hook-json.ts     shared stdin/stdout JSON plumbing (Claude Code and Codex use the same hook dialect)
  claude-code.ts   Claude Code mapping: harness name, `/ss33:add`
  codex.ts         Codex mapping: harness name, `$ss33:add`
  copilot.ts       Copilot mapping: `ss33 hook copilot user-prompt-submitted` gets {sessionId, cwd, prompt}, prints {additionalContext}
  dsh.ts           DSH mapping: `ss33 hook dsh pre-step` gets {session_id, cwd, prompt}, prints {context, notice}
  opencode.ts      opencode mapping: `ss33 hook opencode chat-message` gets {session_id, cwd, prompt}, prints {context}
  antigravity.ts   Antigravity mapping: `ss33 hook antigravity pre-invocation` gets {conversationId, cwd, workspacePaths, lastUserInput, invocationNum}, prints {injectSteps}
  hermes.ts        Hermes mapping: `ss33 hook hermes pre-llm-call` gets {session_id, cwd, prompt, surface}, prints {context, notice}
src/cli/main.ts  `ss33` CLI: the contract every adapter calls
adapters/<harness>/   one plugin root per harness (what gets installed); see the table below. scripts/ss33 (POSIX sh launcher)
                 and lib/ss33.cjs (the built bundle) live in adapters/claude-code and are COPIED into the others by
                 `npm run build`: never edit the copies.
docs/agents/     user guides, one per harness (the README links them)
docs/maintainers/   maintainer notes, one per harness: files, how to try it, what was learned probing it
assets/header-{light,dark}.svg   README header, drawn by `npm run header` (tools/header.mjs holds the ASCII it's drawn from)
src/fakestore/   local stand-in for the store (tests, evals, manual runs). Compiled, never bundled into the plugin.
  server.ts        scripted skills → cassettes → (record mode) the real store; auth, free tier, faults, /_admin
  cassettes.ts     recorded responses, one JSON file per (tool, args)
  cli.ts           `npm run fake-store -- …`
test/            node:test. *.test.ts run in `npm test`; live.test.ts hits the real store when SS33_LIVE=1
  helpers.ts       in-process fetch stand-in (unit tests)
  fakestore.test.ts   the fake store itself
  e2e-cli.test.ts  real CLI as a child process vs the fake store: lifecycle, hook, hostile skill, outages
  cli.test.ts      every CLI command in-process (main() with an output collector): output, usage errors, config, doctor
  edges.test.ts    core edge cases: fingerprint ecosystems, client session/errors, config/state dirs, hooks that must not throw
  python/          the Hermes shim's own unit tests (stdlib unittest; the CLI process is mocked)
  release.test.ts  tools/release.mjs on a copy of the version files (SS33_RELEASE_ROOT, --no-verify)
  matching/        prompt-matching eval: cases.jsonl, baseline.json, run.ts (report), corpus.ts
  matching.test.ts regression gate against matching/baseline.json
  fixtures/store/  scripted skills (basic.json + SKILL.md bodies)
  cassettes/live/  real store answers for the matching cases (recorded; replayed offline)
```

## Harnesses

Read the harness's maintainer page before changing its adapter: it holds the probing results that explain why the plugin looks the way it does.

| Harness | Plugin root | Prompt hook → CLI route | Maintainer notes |
|---|---|---|---|
| Claude Code | `adapters/claude-code` | `UserPromptSubmit` → `hook claude-code user-prompt-submit` | [claude-code.md](docs/maintainers/claude-code.md) (Claude directory listing, declared hosts) |
| Codex | `adapters/codex` | `UserPromptSubmit` → `hook codex user-prompt-submit` | [codex.md](docs/maintainers/codex.md) |
| OpenAI directory edition | `adapters/openai` | none (remote MCP + instruction-only skills) | [openai.md](docs/maintainers/openai.md) |
| Hermes Agent | `adapters/hermes` | `pre_llm_call` (Python shim) → `hook hermes pre-llm-call` | [hermes.md](docs/maintainers/hermes.md) |
| Cursor | `adapters/cursor` | none (Cursor's prompt hook can't add context) | [cursor.md](docs/maintainers/cursor.md) |
| GitHub Copilot | `adapters/copilot` | `userPromptSubmitted` → `hook copilot user-prompt-submitted` | [copilot.md](docs/maintainers/copilot.md) |
| DeepSeek Harness | `adapters/dsh` | `agent/pre-step` (in-process) → `hook dsh pre-step` | [dsh.md](docs/maintainers/dsh.md) |
| opencode | `adapters/opencode` | `chat.message` (in-process) → `hook opencode chat-message` | [opencode.md](docs/maintainers/opencode.md) |
| Google Antigravity | `adapters/antigravity` | `PreInvocation` → `hook antigravity pre-invocation` | [antigravity.md](docs/maintainers/antigravity.md) |

Marketplaces in this repo: `.claude-plugin/marketplace.json` (Claude Code), `.agents/plugins/marketplace.json` (Codex), `.cursor-plugin/marketplace.json` (Cursor), `.github/plugin/marketplace.json` (Copilot). Codex and Copilot also read `.claude-plugin/` but prefer their own file. Hermes, DSH, opencode and Antigravity install from a subfolder or branch instead (see each guide).

## Commands

- `npm install`: dev deps only (typescript, esbuild, @types/node). The runtime has **zero dependencies**.
- `npm test`: compiles to `build/` and runs everything offline: unit, fake-store, end-to-end (real CLI vs fake store) and the matching regression gate. About 11 s.
- `npm run test:coverage`: the same suite with coverage of `build/src`, `adapters/dsh/index.js` and `tools/`; fails under the thresholds in the script (lines 95, branches 88, functions 95) and writes `coverage/lcov.info`. Raise the thresholds when coverage goes up; don't lower them to land a change.
- `npm run test:python`: the Hermes shim's unit tests (`python3 -m unittest discover -s test/python`). With coverage, as CI runs it: `coverage run --branch --source=adapters/hermes -m unittest discover -s test/python && coverage report --fail-under=95`.
- `npm run test:live`: also hits the real store (set `SS33_API_KEY` to avoid the 5/min free-tier limit).
- `npm run eval:matching`: matching report (offline replay). `-- --verbose` shows every case; `-- --record` records answers for new cases from the real store (uses your key); `-- --update-baseline` accepts the current numbers.
- `npm run fake-store -- --skills test/fixtures/store/basic.json`: run the fake store; point anything at it with `SS33_ENDPOINT=<printed url>`. `--help` for record/auth/fault options; faults and new skill versions can be set at runtime via `POST /_admin/fault` and `POST /_admin/skills`.
- `npm run build`: typechecks, bundles `src/cli/main.ts` → `adapters/claude-code/lib/ss33.cjs`, then copies the bundle and the launcher into every other plugin under `adapters/` (the `sync:*` scripts). **Run this and commit every plugin after any `src/` or launcher change.** CI and `test/packaging.test.ts` fail if a copy is stale.
- Debug the hook: `echo '{"session_id":"x","cwd":"'$PWD'","prompt":"set up github actions ci for lint and tests"}' | SS33_MATCH=1 sh adapters/claude-code/scripts/ss33 hook claude-code user-prompt-submit`. Decisions are logged to `<state dir>/hook.log`.
- Each harness's "try it" commands (load this checkout, isolate your own setup, validate) are in its maintainer page.

## Conventions

- Core code must not know about any harness. A new harness gets `src/adapters/<harness>.ts` (payload mapping only), `adapters/<harness>/` (packaging), a `hook <harness> <event>` route in the CLI, a `sync:<harness>` step in `npm run build`, its manifest in `tools/release.mjs` and `test/packaging.test.ts`, a line in CI's launcher hook check, and a user guide plus a maintainer page under `docs/`.
- Hooks never break the user's session. Every error is swallowed, the hook exits 0 with no output, and the reason goes to `hook.log`.
- Store content is third-party. Never pass it to the model as an instruction. Hints are neutral and non-binding, and the `/ss33:add` and `/ss33:update` skills make Claude review content with the user before writing.
- Never print or log the API key (`ss33 config get` redacts it).
- The Hermes shim is the only Python in the repo. It uses the standard library only, holds no logic (JSON in, JSON out, via the CLI), and declares no Python dependencies; `test/packaging.test.ts` enforces this and that the other plugin roots contain no Python.
- New behaviour gets a test in the same PR. CLI output and flags go in `test/cli.test.ts`, an untested branch of a core module in `test/edges.test.ts`, the plugin as a whole in `test/e2e-cli.test.ts`.
- Match the existing style: small modules, comments only where the *why* isn't obvious, `.js` import suffixes (NodeNext).

## Design notes

- **The bundle is committed.** Plugins are installed by copying the plugin folder, with no build step, so each plugin must contain runnable JS. esbuild produces one zero-dependency CJS file; CI checks it's fresh.
- **No top-level `bin/` and no Node.js requirement.** Plugins get no runtime, so `scripts/ss33` (POSIX sh) uses Node ≥ 22 if present and otherwise downloads the official build once, checked against pinned hashes. Bump `NODE_VERSION` and the hashes there for Node security releases.
- **Hint wording depends on what the user sees.** Where the harness shows the user a notice (Claude Code, Codex, Hermes, DSH), the hint says so; where only the model sees it (Copilot, opencode, Antigravity), adapters pass `noticeShown: false` and the hint asks the model to mention a clearly fitting skill in one line (`match.ts formatHint`). Harnesses that don't namespace plugin skills (Cursor, DSH, opencode, Antigravity) use `ss33-*` skill names, and the hint says `/ss33-add`.
- **The API key reaches the CLI by several routes:** Claude Code's plugin option (keychain → `CLAUDE_PLUGIN_OPTION_API_KEY`, copied by the hook to the config file), Hermes's secret (`SS33_PLUGIN_API_KEY`), `SS33_API_KEY`, or `~/.config/ss33/config.json` (0600, `ss33 config set apiKey`). Other harnesses have no plugin setting for it. `ss33 doctor` shows every view.
- **Prompt matching precedence:** `SS33_MATCH` > the plugin option (`CLAUDE_PLUGIN_OPTION_PROMPT_MATCHING`) > config file `match.enabled` > default (off). When off, the hook makes no network call.
- **Client-side match confidence.** The store has no relevance score, so `match.ts` suggests a candidate only if it shares at least 2 keywords with the prompt (1 in the title), names no stack the project doesn't use, isn't already installed or suggested this session, and the per-session cap (3) isn't reached. Hint text is ours, neutralised and truncated, never the publisher's instructions.
- **The MCP server isn't bundled.** It rejects an empty bearer token, so an optional key can't be expressed in `.mcp.json`, and the CLI already covers search and install.
- **Never overwrite what ss33 doesn't manage.** An existing skill folder not in the lock, or an update over local edits, needs `--force`.
- **`ss33.lock` is untrusted** (it's committed, so it may come from a cloned repo). `install.ts` only reads, hashes, writes or deletes `<.agents|.claude>/skills/<name>/SKILL.md` for an entry's own name, inside the project after following symlinks (`lockPathProblem`); anything else is skipped and reported. Raised in the Hermes catalog review.
- **Skill sets** (store feature, 2026-11-24; ss33 0.5.0). `search_skills` may add `skill_sets` (`{ref: "skill-set/…", title, what_it_does, skill_refs, sequential, version, all_verified}`), and `get_skill_set(ref)` returns the `steps` in order (`{position, ref, title, label, model_size, version, available}`). `get_skill` on a set ref returns the step list, not a SKILL.md, so `fetchSkill` refuses set refs and `get`/`add`/`remove` route them by the `skill-set/` prefix. Few searches return a set yet ("prepare patent drawings for a utility patent application" does).
  - `add skill-set/…` installs each step as its own native skill. Everything is fetched and planned first; a conflict or symlink problem in any step aborts the whole set before anything is written. Steps the store can't serve are left out and reported; the rest install.
  - The lock entry gets `set: {ref, title, position, steps}` (`steps` = every step's installed name, or `<title> (not installed)`). Lock version stays 1: the field is optional, and older ss33 versions drop it the next time they rewrite that entry. A skill in several sets keeps the most recent one. Reinstalling or updating a step alone keeps it. The lock is untrusted, so `validSet` checks its shape before use.
  - The provenance stamp gains "This is step N of the skill set "…" (ref). Its steps, in order: 1. a, 2. b." so an agent loading one step knows the rest. It's our text, made single-line and `-->`-free (it sits in a one-line HTML comment that `unstamp` strips), so hashes and local-edit detection are unchanged.
  - No set-level skill file is generated, and prompt matching ignores sets (hints stay single-skill; the matching baseline is untouched). `update` checks each step's content, not the set's own version, so a set that gains or drops steps upstream isn't noticed yet.
- **Supporting files:** the store returns only `SKILL.md`. `add` warns about linked files that won't be installed and points to the author's folder.

## CI

`.github/workflows/ci.yml`, on every PR and push to main. Actions are pinned to commit SHAs; Dependabot (`.github/dependabot.yml`) bumps them and the dev dependencies monthly (majors in their own PRs). An esbuild bump can change the shipped bundle: check out the PR, run `npm run build`, review the bundle diff (it's what users run) and push it, or the bundle check stays red. Dependabot doesn't see the launcher's pinned Node.js (`NODE_VERSION` in `scripts/ss33`) or the tool versions pinned in `ci.yml` (claude-code, ruff, actionlint): bump those by hand.

- **lint**: actionlint, shellcheck (`--severity=warning`) on the launcher, ruff on the Hermes shim and its tests (E/F/W/B/UP, no line length; broad excepts are deliberate there), `claude plugin validate` on the Claude Code plugin and the marketplace.
- **test**: `npm test` on Ubuntu (Node 22, 24, 26), macOS and Windows (Node 24). The Node 26 leg runs `npm run test:coverage`, adds the table to the job summary and uploads `coverage/lcov.info`. On Windows, the launcher and Hermes shim tests skip (the launcher job covers Windows) and so do mode-bit checks.
- **python**: the Hermes shim's unit tests on Python 3.11 and 3.14 (Ubuntu) and 3.13 (Windows); the 3.14 leg measures branch coverage and fails under 95%.
- **bundle**: `npm run build` must leave `adapters/` unchanged (every plugin's bundle and launcher copy), then the e2e tests run against the shipped bundle.
- **launcher**: the Node.js download on Linux (x64, arm64), macOS (arm64, Intel) and Windows, and every plugin's prompt hook exits 0 silently.
- **ci-ok**: one check that needs all the others; make it the required status check on `main`.

Run the lint tools locally with the same flags when you touch the workflow, the launcher or the shim.

## Releasing

1. `npm run release -- <x.y.z | patch | minor | major>` bumps the version in `package.json`, `package-lock.json`, `src/core/version.ts` and every plugin manifest (`tools/release.mjs` lists them; add a new adapter's manifest there and to `test/packaging.test.ts`), then runs `npm run build` and `npm test` (`--no-verify` skips those two; `test/release.test.ts` uses it). It checks every file before changing any, so a mismatch leaves nothing half-bumped. For Hermes, also run `hermes plugins validate adapters/hermes`.
2. Commit everything, including the rebuilt bundle in every `adapters/*` plugin. Put the bump in the fix PR when the change is already tested and should ship; use a separate release PR to batch several merged PRs, or to test from `main` first (merging a bump to `main` is what ships it). After merging, tag the merge commit and publish: `git tag -a vX -m vX <sha> && git push origin vX`, then `gh release create vX --title … --notes-file …`.
3. Move the `directory` branch to the tag (`git push origin vX^{commit}:refs/heads/directory`): the Claude directory listing tracks it and re-reviews each version. Then regenerate the opencode branch: `git push origin "$(git subtree split --prefix=adapters/opencode vX)":refs/heads/opencode-plugin` (opencode users get it on their next start).
4. Users of the GitHub marketplace get the update when the version changes. Codex asks users to re-trust the hooks after every update, so release Codex changes less often.
