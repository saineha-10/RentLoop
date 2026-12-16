import { BellRing } from 'lucide-react'
import { useNotifications } from '../hooks/useNotifications.js'
import EmptyState from '../components/EmptyState.jsx'
import { SkeletonRow } from '../components/Skeleton.jsx'

function prettyType(type) {
  return String(type || 'Update')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export default function Notifications() {
  const { notifications, unreadCount, loading, error, markRead } = useNotifications({ pollMs: 30000 })

  return (
    <div className="animate-fade-up mx-auto max-w-3xl space-y-4 px-4 py-6 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-forest">Notifications</h1>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            unreadCount > 0 ? 'bg-sage-600 text-white' : 'bg-sage-100 text-sage-700'
          }`}
          aria-live="polite"
        >
          {unreadCount} unread
        </span>
      </div>

      {error && (
        <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <div className="space-y-2" role="status" aria-label="Loading notifications">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      )}

      {!loading && notifications.length === 0 && (
        <EmptyState
          icon={BellRing}
          title="You're all caught up"
          message="Booking updates, messages and reminders will appear here."
        />
      )}

      <ul className="space-y-2">
        {notifications.map((n) => (
          <li
            key={n._id}
            className={`flex items-start justify-between gap-3 rounded-card border bg-white px-4 py-3 shadow-soft transition ${
              n.read ? 'border-border-soft' : 'border-sage-600/40 ring-1 ring-sage-100'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              {!n.read && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-sage-600" aria-label="Unread" />}
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-sage-700">{prettyType(n.type)}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-forest-light">{n.message}</p>
                <p className="mt-1 text-xs text-muted">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
            </div>
            {!n.read && (
              <button
                type="button"
                onClick={() => markRead(n._id)}
                className="shrink-0 rounded-full bg-sage-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sage-700"
              >
                Mark read
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
