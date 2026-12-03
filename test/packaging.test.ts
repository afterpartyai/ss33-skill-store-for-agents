/**
 * The plugin roots must ship the same CLI, agree on the version, and each speak its own harness's dialect.
 * Runs from the repo root (npm test), against the source tree rather than build/.
 */
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { inflateRawSync } from "node:zlib";
import { tempDir } from "./helpers.js";
import { DEFAULT_ENDPOINT } from "../src/core/config.js";
import { VERSION } from "../src/core/version.js";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");
const json = (p: string) => JSON.parse(read(p));

test("packaging: the Codex plugin carries the same bundle and launcher as the Claude Code plugin", () => {
  assert.equal(read("adapters/codex/lib/ss33.cjs"), read("adapters/claude-code/lib/ss33.cjs"), "run `npm run build` (it copies the bundle)");
  assert.equal(read("adapters/codex/scripts/ss33"), read("adapters/claude-code/scripts/ss33"), "run `npm run build` (it copies the launcher)");
});

test("packaging: the Hermes plugin carries the same bundle and launcher as the Claude Code plugin", () => {
  assert.equal(read("adapters/hermes/lib/ss33.cjs"), read("adapters/claude-code/lib/ss33.cjs"), "run `npm run build` (it copies the bundle)");
  assert.equal(read("adapters/hermes/scripts/ss33"), read("adapters/claude-code/scripts/ss33"), "run `npm run build` (it copies the launcher)");
});

test("packaging: the Cursor plugin carries the same bundle and launcher as the Claude Code plugin", () => {
  assert.equal(read("adapters/cursor/lib/ss33.cjs"), read("adapters/claude-code/lib/ss33.cjs"), "run `npm run build` (it copies the bundle)");
  assert.equal(read("adapters/cursor/scripts/ss33"), read("adapters/claude-code/scripts/ss33"), "run `npm run build` (it copies the launcher)");
});

test("packaging: the Copilot plugin carries the same bundle and launcher as the Claude Code plugin", () => {
  assert.equal(read("adapters/copilot/lib/ss33.cjs"), read("adapters/claude-code/lib/ss33.cjs"), "run `npm run build` (it copies the bundle)");
  assert.equal(read("adapters/copilot/scripts/ss33"), read("adapters/claude-code/scripts/ss33"), "run `npm run build` (it copies the launcher)");
});

test("packaging: the DSH plugin carries the same bundle and launcher as the Claude Code plugin", () => {
  assert.equal(read("adapters/dsh/lib/ss33.cjs"), read("adapters/claude-code/lib/ss33.cjs"), "run `npm run build` (it copies the bundle)");
  assert.equal(read("adapters/dsh/scripts/ss33"), read("adapters/claude-code/scripts/ss33"), "run `npm run build` (it copies the launcher)");
});

test("packaging: the opencode plugin carries the same bundle and launcher as the Claude Code plugin", () => {
  assert.equal(read("adapters/opencode/lib/ss33.cjs"), read("adapters/claude-code/lib/ss33.cjs"), "run `npm run build` (it copies the bundle)");
  assert.equal(read("adapters/opencode/scripts/ss33"), read("adapters/claude-code/scripts/ss33"), "run `npm run build` (it copies the launcher)");
});

test("packaging: the Antigravity plugin carries the same bundle and launcher as the Claude Code plugin", () => {
  assert.equal(read("adapters/antigravity/lib/ss33.cjs"), read("adapters/claude-code/lib/ss33.cjs"), "run `npm run build` (it copies the bundle)");
  assert.equal(read("adapters/antigravity/scripts/ss33"), read("adapters/claude-code/scripts/ss33"), "run `npm run build` (it copies the launcher)");
});

test("packaging: one version everywhere", () => {
  assert.equal(json("package.json").version, VERSION);
  assert.equal(json("adapters/claude-code/.claude-plugin/plugin.json").version, VERSION);
  assert.equal(json("adapters/codex/.codex-plugin/plugin.json").version, VERSION);
  assert.match(read("adapters/hermes/plugin.yaml"), new RegExp(`^version: ${VERSION.replace(/\./g, "\\.")}$`, "m"));
  assert.equal(json("adapters/cursor/.cursor-plugin/plugin.json").version, VERSION);
  assert.equal(json("adapters/copilot/plugin.json").version, VERSION);
  assert.equal(json("adapters/dsh/package.json").version, VERSION);
  assert.equal(json("adapters/opencode/package.json").version, VERSION);
  assert.equal(json("adapters/antigravity/plugin.json").version, VERSION);
  // The OpenAI directory edition has its own version line, continuing the live directory entry (1.0.0 at launch).
  assert.match(json("adapters/openai/plugin.json").version, /^[1-9]\d*\.\d+\.\d+$/);
});

