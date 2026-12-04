/**
 * Google Antigravity adapter (the `agy` CLI, the IDE and the App read the same plugin hooks). Antigravity has no
 * prompt-submit hook; `PreInvocation` runs before every model call and carries the latest user prompt:
 *
 *   stdin  {conversationId, rootConversationId, workspacePaths, cwd, lastUserInput, invocationNum, hookEventName, modelName, …}
 *   stdout {"injectSteps": [{"systemMessage": {"systemMessage": "<hint>"}}]}   or nothing
 *
 * A turn can make several model calls, so only the first (`invocationNum` 0) is matched; injected steps stay in the
 * conversation, and the core's per-session memory stops the same skill from being suggested twice anyway. A system
 * message reaches the model only, so the hint asks the model to pass a fitting suggestion on (`noticeShown: false`).
 * Verified with agy 1.5.23 on Linux (2026-12-03): `invocationNum` restarts at 0 each turn, and the model relays the hint.
 */
import { stateDir } from "../core/config.js";
import { onPromptSubmitted, type EventDeps } from "../core/events.js";
import { debugLog } from "../core/state.js";

export const HARNESS = "antigravity";

/** Antigravity doesn't namespace plugin skills (`/<skill name>`), so the plugin's skills carry an `ss33-` prefix. */
export const ADD_COMMAND = "/ss33-add";

export interface PreInvocationInput {
  conversationId?: string;
  rootConversationId?: string;
  workspacePaths?: string[];
  cwd?: string;
  lastUserInput?: string;
  invocationNum?: number;
}

export interface AntigravityHookOutput {
  injectSteps: { systemMessage: { systemMessage: string } }[];
}

export async function preInvocation(stdin: string, deps: EventDeps = {}): Promise<AntigravityHookOutput | undefined> {
  let input: PreInvocationInput;
  try {
    input = JSON.parse(stdin) as PreInvocationInput;
  } catch {
    throw new Error("stdin is not JSON"); // fixed text: the parser's message would quote the prompt into hook.log
  }
  if (typeof input.lastUserInput !== "string") return undefined;
  // Later model calls in the same turn (after tool calls) see the same prompt again.
  if (typeof input.invocationNum === "number" && input.invocationNum > 0) return undefined;
  // A subagent's conversation has its own id under the user's (root) conversation; its prompt comes from the agent.
  if (input.rootConversationId && input.conversationId && input.rootConversationId !== input.conversationId) return undefined;
  const cwd = input.cwd || input.workspacePaths?.find((p) => typeof p === "string" && p) || process.cwd();
  const { context } = await onPromptSubmitted(
    {
      prompt: input.lastUserInput,
      cwd,
      ...(input.conversationId ? { sessionId: input.conversationId } : {}),
      harness: HARNESS,
      addCommand: ADD_COMMAND,
      noticeShown: false,
    },
    deps,
  );
  return context ? { injectSteps: [{ systemMessage: { systemMessage: context } }] } : undefined;
}

const EVENTS: Record<string, (stdin: string, deps?: EventDeps) => Promise<AntigravityHookOutput | undefined>> = {
  "pre-invocation": preInvocation,
};

/** Entry point for `ss33 hook antigravity <event>`. Always resolves; errors go to the debug log only. */
export async function runHook(event: string, stdin: string, deps: EventDeps = {}): Promise<string> {
  const handler = EVENTS[event];
  if (!handler) return "";
  try {
    const out = await handler(stdin, deps);
    return out ? JSON.stringify(out) : "";
  } catch (err) {
    debugLog(stateDir(deps.env ?? process.env), `[${HARNESS}] ${event} failed: ${(err as Error)?.message ?? err}`);
    return "";
  }
}
