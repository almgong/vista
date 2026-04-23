// Module-level cache — survives component unmount/remount within the same browser session
// Also persisted to sessionStorage so page reloads don't lose PR data
const cache = new Map()
const STORAGE_PREFIX = 'vista_pr_'

export function getCached(repo, number) {
  const key = `${repo}#${number}`
  if (cache.has(key)) return cache.get(key)
  try {
    const stored = sessionStorage.getItem(STORAGE_PREFIX + key)
    if (stored) {
      const data = JSON.parse(stored)
      cache.set(key, data)
      return data
    }
  } catch { /* sessionStorage unavailable */ }
  return null
}

export function setCached(repo, number, data) {
  const key = `${repo}#${number}`
  cache.set(key, data)
  try {
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(data))
  } catch { /* quota exceeded or unavailable */ }
}
