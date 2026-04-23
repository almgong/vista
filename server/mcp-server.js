import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { loadAllSpecs, summarizeSpec } from './spec-loader.js'
import { loadPrSpecs } from './pr-loader.js'
import {
  insertAnnotation,
  getAnnotations,
  clearAnnotations,
  getAllAnnotationsForPr,
  validateToken,
} from './annotation-store.js'

export function createMcpServer(getBaseDir) {
  const server = new Server(
    { name: 'vista', version: '0.1.0' },
    { capabilities: { tools: {} } }
  )

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'list_specs',
        description: 'List all spec files in the loaded directory with metadata. Filter by category or status.',
        inputSchema: {
          type: 'object',
          properties: {
            category: { type: 'string', description: 'Filter by: packs, javascript, gems, or other' },
            status: { type: 'string', description: 'Filter by spec status' },
          },
        },
      },
      {
        name: 'get_spec',
        description: 'Get the full content and frontmatter of a single spec by its ID.',
        inputSchema: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Spec ID from list_specs' },
          },
          required: ['id'],
        },
      },
      {
        name: 'get_pr_specs',
        description: 'Fetch all markdown file changes from a GitHub PR. Returns before/after content for each file.',
        inputSchema: {
          type: 'object',
          properties: {
            pr_number: { type: 'number', description: 'GitHub PR number' },
            repo: { type: 'string', description: 'GitHub repo in owner/repo format' },
          },
          required: ['pr_number', 'repo'],
        },
      },
      {
        name: 'search_specs',
        description: 'Search spec content and frontmatter for a query string.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search string' },
          },
          required: ['query'],
        },
      },
      {
        name: 'annotate_spec',
        description: `Post an annotation to a spec file. The annotation will appear in real-time in the Vista UI next to the relevant section.

Annotation types:
- summary: Distills what a section actually says in 2-4 sentences. Post one for every section longer than ~2 sentences. This is the primary annotation type — the human should be able to understand the whole doc from summaries alone without opening it.
- key_decision: An important architectural or design decision made in this spec
- risk: A risk, concern, or something that could go wrong
- open_question: An unresolved question or something that needs clarification
- flag: Something that needs attention, review, or follow-up

Only add risk/key_decision/open_question/flag when genuinely warranted. Don't manufacture findings for well-specified sections.

Use section_id to anchor the annotation to a specific heading. Derive it from the heading text: lowercase, replace any non-alphanumeric characters with hyphens, strip leading/trailing hyphens. Examples: "## 1. Account Switch" → "1-account-switch", "## Background & Goals" → "background-goals", "## Open Questions" → "open-questions". Leave section_id null for whole-doc annotations.

Always call clear_annotations before starting a fresh review of a file.`,
        inputSchema: {
          type: 'object',
          properties: {
            file_path: { type: 'string', description: 'Relative file path, e.g. apps/property/packs/owner_financial_services/docs/implementation_plan.md' },
            section_id: { type: 'string', description: 'Heading slug to anchor annotation to a section, or omit for whole-doc' },
            type: {
              type: 'string',
              enum: ['summary', 'key_decision', 'risk', 'open_question', 'flag'],
              description: 'Type of annotation'
            },
            content: { type: 'string', description: 'The annotation content (markdown supported)' },
            agent: { type: 'string', description: 'Your model name, e.g. claude-sonnet-4-6' },
            pr_repo: { type: 'string', description: 'Optional: scope to a PR (owner/repo)' },
            pr_number: { type: 'number', description: 'Optional: PR number if scoped to a PR' },
          },
          required: ['file_path', 'type', 'content'],
        },
      },
      {
        name: 'clear_annotations',
        description: 'Clear all annotations for a file before starting a fresh review.',
        inputSchema: {
          type: 'object',
          properties: {
            file_path: { type: 'string', description: 'File path to clear annotations for' },
            pr_repo: { type: 'string', description: 'Optional: limit to a PR' },
            pr_number: { type: 'number', description: 'Optional: PR number' },
          },
          required: ['file_path'],
        },
      },
      {
        name: 'get_annotations',
        description: 'Read existing annotations for a file.',
        inputSchema: {
          type: 'object',
          properties: {
            file_path: { type: 'string', description: 'File path' },
            pr_repo: { type: 'string', description: 'Optional: filter by PR' },
            pr_number: { type: 'number', description: 'Optional: PR number' },
          },
          required: ['file_path'],
        },
      },
    ],
  }))

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params
    const baseDir = getBaseDir()

    // Validate token for write tools
    const writeTools = ['annotate_spec', 'clear_annotations']
    if (writeTools.includes(name)) {
      const token = process.env.VISTA_TOKEN
      if (!validateToken(token)) {
        return {
          content: [{ type: 'text', text: 'Error: VISTA_TOKEN environment variable is not set or invalid. Get the token from the server startup output and set it in your environment.' }],
          isError: true,
        }
      }
    }

    try {
      if (name === 'list_specs') {
        let specs = loadAllSpecs(baseDir).map(summarizeSpec)
        if (args.category) specs = specs.filter(s => s.category === args.category)
        if (args.status) specs = specs.filter(s => s.status === args.status)
        return { content: [{ type: 'text', text: JSON.stringify(specs, null, 2) }] }
      }

      if (name === 'get_spec') {
        const all = loadAllSpecs(baseDir)
        const spec = all.find(s => s.id === args.id)
        if (!spec) return { content: [{ type: 'text', text: `Spec not found: ${args.id}` }], isError: true }
        return { content: [{ type: 'text', text: JSON.stringify(spec, null, 2) }] }
      }

      if (name === 'get_pr_specs') {
        const result = await loadPrSpecs(args.pr_number, args.repo)
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
      }

      if (name === 'search_specs') {
        const q = args.query.toLowerCase()
        const specs = loadAllSpecs(baseDir)
        const matches = specs.filter(s =>
          s.content.toLowerCase().includes(q) ||
          JSON.stringify(s.frontmatter).toLowerCase().includes(q)
        ).map(s => ({
          ...summarizeSpec(s),
          excerpt: extractExcerpt(s.content, q),
        }))
        return { content: [{ type: 'text', text: JSON.stringify(matches, null, 2) }] }
      }

      if (name === 'annotate_spec') {
        const annotation = insertAnnotation({
          filePath: args.file_path,
          sectionId: args.section_id || null,
          type: args.type,
          content: args.content,
          agent: args.agent || process.env.VISTA_AGENT || 'agent',
          prRepo: args.pr_repo || null,
          prNumber: args.pr_number || null,
        })
        pingAgentStatus(args.file_path, 'start') // keep-alive ping on each annotation
        return { content: [{ type: 'text', text: `Annotation posted: ${annotation.id}` }] }
      }

      if (name === 'clear_annotations') {
        clearAnnotations({
          filePath: args.file_path,
          prRepo: args.pr_repo || null,
          prNumber: args.pr_number || null,
        })
        pingAgentStatus(args.file_path, 'start') // marks agent as active when review begins
        return { content: [{ type: 'text', text: `Cleared annotations for ${args.file_path}` }] }
      }

      if (name === 'get_annotations') {
        const annotations = getAnnotations({
          filePath: args.file_path,
          prRepo: args.pr_repo || null,
          prNumber: args.pr_number || null,
        })
        return { content: [{ type: 'text', text: JSON.stringify(annotations, null, 2) }] }
      }

      return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true }
    } catch (err) {
      return { content: [{ type: 'text', text: `Error: ${err.message}` }], isError: true }
    }
  })

  return server
}

function extractExcerpt(content, query, context = 150) {
  const idx = content.toLowerCase().indexOf(query)
  if (idx === -1) return ''
  const start = Math.max(0, idx - context)
  const end = Math.min(content.length, idx + query.length + context)
  return '...' + content.slice(start, end) + '...'
}

function pingAgentStatus(filePath, action) {
  const base = process.env.VISTA_SERVER_URL || 'http://localhost:9999'
  fetch(`${base}/api/agent-status`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ filePath, action, agent: process.env.VISTA_AGENT || 'agent' }),
  }).catch(() => {}) // fire and forget — don't block MCP response
}

// When run directly as stdio MCP server
if (process.argv[1] && process.argv[1].endsWith('mcp-server.js')) {
  const baseDir = process.env.VISTA_DIR || process.cwd()
  const server = createMcpServer(() => baseDir)
  const transport = new StdioServerTransport()
  server.connect(transport)
}
