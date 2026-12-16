import { useState } from 'react'
import { BadgeCheck, Trash2 } from 'lucide-react'
import { StarRatingInput } from './RatingStars.jsx'
import { Spinner } from './Skeleton.jsx'

const textareaCls =
  'min-h-30 w-full resize-y rounded-lg border border-border-soft bg-white px-3 py-2.5 text-sm text-forest transition placeholder:text-muted focus:border-sage-600 focus:ring-2 focus:ring-sage-100 focus:outline-none'

export default function ReviewForm({ review, busy, error, success, onSubmit, onDelete }) {
  const [rating, setRating] = useState(review?.rating || 0)
  const [comment, setComment] = useState(review?.comment || '')
  const [validationError, setValidationError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const trimmed = comment.trim()
    if (!rating) {
      setValidationError('Choose a star rating before submitting.')
      return
    }
    if (!trimmed) {
      setValidationError('Write a short review before submitting.')
      return
    }
    setValidationError('')
    await onSubmit({ rating, comment: trimmed })
  }

  const displayedError = validationError || error
  return (
    <section id="review" className="space-y-4 rounded-card border border-border-soft bg-white p-5 shadow-soft sm:p-6" aria-labelledby="review-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="review-heading" className="flex items-center gap-2 font-bold text-forest">
            <BadgeCheck className="h-5 w-5 text-sage-600" aria-hidden="true" /> {review ? 'Edit your review' : 'Write a review'}
          </h2>
          <p className="mt-1 text-sm text-muted">Your review is marked as a verified rental because the return was securely confirmed.</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-sage-50 px-2.5 py-1 text-[11px] font-bold text-sage-700 ring-1 ring-sage-600/20">
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified rental
        </span>
      </div>

      <form className="space-y-4" onSubmit={submit}>
        <StarRatingInput value={rating} onChange={setRating} disabled={busy} />
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor="review-comment" className="text-sm font-semibold text-forest">Your review</label>
            <span className="text-xs text-muted">{comment.length}/1000</span>
          </div>
          <textarea
            id="review-comment"
            value={comment}
            maxLength={1000}
            disabled={busy}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Tell other renters about the item and handover."
            className={textareaCls}
          />
        </div>

        {displayedError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{displayedError}</p>}
        {success && <p className="rounded-lg border border-sage-600/25 bg-sage-50 px-3 py-2 text-sm font-medium text-sage-700" role="status">{success}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-50"
          >
            {busy && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}
            {review ? 'Save review' : 'Publish review'}
          </button>
          {review && (
            <button
              type="button"
              disabled={busy}
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete review
            </button>
          )}
        </div>
      </form>
    </section>
  )
}
