import { Star } from 'lucide-react'

function pluralize(count) {
  return `${count} review${count === 1 ? '' : 's'}`
}

export function RatingStars({ rating, size = 'sm', label }) {
  const numericRating = Number(rating) || 0
  const iconSize = size === 'lg' ? 'h-5 w-5' : size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4'
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500" role="img" aria-label={label || `${numericRating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={iconSize}
          fill={star <= Math.round(numericRating) ? 'currentColor' : 'none'}
          strokeWidth={2.25}
          aria-hidden="true"
        />
      ))}
    </span>
  )
}

export function RatingSummary({ summary, size = 'sm', className = '', showEmpty = true }) {
  const count = Number(summary?.count) || 0
  const average = summary?.average == null ? null : Number(summary.average)
  if (count === 0 || average == null) {
    return showEmpty ? <span className={`text-xs font-medium text-muted ${className}`.trim()}>No reviews yet</span> : null
  }
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-forest ${className}`.trim()}>
      <RatingStars rating={average} size={size} label={`${average.toFixed(1)} out of 5 stars`} />
      <span>{average.toFixed(1)}</span>
      <span className="font-medium text-muted">({pluralize(count)})</span>
    </span>
  )
}

export function StarRatingInput({ value, onChange, disabled = false, label = 'Rating' }) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 text-sm font-semibold text-forest">{label}</legend>
      <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star === 1 ? '' : 's'}`}
            onClick={() => onChange(star)}
            className="rounded p-0.5 text-amber-500 transition hover:scale-110 hover:text-amber-600 focus-visible:outline-sage-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Star className="h-8 w-8 sm:h-9 sm:w-9" fill={star <= value ? 'currentColor' : 'none'} strokeWidth={2.25} aria-hidden="true" />
          </button>
        ))}
        <span className="ml-1 text-sm font-medium text-muted">{value ? `${value}/5` : 'Choose a rating'}</span>
      </div>
    </fieldset>
  )
}
