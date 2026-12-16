import { Link, Outlet } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Logo from './Logo.jsx'

// Dedicated, clean layout for authentication pages: prominent branding and a
// Back to Home link only — no marketplace header, sidebar, search, or footer.
// Phase 2's /forgot-password and /reset-password pages register here too.
export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="border-b border-border-soft bg-white/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <Link to="/" aria-label="RentLoop home" className="shrink-0">
            <Logo />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold text-forest transition hover:bg-cream hover:text-sage-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Home
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center">
        <Outlet />
      </main>
    </div>
  )
}
