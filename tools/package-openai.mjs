#!/usr/bin/env node
// Build the OpenAI plugin directory ZIP from adapters/openai and check it against the directory's rules.
//
//   npm run package:openai              → dist/ss33-skill-store-openai-<version>.zip
//   npm run package:openai -- --final   also requires what only the submission needs (the demo video)
//
// The directory rejects lifecycle hooks, apps, API keys and secrets, and a plugin that runs local programs is
// "Desktop only" and can never gain an MCP server. So this edition is the remote MCP plus instruction-only skills,
// and the checks below fail the build if anything else creeps in. Limits: developers.openai.com/plugins/deploy/
// submission-errors (checked 2026-12-02).
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");

const FORBIDDEN_PATH = /(^|\/)(hooks|scripts|lib|bin|node_modules)(\/|$)|(^|\/)hooks\.json$|\.app\.json$|^\.app\.json$|^apps?\//;
const PROGRAM_EXT = /\.(c?js|mjs|ts|py|sh|bash|ps1|exe|dll|so|dylib|bat|cmd)$/i;
const SECRET_KEYS = new Set(["headers", "clientSecret", "client_secret", "test_credentials", "reviewer_instructions", "env", "bearer_token_env_var"]);
const CATEGORIES = new Set(["Productivity", "Creativity", "Developer Tools", "Business & Operations", "Data & Analytics", "Communication", "Education & Research", "Security", "Finance", "Healthcare", "Travel", "Entertainment", "Other"]);
const ALLOWED_TOOLS = new Set(["search_skill_store", "get_skill", "get_skill_set", "report_skill_outcome"]);

/** Every file under dir, as forward-slash paths relative to it. */
export function listFiles(dir, base = dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full, base) : [relative(base, full).split(sep).join("/")];
  }).sort();
}

function frontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return null;
  const fields = Object.fromEntries(m[1].split("\n").map((l) => l.match(/^([a-z_-]+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2]]));
  return { fields, body: m[2] };
}

