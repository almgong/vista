import React, { useState } from 'react'
import { Trash2 } from 'lucide-react'
import clsx from 'clsx'

export default function AgentStatus({ active, agentName, filePath, annotations, onClear }) {
  const [clearing, setClearing] = useState(false)

  async function clearAnnotations() {
    if (!filePath) return
    setClearing(true)
    try {
      const { agentToken } = await fetch('/api/config').then(r => r.json())
      const res = await fetch(
        `/api/annotations?file=${encodeURIComponent(filePath)}&token=${encodeURIComponent(agentToken)}`,
        { method: 'DELETE' }
      )
      if (res.ok) {
        onClear?.()
      } else {
        const body = await res.json().catch(() => ({}))
        console.error('Clear failed:', res.status, body)
      }
    } catch (e) {
      console.error('Clear error:', e)
    } finally {
      setClearing(false)
    }
  }

  const hasAnnotations = annotations?.length > 0

  return (
    <div className="flex items-center gap-2">
      {/* Agent active indicator */}
      {active && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-50 border border-sage-200">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-sage-400 animate-pulse" />
          <span className="text-xs text-sage-600 font-medium">
            {agentName ? agentName.replace('claude-', '') : 'agent'} reviewing
          </span>
        </div>
      )}

      {/* Clear button — only when annotations exist */}
      {hasAnnotations && !active && (
        <button
          onClick={clearAnnotations}
          disabled={clearing}
          title="Clear annotations"
          className={clsx(
            'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors',
            clearing
              ? 'text-stone-300 cursor-not-allowed'
              : 'text-stone-400 hover:text-red-500 hover:bg-red-50'
          )}
        >
          <Trash2 size={12} />
          Clear
        </button>
      )}
    </div>
  )
}
