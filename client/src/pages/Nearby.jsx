import { useState } from 'react'
import { MapPin, SearchX } from 'lucide-react'
import { itemApi } from '../api/endpoints.js'
import ItemCard from '../components/ItemCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { SkeletonGrid } from '../components/Skeleton.jsx'

const RADII = [5, 10, 25, 50]

export default function Nearby() {
  const [radiusKm, setRadiusKm] = useState(10)
  const [items, setItems] = useState([])
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function search(latVal, lngVal, radius = radiusKm) {
    setLoading(true)
    setError('')
    setSearched(true)
    try {
      const res = await itemApi.nearby({ lat: latVal, lng: lngVal, radiusKm: radius })
      const data = res.data.data
      setItems(Array.isArray(data) ? data : data?.items || [])
    } catch (err) {
      setError(err.message || 'Nearby search failed')
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Location services are unavailable in this browser. Manual address entry arrives in Phase 3.')
      setSearched(true)
      return
    }
    setLoading(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => search(pos.coords.latitude, pos.coords.longitude),
      () => {
        setError('Location permission was denied. Manual address entry arrives in Phase 3 — meanwhile, browse all items.')
        setLoading(false)
        setSearched(true)
      },
      { timeout: 8000 },
    )
  }

  return (
    <div className="animate-fade-up mx-auto max-w-7xl space-y-5 px-4 py-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-forest">Nearby rentals</h1>
        <p className="mt-1 max-w-xl text-sm text-muted">
          Rentals closest to you, sorted by distance. Your exact position is used only for this search and is never shown publicly.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-card border border-border-soft bg-white p-4 shadow-soft sm:flex-row sm:items-center">
        <div className="flex items-center gap-2" role="group" aria-label="Search radius">
          <span className="text-sm font-semibold text-forest">Within</span>
          {RADII.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRadiusKm(r)}
              aria-pressed={radiusKm === r}
              className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                radiusKm === r
                  ? 'bg-sage-600 text-white shadow-soft'
                  : 'border border-border-soft bg-white text-forest hover:border-sage-600/40 hover:text-sage-700'
              }`}
            >
              {r} km
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={useMyLocation}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60 sm:ml-auto"
        >
          <MapPin className="h-4 w-4" aria-hidden="true" />
          {loading ? 'Locating…' : 'Use my current location'}
        </button>
      </div>

      {error && (
        <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">{error}</p>
      )}

      {loading ? (
        <SkeletonGrid count={6} />
      ) : items.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <ItemCard key={item._id} item={item} />
          ))}
        </div>
      ) : searched && !error ? (
        <EmptyState
          icon={SearchX}
          title="No rentals nearby yet"
          message={`Nothing within ${radiusKm} km. Try a wider radius — or be the first to list something in your area.`}
        />
      ) : !searched ? (
        <EmptyState
          icon={MapPin}
          title="Find rentals near you"
          message="Tap “Use my current location” above to see rentals sorted by distance from you."
        />
      ) : null}
    </div>
  )
}
