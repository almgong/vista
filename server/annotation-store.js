import Database from 'better-sqlite3'
import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import { fileURLToPath } from 'url'
import crypto from 'crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DB_PATH = process.env.ANNOTATIONS_DB || path.join(__dirname, '..', 'annotations.db')

const db = new Database(DB_PATH)

db.exec(`
  CREATE TABLE IF NOT EXISTS annotations (
    id TEXT PRIMARY KEY,
    file_path TEXT NOT NULL,
    section_id TEXT,          -- heading slug, or null for whole-doc
    type TEXT NOT NULL,       -- summary | risk | key_decision | open_question | flag
    content TEXT NOT NULL,
    agent TEXT,               -- who posted it (e.g. "claude-sonnet-4-6")
    pr_repo TEXT,             -- optional: scoped to a PR
    pr_number INTEGER,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_annotations_file ON annotations(file_path);
  CREATE INDEX IF NOT EXISTS idx_annotations_pr ON annotations(pr_repo, pr_number);

  CREATE TABLE IF NOT EXISTS session_tokens (
    token TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    label TEXT
  );
`)

// Generate or retrieve a stable session token
export function getOrCreateToken() {
  const row = db.prepare('SELECT token FROM session_tokens LIMIT 1').get()
  if (row) return row.token
  const token = crypto.randomBytes(24).toString('hex')
  db.prepare('INSERT INTO session_tokens (token, created_at, label) VALUES (?, ?, ?)').run(
    token, new Date().toISOString(), 'default'
  )
  return token
}

export function validateToken(token) {
  if (!token) return false
  const row = db.prepare('SELECT token FROM session_tokens WHERE token = ?').get(token)
  return !!row
}

export function insertAnnotation({ filePath, sectionId, type, content, agent, prRepo, prNumber }) {
  const id = uuidv4()
  const createdAt = new Date().toISOString()
  db.prepare(`
    INSERT INTO annotations (id, file_path, section_id, type, content, agent, pr_repo, pr_number, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, filePath, sectionId || null, type, content, agent || null, prRepo || null, prNumber || null, createdAt)
  return { id, filePath, sectionId, type, content, agent, prRepo, prNumber, createdAt }
}

export function getAnnotations({ filePath, prRepo, prNumber }) {
  if (prRepo && prNumber) {
    return db.prepare(`
      SELECT * FROM annotations WHERE file_path = ? AND pr_repo = ? AND pr_number = ?
      ORDER BY created_at ASC
    `).all(filePath, prRepo, prNumber)
  }
  return db.prepare(`
    SELECT * FROM annotations WHERE file_path = ? AND pr_repo IS NULL
    ORDER BY created_at ASC
  `).all(filePath)
}

export function clearAnnotations({ filePath, prRepo, prNumber }) {
  if (prRepo && prNumber) {
    return db.prepare('DELETE FROM annotations WHERE file_path = ? AND pr_repo = ? AND pr_number = ?')
      .run(filePath, prRepo, prNumber)
  }
  return db.prepare('DELETE FROM annotations WHERE file_path = ? AND pr_repo IS NULL').run(filePath)
}

export function deleteAnnotation(id) {
  return db.prepare('DELETE FROM annotations WHERE id = ?').run(id)
}

export function getAllAnnotationsForPr(prRepo, prNumber) {
  return db.prepare(`
    SELECT * FROM annotations WHERE pr_repo = ? AND pr_number = ?
    ORDER BY file_path, created_at ASC
  `).all(prRepo, prNumber)
}
