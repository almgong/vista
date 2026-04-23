#!/usr/bin/env node
/**
 * uninstall.js — Vista agent integration uninstaller
 *
 * Run with: npm run uninstall-agent
 *
 * What this script does (reverses each step of install.js):
 *
 *   1. SKILLS — removes symlinks from ~/.claude/skills/ for vista.md and
 *      review-spec.md. Claude Code will no longer load Vista's skill docs.
 *
 *   2. COMMAND — removes the symlink from ~/.claude/commands/review-spec.md.
 *      The /review-spec slash command will no longer be available.
 *
 *   3. MCP SERVER — removes the "vista" entry from ~/.claude.json mcpServers.
 *      Claude Code will no longer spawn the Vista MCP server at startup.
 *      Other mcpServers entries are left untouched.
 *
 *   4. SHELL ALIAS — removes the `alias vista=...` line (and its marker
 *      comment) from ~/.zshrc, ~/.bashrc, and ~/.bash_profile. The marker
 *      line written by install.js is used to locate the alias precisely,
 *      so manually edited aliases won't be removed.
 */

import fs from 'fs'
import path from 'path'
import os from 'os'

const CLAUDE_JSON_PATH = path.join(os.homedir(), '.claude.json')
const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills')
const COMMANDS_DIR = path.join(os.homedir(), '.claude', 'commands')

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf-8')) } catch { return {} }
}

function writeJson(p, data) {
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf-8')
}

function linkExists(p) {
  try { fs.lstatSync(p); return true } catch { return false }
}

// ---- 1. Remove skill symlinks ----
for (const name of ['vista.md', 'review-spec.md']) {
  const dest = path.join(SKILLS_DIR, name)
  if (linkExists(dest)) {
    fs.unlinkSync(dest)
    console.log(`  ✓ Removed skill: ${name}`)
  }
}

// ---- 2. Remove command symlink ----
const cmdDest = path.join(COMMANDS_DIR, 'review-spec.md')
if (linkExists(cmdDest)) {
  fs.unlinkSync(cmdDest)
  console.log(`  ✓ Removed command: /review-spec`)
}

// ---- 3. Remove MCP entry from ~/.claude.json ----
const claudeJson = readJson(CLAUDE_JSON_PATH)
if (claudeJson.mcpServers?.vista) {
  delete claudeJson.mcpServers.vista
  writeJson(CLAUDE_JSON_PATH, claudeJson)
  console.log(`  ✓ Removed MCP server from ${CLAUDE_JSON_PATH}`)
}

// ---- 4. Remove 'vista' shell alias ----
const aliasMarker = '# vista alias (managed by vista install-agent)'
const shellRcFiles = ['.zshrc', '.bashrc', '.bash_profile'].map(f => path.join(os.homedir(), f))
for (const rcFile of shellRcFiles) {
  if (!fs.existsSync(rcFile)) continue
  const content = fs.readFileSync(rcFile, 'utf-8')
  if (!content.includes(aliasMarker)) continue
  const updated = content.replace(new RegExp(`\n${aliasMarker}\nalias vista=.+\n`, 'g'), '\n')
  fs.writeFileSync(rcFile, updated, 'utf-8')
  console.log(`  ✓ Removed 'vista' alias from ${rcFile}`)
}

console.log('\nVista uninstalled. Restart your shell and Claude Code for changes to take effect.')
