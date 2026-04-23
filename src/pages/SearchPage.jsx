import React, { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Search, ChevronRight, Loader2 } from 'lucide-react'
import StatusBadge from '../components/StatusBadge'

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!query.trim()) { setResults(null); return }
    const timer = setTimeout(() => {
      setLoading(true)
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then(r => r.json())
        .then(d => { setResults(d); setLoading(false) })
        .catch(() => setLoading(false))
    }, 250)
    return () => clearTimeout(timer)
  }, [query])

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center border border-stone-200 rounded-xl bg-white focus-within:border-stone-300 mb-8">
        <Search size={16} className="ml-4 shrink-0 text-stone-400" />
        <input
          ref={inputRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search specs…"
          className="flex-1 px-3 py-3 bg-transparent text-stone-700 text-sm focus:outline-none placeholder:text-stone-300"
        />
        <div className="w-8 flex items-center justify-center shrink-0">
          {loading && <Loader2 size={14} className="text-stone-400 animate-spin" />}
        </div>
      </div>

      {results === null && !query && (
        <p className="text-center text-stone-300 text-sm pt-8">Type to search across all spec content and frontmatter</p>
      )}

      {results?.length === 0 && (
        <p className="text-center text-stone-300 text-sm pt-8">No results for "{query}"</p>
      )}

      {results && results.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-stone-400 mb-4">{results.length} result{results.length !== 1 ? 's' : ''}</p>
          {results.map(spec => (
            <Link
              key={spec.id}
              to={`/spec/${encodeURIComponent(spec.id)}`}
              className="block p-4 bg-white border border-stone-200 rounded-xl hover:border-stone-300 hover:shadow-sm transition-all group"
            >
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-medium text-stone-700 group-hover:text-stone-900">{spec.name}</p>
                    <StatusBadge status={spec.status} />
                  </div>
                  <p className="text-xs text-stone-400 font-mono mb-2">{spec.relativePath}</p>
                  {spec.excerpt && (
                    <p className="text-xs text-stone-500 leading-relaxed line-clamp-2 font-mono bg-stone-50 px-2 py-1.5 rounded">
                      {highlightQuery(spec.excerpt, query)}
                    </p>
                  )}
                </div>
                <ChevronRight size={12} className="text-stone-300 group-hover:text-stone-400 shrink-0 mt-1" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function highlightQuery(text, query) {
  if (!query) return text
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-amber-100 text-amber-800 rounded px-0.5">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  )
}
