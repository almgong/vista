// Module-level cache for browse data — survives component navigation
let specsData = null
const specById = new Map()

export function getCachedSpecs() {
  return specsData
}

export function setCachedSpecs(data) {
  specsData = data
}

export function getCachedSpec(id) {
  return specById.get(id) || null
}

export function setCachedSpec(id, spec) {
  specById.set(id, spec)
}

export function invalidateCachedSpecs() {
  specsData = null
  specById.clear()
}
