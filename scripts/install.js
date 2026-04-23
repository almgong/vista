#!/usr/bin/env node
/**
 * install.js — Vista agent integration installer
 *
 * Run with: SPEC_DIR=/path/to/your/specs npm run install-agent
 *
 * What this script does:
 *
 *   1. TOKEN — reads the agent auth token from annotations.db (generated the
 *      first time the Vista server starts). If the DB doesn't exist yet, a
 *      placeholder is written; re-run after starting the server once.
 *
 *   2. SKILL — symlinks skills/vista.md into ~/.claude/skills/vista.md.
 *      Claude Code loads all files in that directory as "skills" — reference
 *      docs the model can consult. This one describes Vista's REST API.
 *      To skip: remove the fs.symlinkSync block for skillDest.
 *
 *   3. COMMAND — symlinks skills/review-spec.md into ~/.claude/commands/review-spec.md.
 *      Files in ~/.claude/commands/ become slash commands (/review-spec).
 *      To skip or rename: adjust cmdDest and the skills/ source file name.
 *
 *   4. MCP SERVER — adds a "vista" entry to ~/.claude.json under mcpServers.
 *      Claude Code reads this file to know which MCP stdio servers to spawn
 *      at startup. The entry sets three env vars for the server process:
 *        VISTA_DIR   — root directory to scan for .spec.md files (= SPEC_DIR)
 *        VISTA_TOKEN — auth token for write operations (annotate, clear)
 *        VISTA_AGENT — model name stamped on annotations (cosmetic)
 *      To point at a different spec directory, change SPEC_DIR when running
 *      this script: SPEC_DIR=/other/path npm run install-agent
 *
 *   5. SHELL ALIAS — appends `alias vista='SPEC_DIR=$(pwd) node .../index.js'`
 *      to ~/.zshrc, ~/.bashrc, and ~/.bash_profile (whichever exist).
 *      The alias lets you run `vista` from any directory to start the server
 *      with that directory as the spec root. A marker comment is written so
 *      re-runs update rather than duplicate the alias.
 *      To skip: remove the shell alias section below.
 *      To change the alias name: replace 'vista' and the aliasMarker string.
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import os from 'os'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..')
const CLAUDE_JSON_PATH = path.join(os.homedir(), '.claude.json')
const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills')
const COMMANDS_DIR = path.join(os.homedir(), '.claude', 'commands')

// ---- helpers ----
function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf-8')) } catch { return {} }
}

function writeJson(p, data) {
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf-8')
}

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true })
}

// ---- 1. Get agent token from DB ----
let token = '(run server first to generate a token)'
const dbPath = path.join(ROOT, 'annotations.db')
if (fs.existsSync(dbPath)) {
  try {
    const { default: Database } = await import('better-sqlite3')
    const db = new Database(dbPath)
    const row = db.prepare('SELECT token FROM session_tokens LIMIT 1').get()
    if (row) token = row.token
    db.close()
  } catch { /* db not ready yet */ }
}

// ---- 2. Install skill + command files ----
ensureDir(SKILLS_DIR)
ensureDir(COMMANDS_DIR)

function linkExists(p) {
  try { fs.lstatSync(p); return true } catch { return false }
}

const skillSrc = path.join(ROOT, 'skills', 'vista.md')
const skillDest = path.join(SKILLS_DIR, 'vista.md')
if (linkExists(skillDest)) fs.unlinkSync(skillDest)
fs.symlinkSync(skillSrc, skillDest)
console.log(`  ✓ Linked skill: vista.md`)

const cmdSrc = path.join(ROOT, 'skills', 'review-spec.md')
const cmdDest = path.join(COMMANDS_DIR, 'review-spec.md')
if (linkExists(cmdDest)) fs.unlinkSync(cmdDest)
fs.symlinkSync(cmdSrc, cmdDest)
console.log(`  ✓ Linked command: /review-spec`)

// ---- 3. Register MCP server in ~/.claude.json ----
const claudeJson = readJson(CLAUDE_JSON_PATH)
if (!claudeJson.mcpServers) claudeJson.mcpServers = {}
claudeJson.mcpServers.vista = {
  type: 'stdio',
  command: 'node',
  args: [path.join(ROOT, 'server', 'mcp-server.js')],
  env: {
    VISTA_DIR: process.env.SPEC_DIR || process.cwd(),
    VISTA_TOKEN: token,
    VISTA_AGENT: 'claude-sonnet-4-6',
  },
}
writeJson(CLAUDE_JSON_PATH, claudeJson)
console.log(`  ✓ Registered MCP server in ${CLAUDE_JSON_PATH}`)

// ---- 4. Install 'vista' shell alias ----
const shellRcFiles = ['.zshrc', '.bashrc', '.bash_profile'].map(f => path.join(os.homedir(), f))
const aliasLine = `alias vista='SPEC_DIR=$(pwd) node ${path.join(ROOT, 'server', 'index.js')}'`
const aliasMarker = '# vista alias (managed by vista install-agent)'

for (const rcFile of shellRcFiles) {
  if (!fs.existsSync(rcFile)) continue
  const content = fs.readFileSync(rcFile, 'utf-8')
  if (content.includes(aliasMarker)) {
    // Update existing alias in place
    const updated = content.replace(/# vista alias \(managed by vista install-agent\)\nalias vista=.+/g, `${aliasMarker}\n${aliasLine}`)
    fs.writeFileSync(rcFile, updated, 'utf-8')
  } else {
    fs.appendFileSync(rcFile, `\n${aliasMarker}\n${aliasLine}\n`, 'utf-8')
  }
  console.log(`  ✓ Added 'vista' alias to ${rcFile}`)
}

// ---- 5. Summary ----
console.log(`
Vista installed successfully.

  Agent token : ${token}
  MCP server  : ${path.join(ROOT, 'server', 'mcp-server.js')}
  Skills      : vista, review-spec

Usage:
  vista                  # start server using current directory as spec dir
  SPEC_DIR=/path npm start

Restart your shell and Claude Code for changes to take effect.
`)
