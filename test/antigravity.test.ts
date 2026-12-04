import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { runHook } from "../src/adapters/antigravity.js";
import { DEFAULT_CONFIG } from "../src/core/config.js";
import { candidate, fakeClient, tempDir } from "./helpers.js";

const prompt = "Set up a GitHub Actions CI pipeline that runs lint and tests on every PR";

/** Antigravity's PreInvocation payload (antigravity.google/docs/hooks): camelCase, the prompt is `lastUserInput`. */
function input(p: string, { conversation = "agy-1", cwd = tempDir(), invocationNum = 0 } = {}): string {
  mkdirSync(join(cwd, ".git"), { recursive: true });
  return JSON.stringify({
    conversationId: conversation,
    rootConversationId: conversation,
    workspacePaths: [cwd],
    cwd,
    hookEventName: "PreInvocation",
    modelName: "gemini-4-hydrogen-high",
    lastUserInput: p,
    invocationNum,
    initialNumSteps: 1,
  });
}

function deps(calls: { method: string }[] = []) {
  return {
    env: { SS33_STATE_DIR: tempDir(), SS33_CONFIG_DIR: tempDir() },
    config: { ...DEFAULT_CONFIG, match: { ...DEFAULT_CONFIG.match, enabled: true } },
    client: fakeClient({ calls, candidates: [candidate("b/gha-2", "Github Actions CI", "GitHub Actions pipeline with lint and test steps")] }),
  };
}

test("antigravity hook: a system-message step that asks the model to pass the suggestion on", async () => {
  const d = deps();
  const out = JSON.parse(await runHook("pre-invocation", input(prompt), d));
  assert.deepEqual(Object.keys(out), ["injectSteps"]);
  assert.equal(out.injectSteps.length, 1);
  const text: string = out.injectSteps[0].systemMessage.systemMessage;
  assert.match(text, /install it with \/ss33-add b\/gha-2\./);
  assert.match(text, /user can't see this note/);
  assert.equal(await runHook("pre-invocation", input(prompt), d), "", "same skill is not suggested twice in a conversation");
  assert.match(readFileSync(join(d.env.SS33_STATE_DIR, "hook.log"), "utf8"), /\[antigravity\] prompt_submitted → suggest b\/gha-2/);
});

test("antigravity hook: only the first model call of a turn is matched", async () => {
  const calls: { method: string }[] = [];
  assert.equal(await runHook("pre-invocation", input(prompt, { invocationNum: 2 }), deps(calls)), "");
  assert.equal(calls.length, 0, "no search on later model calls (after tool calls)");
});

test("antigravity hook: a subagent's conversation is skipped", async () => {
  const calls: { method: string }[] = [];
  const cwd = tempDir();
  mkdirSync(join(cwd, ".git"));
  const sub = JSON.stringify({ conversationId: "child", rootConversationId: "root", cwd, lastUserInput: prompt, invocationNum: 0 });
  assert.equal(await runHook("pre-invocation", sub, deps(calls)), "");
  assert.equal(calls.length, 0);
  const own = JSON.stringify({ conversationId: "root", rootConversationId: "root", cwd, lastUserInput: prompt, invocationNum: 0 });
  assert.match(await runHook("pre-invocation", own, deps()), /b\/gha-2/, "the user's own conversation is matched");
});

test("antigravity hook: falls back to the first workspace path when cwd is empty", async () => {
  const ws = tempDir();
  mkdirSync(join(ws, ".git"));
  const payload = JSON.stringify({ conversationId: "c", workspacePaths: ["", ws], cwd: "", lastUserInput: prompt, invocationNum: 0 });
  assert.match(JSON.parse(await runHook("pre-invocation", payload, deps())).injectSteps[0].systemMessage.systemMessage, /b\/gha-2/);
});

test("antigravity hook: a slash command is skipped", async () => {
  const calls: { method: string }[] = [];
  assert.equal(await runHook("pre-invocation", input("/ss33-search github actions ci"), deps(calls)), "");
  assert.equal(calls.length, 0);
});

test("antigravity hook: silent when disabled, on bad input, unknown events and store errors", async () => {
  const d = deps();
  const calls: { method: string }[] = [];
  const off = { ...d, config: { ...DEFAULT_CONFIG, match: { ...DEFAULT_CONFIG.match, enabled: false } }, client: fakeClient({ calls }) };
  assert.equal(await runHook("pre-invocation", input(prompt), off), "");
  assert.equal(calls.length, 0, "no network call when matching is off");
  assert.equal(await runHook("pre-invocation", JSON.stringify({ conversationId: "x" }), d), "", "no prompt");
  assert.equal(await runHook("pre-invocation", "not json", d), "");
  assert.equal(await runHook("unknown-event", "{}", d), "");
  assert.equal(await runHook("pre-invocation", input(prompt), { ...d, client: fakeClient({ status: 401 }) }), "");
  const log = readFileSync(join(d.env.SS33_STATE_DIR, "hook.log"), "utf8");
  assert.match(log, /failed: Skill Store rejected the API key/);
  assert.match(log, /pre-invocation failed: stdin is not JSON/);
});
