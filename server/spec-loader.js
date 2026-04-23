import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'

// In-memory cache: baseDir -> { specs, mtimeMap }
// Invalidated when any file's mtime changes or files are added/removed
let cache = null

export function findSpecFiles(dir) {
  const results = []
  if (!fs.existsSync(dir)) return results

  function walk(current) {
    const entries = fs.readdirSync(current, { withFileTypes: true })
    for (const entry of entries) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) {
        walk(full)
      } else if (entry.name.endsWith('.spec.md')) {
        results.push(full)
      }
    }
  }
  walk(dir)
  return results
}

export function loadSpec(filePath, baseDir) {
  const raw = fs.readFileSync(filePath, 'utf-8')
  const { data: frontmatter, content } = matter(raw)
  const relativePath = path.relative(baseDir, filePath)

  const parts = relativePath.split(path.sep)
  let category = 'other'
  if (parts[0] === 'specifications') {
    category = parts[1] || 'root'
  } else {
    category = parts[0]
  }

  const id = relativePath.replace(/\//g, '__').replace(/\.spec\.md$/, '')

  return {
    id,
    filePath,
    relativePath,
    category,
    frontmatter,
    content,
    name: frontmatter.pack_name || frontmatter.semantic_spec_id || path.basename(filePath, '.spec.md'),
  }
}

export function loadAllSpecs(baseDir) {
  if (cache && cache.baseDir === baseDir && !cacheIsStale(cache)) {
    return cache.specs
  }

  const files = findSpecFiles(baseDir)
  const specs = files.map(f => loadSpec(f, baseDir))
  const mtimeMap = buildMtimeMap(files)

  cache = { baseDir, specs, mtimeMap, fileSet: new Set(files) }
  return specs
}

export function invalidateCache() {
  cache = null
}

function buildMtimeMap(files) {
  const map = new Map()
  for (const f of files) {
    try { map.set(f, fs.statSync(f).mtimeMs) } catch { /* file gone */ }
  }
  return map
}

function cacheIsStale(c) {
  // Quick check: re-scan file list and compare
  const currentFiles = findSpecFiles(c.baseDir)
  if (currentFiles.length !== c.fileSet.size) return true
  for (const f of currentFiles) {
    if (!c.fileSet.has(f)) return true
    try {
      if (fs.statSync(f).mtimeMs !== c.mtimeMap.get(f)) return true
    } catch {
      return true
    }
  }
  return false
}

export function summarizeSpec(spec) {
  return {
    id: spec.id,
    name: spec.name,
    category: spec.category,
    relativePath: spec.relativePath,
    status: spec.frontmatter.status,
    owner: spec.frontmatter.owner,
    spec_type: spec.frontmatter.spec_type,
    type: spec.frontmatter.type,
    description: spec.frontmatter.description,
    updated: spec.frontmatter.updated,
    created: spec.frontmatter.created,
    tags: spec.frontmatter.tags || [],
  }
}
