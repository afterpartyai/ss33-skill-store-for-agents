/**
 * ss33 Skill Store plugin for opencode. The entry point holds only the plugin object: opencode treats every function a
 * plugin module exports as a plugin, so the helpers live in plugin.js.
 */
import { server } from './plugin.js'

export default { id: 'ss33', server }
