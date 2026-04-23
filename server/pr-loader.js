import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import os from 'os'
import matter from 'gray-matter'

/**
 * Fetch changed spec files from a GitHub PR using gh CLI.
 * onProgress(event) is called with:
 *   { type: 'meta', prMeta, files }
 *   { type: 'progress', current, total, file }
 *   { type: 'file', spec }
 */
export async function loadPrSpecs(prNumber, repo, onProgress = null) {
  const filesJson = execSync(
    `gh pr view ${prNumber} --repo ${repo} --json files`,
    { encoding: 'utf-8' }
  )
  const { files } = JSON.parse(filesJson)
  const specFiles = files.filter(f => f.path.endsWith('.md'))
  const prMeta = getPrMeta(prNumber, repo)

  if (onProgress) onProgress({ type: 'meta', prMeta, files: specFiles })

  if (specFiles.length === 0) {
    return { specs: [], prMeta }
  }

  const specs = []

  for (let i = 0; i < specFiles.length; i++) {
    const file = specFiles[i]
    if (onProgress) onProgress({ type: 'progress', current: i + 1, total: specFiles.length, file: file.path })

    const status = getFileStatus(file)
    let before = null
    let after = null

    if (status === 'added' || status === 'modified') {
      try {
        const raw = execSync(
          `gh api repos/${repo}/contents/${file.path}?ref=${prMeta.headRef} --jq '.content' | base64 -d`,
          { encoding: 'utf-8' }
        )
        const parsed = matter(raw)
        after = { frontmatter: parsed.data, content: parsed.content, raw }
      } catch {
        after = getFromDiff(prNumber, repo, file.path, 'after')
      }
    }

    if (status === 'modified' || status === 'deleted') {
      try {
        const raw = execSync(
          `gh api repos/${repo}/contents/${file.path}?ref=${prMeta.baseRef} --jq '.content' | base64 -d`,
          { encoding: 'utf-8' }
        )
        const parsed = matter(raw)
        before = { frontmatter: parsed.data, content: parsed.content, raw }
      } catch {
        before = getFromDiff(prNumber, repo, file.path, 'before')
      }
    }

    const name = path.basename(file.path).replace(/\.spec\.md$/, '').replace(/\.md$/, '')
    const parts = file.path.split('/')
    let category = 'other'
    const specIdx = parts.indexOf('specifications')
    if (specIdx >= 0) category = parts[specIdx + 1] || 'root'
    else category = parts.slice(0, -1).join('/') || 'root'

    const spec = {
      id: file.path.replace(/\//g, '__').replace(/\.md$/, ''),
      filePath: file.path,
      name,
      category,
      status,
      additions: file.additions,
      deletions: file.deletions,
      before,
      after,
    }
    specs.push(spec)
    if (onProgress) onProgress({ type: 'file', spec })
  }

  return { specs, prMeta }
}

function getPrMeta(prNumber, repo) {
  const json = execSync(
    `gh pr view ${prNumber} --repo ${repo} --json title,body,author,baseRefName,headRefName,url,createdAt,updatedAt`,
    { encoding: 'utf-8' }
  )
  const pr = JSON.parse(json)
  return {
    number: prNumber,
    repo,
    title: pr.title,
    body: pr.body,
    author: pr.author?.login,
    baseRef: pr.baseRefName,
    headRef: pr.headRefName,
    url: pr.url,
    createdAt: pr.createdAt,
    updatedAt: pr.updatedAt,
  }
}

function getFileStatus(file) {
  if (file.additions > 0 && file.deletions === 0) return 'added'
  if (file.additions === 0 && file.deletions > 0) return 'deleted'
  return 'modified'
}

function getFromDiff(prNumber, repo, filePath, side) {
  try {
    const diff = execSync(
      `gh pr diff ${prNumber} --repo ${repo} -- ${filePath}`,
      { encoding: 'utf-8' }
    )
    const lines = diff.split('\n')
    const prefix = side === 'after' ? '+' : '-'
    const content = lines
      .filter(l => l.startsWith(prefix) && !l.startsWith(`${prefix}${prefix}${prefix}`))
      .map(l => l.slice(1))
      .join('\n')
    if (!content.trim()) return null
    const parsed = matter(content)
    return { frontmatter: parsed.data, content: parsed.content, raw: content }
  } catch {
    return null
  }
}