function pngSize(buf) {
  if (buf.length < 24 || buf.toString("latin1", 1, 4) !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function findKeys(value, path, out) {
  if (Array.isArray(value)) value.forEach((v, i) => findKeys(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEYS.has(k) && !(k === "headers" && v && typeof v === "object" && Object.keys(v).length === 0)) out.push(`${path}.${k}`);
      findKeys(v, `${path}.${k}`, out);
    }
  }
  return out;
}

/** Check a plugin folder. Returns {errors, warnings, manifest, files}. */
export function check(dir, { final = false } = {}) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const files = listFiles(dir);

  for (const f of files) {
    if (FORBIDDEN_PATH.test(f)) err(`${f}: hooks, apps, scripts and bundled programs can't be submitted`);
    else if (PROGRAM_EXT.test(f)) err(`${f}: a program file would make the plugin "Desktop only"`);
  }
  if (files.length > 5000) err(`${files.length} files (limit 5,000)`);

  let manifest = {};
  try {
    manifest = JSON.parse(readFileSync(join(dir, ".codex-plugin/plugin.json"), "utf8"));
  } catch (e) {
    err(`.codex-plugin/plugin.json: ${e.message}`);
    return { errors, warnings, manifest, files };
  }
  const ui = manifest.interface ?? {};
  const openai = manifest.extensions?.["com.openai"] ?? {};
  const len = (label, v, max, { required = true } = {}) => {
    if (v === undefined || v === "") { if (required) err(`${label} is missing`); return; }
    if (typeof v !== "string") err(`${label} must be a string`);
    else if ([...v].length > max) err(`${label} is ${[...v].length} characters (limit ${max})`);
    else if (v.includes("\n")) err(`${label} must be one line`);
  };
  const url = (label, v) => {
    if (!v) return err(`${label} is missing`);
    if (!/^https:\/\/[^\s]+$/.test(v) || v.length > 1024) err(`${label} must be an https URL of at most 1,024 characters`);
  };

  if (!/^[a-z0-9-]{1,64}$/.test(manifest.name ?? "")) err("name: 1–64 lowercase letters, digits and hyphens");
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version ?? "")) err("version must be semver (x.y.z)");
  len("description", manifest.description, 1024);
  len("interface.displayName", ui.displayName, 30);
  len("interface.shortDescription", ui.shortDescription, 30);
  if (ui.longDescription !== undefined && typeof ui.longDescription === "string" && ui.longDescription.length > 4000) err("interface.longDescription is over 4,000 characters");
  len("interface.developerName", ui.developerName, 80);
  if (!CATEGORIES.has(ui.category)) err(`interface.category must be one of: ${[...CATEGORIES].join(", ")}`);
  for (const k of ["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"]) url(`interface.${k}`, ui[k]);
  const caps = ui.capabilities ?? [];
  if (caps.length > 20 || caps.some((c) => typeof c !== "string" || c.length > 120)) err("interface.capabilities: at most 20, each at most 120 characters");
  const prompts = ui.defaultPrompt ?? [];
  if (prompts.length > 3 || prompts.some((p) => typeof p !== "string" || p.length > 128)) err("interface.defaultPrompt: at most 3, each at most 128 characters");
  if ((manifest.keywords ?? []).length > 25) err("keywords: at most 25");
  const blurb = [ui.displayName, ui.shortDescription, ui.longDescription, manifest.description].join(" ");
  if (/\b(MCP|plugin)\b/i.test(`${ui.displayName}`)) err("interface.displayName: don't put \"MCP\" or \"Plugin\" in the name");
  if (/\b(price|pricing|free trial|upgrade|discount|subscribe|subscription|buy)\b/i.test(blurb)) err("listing text mentions pricing or upsells");
  if (/api[ _-]?key/i.test(blurb)) err("listing text mentions an API key (the directory doesn't support them)");

  for (const k of ["logo", "composerIcon"]) {
    const p = ui[k];
    if (!p) { err(`interface.${k} is missing`); continue; }
    const f = join(dir, p);
    let buf;
    try { buf = readFileSync(f); } catch { err(`interface.${k}: ${p} not found`); continue; }
    const size = pngSize(buf);
    if (!size) err(`interface.${k}: ${p} must be a PNG`);
    else if (size.width !== size.height || size.width < 48 || size.width > 4096) err(`interface.${k}: ${p} must be square, 48–4,096 px (is ${size.width}×${size.height})`);
    if (buf.length > 5 * 1024 * 1024) err(`interface.${k}: ${p} is over 5 MiB`);
  }

  // The remote MCP: exactly one server, https, no credentials, no local command.
  if (manifest.mcpServers !== "./.mcp.json") err('mcpServers must be "./.mcp.json"');
  let servers = {};
  try {
    servers = JSON.parse(readFileSync(join(dir, ".mcp.json"), "utf8")).mcpServers ?? {};
  } catch (e) {
    err(`.mcp.json: ${e.message}`);
  }
  const entries = Object.entries(servers);
  if (entries.length !== 1) err(`.mcp.json must declare exactly one server (has ${entries.length})`);
  for (const [name, s] of entries) {
    if (s.command || s.args) err(`.mcp.json ${name}: local (stdio) servers aren't allowed`);
    if (!/^https:\/\//.test(s.url ?? "")) err(`.mcp.json ${name}: url must be https`);
  }
  if (openai.auth?.type !== "none") err('extensions["com.openai"].auth.type must be "none" (the portal has no API-key flow)');
  if (openai.requires_local_executor) err("requires_local_executor would make the plugin Desktop only and lock out the MCP server");
  for (const k of findKeys(manifest, "plugin.json", findKeys({ mcpServers: servers }, ".mcp.json", []))) err(`${k}: secrets and headers can't be in the package`);

  // Review material.
  const tc = openai.review?.test_cases ?? {};
  const pos = tc.positive ?? [];
  const neg = tc.negative ?? [];
  if (pos.length !== 5) err(`review.test_cases.positive: exactly 5 (has ${pos.length})`);
  if (neg.length !== 3) err(`review.test_cases.negative: exactly 3 (has ${neg.length})`);
  pos.forEach((c, i) => {
    for (const k of ["description", "prompt", "tools_triggered", "expected_behavior"]) if (!c[k]) err(`positive test case ${i + 1}: ${k} is missing`);
    for (const t of `${c.tools_triggered ?? ""}`.split(",").map((s) => s.trim()).filter(Boolean)) if (!ALLOWED_TOOLS.has(t)) err(`positive test case ${i + 1}: unknown tool ${t}`);
  });
  neg.forEach((c, i) => { for (const k of ["description", "prompt"]) if (!c[k]) err(`negative test case ${i + 1}: ${k} is missing`); });
  if (!openai.publication?.release_notes) err("publication.release_notes is missing");
  if (!openai.review?.demo_recording_url) (final ? errors : warnings).push("review.demo_recording_url is missing (needed to submit)");
  else url("review.demo_recording_url", openai.review.demo_recording_url);

  // Skills: instructions only, named so "<plugin>:<skill>" fits in 64 characters.
  const skills = [...new Set(files.filter((f) => f.startsWith("skills/")).map((f) => f.split("/")[1]))];
  if (skills.length === 0) err("no skills");
  for (const s of skills) {
    let md;
    try { md = readFileSync(join(dir, "skills", s, "SKILL.md"), "utf8"); } catch { err(`skills/${s}/SKILL.md is missing`); continue; }
    const fm = frontmatter(md);
    if (!fm) { err(`skills/${s}: no frontmatter`); continue; }
    if (fm.fields.name !== s) err(`skills/${s}: frontmatter name must be "${s}"`);
    len(`skills/${s} description`, fm.fields.description, 1024);
    if (!fm.body.trim()) err(`skills/${s}: empty body`);
    if (`${manifest.name}:${s}`.length > 64) err(`${manifest.name}:${s} is over 64 characters`);
    if (/scripts\/ss33|CLAUDE_PLUGIN_ROOT|\$ARGUMENTS/.test(md)) err(`skills/${s}: refers to the local CLI or Claude-only syntax`);
  }
  return { errors, warnings, manifest, files };
}

// --- ZIP (stored paths at the archive root, deflated, fixed timestamps so builds are reproducible) ---
export function zip(dir, files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const name of files) {
    const data = readFileSync(join(dir, name));
    const packed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const nameBuf = Buffer.from(name, "utf8");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10); // 00:00
    local.writeUInt16LE(0x21, 12); // 1980-01-01
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // made by: Unix
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38); // -rw-r--r--
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, packed);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + packed.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

/** Check, then write the ZIP. Returns the exit code. */
export function main(args = [], { dir = join(repo, "adapters/openai"), outDir = join(repo, "dist"), log = console.log, warn = console.warn } = {}) {
  const { errors, warnings, manifest, files } = check(dir, { final: args.includes("--final") });
  for (const w of warnings) warn(`package-openai: warning: ${w}`);
  if (errors.length) {
    for (const e of errors) warn(`package-openai: ${e}`);
    return 1;
  }
  const buf = zip(dir, files);
  if (buf.length > 100 * 1024 * 1024) {
    warn("package-openai: the ZIP is over 100 MB");
    return 1;
  }
  const out = join(outDir, `ss33-skill-store-openai-${manifest.version}.zip`);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(out, buf);
  log(`package-openai: ${relative(process.cwd(), out)} (${files.length} files, ${buf.length} bytes)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
