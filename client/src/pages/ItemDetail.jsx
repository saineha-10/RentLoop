import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, CalendarRange, Clock3, MapPin, ShieldCheck, Wallet } from 'lucide-react'
import { bookingApi, itemApi, reviewApi } from '../api/endpoints.js'
import { useAuth } from '../context/AuthContext.jsx'
import BookingForm from '../components/BookingForm.jsx'
import AvailabilityCalendar from '../components/AvailabilityCalendar.jsx'
import ItemCard from '../components/ItemCard.jsx'
import Avatar from '../components/Avatar.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { RatingSummary } from '../components/RatingStars.jsx'
import ReviewList from '../components/ReviewList.jsx'
import { formatPaise } from '../utils/date.js'

export default function ItemDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const [item, setItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [bookings, setBookings] = useState([])
  const [recommendations, setRecommendations] = useState([])
  const [activeImage, setActiveImage] = useState(0)
  const [reviews, setReviews] = useState([])
  const [reviewPagination, setReviewPagination] = useState(null)
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [reviewsLoadingMore, setReviewsLoadingMore] = useState(false)
  const [reviewsError, setReviewsError] = useState('')

  async function loadReviews(page = 1, { append = false } = {}) {
    if (append) setReviewsLoadingMore(true)
    else setReviewsLoading(true)
    setReviewsError('')
    try {
      const res = await reviewApi.listForItem(id, { page, limit: 10 })
      const data = res.data.data || {}
      const nextReviews = Array.isArray(data.reviews) ? data.reviews : []
      setReviews((current) => (append ? [...current, ...nextReviews] : nextReviews))
      setReviewPagination(data.pagination || null)
      if (data.ratingSummary) {
        setItem((current) => (current ? { ...current, ratingSummary: data.ratingSummary } : current))
      }
    } catch (err) {
      setReviewsError(err.message || 'Failed to load reviews')
    } finally {
      setReviewsLoading(false)
      setReviewsLoadingMore(false)
    }
  }

  async function load() {
    setLoading(true)
    setError('')
    setActiveImage(0)
    setReviews([])
    setReviewPagination(null)
    try {
      const res = await itemApi.get(id)
      setItem(res.data.data.item || res.data.data)
      await loadReviews()
      try {
        const bRes = await bookingApi.list()
        const all = bRes.data.data?.bookings || bRes.data.data || []
        setBookings((Array.isArray(all) ? all : []).filter((b) => {
          const bid = typeof b.item === 'object' ? b.item?._id : b.item
          return bid === id && ['pending', 'confirmed', 'active'].includes(b.status)
        }))
      } catch {
        setBookings([])
      }
    } catch (err) {
      setError(err.message || 'Failed to load item')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function loadRecommendations(bookingId) {
    try {
      const res = await bookingApi.recommendations(bookingId)
      const data = res.data.data
      setRecommendations(Array.isArray(data) ? data : data?.recommendations || data?.items || [])
    } catch {
      setRecommendations([])
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10" role="status" aria-label="Loading item">
        <div className="skeleton h-80 rounded-card" />
        <div className="skeleton mt-4 h-6 w-1/3 rounded" />
        <div className="skeleton mt-2 h-4 w-1/2 rounded" />
      </div>
    )
  }
  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">{error}</p>
      </div>
    )
  }
  if (!item) return <div className="mx-auto max-w-7xl px-4 py-16 text-muted">Item not found.</div>

  const isOwner = user && (item.owner?._id || item.owner) === user._id
  const images = item.images?.length ? item.images : []
  const ownerObj = typeof item.owner === 'object' ? item.owner : null

  const priceCards = [
    { icon: Wallet, label: 'Per day', value: formatPaise(item.pricePerDayPaise), highlight: true },
    { icon: Clock3, label: 'Per hour', value: formatPaise(item.pricePerHourPaise) },
    { icon: ShieldCheck, label: 'Refundable deposit', value: formatPaise(item.securityDepositPaise) },
    { icon: CalendarRange, label: 'Late fee / hour', value: formatPaise(item.lateFeePerHourPaise) },
  ]

  return (
    <div className="animate-fade-up mx-auto max-w-7xl space-y-6 px-4 py-6 sm:py-8">
      <Link to="/items" className="inline-flex items-center gap-1.5 text-sm font-semibold text-sage-700 transition hover:text-sage-600">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to items
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="overflow-hidden rounded-card border border-border-soft bg-white shadow-soft">
            {/* Gallery */}
            <div className="relative bg-sage-50">
              {images.length > 0 ? (
                <img
                  src={images[Math.min(activeImage, images.length - 1)]}
                  alt={item.title}
                  className="aspect-[4/3] w-full object-cover sm:aspect-[16/9] lg:aspect-[2/1]"
                />
              ) : (
                <div className="flex aspect-[4/3] w-full items-center justify-center text-sm font-medium text-muted sm:aspect-[16/9] lg:aspect-[2/1]">
                  No photo yet
                </div>
              )}
              <span className="absolute left-3 top-3">
                <StatusBadge status={item.isAvailable === false ? 'unavailable' : 'available'} />
              </span>
              {images.length > 1 && (
                <span className="absolute bottom-3 right-3 rounded-full bg-forest/70 px-2.5 py-1 text-[11px] font-bold text-white">
                  {Math.min(activeImage + 1, images.length)} / {images.length}
                </span>
              )}
            </div>
            {images.length > 1 && (
              <div className="no-scrollbar flex gap-2 overflow-x-auto p-3">
                {images.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    aria-label={`View photo ${i + 1}`}
                    aria-pressed={activeImage === i}
                    className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg transition ${
                      activeImage === i ? 'ring-2 ring-sage-600' : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-3 p-5">
              <h1 className="text-2xl font-extrabold tracking-tight text-forest">{item.title}</h1>
              <RatingSummary summary={item.ratingSummary} size="lg" className="text-sm" />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-sage-600" aria-hidden="true" /> {item.location}
                </span>
                {item.category && (
                  <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-xs font-bold text-sage-700">{item.category}</span>
                )}
                {ownerObj && (
                  <span className="inline-flex items-center gap-1.5">
                    <Avatar user={ownerObj} size="sm" className="h-6 w-6 text-[10px]" />
                    <BadgeCheck className="h-4 w-4 text-sage-600" aria-hidden="true" /> {ownerObj.name}
                    <RatingSummary summary={ownerObj.ratingSummary} showEmpty={false} />
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap leading-relaxed text-forest-light">{item.description}</p>

              <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
                {priceCards.map(({ icon: Icon, label, value, highlight }) => (
                  <div
                    key={label}
                    className={`rounded-lg border p-3 ${
                      highlight ? 'border-sage-600/30 bg-sage-50' : 'border-border-soft bg-cream'
                    }`}
                  >
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                      <Icon className="h-3.5 w-3.5 text-sage-600" aria-hidden="true" /> {label}
                    </p>
                    <p className="mt-0.5 font-extrabold text-forest">{value}</p>
                  </div>
                ))}
              </div>

              {item.pickupAddress && (
                <p className="rounded-lg bg-sage-50 px-3 py-2 text-sm text-forest">
                  <strong>Pickup:</strong> {item.pickupAddress}
                  {item.nearbyLandmark ? ` (near ${item.nearbyLandmark})` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-card border border-border-soft bg-white p-5 shadow-soft">
            <h2 className="flex items-center gap-2 font-bold text-forest">
              <CalendarRange className="h-5 w-5 text-sage-600" aria-hidden="true" /> Availability
            </h2>
            <AvailabilityCalendar bookings={bookings} />
          </div>

          <section className="space-y-4 rounded-card border border-border-soft bg-white p-5 shadow-soft" aria-labelledby="item-reviews-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="item-reviews-heading" className="font-bold text-forest">Customer reviews</h2>
                <p className="mt-1 text-sm text-muted">Reviews are written only by verified renters after return.</p>
              </div>
              <RatingSummary summary={item.ratingSummary} size="lg" />
            </div>
            <ReviewList
              reviews={reviews}
              loading={reviewsLoading}
              error={reviewsError}
              hasMore={Boolean(reviewPagination && reviewPagination.page < reviewPagination.totalPages)}
              loadingMore={reviewsLoadingMore}
              onLoadMore={() => loadReviews((reviewPagination?.page || 1) + 1, { append: true })}
            />
          </section>

          {recommendations.length > 0 && (
            <div className="space-y-3 rounded-card border border-border-soft bg-white p-5 shadow-soft">
              <h2 className="font-bold text-forest">Alternatives you may like</h2>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                {recommendations.map((r) => (
                  <ItemCard key={r._id} item={r} />
                ))}
              </div>
            </div>
          )}
        </div>

        <aside>
          <div className="space-y-3 rounded-card border border-border-soft bg-white p-5 shadow-soft lg:sticky lg:top-40">
            <h2 className="font-bold text-forest">Book this item</h2>
            <p className="text-sm text-muted">
              <span className="font-extrabold text-sage-700">{formatPaise(item.pricePerDayPaise)}</span>/day ·{' '}
              {formatPaise(item.pricePerHourPaise)}/hr · deposit {formatPaise(item.securityDepositPaise)}
            </p>
            {!user ? (
              <p className="text-sm text-forest-light">
                <Link to="/login" className="font-semibold text-sage-700 hover:underline">Log in</Link> to book this item.
              </p>
            ) : isOwner ? (
              <p className="rounded-lg bg-cream px-3 py-2 text-sm text-forest-light">
                This is your listing — you cannot book your own item.
              </p>
            ) : (
              <BookingForm
                item={item}
                onBooked={(data) => {
                  load()
                  const bid = data?.booking?._id || data?.bookingId
                  if (bid) loadRecommendations(bid)
                }}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
