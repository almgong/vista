import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Loader2, RotateCcw } from 'lucide-react'
import StatusBadge from '../components/StatusBadge'
import clsx from 'clsx'
import { getCachedSpecs, setCachedSpecs, invalidateCachedSpecs } from '../specsCache'

const CATEGORY_LABELS = {
  packs: 'Packs',
  javascript: 'JavaScript',
  gems: 'Gems',
  root: 'Top-level',
  other: 'Other',
}

export default function BrowsePage() {
  const cached = getCachedSpecs()
  const [data, setData] = useState(cached)
  const [loading, setLoading] = useState(!cached)
  const [error, setError] = useState(null)
  const [openCategories, setOpenCategories] = useState(() => {
    if (!cached) return {}
    const firstCat = Object.keys(cached.grouped)[0]
    return firstCat ? { [firstCat]: true } : {}
  })
  const [filterStatus, setFilterStatus] = useState('')

  useEffect(() => {
    if (cached) return
    fetch('/api/specs')
      .then(r => r.json())
      .then(d => {
        setCachedSpecs(d)
        setData(d)
        const firstCat = Object.keys(d.grouped)[0]
        if (firstCat) setOpenCategories({ [firstCat]: true })
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  function refresh() {
    invalidateCachedSpecs()
    setData(null)
    setLoading(true)
    setError(null)
    fetch('/api/specs')
      .then(r => r.json())
      .then(d => {
        setCachedSpecs(d)
        setData(d)
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }

  if (loading) return <Spinner />
  if (error) return <ErrorMsg msg={error} />

  const statuses = [...new Set(data.flat.map(s => s.status).filter(Boolean))]

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-medium text-stone-800">Browse</h1>
          <p className="text-stone-400 text-sm mt-0.5">{data.total} specifications</p>
        </div>
        <div className="flex items-center gap-2">
        <button
          onClick={refresh}
          className="p-1.5 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-lg transition-colors"
          title="Refresh file scan"
        >
          <RotateCcw size={14} />
        </button>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="text-sm border border-stone-200 rounded-lg px-3 py-1.5 bg-white text-stone-600 focus:outline-none focus:border-stone-300"
        >
          <option value="">All statuses</option>
          {statuses.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        </div>
      </div>

      <div className="space-y-2">
        {Object.entries(data.grouped).map(([cat, specs]) => {
          const filtered = filterStatus ? specs.filter(s => s.status === filterStatus) : specs
          if (filtered.length === 0) return null
          const isOpen = openCategories[cat]

          return (
            <div key={cat} className="border border-stone-200 rounded-xl overflow-hidden bg-white">
              <button
                onClick={() => setOpenCategories(prev => ({ ...prev, [cat]: !prev[cat] }))}
                className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-stone-50 transition-colors"
              >
                <span className="font-medium text-stone-700 text-sm">
                  {CATEGORY_LABELS[cat] || cat}
                  <span className="ml-2 text-stone-400 font-normal">{filtered.length}</span>
                </span>
                <ChevronRight size={14} className={clsx('text-stone-400 transition-transform', isOpen && 'rotate-90')} />
              </button>

              {isOpen && (
                <div className="border-t border-stone-100 divide-y divide-stone-100">
                  {filtered.map(spec => (
                    <Link
                      key={spec.id}
                      to={`/spec/${encodeURIComponent(spec.id)}`}
                      className="flex items-center gap-4 px-5 py-3 hover:bg-stone-50 transition-colors group"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-stone-700 group-hover:text-stone-900 font-medium truncate">
                          {spec.name}
                        </p>
                        {spec.description && (
                          <p className="text-xs text-stone-400 truncate mt-0.5">{spec.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {spec.owner && (
                          <span className="text-xs text-stone-400 hidden sm:block">{spec.owner}</span>
                        )}
                        <StatusBadge status={spec.status} />
                        <ChevronRight size={12} className="text-stone-300 group-hover:text-stone-400" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Spinner() {
  return (
    <div className="flex items-center justify-center pt-24 text-stone-400">
      <Loader2 size={20} className="animate-spin mr-2" />
      <span className="text-sm">Loading specs…</span>
    </div>
  )
}

function ErrorMsg({ msg }) {
  return (
    <div className="max-w-lg mx-auto pt-16 text-center">
      <p className="text-stone-400 text-sm">Could not load specs</p>
      <p className="text-stone-300 text-xs mt-1 font-mono">{msg}</p>
    </div>
  )
}
