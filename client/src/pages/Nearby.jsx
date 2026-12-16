import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, MapPin, SearchX } from 'lucide-react'
import { itemApi } from '../api/endpoints.js'
import ItemCard from '../components/ItemCard.jsx'
import LocationPicker from '../components/LocationPicker.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { SkeletonGrid } from '../components/Skeleton.jsx'

const RADII = [5, 10, 25, 50]
const CATEGORIES = [
  '',
  'Tools',
  'Electronics',
  'Bikes',
  'Vehicles',
  'Gadgets',
  'Appliances',
  'Fitness',
  'Outdoor',
  'Fashion',
  'Events',
]

const inputCls =
  'w-full rounded-lg border border-border-soft bg-white px-3 py-2 text-sm text-forest transition focus:border-sage-600 focus:outline-none'

export default function Nearby() {
  const [selectedLocation, setSelectedLocation] = useState(null)
  const [radiusKm, setRadiusKm] = useState(10)
  const [category, setCategory] = useState('')
  const [availableFrom, setAvailableFrom] = useState('')
  const [availableTo, setAvailableTo] = useState('')
  const [page, setPage] = useState(1)

  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!selectedLocation) {
      setItems([])
      setPagination(null)
      return
    }
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const params = {
          lat: selectedLocation.lat,
          lng: selectedLocation.lng,
          radiusKm,
          page,
          limit: 12,
        }
        if (category) params.category = category
        if (availableFrom) params.availableFrom = new Date(availableFrom).toISOString()
        if (availableTo) params.availableTo = new Date(availableTo).toISOString()
        const res = await itemApi.nearby(params)
        if (cancelled) return
        const data = res.data.data
        setItems(Array.isArray(data) ? data : data?.items || [])
        setPagination(data?.pagination || null)
      } catch (err) {
        if (cancelled) return
        setError(err.message || 'Nearby search failed')
        setItems([])
        setPagination(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [selectedLocation, radiusKm, category, availableFrom, availableTo, page])

  function handleLocationChange(loc) {
    setPage(1)
    setSelectedLocation(loc)
  }

  function clearFilters() {
    setCategory('')
    setAvailableFrom('')
    setAvailableTo('')
    setRadiusKm(10)
    setPage(1)
  }

  const totalPages = pagination?.totalPages || 1
  const totalCount = pagination?.total ?? items.length
  const hasSecondaryFilters = Boolean(category || availableFrom || availableTo || radiusKm !== 10)

  return (
    <div className="animate-fade-up mx-auto max-w-7xl space-y-5 px-4 py-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-forest">Nearby rentals</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Use your GPS or search any village, city, area, or PIN code. Results are sorted by distance, and private meetup addresses stay hidden until a booking is confirmed.
        </p>
      </div>

      <div className="space-y-4 rounded-card border border-border-soft bg-white p-4 shadow-soft sm:p-5">
        <LocationPicker
          value={selectedLocation}
          onChange={handleLocationChange}
          showManualCoords
          placeholder="Enter village, city, area or PIN code…"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Search radius">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">Within</span>
            {RADII.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRadiusKm(r)
                  setPage(1)
                }}
                aria-pressed={radiusKm === r}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  radiusKm === r
                    ? 'bg-sage-600 text-white shadow-soft'
                    : 'border border-border-soft bg-white text-forest hover:border-sage-600/40 hover:text-sage-700'
                }`}
              >
                {r} km
              </button>
            ))}
          </div>
          {hasSecondaryFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-sage-700 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-forest">Category</span>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                setPage(1)
              }}
              className={inputCls}
            >
              <option value="">All categories</option>
              {CATEGORIES.filter(Boolean).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-forest">Available from</span>
            <input
              type="datetime-local"
              value={availableFrom}
              onChange={(e) => {
                setAvailableFrom(e.target.value)
                setPage(1)
              }}
              className={inputCls}
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-forest">Available to</span>
            <input
              type="datetime-local"
              value={availableTo}
              onChange={(e) => {
                setAvailableTo(e.target.value)
                setPage(1)
              }}
              className={inputCls}
            />
          </label>
        </div>
      </div>

      {error && (
        <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {error}
        </p>
      )}

      {selectedLocation && !loading && !error && (
        <p className="text-sm text-muted">
          {totalCount} item{totalCount === 1 ? '' : 's'} within {radiusKm} km of{' '}
          <strong className="text-forest">{selectedLocation.label}</strong>
        </p>
      )}

      {loading ? (
        <SkeletonGrid count={6} />
      ) : items.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-4 py-2 text-sm font-semibold text-forest shadow-soft transition enabled:hover:border-sage-600/40 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Prev
              </button>
              <span className="text-sm font-medium text-muted">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-4 py-2 text-sm font-semibold text-forest shadow-soft transition enabled:hover:border-sage-600/40 disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      ) : selectedLocation && !error ? (
        <EmptyState
          icon={SearchX}
          title="No rentals nearby"
          message={`Nothing matched within ${radiusKm} km. Try widening the radius or clearing filters.`}
        />
      ) : !selectedLocation ? (
        <EmptyState
          icon={MapPin}
          title="Choose a location to explore"
          message="Use GPS or search your village, city, area, or PIN code above to find rentals closest to you."
        />
      ) : null}
    </div>
  )
}
