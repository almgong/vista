# Vista

A local viewer for spec files. Browse, search, and review specs from a local directory or GitHub PR — with real-time AI annotations.

- **Port 9999** — API + served frontend (production)
- **Port 9998** — Vite dev server (development only)

## Running

### Docker (recommended)

```bash
# Point at any directory containing .spec.md files
SPEC_DIR=/path/to/specs docker compose up
# Open http://localhost:9999
```

### Local dev

```bash
npm install

# Terminal 1: API server
SPEC_DIR=/path/to/specs npm run dev:server

# Terminal 2: Vite (hot reload)
npm run dev:client
# Open http://localhost:9998
```

### Production (no Docker)

```bash
npm install
npm run build
SPEC_DIR=/path/to/specs npm start
# Open http://localhost:9999
```

### Shell alias (convenience)

```bash
npm run install-agent   # sets up MCP + adds 'vista' alias to your shell
vista                   # then run from any specs directory
```

## Agent / MCP Integration

### Option 1: Automated setup

```bash
npm run install-agent
```

Installs the MCP server config into `~/.claude.json`, adds the `vista` shell alias, and symlinks the skill files.

### Option 2: Manual MCP setup

Add to `~/.claude.json`:

```json
{
  "mcpServers": {
    "vista": {
      "command": "node",
      "args": ["/path/to/vista/server/mcp-server.js"],
      "env": {
        "VISTA_DIR": "/path/to/your/specs",
        "VISTA_TOKEN": "<token from server startup output>",
        "VISTA_AGENT": "claude-sonnet-4-6"
      }
    }
  }
}
```

Claude Code will then have tools: `list_specs`, `get_spec`, `get_pr_specs`, `search_specs`, `annotate_spec`, `clear_annotations`, `get_annotations`.

## Annotations

Agents post inline annotations that appear beside each section in real time as the agent reads through the document. Annotation types:

- **summary** — distills what a section says (primary type, posted for every substantive section)
- **key_decision** — important architectural or design decisions
- **risk** — concerns or things that could go wrong
- **open_question** — unresolved questions or underspecified areas
- **flag** — needs human attention before approving

To trigger a review, use the "Ask agent" button in the UI, or run `/review-spec <file>` in Claude Code.

## PR diff mode

Enter a GitHub PR URL or `owner/repo#number`. Vista uses the `gh` CLI to:
1. Fetch the changed file list
2. Fetch before/after content for each markdown file
3. Render Before / After / Diff views with inline annotations scoped to the PR

Requires `gh auth login` to be run once.
