import { CalendarRange } from 'lucide-react'
import { formatDateTime } from '../utils/date.js'
import StatusBadge from './StatusBadge.jsx'

export default function AvailabilityCalendar({ bookings }) {
  if (!bookings || bookings.length === 0) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-dashed border-border-soft bg-cream px-3.5 py-2.5 text-sm text-muted">
        <CalendarRange className="h-4 w-4 shrink-0 text-sage-600" aria-hidden="true" />
        No upcoming bookings — all slots are currently open.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        {bookings.length} reserved window{bookings.length === 1 ? '' : 's'} (adjacent slots allowed)
      </p>
      <ul className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
        {bookings.map((b) => (
          <li
            key={b._id}
            className="flex items-center justify-between gap-2 rounded-lg border border-border-soft bg-cream px-3 py-2 text-xs"
          >
            <span className="min-w-0 truncate font-medium text-forest">
              {formatDateTime(b.startDateTime)} → {formatDateTime(b.endDateTime)}
            </span>
            <StatusBadge status={b.status} className="shrink-0" />
          </li>
        ))}
      </ul>
    </div>
  )
}
