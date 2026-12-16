import { useState } from 'react'
import { LocateFixed, MapPin, Search, X } from 'lucide-react'
import { locationApi } from '../api/endpoints.js'
import { Spinner } from './Skeleton.jsx'

const inputCls =
  'w-full rounded-lg border border-border-soft bg-white px-3 py-2 text-sm text-forest transition focus:border-sage-600 focus:ring-2 focus:ring-sage-100 focus:outline-none'

function isValidCoord(lat, lng) {
  if (lat === '' || lng === '' || lat == null || lng == null) return false
  const a = Number(lat)
  const b = Number(lng)
  return Number.isFinite(a) && Number.isFinite(b) && a >= -90 && a <= 90 && b >= -180 && b <= 180
}

export default function LocationPicker({
  value,
  onChange,
  showManualCoords = false,
  placeholder = 'Search village, city, area or PIN code…',
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)
  const [editing, setEditing] = useState(!value || !isValidCoord(value.lat, value.lng))
  const [error, setError] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const [manualLat, setManualLat] = useState(value?.lat ?? '')
  const [manualLng, setManualLng] = useState(value?.lng ?? '')

  const hasSelected = value && isValidCoord(value.lat, value.lng)

  async function runSearch() {
    const q = query.trim()
    setError('')
    if (q.length < 2) {
      setError('Enter at least 2 characters (village, city, area or PIN code).')
      return
    }
    setSearching(true)
    try {
      const res = await locationApi.search(q)
      const list = res.data?.data?.results || []
      setResults(list)
      if (list.length === 0) {
        setError('No matching places found. Try a nearby city, area or PIN code.')
      }
    } catch (err) {
      setError(err.message || 'Location lookup failed. Try entering coordinates manually.')
      setResults([])
    } finally {
      setSearching(false)
    }
  }

  function pickResult(place) {
    setError('')
    setResults([])
    setEditing(false)
    onChange?.({
      label: place.label || place.displayName,
      lat: place.lat,
      lng: place.lng,
    })
  }

  function useGps() {
    setError('')
    if (!navigator.geolocation) {
      setError('GPS is unavailable in this browser. Search by village, city, area or PIN code below.')
      setEditing(true)
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        let label = `GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`
        try {
          const res = await locationApi.reverse(lat, lng)
          const place = res.data?.data?.place
          if (place?.label) label = place.label
        } catch {
          // Graceful fallback to coordinate label
        }
        setLocating(false)
        setResults([])
        setEditing(false)
        onChange?.({ label, lat, lng })
      },
      (geoErr) => {
        setLocating(false)
        setEditing(true)
        if (geoErr?.code === 1) {
          setError('Location permission denied. Search manually by village, city, area or PIN code.')
        } else if (geoErr?.code === 3) {
          setError('Location request timed out. Search manually by village, city, area or PIN code.')
        } else {
          setError('Could not determine GPS position. Search manually below.')
        }
      },
      { timeout: 8000 },
    )
  }

  function applyManualCoords() {
    setError('')
    if (!isValidCoord(manualLat, manualLng)) {
      setError('Latitude must be between -90 and 90, and longitude between -180 and 180.')
      return
    }
    const lat = Number(Number(manualLat).toFixed(6))
    const lng = Number(Number(manualLng).toFixed(6))
    setEditing(false)
    setManualOpen(false)
    onChange?.({
      label: value?.label || `Custom (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
      lat,
      lng,
    })
  }

  function clearSelection() {
    setError('')
    setResults([])
    setQuery('')
    setManualLat('')
    setManualLng('')
    setEditing(true)
    onChange?.(null)
  }

  return (
    <div className="space-y-2.5">
      {hasSelected && !editing ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sage-600/30 bg-sage-50 px-3 py-2.5 text-sm">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-sage-700" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-forest">{value.label}</p>
              <p className="text-[11px] text-muted">
                {Number(value.lat).toFixed(4)}, {Number(value.lng).toFixed(4)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-full border border-border-soft bg-white px-3 py-1 text-xs font-semibold text-forest transition hover:border-sage-600/40 hover:text-sage-700"
            >
              Change
            </button>
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Clear selected location"
              className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-2.5 py-1 text-xs font-semibold text-muted transition hover:text-red-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-border-soft bg-white px-3 focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100">
              <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    runSearch()
                  }
                }}
                placeholder={placeholder}
                aria-label="Search location by village, city, area or PIN code"
                className="w-full min-w-0 bg-transparent py-2 text-sm text-forest placeholder:text-muted focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={runSearch}
                disabled={searching || locating}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-sage-600 px-4 py-2 text-xs font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60 sm:flex-none"
              >
                {searching && <Spinner className="h-3.5 w-3.5 border-white/40 border-t-white" />}
                {searching ? 'Finding…' : 'Find'}
              </button>
              <button
                type="button"
                onClick={useGps}
                disabled={locating || searching}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border-soft bg-white px-3.5 py-2 text-xs font-semibold text-forest transition hover:border-sage-600/40 hover:text-sage-700 disabled:opacity-60 sm:flex-none"
              >
                {locating ? (
                  <Spinner className="h-3.5 w-3.5" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5 text-sage-600" aria-hidden="true" />
                )}
                {locating ? 'Locating…' : 'Use GPS'}
              </button>
            </div>
          </div>

          {results.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-border-soft bg-white shadow-soft">
              <ul className="divide-y divide-border-soft" role="listbox" aria-label="Matching locations">
                {results.map((r, i) => (
                  <li key={`${r.lat}-${r.lng}-${i}`}>
                    <button
                      type="button"
                      onClick={() => pickResult(r)}
                      className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition hover:bg-cream"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sage-600" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-forest">{r.label}</span>
                        <span className="block truncate text-xs text-muted">{r.displayName}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="border-t border-border-soft bg-cream px-3 py-1.5 text-[11px] text-muted">
                Location search powered by OpenStreetMap Nominatim (© OpenStreetMap contributors).
              </p>
            </div>
          )}

          {showManualCoords && (
            <div>
              <button
                type="button"
                onClick={() => setManualOpen((v) => !v)}
                className="text-xs font-semibold text-sage-700 hover:underline"
              >
                {manualOpen ? 'Hide manual coordinates' : 'Enter coordinates manually'}
              </button>
              {manualOpen && (
                <div className="mt-2 grid gap-2 rounded-lg border border-border-soft bg-cream p-3 sm:grid-cols-3">
                  <input
                    type="number"
                    step="any"
                    placeholder="Latitude (-90 to 90)"
                    value={manualLat}
                    onChange={(e) => setManualLat(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Longitude (-180 to 180)"
                    value={manualLng}
                    onChange={(e) => setManualLng(e.target.value)}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={applyManualCoords}
                    className="rounded-full bg-sage-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-sage-700"
                  >
                    Set coordinates
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
