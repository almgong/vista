import React, { useState } from 'react'
import StatusBadge from './StatusBadge'
import { ChevronDown, ChevronRight } from 'lucide-react'

function MetaRow({ label, value }) {
  if (!value) return null
  return (
    <div className="flex gap-3 text-sm">
      <span className="text-stone-400 w-24 shrink-0 pt-0.5">{label}</span>
      <span className="text-stone-700 break-all">{value}</span>
    </div>
  )
}

export default function FrontmatterPanel({ frontmatter }) {
  const [expanded, setExpanded] = useState(false)
  if (!frontmatter) return null

  const fm = frontmatter
  const keywords = fm.keywords || []
  const tags = fm.tags || []

  return (
    <div className="bg-white border border-stone-200 rounded-xl p-5 mb-8 space-y-3">
      {/* Top row */}
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={fm.status} />
        {fm.spec_type && (
          <span className="text-xs text-stone-400 bg-stone-100 px-2 py-0.5 rounded">
            {fm.spec_type}
          </span>
        )}
        {fm.owner && (
          <span className="text-xs text-mist-600 bg-mist-50 border border-mist-100 px-2 py-0.5 rounded">
            {fm.owner}
          </span>
        )}
        {tags.map(t => (
          <span key={t} className="text-xs text-stone-400 bg-stone-50 border border-stone-200 px-2 py-0.5 rounded">
            {t}
          </span>
        ))}
      </div>

      {/* Core fields */}
      <div className="space-y-1.5 pt-1">
        <MetaRow label="Description" value={fm.description} />
        <MetaRow label="Pack" value={fm.pack_name || fm.pack_path} />
        <MetaRow label="ID" value={fm.semantic_spec_id || fm.integration_spec_id} />
        <MetaRow label="Model" value={fm.model} />
        <MetaRow label="Created" value={fm.created} />
        <MetaRow label="Updated" value={fm.updated} />
      </div>

      {/* Keywords — collapsed by default */}
      {keywords.length > 0 && (
        <div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-xs text-stone-400 hover:text-stone-600 transition-colors"
          >
            {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            {keywords.length} keywords
          </button>
          {expanded && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {keywords.map(k => (
                <span key={k} className="text-xs text-stone-400 bg-stone-50 border border-stone-200 px-1.5 py-0.5 rounded font-mono">
                  {k}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Structured lists — jobs, api_resources */}
      {fm.jobs?.length > 0 && (
        <StructuredList label="Jobs" items={fm.jobs.map(j => j.semantic_name || j.path)} />
      )}
      {fm.api_resources?.length > 0 && (
        <StructuredList label="API Resources" items={fm.api_resources.map(r => r.resource_name || r.path)} />
      )}
    </div>
  )
}

function StructuredList({ label, items }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-xs text-stone-400 hover:text-stone-600 transition-colors"
      >
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        {items.length} {label}
      </button>
      {open && (
        <ul className="mt-2 space-y-0.5 pl-3">
          {items.map((item, i) => (
            <li key={i} className="text-xs text-stone-500">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
