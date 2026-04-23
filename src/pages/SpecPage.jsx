import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import FrontmatterPanel from '../components/FrontmatterPanel'
import SpecRenderer from '../components/SpecRenderer'
import AgentStatus from '../components/AgentStatus'
import { useAnnotations } from '../hooks/useAnnotations'
import { getCachedSpec, setCachedSpec } from '../specsCache'
import AgentConnectButton from '../components/AgentConnectButton'

export default function SpecPage() {
  const { id } = useParams()
  const cached = getCachedSpec(id)
  const [spec, setSpec] = useState(cached)
  const [loading, setLoading] = useState(!cached)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (cached) return
    fetch(`/api/specs/${encodeURIComponent(id)}`)
      .then(r => r.json())
      .then(d => { setCachedSpec(id, d); setSpec(d); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [id])

  const { annotations, agentActive, agentName, clearLocal } = useAnnotations(spec?.relativePath, null, null)

  if (loading) return (
    <div className="flex items-center justify-center pt-24 text-stone-400">
      <Loader2 size={20} className="animate-spin mr-2" />
      <span className="text-sm">Loading…</span>
    </div>
  )

  if (error || !spec) return (
    <div className="max-w-lg pt-16">
      <Link to="/browse" className="flex items-center gap-1 text-sm text-stone-400 hover:text-stone-600 mb-6">
        <ArrowLeft size={14} /> Browse
      </Link>
      <p className="text-stone-400 text-sm">Spec not found</p>
    </div>
  )

  return (
    <div className="max-w-5xl mx-auto">
      <Link to="/browse" className="flex items-center gap-1 text-sm text-stone-400 hover:text-stone-600 mb-6 w-fit">
        <ArrowLeft size={14} /> Browse
      </Link>

      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-medium text-stone-800">{spec.name}</h1>
        <div className="flex items-center gap-2 shrink-0">
          <AgentStatus active={agentActive} agentName={agentName} filePath={spec.relativePath} annotations={annotations} onClear={clearLocal} />
          <AgentConnectButton filePath={spec.relativePath} />
        </div>
      </div>
      <p className="text-stone-400 text-sm font-mono mb-6">{spec.relativePath}</p>
      <FrontmatterPanel frontmatter={spec.frontmatter} />
      <SpecRenderer content={spec.content} showToc={true} annotations={annotations} />
    </div>
  )
}
