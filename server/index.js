import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { existsSync } from 'fs'
import { loadAllSpecs, summarizeSpec } from './spec-loader.js'
import { loadPrSpecs } from './pr-loader.js'
import { getOrCreateToken } from './annotation-store.js'
import annotationRoutes from './annotation-routes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 9999
const SPEC_DIR = process.env.SPEC_DIR || process.cwd()

const app = express()
app.use(cors())
app.use(express.json())

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist')
app.use(express.static(distDir))

// ---------- Annotations ----------
app.use('/api/annotations', annotationRoutes)

// ---------- REST API ----------

// List all specs with summary metadata
app.get('/api/specs', (req, res) => {
  try {
    const specs = loadAllSpecs(SPEC_DIR)
    const summaries = specs.map(summarizeSpec)

    // Group by category
    const grouped = {}
    for (const s of summaries) {
      if (!grouped[s.category]) grouped[s.category] = []
      grouped[s.category].push(s)
    }

    res.json({ total: summaries.length, grouped, flat: summaries })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Get single spec full content
app.get('/api/specs/:id', (req, res) => {
  try {
    const { id } = req.params
    const specs = loadAllSpecs(SPEC_DIR)
    const spec = specs.find(s => s.id === id)
    if (!spec) return res.status(404).json({ error: 'Not found' })
    res.json(spec)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Search specs
app.get('/api/search', (req, res) => {
  try {
    const { q } = req.query
    if (!q) return res.json([])
    const lower = q.toLowerCase()
    const specs = loadAllSpecs(SPEC_DIR)
    const results = specs
      .filter(s =>
        s.content.toLowerCase().includes(lower) ||
        JSON.stringify(s.frontmatter).toLowerCase().includes(lower)
      )
      .map(s => {
        const idx = s.content.toLowerCase().indexOf(lower)
        const excerpt = idx >= 0
          ? '...' + s.content.slice(Math.max(0, idx - 100), idx + q.length + 100) + '...'
          : ''
        return { ...summarizeSpec(s), excerpt }
      })
    res.json(results)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// PR mode — fetch specs from a GitHub PR
// Uses query params to avoid slash-in-repo collisions: /api/pr?repo=owner/repo&number=123
app.get('/api/pr', async (req, res) => {
  try {
    const { repo, number } = req.query
    if (!repo || !number) return res.status(400).json({ error: 'repo and number query params required' })
    const result = await loadPrSpecs(parseInt(number), repo)
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// SSE streaming endpoint — emits progress events as files are fetched
// /api/pr/stream?repo=owner/repo&number=123
app.get('/api/pr/stream', async (req, res) => {
  const { repo, number } = req.query
  if (!repo || !number) {
    res.status(400).json({ error: 'repo and number query params required' })
    return
  }

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')

  const send = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  }

  try {
    await loadPrSpecs(parseInt(number), repo, (event) => {
      send(event.type, event)
    })
    send('done', {})
  } catch (err) {
    send('error', { message: err.message })
  } finally {
    res.end()
  }
})

// ---------- Agent status ----------
// In-memory map: filePath -> { active: bool, agent: string, since: number }
const agentStatus = new Map()
const AGENT_TTL = 30000 // 30s without a ping = inactive

export function setAgentActive(filePath, agent) {
  agentStatus.set(filePath, { active: true, agent, since: Date.now() })
}

export function setAgentDone(filePath) {
  const existing = agentStatus.get(filePath)
  if (existing) agentStatus.set(filePath, { ...existing, active: false })
}

app.post('/api/agent-status', (req, res) => {
  const { filePath, action, agent } = req.body
  if (!filePath) return res.status(400).json({ error: 'filePath required' })
  if (action === 'start') setAgentActive(filePath, agent || 'agent')
  else if (action === 'end') setAgentDone(filePath)
  res.json({ ok: true })
})

app.get('/api/agent-status', (req, res) => {
  const { file } = req.query
  if (!file) return res.status(400).json({ error: 'file required' })
  const status = agentStatus.get(file)
  if (!status) return res.json({ active: false })
  // Auto-expire if no activity
  if (status.active && Date.now() - status.since > AGENT_TTL) {
    setAgentDone(file)
    return res.json({ active: false })
  }
  res.json(status)
})

// Config — what dir are we serving, plus agent connection info
app.get('/api/config', (req, res) => {
  const token = getOrCreateToken()
  res.json({
    specDir: SPEC_DIR,
    mode: 'local',
    agentToken: token,
    mcpServerPath: new URL('../server/mcp-server.js', import.meta.url).pathname,
  })
})

// ---------- MCP SSE endpoint (for MCP-over-HTTP) ----------
// Agents can also connect to this server via SSE at /mcp
app.get('/mcp', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')

  // Send server info
  res.write(`data: ${JSON.stringify({
    type: 'server_info',
    name: 'vista',
    version: '0.1.0',
    tools: ['list_specs', 'get_spec', 'get_pr_specs', 'search_specs'],
    hint: 'Use POST /mcp/call to invoke tools, or run server/mcp-server.js as a stdio MCP server'
  })}\n\n`)

  req.on('close', () => res.end())
})

// MCP tool call via HTTP POST
app.post('/mcp/call', async (req, res) => {
  const { tool, args } = req.body
  try {
    let result

    if (tool === 'list_specs') {
      let specs = loadAllSpecs(SPEC_DIR).map(summarizeSpec)
      if (args?.category) specs = specs.filter(s => s.category === args.category)
      if (args?.status) specs = specs.filter(s => s.status === args.status)
      result = specs
    } else if (tool === 'get_spec') {
      const specs = loadAllSpecs(SPEC_DIR)
      result = specs.find(s => s.id === args.id) || null
    } else if (tool === 'get_pr_specs') {
      result = await loadPrSpecs(args.pr_number, args.repo)
    } else if (tool === 'search_specs') {
      const q = (args?.query || '').toLowerCase()
      const specs = loadAllSpecs(SPEC_DIR)
      result = specs
        .filter(s => s.content.toLowerCase().includes(q) || JSON.stringify(s.frontmatter).toLowerCase().includes(q))
        .map(summarizeSpec)
    } else {
      return res.status(400).json({ error: `Unknown tool: ${tool}` })
    }

    res.json({ ok: true, result })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

// Catch-all for SPA routing in production
app.get('*', (req, res) => {
  const index = path.join(distDir, 'index.html')
  if (existsSync(index)) {
    res.sendFile(index)
  } else {
    res.status(404).send('Frontend not built. Run: npm run build')
  }
})

app.listen(PORT, () => {
  const token = getOrCreateToken()
  console.log(`\nVista running on http://localhost:${PORT}`)
  console.log(`Serving specs from: ${SPEC_DIR}`)
  console.log(`\nAgent token: ${token}`)
  console.log(`  Set in environment: VISTA_TOKEN=${token}`)
  console.log(`  Or pass header:     X-Vista-Token: ${token}\n`)
})