test("packaging: the DSH plugin is a bundle package whose skills use DSH's conventions", () => {
  const pkg = json("adapters/dsh/package.json");
  assert.equal(pkg.dsh.bundle.patch, "./cordis.patch.yml");
  // The patch row's `name` is the package DSH imports.
  assert.match(read("adapters/dsh/cordis.patch.yml"), new RegExp(`^      name: ${pkg.name}$`, "m"));
  for (const f of files("adapters/dsh").filter((f) => f !== "package.json")) assert.ok(pkg.files.some((p: string) => f === p || f.startsWith(`${p}/`)), `${f} is published`);
  assert.ok(!pkg.dependencies && !pkg.peerDependencies, "nothing to install: a profile can't resolve DSH's own packages");
  assert.doesNotMatch(read("adapters/dsh/index.js"), /from ['"](?!node:)/, "only node: imports");
  // DSH doesn't namespace plugin skills, so they carry the ss33- prefix, like Cursor's.
  const skills = readdirSync(join(root, "adapters/dsh/skills"));
  assert.deepEqual(skills.sort(), readdirSync(join(root, "adapters/claude-code/skills")).map((s) => `ss33-${s}`).sort(), "same skills in every plugin");
  for (const s of skills) {
    const md = read(`adapters/dsh/skills/${s}/SKILL.md`);
    assert.match(md, new RegExp(`^---\\nname: ${s}\\n`), `${s}: frontmatter name`);
    assert.doesNotMatch(md, /CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|allowed-tools|\/ss33:|\$ss33:|\.claude\/skills|Cursor|Codex/, s);
    assert.match(md, /\$DSH_SS33_PLUGIN_ROOT\/scripts\/ss33/, `${s}: locates the launcher`);
    assert.match(md, new RegExp(`<plugin root>/skills/${s}/`), `${s}: fallback when the variable is missing`);
    if (s === "ss33-add") assert.match(md, /--target agents/);
    if (s === "ss33-search") assert.doesNotMatch(md, /disable-model-invocation/);
    else assert.match(md, /^disable-model-invocation: true$/m, `${s}: user-only`);
  }
});

test("packaging: the opencode plugin is a dependency-free package: search is a skill, the user-only ones are commands", () => {
  const pkg = json("adapters/opencode/package.json");
  assert.equal(pkg.type, "module");
  for (const f of files("adapters/opencode").filter((f) => f !== "package.json")) assert.ok(pkg.files.some((p: string) => f === p || f.startsWith(`${p}/`)), `${f} is published`);
  assert.ok(!pkg.dependencies && !pkg.peerDependencies, "nothing to install");
  for (const f of ["index.js", "plugin.js"]) assert.doesNotMatch(read(`adapters/opencode/${f}`), /from ['"](?!node:|\.\/)/, `${f}: only node: and local imports`);
  // The same five entry points as every plugin, with opencode's ss33- prefix.
  const skills = readdirSync(join(root, "adapters/opencode/skills"));
  const commands = readdirSync(join(root, "adapters/opencode/commands")).map((f) => f.replace(/\.md$/, ""));
  assert.deepEqual(skills, ["ss33-search"]);
  assert.deepEqual([...skills, ...commands].sort(), readdirSync(join(root, "adapters/claude-code/skills")).map((s) => `ss33-${s}`).sort(), "same entry points in every plugin");
  const docs = [["ss33-search", read("adapters/opencode/skills/ss33-search/SKILL.md")], ...commands.map((c) => [c, read(`adapters/opencode/commands/${c}.md`)])] as [string, string][];
  for (const [name, md] of docs) {
    assert.doesNotMatch(md, /CLAUDE_PLUGIN_ROOT|DSH|\$ARGUMENTS|allowed-tools|\/ss33:|\$ss33:|\.claude\/skills|Cursor|Codex|disable-model-invocation|!`/, name);
    assert.match(md, /\$OPENCODE_SS33_PLUGIN_ROOT\/scripts\/ss33/, `${name}: locates the launcher`);
    if (name !== "ss33-search") assert.match(md, /^---\ndescription: .+\n---\n/, `${name}: command frontmatter`);
    if (name !== "ss33-search") assert.match(md, /\{\{SS33_PLUGIN_ROOT\}\}/, `${name}: fallback when the variable is missing`);
  }
  assert.match(docs[0]![1], /^---\nname: ss33-search\n/);
  assert.match(read("adapters/opencode/commands/ss33-add.md"), /--target agents/);
});

test("packaging: marketplaces point each harness at its own plugin root", () => {
  assert.equal(json(".claude-plugin/marketplace.json").plugins[0].source, "./adapters/claude-code");
  // Codex prefers .agents/plugins/marketplace.json over .claude-plugin/marketplace.json in the same repo.
  assert.deepEqual(json(".agents/plugins/marketplace.json").plugins[0].source, { source: "local", path: "./adapters/codex" });
  const cursor = json(".cursor-plugin/marketplace.json").plugins[0];
  assert.equal(cursor.source, "./adapters/cursor");
  assert.equal(cursor.name, json("adapters/cursor/.cursor-plugin/plugin.json").name, "Cursor requires the marketplace name to match plugin.json");
  // Copilot looks for .github/plugin/marketplace.json before .claude-plugin/marketplace.json.
  const copilot = json(".github/plugin/marketplace.json").plugins[0];
  assert.equal(copilot.source, "./adapters/copilot");
  assert.equal(copilot.name, json("adapters/copilot/plugin.json").name);
});

test("packaging: Copilot manifest is Agent Plugins v1.0.0", () => {
  // awesome-copilot's intake rejects any other top-level key. Copilot then finds skills/ at the plugin root and the hooks
  // only under com.github.copilot/ (CLI 1.0.114 changelog), so nothing points at them from the manifest.
  const manifest = json("adapters/copilot/plugin.json");
  assert.equal(manifest.$schema, "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
  const allowed = ["$schema", "name", "version", "description", "author", "homepage", "repository", "license", "keywords", "extensions"];
  for (const k of Object.keys(manifest)) assert.ok(allowed.includes(k), `not an Agent Plugins key: ${k}`);
  for (const k of Object.keys(manifest.author)) assert.ok(["name", "email", "url"].includes(k), `author.${k}`);
  assert.match(manifest.name, /^(?!.*(?:--|\.\.))[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/);
  assert.ok(!existsSync(join(root, "adapters/copilot/hooks")), "hooks at the root are ignored for Agent Plugins manifests");
});

test("packaging: Copilot hooks and skills use Copilot's conventions", () => {
  // Copilot's own format: camelCase events, bash/powershell commands. Claude Code's hookSpecificOutput would be ignored,
  // so the prompt hook routes to the copilot adapter, which answers with a top-level additionalContext.
  const hooks = json("adapters/copilot/com.github.copilot/hooks/hooks.json");
  assert.equal(hooks.version, 1);
  assert.deepEqual(Object.keys(hooks.hooks).sort(), ["sessionStart", "userPromptSubmitted"]);
  assert.match(hooks.hooks.userPromptSubmitted[0].bash, /^sh "\$PLUGIN_ROOT\/scripts\/ss33" hook copilot user-prompt-submitted$/);
  // Windows: Git for Windows often leaves sh off PATH, so the PowerShell commands look for its bin\sh.exe, and do nothing without it.
  for (const [event, args] of [["userPromptSubmitted", "hook copilot user-prompt-submitted"], ["sessionStart", "__prefetch-runtime"]] as const) {
    const ps: string = hooks.hooks[event][0].powershell;
    assert.match(ps, /^\$s = \(Get-Command sh /, event);
    assert.ok(ps.includes("Join-Path $_ 'bin\\sh.exe'"), event);
    assert.ok(ps.endsWith(`if ($s) { ${event === "userPromptSubmitted" ? "$input | " : ""}& $s "$env:PLUGIN_ROOT/scripts/ss33" ${args} }`), event);
  }
  assert.match(hooks.hooks.sessionStart[0].bash, /__prefetch-runtime$/);
  const skills = readdirSync(join(root, "adapters/copilot/skills"));
  assert.deepEqual(skills.sort(), readdirSync(join(root, "adapters/claude-code/skills")).sort(), "same skills in every plugin (Copilot namespaces them: /ss33:search)");
  for (const s of skills) {
    const md = read(`adapters/copilot/skills/${s}/SKILL.md`);
    assert.match(md, new RegExp(`^---\\nname: ${s}\\n`), `${s}: frontmatter name`);
    // Copilot substitutes $ARGUMENTS but not \${CLAUDE_PLUGIN_ROOT}, so the skills locate the launcher from their own path.
    assert.doesNotMatch(md, /CLAUDE_PLUGIN_ROOT|allowed-tools|\$ss33:|\.claude\/skills|Codex|Cursor|escalat/, s);
    assert.match(md, new RegExp(`<plugin root>/skills/${s}/SKILL\\.md`), `${s}: locates the plugin root`);
    assert.match(md, /C:\\Program Files\\Git\\bin\\sh\.exe/, `${s}: finds sh on Windows`);
    if (s === "add") assert.match(md, /--target agents/);
    if (s === "search") assert.doesNotMatch(md, /disable-model-invocation/);
    else assert.match(md, /^disable-model-invocation: true$/m, `${s}: user-only`);
  }
});

test("packaging: Cursor manifest, hooks and skills use Cursor's conventions", () => {
  // Cursor's plugin schema sets additionalProperties: false, so an unknown key fails validation.
  const allowed = ["name", "displayName", "description", "version", "minClientVersions", "author", "publisher", "homepage", "repository", "license", "logo",
    "keywords", "category", "tags", "commands", "agents", "skills", "rules", "hooks", "variables", "mcpServers"];
  const manifest = json("adapters/cursor/.cursor-plugin/plugin.json");
  for (const k of Object.keys(manifest)) assert.ok(allowed.includes(k), `unknown plugin.json key ${k}`);
  assert.ok(statSync(join(root, "adapters/cursor", manifest.logo)).isFile());
  // Cursor drops the whole hooks file on an unknown event name (seen with UserPromptSubmit, CLI 2026.11.22), and
  // beforeSubmitPrompt can't add context, so the plugin only uses sessionStart.
  const hooks = json("adapters/cursor/hooks/hooks.json");
  assert.equal(hooks.version, 1);
  assert.deepEqual(Object.keys(hooks.hooks), ["sessionStart"]);
  assert.match(hooks.hooks.sessionStart[0].command, /^sh "\$\{CURSOR_PLUGIN_ROOT\}\/scripts\/ss33" __prefetch-runtime$/);
  // Cursor doesn't namespace plugin skills, so each one carries the ss33- prefix (/ss33-search, not /search).
  const skills = readdirSync(join(root, "adapters/cursor/skills"));
  assert.deepEqual(skills.sort(), readdirSync(join(root, "adapters/claude-code/skills")).map((s) => `ss33-${s}`).sort(), "same skills in every plugin");
  for (const s of skills) {
    const md = read(`adapters/cursor/skills/${s}/SKILL.md`);
    assert.match(md, new RegExp(`^---\\nname: ${s}\\n`), `${s}: frontmatter name`);
    assert.doesNotMatch(md, /CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|allowed-tools|\/ss33:|\$ss33:|\.claude\/skills|Codex|escalat/, s);
    assert.match(md, new RegExp(`<plugin root>/skills/${s}/SKILL\\.md`), `${s}: locates the plugin root`);
    assert.match(md, /C:\\Program Files\\Git\\bin\\sh\.exe/, `${s}: finds sh on Windows`);
    if (s === "ss33-add") assert.match(md, /--target agents/);
    if (s === "ss33-search") assert.doesNotMatch(md, /disable-model-invocation/);
    else assert.match(md, /^disable-model-invocation: true$/m, `${s}: user-only`);
  }
});

test("packaging: Codex hooks and skills use Codex's conventions", () => {
  const hooks = read("adapters/codex/hooks/hooks.json");
  assert.match(hooks, /hook codex user-prompt-submit/);
  assert.doesNotMatch(hooks, /claude-code/);
  const skills = readdirSync(join(root, "adapters/codex/skills"));
  assert.deepEqual(skills.sort(), readdirSync(join(root, "adapters/claude-code/skills")).sort(), "same skills in both plugins");
  for (const s of skills) {
    const md = read(`adapters/codex/skills/${s}/SKILL.md`);
    assert.match(md, new RegExp(`^---\\nname: ${s}\\n`), `${s}: frontmatter name`);
    // Codex substitutes nothing in SKILL.md (no ${CLAUDE_PLUGIN_ROOT}, no $ARGUMENTS) and ignores Claude-only frontmatter.
    assert.doesNotMatch(md, /CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|allowed-tools|disable-model-invocation|\/ss33:|\.claude\/skills/, s);
    if (s === "add") assert.match(md, /--target agents/);
    // User-only skills, like disable-model-invocation in Claude Code.
    if (s !== "search") assert.match(read(`adapters/codex/skills/${s}/agents/openai.yaml`), /allow_implicit_invocation: false/, s);
  }
});

test("packaging: the Antigravity plugin follows Antigravity's plugin layout and Marketplace checklist", () => {
  // Schema v1 has additionalProperties: false; the Marketplace also needs every one of these, and a 1:1 logo >= 128 px.
  const manifest = json("adapters/antigravity/plugin.json");
  const allowed = ["$schema", "name", "displayName", "description", "version", "disabled", "logo", "suggestedPrompts", "skills", "author", "homepage", "repository", "license", "keywords", "extensions"];
  for (const k of Object.keys(manifest)) assert.ok(allowed.includes(k), `plugin.json: unknown key ${k}`);
  for (const k of ["name", "displayName", "description", "version", "logo", "suggestedPrompts", "author"]) assert.ok(manifest[k], `plugin.json: ${k} (Marketplace)`);
  assert.equal(manifest.$schema, "https://antigravity.google/schemas/v1/plugin.json");
  assert.match(manifest.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.doesNotMatch(`${manifest.name} ${manifest.displayName}`, /^(antigravity|gemini|claude|cursor)/i, "names must not lead with another product");
  assert.ok(manifest.description.length >= 120 && manifest.description.length <= 160, `description is ${manifest.description.length} chars (120–160)`);
  assert.ok(manifest.suggestedPrompts.length <= 3);
  const png = readFileSync(join(root, "adapters/antigravity", manifest.logo));
  assert.equal(png.readUInt32BE(16), png.readUInt32BE(20), "logo is square");
  assert.ok(png.readUInt32BE(16) >= 128, "logo is at least 128 px");
  // Antigravity ignores (and validate warns about) hooks/hooks.json, commands/, .mcp.json and a root AGENTS.md.
  for (const f of ["hooks", "commands", ".mcp.json", "AGENTS.md", "GEMINI.md"]) assert.ok(!existsSync(join(root, "adapters/antigravity", f)), f);
  assert.ok(existsSync(join(root, "adapters/antigravity/README.md")), "the Marketplace shows README.md before install");
  // hooks.json: named groups of events; hook commands run with cwd = the plugin root, so paths are relative.
  const hooks = json("adapters/antigravity/hooks.json");
  assert.deepEqual(Object.keys(hooks), ["ss33"]);
  assert.deepEqual(Object.keys(hooks.ss33).sort(), ["PreInvocation", "SessionStart"]);
  assert.equal(hooks.ss33.PreInvocation[0].command, "sh ./scripts/ss33 hook antigravity pre-invocation");
  assert.equal(hooks.ss33.SessionStart[0].command, "sh ./scripts/ss33 __prefetch-runtime");
  for (const h of [...hooks.ss33.PreInvocation, ...hooks.ss33.SessionStart]) assert.ok(h.type === "command" && h.timeout <= 10, h.command);
  // Skills: not namespaced in the docs, so ss33- prefixed like Cursor's; the name must match the folder.
  const skills = readdirSync(join(root, "adapters/antigravity/skills"));
  assert.deepEqual(skills.sort(), readdirSync(join(root, "adapters/claude-code/skills")).map((s) => `ss33-${s}`).sort(), "same skills in every plugin, ss33- prefixed");
  for (const s of skills) {
    const md = read(`adapters/antigravity/skills/${s}/SKILL.md`);
    assert.match(md, new RegExp(`^---\\nname: ${s}\\n`), `${s}: frontmatter name matches the folder`);
    assert.doesNotMatch(md, /CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|allowed-tools|\$ss33:|\/ss33:|\.claude\/skills|Codex|Cursor|Copilot/, s);
    assert.match(md, new RegExp(`<plugin root>/skills/${s}/SKILL\\.md`), `${s}: locates the plugin root`);
    assert.match(md, /C:\\Program Files\\Git\\bin\\sh\.exe/, `${s}: finds sh on Windows`);
    if (s === "ss33-add") assert.match(md, /--target agents/);
    if (s === "ss33-search") assert.doesNotMatch(md, /disable-model-invocation/);
    else assert.match(md, /^disable-model-invocation: true$/m, `${s}: user-only`);
  }
});

/** Every file under a directory, relative to it. */
function files(dir: string, prefix = ""): string[] {
  return readdirSync(join(root, dir)).flatMap((f) =>
    statSync(join(root, dir, f)).isDirectory() ? files(join(dir, f), `${prefix}${f}/`) : [`${prefix}${f}`],
  );
}

test("packaging: Python stays in the Hermes plugin, which needs no dependencies", () => {
  for (const r of ["adapters/claude-code", "adapters/codex", "adapters/cursor", "adapters/copilot", "adapters/dsh", "adapters/opencode", "adapters/antigravity"]) {
    assert.deepEqual(files(r).filter((f) => f.endsWith(".py") || f.endsWith(".yaml") && !f.endsWith("openai.yaml")), [], `${r}: nothing Hermes-specific`);
  }
  assert.deepEqual(files("adapters/hermes").filter((f) => f.endsWith(".py")), ["__init__.py"]);
  const manifest = read("adapters/hermes/plugin.yaml").replace(/^\s*#.*\n/gm, "");
  assert.match(manifest, /^name: ss33$/m);
  assert.doesNotMatch(manifest, /python_dependencies|pip_dependencies|requires_env/, "no dependency install, and no required key (the free tier works)");
  assert.ok(!files("adapters/hermes").includes("pyproject.toml"), "a pyproject.toml would make Hermes install dependencies");
  // Standard library only: these are every module the shim imports at load time.
  const shim = read("adapters/hermes/__init__.py");
  const imports = [...shim.matchAll(/^(?:from (\S+) import|import (\S+))/gm)].map((m) => m[1] ?? m[2]);
  assert.deepEqual(imports.sort(), ["__future__", "json", "logging", "os", "pathlib", "shutil", "subprocess"]);
  for (const tool of manifest.match(/^provides_tools:\n((?:  - .+\n)+)/m)![1]!.match(/[a-z0-9_]+$/gm)!) assert.match(shim, new RegExp(`name="${tool}"`));
});

test("packaging: Hermes skills use Hermes's conventions", () => {
  const skills = readdirSync(join(root, "adapters/hermes/skills"));
  assert.deepEqual(skills.sort(), readdirSync(join(root, "adapters/claude-code/skills")).sort(), "same skills in every plugin");
  for (const s of skills) {
    const md = read(`adapters/hermes/skills/${s}/SKILL.md`);
    assert.match(md, new RegExp(`^---\\nname: ${s}\\n`), `${s}: frontmatter name`);
    // Hermes substitutes only \${HERMES_SKILL_DIR} and \${HERMES_SESSION_ID}, and ignores Claude-only frontmatter.
    assert.doesNotMatch(md, /CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|allowed-tools|disable-model-invocation|\$ss33:|\.claude\/skills/, s);
    if (s !== "setup") assert.match(md, /\$\{HERMES_SKILL_DIR\}\/\.\.\/\.\.\/scripts\/ss33/, s);
    if (s === "add") assert.match(md, /--target agents/);
    if (s === "add") assert.match(md, /hermes skills trust/);
    // Hermes has no disable-model-invocation: user-only skills hide from the model's skill list while
    // the plugin's toolset is on, and search defers to the ss33_search tool.
    if (s === "search") assert.match(md, /fallback_for_tools: \[ss33_search\]/);
    else assert.match(md, /fallback_for_toolsets: \[ss33\]/, s);
  }
});

test("packaging: the Claude Code plugin declares exactly the hosts ss33 connects to", () => {
  // The store, and the launcher's one-time Node.js download.
  const dist = read("adapters/claude-code/scripts/ss33").match(/^NODE_DIST=\$\{SS33_NODE_DIST:-([^}]+)\}$/m)?.[1];
  assert.ok(dist, "the launcher's NODE_DIST default");
  const expected = [new URL(DEFAULT_ENDPOINT).host, new URL(dist).host].sort();
  assert.deepEqual([...json("adapters/claude-code/.claude-plugin/plugin.json").network.hosts].sort(), expected);
});

test("packaging: the Claude Code plugin's README discloses what it runs, sends and fetches", () => {
  // The Claude directory builds the listing from plugin.json + this README, and its review expects
  // everything the plugin runs, sends or fetches to be described there (≥ 40 words outside code blocks).
  const readme = read("adapters/claude-code/README.md");
  const prose = readme.replace(/```[\s\S]*?```/g, "");
  assert.ok(prose.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length >= 40, "at least 40 words of prose");
  for (const host of json("adapters/claude-code/.claude-plugin/plugin.json").network.hosts) assert.ok(readme.includes(host), `mentions ${host}`);
  // Every environment variable the launcher or the CLI reads, except the launcher's internal ones.
  const internal = new Set(["SS33_FETCH_ONLY", "SS33_TEST_NODE_SHA256"]);
  const sources = [read("adapters/claude-code/scripts/ss33"), ...readdirSync(join(root, "src/core")).map((f) => read(`src/core/${f}`)), read("src/cli/main.ts")];
  const vars = new Set(sources.flatMap((s) => s.match(/(?<![A-Z0-9_])SS33_[A-Z0-9_]+/g) ?? []).filter((v) => !internal.has(v) && !v.endsWith("_")));
  assert.ok(vars.size > 5, "found the variables");
  for (const v of vars) assert.ok(readme.includes(`\`${v}\``), `documents ${v}`);
  // Runtimes other harnesses hand the shared launcher.
  for (const v of ["DSH_NODE_EXECUTABLE", "OPENCODE_SS33_BUN"]) assert.ok(readme.includes(`\`${v}\``), `documents ${v}`);
  for (const link of ["https://ss33.ai/skills/privacy", "https://ss33.ai/skills/terms", "support@readyai.ai"]) assert.ok(readme.includes(link), link);
});

// --- OpenAI directory edition (adapters/openai): remote MCP + instruction-only skills, packaged as a ZIP ---

type Packager = {
  check: (dir: string, opts?: { final?: boolean }) => { errors: string[]; warnings: string[]; files: string[] };
  zip: (dir: string, files: string[]) => Buffer;
  main: (args: string[], opts: { dir?: string; outDir?: string; log?: (s: string) => void; warn?: (s: string) => void }) => number;
};
const packager = () => import(pathToFileURL(join(root, "tools/package-openai.mjs")).href) as Promise<Packager>;

test("packaging: the OpenAI edition passes the directory's rules, with the demo video as the only gap", async () => {
  const { check } = await packager();
  const r = check(join(root, "adapters/openai"));
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.every((w) => /demo_recording_url/.test(w)), r.warnings.join("; "));
  assert.ok(!r.files.some((f) => /hooks|scripts\/|lib\//.test(f)), "no hooks or local programs");
  // The directory entry uses the store's ChatGPT/Codex endpoint (its own wording, limits and log channel), not the CLI's.
  assert.equal(json("adapters/openai/mcp.json").mcpServers["ss33-skill-store"].url, "https://mcp.ss33.ai/chatgpt");
  // Codex-only saving is user-invoked; search and use are open to the model.
  assert.match(read("adapters/openai/skills/save/agents/openai.yaml"), /allow_implicit_invocation: false/);
});

test("packaging: the OpenAI packager rejects hooks, programs, credentials and incomplete review material", async () => {
  const { check } = await packager();
  const dir = tempDir("ss33-openai-");
  cpSync(join(root, "adapters/openai"), dir, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(dir, "plugin.json"), "utf8"));
  mkdirSync(join(dir, "hooks"));
  writeFileSync(join(dir, "hooks/hooks.json"), "{}");
  writeFileSync(join(dir, "skills/use/run.sh"), "echo hi");
  writeFileSync(join(dir, "mcp.json"), JSON.stringify({ mcpServers: { ss33: { url: "http://mcp.ss33.ai/mcp", headers: { Authorization: "Bearer x" } } } }));
  manifest.extensions["com.openai"].auth = { type: "api_key" };
  manifest.extensions["com.openai"].review.test_cases.negative.pop();
  delete manifest.extensions["com.openai"].review.demo_recording_url;
  manifest.extensions["com.openai"].review.test_cases.positive[0].tools_triggered = "search_skills, delete_everything";
  manifest.extensions["com.openai"].interface.displayName = "ss33 Skill Store MCP Plugin for agents";
  manifest.extensions["com.openai"].interface.shortDescription = "Upgrade for unlimited searches";
  writeFileSync(join(dir, "plugin.json"), JSON.stringify(manifest));
  const errors = check(dir, { final: true }).errors.join("\n");
  for (const want of [/hooks\/hooks\.json/, /run\.sh/, /url must be https/, /mcpServers\.ss33\.headers/, /auth\.type must be "none"/, /negative: exactly 3/, /unknown tool delete_everything/, /displayName is \d+ characters/, /"MCP" or "Plugin"/, /pricing or upsells/, /demo_recording_url/]) {
    assert.match(errors, want);
  }
  rmSync(dir, { recursive: true, force: true });
});

test("packaging: the OpenAI ZIP holds the plugin files at its root, byte for byte, reproducibly", async () => {
  const { check, zip } = await packager();
  const dir = join(root, "adapters/openai");
  const { files } = check(dir);
  const buf = zip(dir, files);
  assert.deepEqual(buf, zip(dir, files), "same bytes every build");
  // Walk the local file headers and inflate each entry.
  const seen: string[] = [];
  for (let at = 0; buf.readUInt32LE(at) === 0x04034b50; ) {
    const size = buf.readUInt32LE(at + 18);
    const nameLen = buf.readUInt16LE(at + 26);
    const name = buf.toString("utf8", at + 30, at + 30 + nameLen);
    const data = inflateRawSync(buf.subarray(at + 30 + nameLen, at + 30 + nameLen + size));
    assert.deepEqual(data, readFileSync(join(dir, name)), name);
    seen.push(name);
    at += 30 + nameLen + size;
  }
  assert.deepEqual(seen, files);
  assert.ok(files.includes("plugin.json") && files.includes("mcp.json"));
});

test("packaging: the OpenAI packager catches every malformed part of a plugin", async () => {
  const { check } = await packager();
  const fresh = () => {
    const dir = tempDir("ss33-openai-");
    cpSync(join(root, "adapters/openai"), dir, { recursive: true });
    return dir;
  };
  const errorsFor = (edit: (dir: string, m: Record<string, any>) => void) => {
    const dir = fresh();
    const m = JSON.parse(readFileSync(join(dir, "plugin.json"), "utf8"));
    edit(dir, m);
    if (existsSync(join(dir, "plugin.json"))) writeFileSync(join(dir, "plugin.json"), JSON.stringify(m));
    const errors = check(dir).errors.join("\n");
    rmSync(dir, { recursive: true, force: true });
    return errors;
  };
  const cases: [string, (dir: string, m: Record<string, any>) => void, RegExp][] = [
    ["no manifest", (d) => rmSync(join(d, "plugin.json")), /plugin\.json: ENOENT/],
    ["bad name and version", (_d, m) => { m.name = "SS33 Store"; m.version = "1"; }, /name: 1–64.*\n.*semver/],
    ["multi-line, non-string and missing text", (_d, m) => { m.description = "a\nb"; m.extensions["com.openai"].interface.developerName = 5; delete m.extensions["com.openai"].interface.shortDescription; m.extensions["com.openai"].interface.longDescription = "x".repeat(4001); }, /description must be one line[\s\S]*developerName must be a string|shortDescription is missing/],
    ["category, URLs, capabilities, prompts, keywords", (_d, m) => { m.extensions["com.openai"].interface.category = "Coding"; m.extensions["com.openai"].interface.supportURL = "mailto:support@readyai.ai"; delete m.extensions["com.openai"].interface.termsOfServiceURL; m.extensions["com.openai"].interface.capabilities = Array(21).fill("x"); m.extensions["com.openai"].interface.defaultPrompt = ["a", "b", "c", "d"]; m.keywords = Array(26).fill("k"); m.description = "Needs an API key"; }, /category must be[\s\S]*supportURL must be an https URL[\s\S]*termsOfServiceURL is missing[\s\S]*capabilities[\s\S]*defaultPrompt[\s\S]*keywords[\s\S]*API key/],
    ["icons", (d, m) => { m.extensions["com.openai"].interface.logo = "./assets/missing.png"; delete m.extensions["com.openai"].interface.composerIcon; writeFileSync(join(d, "assets/logo.png"), "not a png"); }, /logo: \.\/assets\/missing\.png not found[\s\S]*composerIcon is missing/],
    ["a non-PNG icon", (d) => writeFileSync(join(d, "assets/logo.png"), "not a png"), /must be a PNG/],
    ["a non-square icon", (d) => { const b = readFileSync(join(d, "assets/logo.png")); b.writeUInt32BE(100, 20); writeFileSync(join(d, "assets/logo.png"), b); }, /must be square/],
    ["local, missing or extra MCP servers", (d, m) => { writeFileSync(join(d, "mcp.json"), JSON.stringify({ mcpServers: { a: { command: "node" }, b: { url: "https://x" } } })); m.extensions["com.openai"].requires_local_executor = true; }, /exactly one server[\s\S]*local \(stdio\)[\s\S]*Desktop only/],
    ["an unreadable mcp.json", (d) => writeFileSync(join(d, "mcp.json"), "{"), /mcp\.json: /],
    ["secrets in the manifest", (_d, m) => { m.extensions["com.openai"].review.test_credentials = { user: "x" }; }, /review\.test_credentials/],
    ["incomplete test cases and release notes", (_d, m) => { const r = m.extensions["com.openai"]; r.review.test_cases.positive[1] = { prompt: "x" }; r.review.test_cases.negative[0] = {}; delete r.publication; r.review.demo_recording_url = "http://video"; }, /positive test case 2: description is missing[\s\S]*negative test case 1: description is missing[\s\S]*release_notes is missing[\s\S]*demo_recording_url must be an https URL/],
    ["no review material at all", (_d, m) => { delete m.extensions; }, /positive: exactly 5 \(has 0\)/],
    ["broken skills", (d, m) => {
      writeFileSync(join(d, "skills/search/SKILL.md"), "no frontmatter");
      writeFileSync(join(d, "skills/use/SKILL.md"), "---\nname: other\ndescription: x\n---\n");
      writeFileSync(join(d, "skills/save/SKILL.md"), "---\nname: save\ndescription: x\n---\nRun sh scripts/ss33 add");
      mkdirSync(join(d, "skills/empty")); writeFileSync(join(d, "skills/empty/notes.txt"), "x");
      m.name = "x".repeat(60);
    }, /^(?=[\s\S]*skills\/search: no frontmatter)(?=[\s\S]*name must be "use")(?=[\s\S]*use: empty body)(?=[\s\S]*save: refers to the local CLI)(?=[\s\S]*:save is over 64 characters)(?=[\s\S]*skills\/empty\/SKILL\.md is missing)/],
    ["no skills", (d) => rmSync(join(d, "skills"), { recursive: true }), /no skills/],
  ];
  for (const [label, edit, want] of cases) assert.match(errorsFor(edit), want, label);
});

test("packaging: npm run package:openai writes the ZIP, or exits 1 listing every problem", async () => {
  const { main } = await packager();
  const out: string[] = [];
  const opts = { outDir: tempDir("ss33-dist-"), log: (s: string) => out.push(s), warn: (s: string) => out.push(s) };
  assert.equal(main([], opts), 0, out.join("\n"));
  assert.ok(existsSync(join(opts.outDir, `ss33-skill-store-openai-${json("adapters/openai/plugin.json").version}.zip`)));
  assert.doesNotMatch(out.join("\n"), /warning/, "the demo video link is in the manifest");
  out.length = 0;
  assert.equal(main(["--final"], opts), 0, out.join("\n"));
  const dir = tempDir("ss33-openai-");
  cpSync(join(root, "adapters/openai"), dir, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(dir, "plugin.json"), "utf8"));
  delete manifest.extensions["com.openai"].review.demo_recording_url;
  writeFileSync(join(dir, "plugin.json"), JSON.stringify(manifest));
  out.length = 0;
  assert.equal(main([], { ...opts, dir }), 0, out.join("\n"));
  assert.match(out.join("\n"), /warning: review\.demo_recording_url[\s\S]*11 files/);
  out.length = 0;
  assert.equal(main(["--final"], { ...opts, dir }), 1, "the demo video is required for the submission");
  assert.match(out.join("\n"), /package-openai: review\.demo_recording_url/);
  rmSync(dir, { recursive: true, force: true });
});
