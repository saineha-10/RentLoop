import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="animate-fade-up mx-auto max-w-lg px-4 py-16 text-center">
      <div className="space-y-4 rounded-card border border-border-soft bg-white p-8 shadow-soft">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-sage-50 text-sage-600">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="text-4xl font-extrabold tracking-tight text-forest">404</h1>
        <p className="text-sm text-muted">
          This page could not be found. It may have been moved or removed.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <Link
            to="/"
            className="rounded-full bg-sage-600 px-5 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700"
          >
            Go home
          </Link>
          <Link
            to="/items"
            className="rounded-full border border-border-soft bg-white px-5 py-2.5 text-sm font-semibold text-forest transition hover:border-sage-600/40 hover:text-sage-700"
          >
            Browse items
          </Link>
        </div>
      </div>
    </div>
  )
}
