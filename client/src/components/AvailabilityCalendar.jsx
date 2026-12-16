import { CalendarRange } from 'lucide-react'
import { formatDateTime } from '../utils/date.js'

export default function AvailabilityCalendar({ bookings }) {
  if (!bookings || bookings.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted">
        <CalendarRange className="h-4 w-4 shrink-0 text-sage-600" aria-hidden="true" />
        No upcoming bookings — this item is currently free.
      </p>
    )
  }
  return (
    <ul className="space-y-2">
      {bookings.map((b) => (
        <li
          key={b._id}
          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-border-soft bg-cream px-3 py-2 text-sm"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-forest">
            <span className="h-2 w-2 rounded-full bg-stone-400" aria-hidden="true" />
            Booked
          </span>
          <span className="text-xs text-muted sm:text-sm">
            {formatDateTime(b.startDateTime)} → {formatDateTime(b.endDateTime)}
          </span>
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted">{b.status}</span>
        </li>
      ))}
    </ul>
  )
}
