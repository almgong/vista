# Vista Agent Skill

Vista is a local spec review tool with a REST API and MCP server.
Use this skill to browse, read, search, or review spec files — either from
a local directory or a GitHub PR.

## Connection

Base URL: `http://localhost:9999`

All endpoints return JSON. No auth required (local only).

## Tools (REST)

### List all specs
```
GET /api/specs
```
Returns `{ total, grouped: { packs, javascript, gems, ... }, flat: [SpecSummary] }`

Each `SpecSummary`:
```json
{
  "id": "specifications__packs__reports__reports",
  "name": "reports",
  "category": "packs",
  "relativePath": "specifications/packs/reports/reports.spec.md",
  "status": "ai-generated-draft",
  "owner": "platform-reporting",
  "spec_type": "pack",
  "description": "...",
  "tags": [],
  "updated": "2026-03-05"
}
```

### Get a single spec (full content)
```
GET /api/specs/:id
```
Returns full spec including `content` (markdown) and `frontmatter` object.

### Search specs
```
GET /api/search?q=<query>
```
Returns matching specs with an `excerpt` field highlighting the match location.

### Get PR spec changes
```
GET /api/pr/:repo/:number
```
Example: `GET /api/pr/appfolio%2Fapm_bundle/113103`

Returns:
```json
{
  "prMeta": { "title": "...", "author": "...", "baseRef": "master", "headRef": "..." },
  "specs": [
    {
      "id": "...",
      "name": "reports",
      "filePath": "apps/property/specifications/packs/reports/reports.spec.md",
      "status": "added|modified|deleted",
      "additions": 42,
      "deletions": 0,
      "before": { "frontmatter": {}, "content": "..." },
      "after":  { "frontmatter": {}, "content": "..." }
    }
  ]
}
```

## MCP (for native Claude Code integration)

Run the stdio MCP server directly:
```bash
VISTA_DIR=/path/to/specs node ~/work/ai/vista/server/mcp-server.js
```

Register in `~/.claude.json`:
```json
{
  "mcpServers": {
    "vista": {
      "type": "stdio",
      "command": "node",
      "args": ["/Users/allen.gong/work/ai/vista/server/mcp-server.js"],
      "env": { "VISTA_DIR": "/Users/allen.gong/src/apm_bundle/apps/property" }
    }
  }
}
```

MCP tools: `list_specs`, `get_spec`, `get_pr_specs`, `search_specs`

## Usage examples

**"Summarize all pack specs with status ai-generated-draft"**
→ `GET /api/specs`, filter `flat` where `status === 'ai-generated-draft'` and `category === 'packs'`

**"What changed in PR 113103 in appfolio/apm_bundle?"**
→ `GET /api/pr/appfolio%2Fapm_bundle/113103`, read `specs[].after.content` for each changed spec

**"Find specs that mention buffered reports"**
→ `GET /api/search?q=buffered+reports`

**"Review the reports pack spec"**
→ `GET /api/specs/specifications__packs__reports__reports`
