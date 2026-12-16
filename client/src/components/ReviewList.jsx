import { BadgeCheck, MessageSquare } from 'lucide-react'
import Avatar from './Avatar.jsx'
import { RatingStars } from './RatingStars.jsx'

function reviewDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function ReviewList({ reviews, loading, error, hasMore, onLoadMore, loadingMore }) {
  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading reviews">
        <div className="skeleton h-28 rounded-card" />
        <div className="skeleton h-28 rounded-card" />
      </div>
    )
  }
  if (error) {
    return <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</p>
  }
  if (!reviews?.length) {
    return (
      <div className="rounded-lg border border-dashed border-border-soft bg-cream px-4 py-8 text-center text-sm text-muted">
        <MessageSquare className="mx-auto mb-2 h-6 w-6 text-sage-600" aria-hidden="true" />
        No reviews yet. Be the first verified renter to share an experience.
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {reviews.map((review) => (
          <li key={review._id} className="rounded-lg border border-border-soft bg-cream p-4">
            <div className="flex items-start gap-3">
              <Avatar user={review.renter} size="sm" className="h-9 w-9 shrink-0 text-xs" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="font-bold text-forest">{review.renter?.name || 'Verified renter'}</p>
                  {review.verifiedRental && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-sage-700">
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified rental
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <RatingStars rating={review.rating} size="xs" label={`${review.rating} out of 5 stars`} />
                  <span className="text-xs text-muted">{reviewDate(review.updatedAt || review.createdAt)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-forest-light">{review.comment}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {hasMore && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={onLoadMore}
          className="w-full rounded-full border border-border-soft bg-white px-4 py-2.5 text-sm font-bold text-sage-700 transition hover:border-sage-600/40 hover:bg-sage-50 disabled:opacity-50"
        >
          {loadingMore ? 'Loading reviews…' : 'Load more reviews'}
        </button>
      )}
    </div>
  )
}
