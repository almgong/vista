import express from 'express'
import {
  insertAnnotation,
  getAnnotations,
  clearAnnotations,
  deleteAnnotation,
  getAllAnnotationsForPr,
  validateToken,
} from './annotation-store.js'

const router = express.Router()

// Middleware: require token for writes
function requireToken(req, res, next) {
  const token = req.headers['x-vista-token'] || req.query.token
  if (!validateToken(token)) {
    return res.status(401).json({ error: 'Invalid or missing token. Pass X-Vista-Token header.' })
  }
  next()
}

// GET /api/annotations?file=...&prRepo=...&prNumber=...
router.get('/', (req, res) => {
  const { file, prRepo, prNumber } = req.query
  if (!file) return res.status(400).json({ error: 'file query param required' })
  const annotations = getAnnotations({ filePath: file, prRepo, prNumber: prNumber ? parseInt(prNumber) : null })
  res.json(annotations)
})

// GET /api/annotations/pr?prRepo=...&prNumber=...
router.get('/pr', (req, res) => {
  const { prRepo, prNumber } = req.query
  if (!prRepo || !prNumber) return res.status(400).json({ error: 'prRepo and prNumber required' })
  res.json(getAllAnnotationsForPr(prRepo, parseInt(prNumber)))
})

// POST /api/annotations  (requires token)
router.post('/', requireToken, (req, res) => {
  const { filePath, sectionId, type, content, agent, prRepo, prNumber } = req.body

  const VALID_TYPES = ['summary', 'risk', 'key_decision', 'open_question', 'flag']
  if (!filePath || !type || !content) {
    return res.status(400).json({ error: 'filePath, type, and content are required' })
  }
  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({ error: `type must be one of: ${VALID_TYPES.join(', ')}` })
  }

  const annotation = insertAnnotation({ filePath, sectionId, type, content, agent, prRepo, prNumber })

  // Notify any SSE subscribers watching this file
  notifySubscribers(filePath, prRepo, prNumber, annotation)

  res.status(201).json(annotation)
})

// DELETE /api/annotations/:id  (requires token)
router.delete('/:id', requireToken, (req, res) => {
  deleteAnnotation(req.params.id)
  res.json({ ok: true })
})

// DELETE /api/annotations?file=...  (requires token) — clear all for a file
router.delete('/', requireToken, (req, res) => {
  const { file, prRepo, prNumber } = req.query
  if (!file) return res.status(400).json({ error: 'file query param required' })
  clearAnnotations({ filePath: file, prRepo, prNumber: prNumber ? parseInt(prNumber) : null })
  res.json({ ok: true })
})

// SSE — stream new annotations as they arrive
// GET /api/annotations/stream?file=...&prRepo=...&prNumber=...
const subscribers = new Map() // key -> Set of res objects

router.get('/stream', (req, res) => {
  const { file, prRepo, prNumber } = req.query
  if (!file) return res.status(400).json({ error: 'file query param required' })

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')

  // Send existing annotations immediately
  const existing = getAnnotations({ filePath: file, prRepo, prNumber: prNumber ? parseInt(prNumber) : null })
  for (const ann of existing) {
    res.write(`event: annotation\ndata: ${JSON.stringify(ann)}\n\n`)
  }
  res.write(`event: ready\ndata: ${JSON.stringify({ count: existing.length })}\n\n`)

  // Subscribe to new ones
  const key = streamKey(file, prRepo, prNumber)
  if (!subscribers.has(key)) subscribers.set(key, new Set())
  subscribers.get(key).add(res)

  req.on('close', () => {
    subscribers.get(key)?.delete(res)
  })
})

function streamKey(file, prRepo, prNumber) {
  return `${file}|${prRepo || ''}|${prNumber || ''}`
}

function notifySubscribers(filePath, prRepo, prNumber, annotation) {
  const key = streamKey(filePath, prRepo, prNumber)
  const subs = subscribers.get(key)
  if (!subs || subs.size === 0) return
  const msg = `event: annotation\ndata: ${JSON.stringify(annotation)}\n\n`
  for (const res of subs) {
    try { res.write(msg) } catch { subs.delete(res) }
  }
}

export default router
