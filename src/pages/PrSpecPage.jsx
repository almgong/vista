import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Loader2, ChevronRight } from 'lucide-react'
import FrontmatterPanel from '../components/FrontmatterPanel'
import SpecRenderer from '../components/SpecRenderer'
import clsx from 'clsx'
import { getCached, setCached } from '../prCache'
import { useAnnotations } from '../hooks/useAnnotations'
import AgentConnectButton from '../components/AgentConnectButton'
import AgentStatus from '../components/AgentStatus'

export default function PrSpecPage() {
  const { repo, number, idx } = useParams()
  const decodedRepo = repo?.replace('__', '/')

  const cached = getCached(decodedRepo, number)
  const [data, setData] = useState(cached)
  const [loading, setLoading] = useState(!cached)
  const [error, setError] = useState(null)
  const [view, setView] = useState('after')

  useEffect(() => {
    if (cached) return // already have it
    fetch(`/api/pr?repo=${encodeURIComponent(decodedRepo)}&number=${number}`)
      .then(r => r.json())
      .then(d => {
        setCached(decodedRepo, number, d)
        setData(d)
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [repo, number])

  const spec = data?.specs?.[parseInt(idx)] ?? null
  const { annotations, agentActive, agentName, clearLocal } = useAnnotations(spec?.filePath ?? null, decodedRepo, parseInt(number))

  if (loading) return (
    <div className="flex items-center justify-center pt-24 text-stone-400">
      <Loader2 size={20} className="animate-spin mr-2" />
      <span className="text-sm">Loading…</span>
    </div>
  )

  if (error || !data) return <p className="text-stone-400 text-sm pt-16">Failed to load PR data</p>
  if (!spec) return <p className="text-stone-400 text-sm pt-16">Spec not found</p>

  const hasAfter = !!spec.after
  const hasBefore = !!spec.before
  const canDiff = hasAfter && hasBefore

  const current = view === 'before' ? spec.before : spec.after
  const otherSpecs = data.specs.filter((_, i) => i !== parseInt(idx))

  return (
    <div className="max-w-5xl mx-auto">
      <Link
        to={`/pr/${repo}/${number}`}
        className="flex items-center gap-1 text-sm text-stone-400 hover:text-stone-600 mb-6 w-fit"
      >
        <ArrowLeft size={14} /> Back to PR
      </Link>

      <div>
        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h1 className="text-xl font-medium text-stone-800">{spec.name}</h1>
              <p className="text-xs text-stone-400 font-mono mt-1">{spec.filePath}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <AgentStatus active={agentActive} agentName={agentName} filePath={spec.filePath} annotations={annotations} onClear={clearLocal} />
              <AgentConnectButton filePath={spec.filePath} prRepo={decodedRepo} prNumber={number} />
              {/* View toggle */}
              <div className="flex items-center bg-stone-100 rounded-lg p-0.5 text-xs">
              {hasBefore && (
                <TabBtn active={view === 'before'} onClick={() => setView('before')}>Before</TabBtn>
              )}
              {hasAfter && (
                <TabBtn active={view === 'after'} onClick={() => setView('after')}>After</TabBtn>
              )}
              {canDiff && (
                <TabBtn active={view === 'diff'} onClick={() => setView('diff')}>Diff</TabBtn>
              )}
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="flex gap-3 mb-6 text-xs">
            {spec.additions > 0 && (
              <span className="text-sage-600 bg-sage-50 border border-sage-100 px-2 py-0.5 rounded">
                +{spec.additions} additions
              </span>
            )}
            {spec.deletions > 0 && (
              <span className="text-red-500 bg-red-50 border border-red-100 px-2 py-0.5 rounded">
                -{spec.deletions} deletions
              </span>
            )}
            <span className="text-stone-400 capitalize bg-stone-100 px-2 py-0.5 rounded">{spec.status}</span>
          </div>

          {view === 'diff' ? (
            <DiffView before={spec.before} after={spec.after} />
          ) : current ? (
            <>
              <FrontmatterPanel frontmatter={current.frontmatter} />
              <SpecRenderer content={current.content} showToc={true} annotations={annotations} />
            </>
          ) : (
            <div className="text-stone-400 text-sm py-8 text-center">
              No content available for this view
            </div>
          )}
        </div>
      </div>

      {/* Other specs in PR nav */}
      {otherSpecs.length > 0 && (
        <div className="mt-12 pt-8 border-t border-stone-200">
          <p className="text-xs text-stone-400 font-medium uppercase tracking-wider mb-3">Other specs in this PR</p>
          <div className="space-y-1">
            {otherSpecs.map((s, i) => {
              const realIdx = data.specs.indexOf(s)
              return (
                <Link
                  key={s.id}
                  to={`/pr/${repo}/${number}/spec/${realIdx}`}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-stone-100 text-sm text-stone-500 hover:text-stone-700 transition-colors"
                >
                  <ChevronRight size={12} className="text-stone-300" />
                  {s.name}
                  <span className="text-xs text-stone-300 ml-auto capitalize">{s.status}</span>
                </Link>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function TabBtn({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'px-3 py-1.5 rounded-md transition-colors',
        active ? 'bg-white text-stone-800 shadow-sm font-medium' : 'text-stone-500 hover:text-stone-700'
      )}
    >
      {children}
    </button>
  )
}

function DiffView({ before, after }) {
  const beforeLines = (before?.content || '').split('\n')
  const afterLines = (after?.content || '').split('\n')

  // Simple LCS-based diff (sufficient for prose)
  const diff = computeDiff(beforeLines, afterLines)

  return (
    <div className="font-mono text-xs bg-stone-50 border border-stone-200 rounded-xl overflow-auto max-h-[70vh]">
      <div className="p-4 space-y-0.5">
        {diff.map((line, i) => (
          <div
            key={i}
            className={clsx(
              'px-2 py-0.5 rounded whitespace-pre-wrap break-all',
              line.type === 'add' && 'bg-sage-50 text-sage-800',
              line.type === 'remove' && 'bg-red-50 text-red-700 line-through opacity-70',
              line.type === 'equal' && 'text-stone-500',
            )}
          >
            <span className={clsx(
              'select-none mr-2 w-4 inline-block',
              line.type === 'add' && 'text-sage-400',
              line.type === 'remove' && 'text-red-300',
              line.type === 'equal' && 'text-stone-300',
            )}>
              {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
            </span>
            {line.text}
          </div>
        ))}
      </div>
    </div>
  )
}

function computeDiff(before, after) {
  // Simple patience-style diff — good enough for spec prose
  const result = []
  let i = 0, j = 0

  while (i < before.length || j < after.length) {
    if (i >= before.length) {
      result.push({ type: 'add', text: after[j++] })
    } else if (j >= after.length) {
      result.push({ type: 'remove', text: before[i++] })
    } else if (before[i] === after[j]) {
      result.push({ type: 'equal', text: before[i] })
      i++; j++
    } else {
      // Look ahead up to 4 lines for a match
      let foundAhead = false
      for (let lookahead = 1; lookahead <= 4; lookahead++) {
        if (j + lookahead < after.length && before[i] === after[j + lookahead]) {
          for (let k = 0; k < lookahead; k++) result.push({ type: 'add', text: after[j + k] })
          j += lookahead
          foundAhead = true
          break
        }
        if (i + lookahead < before.length && before[i + lookahead] === after[j]) {
          for (let k = 0; k < lookahead; k++) result.push({ type: 'remove', text: before[i + k] })
          i += lookahead
          foundAhead = true
          break
        }
      }
      if (!foundAhead) {
        result.push({ type: 'remove', text: before[i++] })
        result.push({ type: 'add', text: after[j++] })
      }
    }
  }
  return result
}
