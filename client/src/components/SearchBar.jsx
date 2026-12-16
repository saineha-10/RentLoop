import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { Search, TrendingUp } from 'lucide-react'
import { itemApi } from '../api/endpoints.js'
import { formatPaise } from '../utils/date.js'

// Professional e-commerce search field with cancellable suggestions.
// Close contract: Escape, blur, outside click, select, submit, and ANY route
// change. In-flight requests are aborted via AbortController and guarded by a
// sequence number, so a slow earlier query can never overwrite fresher
// suggestions. No reopen-on-focus.
export default function SearchBar() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const boxRef = useRef(null)
  const timer = useRef(null)
  const abortRef = useRef(null)
  const seqRef = useRef(0)

  function cancelPending() {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    seqRef.current += 1
    setLoading(false)
  }

  function closeAndClear() {
    cancelPending()
    setOpen(false)
    setSuggestions([])
    setQ('')
  }

  // Route change: abort in-flight, clear stale state. (Skip first render.)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    closeAndClear()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search])

  // Outside click + Escape. Cleanup aborts any pending request.
  useEffect(() => {
    function onDoc(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        cancelPending()
        setOpen(false)
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        cancelPending()
        setOpen(false)
        setSuggestions([])
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
      cancelPending()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onChange(value) {
    setQ(value)
    cancelPending()
    const query = value.trim()
    if (query.length < 2) {
      setSuggestions([])
      setOpen(false)
      return
    }
    setOpen(true)
    setLoading(true)
    const mySeq = seqRef.current
    timer.current = setTimeout(async () => {
      const controller = new AbortController()
      abortRef.current = controller
      try {
        const res = await itemApi.list(
          { q: query, limit: 6, page: 1 },
          { signal: controller.signal },
        )
        if (mySeq !== seqRef.current) return // superseded or cancelled
        const data = res.data.data
        setSuggestions(Array.isArray(data) ? data : data?.items || [])
      } catch (err) {
        if (axios.isCancel(err) || err?.code === 'ERR_CANCELED') return
        if (mySeq !== seqRef.current) return
        setSuggestions([])
      } finally {
        if (mySeq === seqRef.current) setLoading(false)
      }
    }, 280)
  }

  function onBlur(e) {
    // Keep the dropdown when focus moves to a suggestion button.
    if (e.currentTarget.contains(e.relatedTarget)) return
    cancelPending()
    setOpen(false)
  }

  function submit(e) {
    e.preventDefault()
    const query = q.trim()
    closeAndClear()
    navigate(query ? `/items?q=${encodeURIComponent(query)}` : '/items')
  }

  function pick(item) {
    closeAndClear()
    navigate(`/items/${item._id}`)
  }

  return (
    <div ref={boxRef} className="relative w-full" onBlur={onBlur}>
      <form
        onSubmit={submit}
        role="search"
        className="flex items-center gap-2 rounded-xl border border-border-soft bg-white px-3 py-1 shadow-soft transition focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100"
      >
        <Search className="h-4.5 w-4.5 shrink-0 text-sage-600" aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              cancelPending()
              setOpen(false)
              setSuggestions([])
            }
          }}
          placeholder="Search drills, cameras, bikes, furniture…"
          aria-label="Search rental items"
          aria-expanded={open}
          className="w-full min-w-0 bg-transparent py-2 text-sm text-forest placeholder:text-muted focus:outline-none"
        />
        <button
          type="submit"
          className="shrink-0 rounded-lg bg-sage-600 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-sage-700"
        >
          Search
        </button>
      </form>

      {open && q.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-card border border-border-soft bg-white shadow-lift">
          {loading && <p className="px-4 py-3 text-sm text-muted">Searching…</p>}
          {!loading && suggestions.length === 0 && (
            <p className="px-4 py-3 text-sm text-muted">No matches — press Search to browse all results.</p>
          )}
          {!loading &&
            suggestions.map((item) => (
              <button
                key={item._id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-cream"
              >
                {item.images?.[0] ? (
                  <img src={item.images[0]} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sage-50 text-sage-600">
                    <TrendingUp className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-forest">{item.title}</span>
                  <span className="block truncate text-xs text-muted">
                    {item.location} · {formatPaise(item.pricePerDayPaise)}/day
                  </span>
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
