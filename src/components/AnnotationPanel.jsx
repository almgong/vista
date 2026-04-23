import React, { useState, useEffect } from 'react'
import { marked } from 'marked'
import clsx from 'clsx'
import {
  AlertTriangle, Lightbulb, HelpCircle, Flag, FileText, ChevronDown, ChevronRight, Bot
} from 'lucide-react'

const ACTIVE_WINDOW_MS = 8000 // show "active" indicator for 8s after last annotation

const TYPE_CONFIG = {
  summary: {
    icon: FileText,
    label: 'Summary',
    className: 'border-mist-200 bg-mist-50',
    iconClass: 'text-mist-500',
    labelClass: 'text-mist-700',
  },
  key_decision: {
    icon: Lightbulb,
    label: 'Key Decision',
    className: 'border-amber-200 bg-amber-50',
    iconClass: 'text-amber-500',
    labelClass: 'text-amber-700',
  },
  risk: {
    icon: AlertTriangle,
    label: 'Risk',
    className: 'border-red-200 bg-red-50',
    iconClass: 'text-red-400',
    labelClass: 'text-red-700',
  },
  open_question: {
    icon: HelpCircle,
    label: 'Open Question',
    className: 'border-purple-200 bg-purple-50',
    iconClass: 'text-purple-400',
    labelClass: 'text-purple-700',
  },
  flag: {
    icon: Flag,
    label: 'Flag',
    className: 'border-orange-200 bg-orange-50',
    iconClass: 'text-orange-400',
    labelClass: 'text-orange-700',
  },
}

function Annotation({ annotation }) {
  const [expanded, setExpanded] = useState(true)
  const config = TYPE_CONFIG[annotation.type] || TYPE_CONFIG.flag
  const Icon = config.icon
  const html = marked.parse(annotation.content || '')

  return (
    <div className={clsx('rounded-lg border text-xs', config.className)}>
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left"
      >
        <Icon size={12} className={config.iconClass} />
        <span className={clsx('font-medium flex-1', config.labelClass)}>{config.label}</span>
        {expanded ? <ChevronDown size={10} className="text-stone-400" /> : <ChevronRight size={10} className="text-stone-400" />}
      </button>
      {expanded && (
        <div
          className="px-3 pb-3 prose-spec text-xs leading-relaxed border-t border-black/5 pt-2"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </div>
  )
}

export default function AnnotationPanel({ annotations, filePath, loading, lastActivity }) {
  const [collapsed, setCollapsed] = useState(false)
  const [agentActive, setAgentActive] = useState(false)

  useEffect(() => {
    if (!lastActivity) return
    setAgentActive(true)
    const timer = setTimeout(() => setAgentActive(false), ACTIVE_WINDOW_MS)
    return () => clearTimeout(timer)
  }, [lastActivity])

  if (!annotations || annotations.length === 0) {
    if (loading) return null
    return (
      <div className="text-xs text-stone-300 text-center py-6 border border-dashed border-stone-200 rounded-xl">
        {agentActive
          ? <div className="flex items-center justify-center gap-2 text-sage-500">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-sage-400 animate-pulse" />
              Agent reviewing…
            </div>
          : <>
              <Bot size={16} className="mx-auto mb-2 opacity-40" />
              No annotations yet
            </>
        }
      </div>
    )
  }

  // Group by section_id
  const bySection = {}
  for (const ann of annotations) {
    const key = ann.section_id || '__doc__'
    if (!bySection[key]) bySection[key] = []
    bySection[key].push(ann)
  }

  const agent = annotations[0]?.agent
  const docAnnotations = bySection['__doc__'] || []
  const sectionKeys = Object.keys(bySection).filter(k => k !== '__doc__')

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Bot size={13} className={agentActive ? 'text-sage-500' : 'text-stone-400'} />
          <span className="text-xs font-medium text-stone-500">Analysis</span>
          {agentActive
            ? <span className="flex items-center gap-1 text-xs text-sage-500">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-sage-400 animate-pulse" />
                live
              </span>
            : agent && <span className="text-xs text-stone-300">· {agent}</span>
          }
        </div>
        <button
          onClick={() => setCollapsed(c => !c)}
          className="text-xs text-stone-300 hover:text-stone-500 transition-colors"
        >
          {collapsed ? 'show' : 'hide'}
        </button>
      </div>

      {!collapsed && (
        <>
          {/* Doc-level annotations */}
          {docAnnotations.length > 0 && (
            <div className="space-y-2">
              {docAnnotations.map(ann => <Annotation key={ann.id} annotation={ann} />)}
            </div>
          )}

          {/* Section-anchored annotations */}
          {sectionKeys.length > 0 && (
            <div className="space-y-3">
              {sectionKeys.map(sectionId => (
                <div key={sectionId}>
                  <p className="text-xs text-stone-400 font-mono mb-1.5 truncate">§ {sectionId}</p>
                  <div className="space-y-1.5">
                    {bySection[sectionId].map(ann => <Annotation key={ann.id} annotation={ann} />)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
