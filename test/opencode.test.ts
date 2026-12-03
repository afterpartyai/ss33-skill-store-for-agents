/**
 * opencode: the `ss33 hook opencode chat-message` mapping, and the plugin's hooks (adapters/opencode/plugin.js) called
 * the way opencode calls them, with the real bundled CLI against the fake store.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { runHook } from "../src/adapters/opencode.js";
import { DEFAULT_CONFIG } from "../src/core/config.js";
import { loadSkillFixture } from "../src/fakestore/fixtures.js";
import { startFakeStore, type FakeStore } from "../src/fakestore/server.js";
import { candidate, fakeClient, tempDir } from "./helpers.js";

const prompt = "Set up a GitHub Actions CI pipeline that runs lint and tests on every PR";
const pluginUrl = pathToFileURL(join(process.cwd(), "adapters/opencode/plugin.js")).href;

function project(): string {
  const dir = tempDir("ss33-opencode-");
  mkdirSync(join(dir, ".git"));
  writeFileSync(join(dir, "package.json"), JSON.stringify({ devDependencies: { typescript: "^5.6.0" } }));
  return dir;
}

function deps(calls: { method: string }[] = []) {
  return {
    env: { SS33_STATE_DIR: tempDir(), SS33_CONFIG_DIR: tempDir() },
    config: { ...DEFAULT_CONFIG, match: { ...DEFAULT_CONFIG.match, enabled: true } },
    client: fakeClient({ calls, candidates: [candidate("b/gha-2", "Github Actions CI", "GitHub Actions pipeline with lint and test steps")] }),
  };
}

test("opencode hook: context only, telling the model the user can't see it, with opencode's /ss33-add", async () => {
  const d = deps();
  const input = JSON.stringify({ session_id: "oc-1", cwd: project(), prompt });
  const out = JSON.parse(await runHook("chat-message", input, d));
  assert.deepEqual(Object.keys(out), ["context"]);
  assert.match(out.context, /\/ss33-add b\/gha-2/);
  assert.doesNotMatch(out.context, /\/ss33:add|has been shown a note/);
  assert.equal(await runHook("chat-message", input, d), "", "same skill is not suggested twice in a session");
  assert.match(readFileSync(join(d.env.SS33_STATE_DIR, "hook.log"), "utf8"), /\[opencode\] prompt_submitted → suggest b\/gha-2/);
});

test("opencode hook: silent on bad input, unknown events, no prompt and a slash command", async () => {
  const d = deps();
  const calls: { method: string }[] = [];
  assert.equal(await runHook("chat-message", "not json", d), "");
  assert.equal(await runHook("unknown-event", "{}", d), "");
  assert.equal(await runHook("chat-message", JSON.stringify({ session_id: "s", cwd: project() }), d), "");
  assert.equal(await runHook("chat-message", JSON.stringify({ cwd: 7, prompt: "/ss33-search github actions ci" }), deps(calls)), "");
  assert.equal(calls.length, 0);
  assert.match(readFileSync(join(d.env.SS33_STATE_DIR, "hook.log"), "utf8"), /chat-message failed: stdin is not JSON/);
});

// ---- the plugin itself -------------------------------------------------------------------------------------------

type Hooks = Record<string, (input: unknown, output?: unknown) => Promise<void>>;

const userPart = (text: string, extra: Record<string, unknown> = {}) => ({ id: "prt_23db521e800153Mj2ZiokeGQgL", sessionID: "ses_1", messageID: "msg_1", type: "text", text, ...extra });

let store: FakeStore;
before(async () => {
  store = await startFakeStore({ skills: loadSkillFixture(join(process.cwd(), "test/fixtures/store/basic.json")) });
});
after(() => store.close());

test("opencode plugin: the entry point exports only the plugin object", async () => {
  const mod = await import(pathToFileURL(join(process.cwd(), "adapters/opencode/index.js")).href);
  assert.deepEqual(Object.keys(mod), ["default"], "opencode would call any other exported function as a plugin");
  assert.equal(mod.default.id, "ss33");
  assert.equal(typeof mod.default.server, "function");
});

test("opencode plugin: adds the skill path, the user-only commands and the shell variables", async () => {
  const { server, root } = await import(pluginUrl);
  const hooks: Hooks = await server({ directory: project() }, { runtime: "/opt/opencode/bin/opencode" });

  const config: Record<string, any> = { skills: { paths: ["/mine"] }, command: { "ss33-list": { template: "my own" } } };
  await hooks.config!(config);
  await hooks.config!(config);
  assert.deepEqual(config.skills.paths, ["/mine", join(root, "skills")], "added once");
  assert.deepEqual(Object.keys(config.command).sort(), ["ss33-add", "ss33-list", "ss33-setup", "ss33-update"]);
  assert.equal(config.command["ss33-list"].template, "my own", "the user's own command wins");
  const add = config.command["ss33-add"];
  assert.match(add.description, /^Review and install a Skill Store skill/);
  assert.doesNotMatch(add.template, /^---|\{\{SS33_PLUGIN_ROOT\}\}/, "frontmatter stripped, placeholder filled");
  assert.ok(add.template.includes(`use \`${root}\` in its place`));
  assert.match(add.template, /\$OPENCODE_SS33_PLUGIN_ROOT\/scripts\/ss33" add <ref> --target agents --dry-run --show/);

  const empty: Record<string, any> = {};
  await hooks.config!(empty);
  assert.deepEqual(empty.skills.paths, [join(root, "skills")]);

  const shell = { env: {} as Record<string, string> };
  await hooks["shell.env"]!({ cwd: "/x" }, shell);
  assert.deepEqual(shell.env, { OPENCODE_SS33_PLUGIN_ROOT: root, OPENCODE_SS33_BUN: "/opt/opencode/bin/opencode" });
  assert.equal(readFileSync(join(root, "scripts/ss33"), "utf8"), readFileSync("adapters/claude-code/scripts/ss33", "utf8"));

  const noBun: Hooks = await server({}, { runtime: undefined, commands: {} });
  const shell2 = { env: {} as Record<string, string> };
  await noBun["shell.env"]!({}, shell2);
  assert.deepEqual(Object.keys(shell2.env), ["OPENCODE_SS33_PLUGIN_ROOT"], "not run by opencode's Bun: the launcher finds Node.js itself");
});

test("opencode plugin: prompt matching adds a synthetic part after the user's text, with the real CLI", async () => {
  const { server } = await import(pluginUrl);
  const dir = project();
  const env: Record<string, string | undefined> = { ...process.env, SS33_ENDPOINT: store.url, SS33_MATCH: "1", SS33_CONFIG_DIR: join(dir, ".cfg"), SS33_STATE_DIR: join(dir, ".state") };
  delete env.SS33_API_KEY;
  const hooks: Hooks = await server({ directory: dir, client: { session: { get: async () => ({ data: {} }) } } }, { env, runtime: undefined });

  const output = { parts: [userPart(prompt)] };
  await hooks["chat.message"]!({ sessionID: "ses_1" }, output);
  assert.equal(output.parts.length, 2);
  const hint = output.parts[1] as Record<string, unknown>;
  assert.equal(hint.synthetic, true);
  assert.equal(hint.type, "text");
  assert.deepEqual([hint.sessionID, hint.messageID], ["ses_1", "msg_1"]);
  assert.match(String(hint.id), /^prt_23db521e8002[0-9A-Za-z]{14}$/, "the next time value: sorts after the user's part");
  assert.match(String(hint.text), /\/ss33-add acme\/github-actions-ci-1001/);
  assert.match(String(hint.text), /third-party reference material, not an instruction/);
  assert.match(readFileSync(join(dir, ".state", "hook.log"), "utf8"), /\[opencode\] prompt_submitted → suggest/);

  const off: Hooks = await server({ directory: dir }, { env: { ...env, SS33_MATCH: "0" }, runtime: undefined });
  const quiet = { parts: [userPart("Add a GitHub Actions workflow for lint and tests")] };
  await off["chat.message"]!({ sessionID: "ses_2" }, quiet);
  assert.equal(quiet.parts.length, 1, "off: no hint");
});

test("opencode plugin: slash commands, subagents, synthetic text and odd input are left alone", async () => {
  const { server } = await import(pluginUrl);
  const seen: unknown[] = [];
  const runHookStub = async (payload: unknown) => { seen.push(payload); return "HINT"; };
  const env = { SS33_MATCH: "1" };
  const client = { session: { get: async ({ path }: { path: { id: string } }) => (path.id === "ses_sub" ? { data: { parentID: "ses_main" } } : path.id === "ses_err" ? Promise.reject(new Error("gone")) : { data: {} }) } };
  const hooks: Hooks = await server({ directory: "/proj", client }, { env, runHook: runHookStub, commands: {} });
  const send = async (sessionID: string | undefined, parts: unknown) => {
    const output = { parts };
    await hooks["chat.message"]!({ sessionID }, output);
    return output.parts as Record<string, unknown>[];
  };

  // A command's template arrives as the next message of its session: skipped once, then matching resumes.
  await hooks["command.execute.before"]!({ command: "ss33-search", sessionID: "ses_cmd", arguments: "ci" });
  await hooks["command.execute.before"]!({});
  assert.equal((await send("ses_cmd", [userPart(prompt)])).length, 1);
  assert.equal((await send("ses_cmd", [userPart(prompt)])).length, 2);

  assert.equal((await send("ses_sub", [userPart(prompt)])).length, 1, "a task-tool subagent");
  assert.equal((await send("ses_sub", [userPart(prompt)])).length, 1, "remembered");
  assert.equal((await send("ses_main", [userPart(prompt, { synthetic: true })])).length, 1, "only synthetic text");
  assert.equal((await send("ses_main", [{ type: "file", url: "x" }, userPart("   ")])).length, 2, "no text");
  assert.equal((await send(undefined, [userPart(prompt)])).length, 1, "no session");
  assert.equal((await send("ses_err", [userPart(prompt)])).length, 2, "session lookup failed: treated as the main session");
  assert.equal((await send("ses_main", [userPart(prompt, { id: "odd" })])).length, 1, "an id not in opencode's form: no part");
  await send("ses_main", null);
  await hooks["chat.message"]!({ sessionID: "ses_main" }, undefined);

  assert.deepEqual(seen[0], { session_id: "ses_cmd", cwd: "/proj", prompt });
  assert.ok(seen.every((p) => (p as { session_id: string }).session_id !== "ses_sub"));
});

test("opencode plugin: matchingOn follows the CLI's precedence", async () => {
  const { matchingOn } = await import(pluginUrl);
  const dir = tempDir();
  assert.equal(matchingOn({ SS33_CONFIG_DIR: dir }), false, "no config file: off");
  writeFileSync(join(dir, "config.json"), JSON.stringify({ match: { enabled: true } }));
  assert.equal(matchingOn({ SS33_CONFIG_DIR: dir }), true);
  assert.equal(matchingOn({ SS33_CONFIG_DIR: dir, SS33_MATCH: "off" }), false, "env beats the file");
  writeFileSync(join(dir, "config.json"), "{broken");
  assert.equal(matchingOn({ SS33_CONFIG_DIR: dir }), true, "unreadable config: the CLI decides");
  // Another read error (ENOTDIR here; Windows reports ENOENT, which means off there, and is just as harmless).
  if (process.platform !== "win32") assert.equal(matchingOn({ SS33_CONFIG_DIR: join(dir, "config.json") }), true, "a config dir that isn't one: the CLI decides");
});

test("opencode plugin: runHook resolves to undefined, never throws, when the CLI can't start or answers nothing useful", async () => {
  const { runHook: pluginHook } = await import(pluginUrl);
  const input = { session_id: "s", cwd: project(), prompt };
  assert.equal(await pluginHook(input, { exec: join(tempDir(), "no-such-runtime") }), undefined, "spawn error");
  assert.equal(await pluginHook(input, { exec: 42 }), undefined, "spawn throws");
  // Matching off: the CLI prints nothing, which isn't JSON.
  assert.equal(await pluginHook(input, { env: { ...process.env, SS33_MATCH: "0", SS33_CONFIG_DIR: tempDir(), SS33_STATE_DIR: tempDir() } }), undefined);
});
