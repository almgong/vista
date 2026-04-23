import React, { useState, useEffect, useRef } from 'react'
import { Bot, Copy, Check, X, ChevronDown } from 'lucide-react'
import clsx from 'clsx'

let configCache = null

async function fetchConfig() {
  if (configCache) return configCache
  const r = await fetch('/api/config')
  configCache = await r.json()
  return configCache
}

export default function AgentConnectButton({ filePath, prRepo, prNumber }) {
  const [open, setOpen] = useState(false)
  const [config, setConfig] = useState(null)
  const [copied, setCopied] = useState(null) // which field was copied
  const ref = useRef(null)

  useEffect(() => {
    fetchConfig().then(setConfig)
  }, [])

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function copy(text, key) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key)
      setTimeout(() => setCopied(null), 2000)
    })
  }

  // Plain prose prompt — works with just the MCP server, no skill install needed
  const reviewPrompt = prRepo && prNumber && filePath
    ? `Use the vista MCP tools to review the spec file at "${filePath}" from PR ${prNumber} in ${prRepo}. Fetch it with get_pr_specs(pr_number=${prNumber}, repo="${prRepo}"), then call clear_annotations(file_path="${filePath}", pr_repo="${prRepo}", pr_number=${prNumber}), then walk each major section posting annotations with annotate_spec — always passing pr_repo="${prRepo}" and pr_number=${prNumber} on every call. Post a summary annotation for each section, plus key_decision/risk/open_question/flag only when genuinely warranted. Finish with a brief approve/reject recommendation.`
    : prRepo && prNumber
    ? `Use the vista MCP tools to review all spec files in PR ${prNumber} in ${prRepo}. Use get_pr_specs(pr_number=${prNumber}, repo="${prRepo}") to fetch all changed markdown files, then for each file: call clear_annotations, then walk each major section posting annotate_spec calls — always passing pr_repo="${prRepo}" and pr_number=${prNumber}. Post a summary for each section plus key_decision/risk/open_question/flag only when genuinely warranted. Finish with a brief approve/reject recommendation for the whole PR.`
    : `Use the vista MCP tools to review the spec file at "${filePath}". Fetch it with get_spec, then clear_annotations(file_path="${filePath}"), then walk each major section and post a summary annotation for each, plus key_decision/risk/open_question/flag only when genuinely warranted. Finish with a brief approve/reject recommendation.`

  // Slash command — only works after npm run install-agent + Claude Code restart
  const slashCommand = prRepo && prNumber
    ? `/review-spec pr ${prRepo} ${prNumber}`
    : `/review-spec ${filePath}`

  // MCP setup snippet
  const mcpSnippet = config ? JSON.stringify({
    mcpServers: {
      vista: {
        command: 'node',
        args: [config.mcpServerPath],
        env: {
          VISTA_DIR: config.specDir,
          VISTA_TOKEN: config.agentToken,
          VISTA_AGENT: 'claude-sonnet-4-6',
        },
      },
    },
  }, null, 2) : ''

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className={clsx(
          'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
          open
            ? 'bg-sage-100 text-sage-700'
            : 'bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-stone-700'
        )}
      >
        <Bot size={13} />
        Ask agent
        <ChevronDown size={11} className={clsx('transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-96 bg-white border border-stone-200 rounded-xl shadow-lg z-30 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <Bot size={14} className="text-sage-500" />
              <span className="text-sm font-medium text-stone-700">Agent Review</span>
            </div>
            <button onClick={() => setOpen(false)} className="text-stone-300 hover:text-stone-500">
              <X size={14} />
            </button>
          </div>

          <div className="p-4 space-y-4">
            {/* Primary: plain prompt — works with just MCP, no install needed */}
            <div>
              <p className="text-xs text-stone-400 mb-1.5 font-medium">Paste into Claude Code</p>
              <div className="flex items-start gap-2 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                <p className="text-xs text-stone-600 flex-1 leading-relaxed line-clamp-3">{reviewPrompt}</p>
                <button
                  onClick={() => copy(reviewPrompt, 'cmd')}
                  className="text-stone-400 hover:text-stone-600 shrink-0 transition-colors mt-0.5"
                >
                  {copied === 'cmd' ? <Check size={13} className="text-sage-500" /> : <Copy size={13} />}
                </button>
              </div>
              <p className="text-xs text-stone-300 mt-1">Requires the <code className="font-mono">vista</code> MCP server to be running.</p>
            </div>

            {/* Secondary: slash command — only after install-agent + restart */}
            <div>
              <p className="text-xs text-stone-400 mb-1.5 font-medium">Or use slash command <span className="text-stone-300">(after install)</span></p>
              <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                <code className="text-xs text-stone-500 flex-1 font-mono truncate">{slashCommand}</code>
                <button
                  onClick={() => copy(slashCommand, 'slash')}
                  className="text-stone-400 hover:text-stone-600 shrink-0 transition-colors"
                >
                  {copied === 'slash' ? <Check size={13} className="text-sage-500" /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            {/* Install instructions */}
            <details className="group">
              <summary className="text-xs text-stone-400 hover:text-stone-600 cursor-pointer select-none list-none flex items-center gap-1">
                <ChevronDown size={11} className="group-open:rotate-180 transition-transform" />
                MCP setup (one-time)
              </summary>
              <div className="mt-3 space-y-3">
                <div>
                  <p className="text-xs text-stone-400 mb-1.5">Run from the vista directory:</p>
                  <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                    <code className="text-xs text-stone-700 flex-1 font-mono">npm run install-agent</code>
                    <button onClick={() => copy('npm run install-agent', 'install')} className="text-stone-400 hover:text-stone-600 shrink-0">
                      {copied === 'install' ? <Check size={13} className="text-sage-500" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>

                {config && (
                  <div>
                    <p className="text-xs text-stone-400 mb-1.5">Or add manually to <code className="font-mono">~/.claude/settings.json</code>:</p>
                    <div className="relative">
                      <pre className="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-lg p-3 overflow-auto max-h-40 font-mono leading-relaxed">{mcpSnippet}</pre>
                      <button
                        onClick={() => copy(mcpSnippet, 'mcp')}
                        className="absolute top-2 right-2 text-stone-400 hover:text-stone-600 bg-stone-50"
                      >
                        {copied === 'mcp' ? <Check size={13} className="text-sage-500" /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>
                )}

                {config?.agentToken && (
                  <div>
                    <p className="text-xs text-stone-400 mb-1.5">Agent token:</p>
                    <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                      <code className="text-xs text-stone-500 flex-1 font-mono truncate">{config.agentToken}</code>
                      <button onClick={() => copy(config.agentToken, 'token')} className="text-stone-400 hover:text-stone-600 shrink-0">
                        {copied === 'token' ? <Check size={13} className="text-sage-500" /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </details>
          </div>
        </div>
      )}
    </div>
  )
}
