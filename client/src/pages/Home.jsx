import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock3, MapPin, ShieldCheck, Wallet } from 'lucide-react'
// The single header SearchBar (Layout) is the only search on this page; the
// promotional carousel above carries the discovery CTAs.
import { itemApi } from '../api/endpoints.js'
import ItemCard from '../components/ItemCard.jsx'
import PromoCarousel from '../components/PromoCarousel.jsx'
import CategoryChips from '../components/CategoryChips.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { SkeletonGrid } from '../components/Skeleton.jsx'

function SectionHeading({ title, to }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="text-lg font-extrabold tracking-tight text-forest sm:text-xl">{title}</h2>
      {to && (
        <Link
          to={to}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-sage-700 transition hover:text-sage-600"
        >
          View all <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  )
}

const TRUST = [
  { icon: Clock3, title: 'True hourly rentals', text: 'Pick exact pickup and return times — pay only for the hours you use.' },
  { icon: Wallet, title: 'Smart daily pricing', text: 'Longer rentals automatically switch to cheaper daily rates.' },
  { icon: ShieldCheck, title: 'Verified handovers', text: 'One-time codes confirm every pickup and return, safely.' },
]

export default function Home() {
  const [latest, setLatest] = useState([])
  const [featured, setFeatured] = useState([])
  const [nearby, setNearby] = useState(null) // null = not asked yet
  const [loading, setLoading] = useState(true)
  const [nearbyLoading, setNearbyLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([
      itemApi.list({ page: 1, limit: 8 }),
      itemApi.list({ page: 1, limit: 4, sort: 'priceAsc' }),
    ])
      .then(([a, b]) => {
        if (cancelled) return
        if (a.status === 'fulfilled') {
          const d = a.value.data.data
          setLatest(Array.isArray(d) ? d : d?.items || [])
        }
        if (b.status === 'fulfilled') {
          const d = b.value.data.data
          setFeatured(Array.isArray(d) ? d : d?.items || [])
        }
      })
      .catch((err) => !cancelled && setError(err.message || 'Failed to load'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const loadNearby = useCallback(async () => {
    if (!navigator.geolocation) {
      setNearby([])
      return
    }
    setNearbyLoading(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await itemApi.nearby({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            radiusKm: 15,
          })
          const d = res.data.data
          setNearby(Array.isArray(d) ? d : d?.items || [])
        } catch {
          setNearby([])
        } finally {
          setNearbyLoading(false)
        }
      },
      () => {
        setNearby([])
        setNearbyLoading(false)
      },
      { timeout: 8000 },
    )
  }, [])

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:py-8">
      <h1 className="sr-only">RentLoop — rent anything, by the hour</h1>

      <PromoCarousel />

      <div className="grid gap-3 sm:grid-cols-3">
        {TRUST.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-card border border-border-soft bg-white p-4 shadow-soft">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-sage-100 text-sage-700">
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2 className="mt-2 text-sm font-bold text-forest">{title}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{text}</p>
          </div>
        ))}
      </div>

      <section aria-label="Categories">
        <CategoryChips />
      </section>

      {error && (
        <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {error}
        </p>
      )}

      <section aria-label="Featured rentals">
        <SectionHeading title="Featured rentals" to="/items?sort=priceAsc" />
        {loading ? (
          <SkeletonGrid count={4} />
        ) : featured.length === 0 ? (
          <EmptyState title="Nothing featured yet" message="Great-value rentals from owners will appear here soon." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {featured.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
        )}
      </section>

      <section aria-label="Recently added">
        <SectionHeading title="Recently added" to="/items" />
        {loading ? (
          <SkeletonGrid count={8} />
        ) : latest.length === 0 ? (
          <EmptyState title="No listings yet" message="Be the first to list something and start earning from it." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {latest.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
        )}
      </section>

      <section aria-label="Nearby rentals">
        <SectionHeading title="Rentals near you" to="/nearby" />
        {nearby === null ? (
          <div className="flex flex-col items-start gap-3 rounded-card border border-dashed border-border-soft bg-white p-5 sm:flex-row sm:items-center">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage-100 text-sage-700">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-forest">See what is around you</h3>
              <p className="text-sm text-muted">
                Allow location access and we will show rentals closest to you first. Your exact position is never shown publicly.
              </p>
            </div>
            <button
              type="button"
              onClick={loadNearby}
              disabled={nearbyLoading}
              className="shrink-0 rounded-full bg-sage-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60"
            >
              {nearbyLoading ? 'Locating…' : 'Use my location'}
            </button>
          </div>
        ) : nearbyLoading ? (
          <SkeletonGrid count={4} />
        ) : nearby.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No nearby rentals found"
            message="Try a wider search radius, or browse all items and filter by location."
            action={
              <Link to="/nearby" className="mt-1 rounded-full bg-sage-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sage-700">
                Open nearby search
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {nearby.slice(0, 4).map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
