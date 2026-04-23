import { useState, useEffect, useRef } from 'react'

const POLL_INTERVAL = 2000

export function useAnnotations(filePath, prRepo, prNumber) {
  const [annotations, setAnnotations] = useState([])
  const [ready, setReady] = useState(false)
  const [lastActivity, setLastActivity] = useState(null)
  const [agentActive, setAgentActive] = useState(false)
  const [agentName, setAgentName] = useState(null)
  const esRef = useRef(null)
  const seenIds = useRef(new Set())

  function mergeAnnotations(incoming) {
    const novel = incoming.filter(a => !seenIds.current.has(a.id))
    if (novel.length === 0) return
    novel.forEach(a => seenIds.current.add(a.id))
    setAnnotations(prev => [...prev, ...novel])
    setLastActivity(Date.now())
  }

  useEffect(() => {
    if (!filePath) return

    setAnnotations([])
    setReady(false)
    setLastActivity(null)
    setAgentActive(false)
    setAgentName(null)
    seenIds.current = new Set()

    const params = new URLSearchParams({ file: filePath })
    if (prRepo) params.set('prRepo', prRepo)
    if (prNumber) params.set('prNumber', prNumber)

    // SSE stream — catches annotations posted via HTTP API
    const es = new EventSource(`/api/annotations/stream?${params}`)
    esRef.current = es

    es.addEventListener('annotation', e => {
      mergeAnnotations([JSON.parse(e.data)])
    })

    es.addEventListener('ready', () => {
      setReady(true)
    })

    es.onerror = () => es.close()

    // Polling — catches MCP-posted annotations + agent status
    const poll = setInterval(() => {
      fetch(`/api/annotations?${params}`)
        .then(r => r.json())
        .then(mergeAnnotations)
        .catch(() => {})

      fetch(`/api/agent-status?file=${encodeURIComponent(filePath)}`)
        .then(r => r.json())
        .then(s => {
          setAgentActive(!!s.active)
          setAgentName(s.agent || null)
        })
        .catch(() => {})
    }, POLL_INTERVAL)

    return () => {
      es.close()
      clearInterval(poll)
    }
  }, [filePath, prRepo, prNumber])

  function clearLocal() {
    setAnnotations([])
    setLastActivity(null)
    // seenIds intentionally kept — prevents the poll from re-adding deleted annotations
  }

  return { annotations, ready, lastActivity, agentActive, agentName, clearLocal }
}
