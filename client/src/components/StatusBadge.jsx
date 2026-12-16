const STYLES = {
  pending: 'bg-amber-100 text-amber-900 ring-amber-200',
  confirmed: 'bg-sage-100 text-sage-700 ring-sage-600/20',
  active: 'bg-sage-600 text-white ring-sage-700',
  completed: 'bg-emerald-100 text-emerald-900 ring-emerald-200',
  cancelled: 'bg-stone-200 text-stone-600 ring-stone-300',
  rejected: 'bg-red-100 text-red-800 ring-red-200',
  approved: 'bg-emerald-100 text-emerald-900 ring-emerald-200',
  available: 'bg-sage-100 text-sage-700 ring-sage-600/20',
  unavailable: 'bg-stone-200 text-stone-600 ring-stone-300',
}

const LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  active: 'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
  approved: 'Approved',
  available: 'Available',
  unavailable: 'Unavailable',
}

export default function StatusBadge({ status, className = '' }) {
  const key = String(status || '').toLowerCase()
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ${STYLES[key] || 'bg-stone-100 text-stone-700 ring-stone-200'} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {LABELS[key] || status}
    </span>
  )
}
