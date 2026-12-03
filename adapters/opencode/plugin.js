/**
 * ss33 Skill Store plugin for opencode (server plugin, the `@opencode-ai/plugin` hooks API). It holds no ss33 logic:
 * everything goes through the bundled CLI (lib/ss33.cjs), as in the other harness plugins.
 *
 * - Adds skills/ to opencode's skill paths (/ss33-search, which the model may also load) and commands/*.md as commands
 *   (/ss33-add, /ss33-update, /ss33-list, /ss33-setup). Those four are user-only, and opencode 1.19 shows the model every
 *   skill (it ignores disable-model-invocation), so they're commands, which the model can't run. opencode doesn't
 *   namespace either, hence the ss33- prefix.
 * - Gives shell commands OPENCODE_SS33_PLUGIN_ROOT, so the skills can find scripts/ss33, and OPENCODE_SS33_BUN (the
 *   opencode executable, a Bun build), so the launcher can run the CLI without Node.js installed.
 * - Prompt matching (off unless the user turned it on): pipes the user's message to `ss33 hook opencode chat-message`
 *   and adds its hint to the message as a synthetic text part, which the model reads and the user doesn't see.
 *
 * No imports from opencode packages: only node: modules, so the plugin needs no install step.
 */
import { spawn } from 'node:child_process'
import { randomInt } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('.', import.meta.url)).replace(/[\\/]$/, '')
export const skillsDir = join(root, 'skills')
export const commandsDir = join(root, 'commands')
const HOOK_TIMEOUT_MS = 5000
const TRUE = ['1', 'true', 'yes', 'on']
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/** Prompt matching on? The CLI's precedence: SS33_MATCH, then match.enabled in ss33's config.json, then off.
 * Checked here so a prompt with matching off (the default) starts no process. A config file that can't be read
 * leaves the decision to the CLI. Keep in step with loadConfig in src/core/config.ts. */
export function matchingOn(env = process.env) {
  if (env.SS33_MATCH) return TRUE.includes(env.SS33_MATCH.toLowerCase())
  const dir = env.SS33_CONFIG_DIR || join(env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'ss33')
  let text
  try {
    text = readFileSync(join(dir, 'config.json'), 'utf8')
  } catch (err) {
    return err?.code !== 'ENOENT'
  }
  try {
    return JSON.parse(text)?.match?.enabled === true
  } catch {
    return true
  }
}

/** Each commands/<name>.md as an opencode command: its description, and its body as the template (the user's
 * arguments are appended to it). `{{SS33_PLUGIN_ROOT}}` becomes this folder's path. */
export function readCommands(dir = commandsDir) {
  const commands = {}
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const md = readFileSync(join(dir, file), 'utf8')
    const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/)
    if (!m) continue
    const description = m[1].match(/^description:\s*(.+)$/m)?.[1].trim()
    commands[file.slice(0, -3)] = { description, template: m[2].trim().replaceAll('{{SS33_PLUGIN_ROOT}}', root) }
  }
  return commands
}

/** The user's own text parts: not synthetic ones (other plugins', file contents), not ignored ones. */
export function userTextParts(parts) {
  return (Array.isArray(parts) ? parts : []).filter((p) => p?.type === 'text' && typeof p.text === 'string' && !p.synthetic && !p.ignored)
}

/** Runs `ss33 hook opencode chat-message`, by default with opencode's own Bun as Node.js. Resolves to the hint text, or undefined. */
export function runHook(input, { env = process.env, exec = process.execPath } = {}) {
  return new Promise((resolve) => {
    let out = ''
    let child
    try {
      child = spawn(exec, [join(root, 'lib', 'ss33.cjs'), 'hook', 'opencode', 'chat-message'], {
        // opencode is a Bun build: it runs a script as Bun (Node.js-compatible) only with this set. Node.js ignores it.
        env: { ...env, BUN_BE_BUN: '1' },
        stdio: ['pipe', 'pipe', 'ignore'],
        timeout: HOOK_TIMEOUT_MS,
        windowsHide: true,
      })
    } catch {
      return resolve(undefined)
    }
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { out += chunk })
    child.on('error', () => resolve(undefined))
    child.on('close', () => {
      try {
        const context = JSON.parse(out)?.context
        resolve(typeof context === 'string' && context ? context : undefined)
      } catch {
        resolve(undefined)
      }
    })
    child.stdin.on('error', () => {})
    child.stdin.end(JSON.stringify(input))
  })
}

/** A synthetic text part to follow `after` in the same message. opencode part ids are `prt_` + 12 hex digits of
 * time + 14 random characters and sort by time, so the hint gets the next time value. Undefined if `after`'s id
 * isn't in that form. */
export function hintPart(after, text) {
  const m = /^prt_([0-9a-f]{12})/.exec(after?.id ?? '')
  if (!m) return undefined
  const time = (BigInt(`0x${m[1]}`) + 1n).toString(16).padStart(12, '0').slice(-12)
  let tail = ''
  for (let i = 0; i < 14; i++) tail += BASE62[randomInt(62)]
  return { id: `prt_${time}${tail}`, sessionID: after.sessionID, messageID: after.messageID, type: 'text', text, synthetic: true }
}

/** The opencode plugin. `input` is opencode's PluginInput ({client, directory, …}); `deps` is for tests. */
export async function server(input, deps = {}) {
  const directory = input?.directory ?? ''
  const client = input?.client
  const env = deps.env ?? process.env
  const runtime = deps.runtime ?? (process.versions.bun ? process.execPath : undefined)
  const hook = deps.runHook ?? ((payload) => runHook(payload, { env, ...(runtime ? { exec: runtime } : {}) }))
  const commands = deps.commands ?? readCommands()
  const commandSessions = new Set()
  const subagent = new Map()

  /** Sessions started by the task tool have a parent; their prompts are written by the model, so they aren't matched. */
  async function isSubagent(sessionID) {
    if (!subagent.has(sessionID)) {
      const res = await client?.session?.get?.({ path: { id: sessionID } }).catch(() => undefined)
      subagent.set(sessionID, Boolean(res?.data?.parentID))
    }
    return subagent.get(sessionID)
  }

  return {
    config: async (config) => {
      config.skills ??= {}
      const paths = Array.isArray(config.skills.paths) ? config.skills.paths : []
      if (!paths.includes(skillsDir)) config.skills.paths = [...paths, skillsDir]
      config.command ??= {}
      for (const [name, command] of Object.entries(commands)) config.command[name] ??= command // the user's own wins
    },
    'shell.env': async (_input, output) => {
      output.env.OPENCODE_SS33_PLUGIN_ROOT = root
      if (runtime) output.env.OPENCODE_SS33_BUN = runtime
    },
    // A slash command (a skill like /ss33-search, or the user's own) reaches chat.message already expanded into its
    // template. The user picked what to run, so that message isn't matched.
    'command.execute.before': async (input) => {
      if (input?.sessionID) commandSessions.add(input.sessionID)
    },
    'chat.message': async (input, output) => {
      try {
        const sessionID = input?.sessionID
        if (!sessionID || commandSessions.delete(sessionID)) return
        if (!matchingOn(env)) return
        const parts = userTextParts(output?.parts)
        const prompt = parts.map((p) => p.text).join('\n').trim()
        if (!prompt || (await isSubagent(sessionID))) return
        const context = await hook({ session_id: sessionID, cwd: directory, prompt })
        const part = context && hintPart(parts[parts.length - 1], context)
        if (part) output.parts.push(part)
      } catch {
        // Hooks never break the user's session.
      }
    },
  }
}
