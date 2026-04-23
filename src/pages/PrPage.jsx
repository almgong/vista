import React, { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { GitPullRequest, Loader2, Plus, Pencil, Trash2, ChevronRight, ExternalLink } from 'lucide-react'
import clsx from 'clsx'
import { getCached, setCached } from '../prCache'
import AgentConnectButton from '../components/AgentConnectButton'

const STATUS_LABELS = {
  added: { label: 'Added', className: 'bg-sage-50 text-sage-700 border-sage-200' },
  modified: { label: 'Modified', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  deleted: { label: 'Deleted', className: 'bg-red-50 text-red-600 border-red-200' },
}

export default function PrPage() {
  const { repo: routeRepo, number: routeNumber } = useParams()
  const navigate = useNavigate()

  // Derive initial input value from URL params on mount
  const initialInput = routeRepo && routeNumber
    ? `${routeRepo.replace('__', '/')}#${routeNumber}`
    : ''

  const [urlInput, setUrlInput] = useState(initialInput)
  const [parsed, setParsed] = useState(
    routeRepo && routeNumber
      ? { repo: routeRepo.replace('__', '/'), number: routeNumber }
      : null
  )
  const [prMeta, setPrMeta] = useState(null)
  const [specs, setSpecs] = useState([])
  const [annotationCounts, setAnnotationCounts] = useState({}) // filePath -> count
  const [progress, setProgress] = useState(null) // { current, total, file }
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const esRef = useRef(null)
  const accRef = useRef({ prMeta: null, specs: [] })

  function refreshAnnotationCounts(repo, number) {
    fetch(`/api/annotations/pr?prRepo=${encodeURIComponent(repo)}&prNumber=${number}`)
      .then(r => r.json())
      .then(anns => {
        const counts = {}
        for (const a of anns) counts[a.file_path] = (counts[a.file_path] || 0) + 1
        setAnnotationCounts(counts)
      })
      .catch(() => {})
  }

  function parsePrInput(raw) {
    const s = raw.trim()
    const urlMatch = s.match(/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)/)
    if (urlMatch) return { repo: urlMatch[1], number: urlMatch[2] }
    const hashMatch = s.match(/^([^/]+\/[^/#\s]+)#(\d+)$/)
    if (hashMatch) return { repo: hashMatch[1], number: hashMatch[2] }
    return null
  }

  function loadPr(repo, number) {
    // Close any existing stream
    if (esRef.current) esRef.current.close()

    setLoading(true)
    setError(null)
    setPrMeta(null)
    setSpecs([])
    setProgress(null)
    accRef.current = { prMeta: null, specs: [] }

    const url = `/api/pr/stream?repo=${encodeURIComponent(repo)}&number=${number}`
    const es = new EventSource(url)
    esRef.current = es

    es.addEventListener('meta', e => {
      const { prMeta, files } = JSON.parse(e.data)
      accRef.current.prMeta = prMeta
      setPrMeta(prMeta)
      setProgress({ current: 0, total: files.length, file: null })
    })

    es.addEventListener('progress', e => {
      const { current, total, file } = JSON.parse(e.data)
      setProgress({ current, total, file })
    })

    es.addEventListener('file', e => {
      const { spec } = JSON.parse(e.data)
      accRef.current.specs.push(spec)
      setSpecs(prev => [...prev, spec])
    })

    es.addEventListener('done', () => {
      setLoading(false)
      setProgress(null)
      es.close()
      setCached(repo, number, { ...accRef.current })
      refreshAnnotationCounts(repo, number)
      navigate(`/pr/${repo.replace('/', '__')}/${number}`, { replace: true })
    })

    es.addEventListener('error', e => {
      try {
        const { message } = JSON.parse(e.data)
        setError(message)
      } catch {
        setError('Failed to load PR')
      }
      setLoading(false)
      setProgress(null)
      es.close()
    })

    es.onerror = () => {
      if (loading) {
        setError('Connection lost while loading PR')
        setLoading(false)
        setProgress(null)
        es.close()
      }
    }
  }

  // On mount: restore from cache or fetch
  useEffect(() => {
    if (routeRepo && routeNumber) {
      const repo = routeRepo.replace('__', '/')
      setParsed({ repo, number: routeNumber })
      setUrlInput(`${repo}#${routeNumber}`)

      const cached = getCached(repo, routeNumber)
      if (cached) {
        setPrMeta(cached.prMeta)
        setSpecs(cached.specs)
        refreshAnnotationCounts(repo, routeNumber)
      } else {
        loadPr(repo, routeNumber)
      }
    }
    return () => esRef.current?.close()
  }, [routeRepo, routeNumber])

  function handleSubmit(e) {
    e.preventDefault()
    const result = parsePrInput(urlInput)
    if (!result) return
    setParsed(result)
    loadPr(result.repo, result.number)
  }

  const parseResult = parsePrInput(urlInput)
  const showParsedPreview = urlInput.trim() && parseResult && !loading

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-medium text-stone-800">PR Review</h1>
        {prMeta && parsed && (
          <AgentConnectButton prRepo={parsed.repo} prNumber={parsed.number} />
        )}
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="mb-8">
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <input
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              placeholder="https://github.com/owner/repo/pull/123  or  owner/repo#123"
              className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm bg-white text-stone-700 focus:outline-none focus:border-stone-300 placeholder:text-stone-300"
            />
            {showParsedPreview && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none">
                <span className="text-xs text-stone-400">{parseResult.repo}</span>
                <span className="text-xs text-stone-300">#</span>
                <span className="text-xs font-medium text-stone-600">{parseResult.number}</span>
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || !parseResult}
            className="px-4 py-2 bg-stone-800 text-white text-sm rounded-lg hover:bg-stone-700 transition-colors disabled:opacity-40 flex items-center gap-2 shrink-0"
          >
            {loading && <Loader2 size={14} className="animate-spin" />}
            {loading ? 'Loading…' : 'Load PR'}
          </button>
        </div>

        {/* Progress bar */}
        {loading && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-stone-400">
              {progress ? (
                <>
                  <span className="font-mono truncate max-w-xs">
                    {progress.file
                      ? progress.file.split('/').pop()
                      : prMeta ? 'Fetching file list…' : 'Connecting…'}
                  </span>
                  {progress.total > 0 && (
                    <span>{progress.current} / {progress.total}</span>
                  )}
                </>
              ) : (
                <span>Connecting…</span>
              )}
            </div>
            <div className="h-1 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-sage-400 rounded-full transition-all duration-300"
                style={{
                  width: progress?.total > 0
                    ? `${(progress.current / progress.total) * 100}%`
                    : '0%'
                }}
              />
            </div>
          </div>
        )}
      </form>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
          <p className="font-medium mb-1">Failed to load PR</p>
          <p className="font-mono text-xs">{error}</p>
          <p className="text-xs mt-2 text-red-400">Make sure <code>gh</code> CLI is authenticated and the PR number is correct.</p>
        </div>
      )}

      {prMeta && (
        <>
          {/* PR meta card */}
          <div className="bg-white border border-stone-200 rounded-xl p-5 mb-6">
            <div className="flex items-start gap-3">
              <GitPullRequest size={16} className="text-stone-400 mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2">
                  <p className="font-medium text-stone-800 flex-1">{prMeta.title}</p>
                  {prMeta.url && (
                    <a
                      href={prMeta.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-stone-400 hover:text-mist-600 transition-colors shrink-0 mt-0.5"
                      title="Open on GitHub"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
                <p className="text-sm text-stone-400 mt-0.5">
                  #{prMeta.number} · {prMeta.repo} · by {prMeta.author}
                </p>
              </div>
            </div>
            {prMeta.body && (
              <p className="text-sm text-stone-500 mt-3 leading-relaxed line-clamp-3">{prMeta.body}</p>
            )}
            <div className="flex gap-4 mt-3 text-xs text-stone-400">
              <span>{prMeta.baseRef} ← {prMeta.headRef}</span>
            </div>
          </div>

          {/* Spec file list — streams in as files are fetched */}
          {specs.length === 0 && !loading ? (
            <div className="text-center py-16 text-stone-400">
              <GitPullRequest size={24} className="mx-auto mb-3 opacity-40" />
              <p className="text-sm">No markdown files changed in this PR</p>
            </div>
          ) : (
            <div className="space-y-2">
              {specs.length > 0 && (
                <p className="text-sm text-stone-400 mb-4">
                  {specs.length}{loading ? '…' : ''} file{specs.length !== 1 ? 's' : ''} changed
                </p>
              )}
              {specs.map((spec, idx) => {
                const st = STATUS_LABELS[spec.status] || STATUS_LABELS.modified
                return (
                  <Link
                    key={spec.id}
                    to={`/pr/${(parsed?.repo || '').replace('/', '__')}/${parsed?.number}/spec/${idx}`}
                    className="flex items-center gap-4 px-5 py-3.5 bg-white border border-stone-200 rounded-xl hover:border-stone-300 hover:shadow-sm transition-all group"
                  >
                    <ChangeIcon status={spec.status} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-700 group-hover:text-stone-900 truncate">
                        {spec.name}
                      </p>
                      <p className="text-xs text-stone-400 font-mono truncate mt-0.5">{spec.filePath}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {spec.additions > 0 && (
                        <span className="text-xs text-sage-600">+{spec.additions}</span>
                      )}
                      {spec.deletions > 0 && (
                        <span className="text-xs text-red-500">-{spec.deletions}</span>
                      )}
                      {annotationCounts[spec.filePath] > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded border font-medium bg-sage-50 text-sage-700 border-sage-200">
                          {annotationCounts[spec.filePath]} notes
                        </span>
                      )}
                      <span className={clsx('text-xs px-2 py-0.5 rounded border font-medium', st.className)}>
                        {st.label}
                      </span>
                      <ChevronRight size={12} className="text-stone-300 group-hover:text-stone-400" />
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function ChangeIcon({ status }) {
  if (status === 'added') return <Plus size={14} className="text-sage-500 shrink-0" />
  if (status === 'deleted') return <Trash2 size={14} className="text-red-400 shrink-0" />
  return <Pencil size={14} className="text-amber-500 shrink-0" />
}
