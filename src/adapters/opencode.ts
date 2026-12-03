/**
 * opencode adapter. opencode plugins are in-process JavaScript, not shell hooks, so the plugin's `index.js`
 * (adapters/opencode/) handles `chat.message` and, while prompt matching is on, pipes this JSON to
 * `ss33 hook opencode chat-message`:
 *
 *   stdin  {session_id, cwd, prompt}     prompt = the text of the user's message (skill commands are skipped there)
 *   stdout {context}                     or nothing
 *
 * `index.js` adds `context` to the user's message as a synthetic text part: the model reads it, the user doesn't see it
 * (opencode hides synthetic parts), so the hint asks the model to pass a fitting suggestion on (`noticeShown: false`).
 */
import { stateDir } from "../core/config.js";
import { onPromptSubmitted, type EventDeps } from "../core/events.js";
import { debugLog } from "../core/state.js";

export const HARNESS = "opencode";

/** opencode doesn't namespace plugin skills (`/<skill name>`), so the plugin's skills carry an `ss33-` prefix. */
export const ADD_COMMAND = "/ss33-add";

export interface ChatMessageInput {
  session_id?: string;
  cwd?: string;
  prompt?: string;
}

export interface OpencodeHookOutput {
  context: string;
}

export async function chatMessage(stdin: string, deps: EventDeps = {}): Promise<OpencodeHookOutput | undefined> {
  let input: ChatMessageInput;
  try {
    input = JSON.parse(stdin) as ChatMessageInput;
  } catch {
    throw new Error("stdin is not JSON"); // fixed text: the parser's message would quote the prompt into hook.log
  }
  if (typeof input.prompt !== "string") return undefined;
  const { context } = await onPromptSubmitted(
    {
      prompt: input.prompt,
      // No fallback to process.cwd(): the plugin always sends opencode's project directory.
      cwd: typeof input.cwd === "string" ? input.cwd : "",
      ...(input.session_id ? { sessionId: input.session_id } : {}),
      harness: HARNESS,
      addCommand: ADD_COMMAND,
      noticeShown: false,
    },
    deps,
  );
  return context ? { context } : undefined;
}

const EVENTS: Record<string, (stdin: string, deps?: EventDeps) => Promise<OpencodeHookOutput | undefined>> = {
  "chat-message": chatMessage,
};

/** Entry point for `ss33 hook opencode <event>`. Always resolves; errors go to the debug log only. */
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
