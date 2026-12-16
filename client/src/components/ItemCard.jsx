import { Link } from 'react-router-dom'
import { MapPin, Navigation } from 'lucide-react'
import { formatPaise } from '../utils/date.js'
import StatusBadge from './StatusBadge.jsx'
import { RatingSummary } from './RatingStars.jsx'

export default function ItemCard({ item }) {
  const pricePerDay = item.pricePerDayPaise
  const pricePerHour = item.pricePerHourPaise
  const distanceKm =
    item.distanceKm != null
      ? item.distanceKm < 1
        ? `${Math.round(item.distanceKm * 1000)} m`
        : `${item.distanceKm.toFixed(1)} km`
      : null

  return (
    <Link
      to={`/items/${item._id}`}
      className="group flex flex-col overflow-hidden rounded-card border border-border-soft bg-white shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-sage-600"
      aria-label={`${item.title} — ${item.location}`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-sage-50">
        {item.images?.[0] ? (
          <img
            src={item.images[0]}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center px-4 text-center text-sm font-medium text-muted">
            No photo yet
          </div>
        )}
        <span className="absolute left-2.5 top-2.5">
          <StatusBadge status={item.isAvailable === false ? 'unavailable' : 'available'} />
        </span>
        {distanceKm && (
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[11px] font-bold text-sage-700 shadow-soft backdrop-blur">
            <Navigation className="h-3 w-3" aria-hidden="true" /> {distanceKm} away
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5 sm:p-4">
        <h3 className="line-clamp-1 text-[15px] font-bold leading-snug text-forest group-hover:text-sage-700">
          {item.title}
        </h3>
        <p className="flex items-center gap-1 text-xs text-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-sage-600" aria-hidden="true" />
          <span className="truncate">
            {item.location}
            {item.category ? ` · ${item.category}` : ''}
          </span>
        </p>
        <RatingSummary summary={item.ratingSummary} className="pt-0.5" />
        <div className="mt-auto flex items-baseline flex-wrap gap-x-2 pt-1">
          <span className="text-base font-extrabold text-sage-700">{formatPaise(pricePerDay)}</span>
          <span className="text-xs text-muted">/ day</span>
          {pricePerHour != null && (
            <span className="text-xs text-muted">· {formatPaise(pricePerHour)}/hr</span>
          )}
        </div>
      </div>
    </Link>
  )
}
