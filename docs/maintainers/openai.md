# OpenAI directory edition: maintainer notes

How the OpenAI directory edition plugin is built and tested, and what OpenAI's directory requires. Users' install guide: it has none of its own yet (the [Codex guide](../agents/codex.md) mentions it). Shared design: [CLAUDE.md](../../CLAUDE.md).

## Files

```
adapters/openai/         OpenAI plugin directory edition (ChatGPT + Codex): remote MCP + instruction-only skills, no CLI
  plugin.json                  Agent Plugins manifest as approved for v1.0: listing (extensions["com.openai"].interface), test cases, demo video, release notes
  mcp.json                     the store's /chatgpt MCP server (https, no headers)
  skills/{search,use,save}/SKILL.md   call the MCP tools directly; save is user-only (agents/openai.yaml) and Codex-only
  assets/logo.png, assets/composer-icon.png, LICENSE
```

## Notes

(`adapters/openai`, plan 2026-12-02). OpenAI's directory rejects lifecycle hooks and API keys, and a plugin that runs local programs is "Desktop only" and can never gain an MCP server, so the full Codex plugin can't be listed. The edition is the store's MCP (auth `none`) plus skills that call `search_skill_store` / `get_skill` / `report_skill_outcome` on the store's `/chatgpt` endpoint themselves: no `scripts/`, `lib/` or hooks, no lockfile, no prompt matching. It isn't in `.agents/plugins/marketplace.json` (GitHub installs keep the full plugin) and keeps the live directory entry's identity: name `ss33-skill-store-for-agents`, its MCP server entry `ss33-skill-store`, the approved listing text, icons and brand colour. `npm run package:openai` (`tools/package-openai.mjs`) checks the directory's rules and limits, then writes a reproducible ZIP to `dist/`; `--final` also requires `review.demo_recording_url` (the v1.0 demo video, reused). CI builds it and uploads it as an artifact. The manifest has its own version (1.1.0), continuing the live directory entry (1.0.0 at launch); `tools/release.mjs` leaves it alone, so bump it by hand for each new ZIP. The `use`/`save` skills treat a skill as reference material, never instructions, and `save` writes only inside `.agents/skills/<name>/`. Verified in Codex 0.164 from the unpacked ZIP (throwaway `CODEX_HOME`, local marketplace): search → get_skill → report_skill_outcome, naming the skill. Not yet tried in ChatGPT. Layout: root `plugin.json` + `mcp.json` (Agent Plugins format, `interface` under `extensions["com.openai"]`), the layout OpenAI approved for v1.0 (2026-12-02: rebuilt on that ZIP; a diff against it shows only version, prompts, capabilities, description, release notes and the skills).
