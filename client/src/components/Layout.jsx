import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Bell, Menu } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useNotifications } from '../hooks/useNotifications.js'
import Logo from './Logo.jsx'
import Avatar from './Avatar.jsx'
import SearchBar from './SearchBar.jsx'
import Sidebar from './Sidebar.jsx'
import Toast from './Toast.jsx'

// Search is a marketplace-discovery affordance only. It must never appear on
// auth pages (separate layout), profile, dashboard (incl. Add/Edit forms),
// notifications, or booking detail pages.
const SEARCH_ROUTES = [/^\/$/, /^\/items$/, /^\/items\/[^/]+$/, /^\/nearby$/]

export default function Layout() {
  const { user, loading, logout } = useAuth()
  const { unreadCount } = useNotifications({ pollMs: user ? 30000 : 0 })
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const toggleRef = useRef(null)
  const location = useLocation()

  const showSearch = SEARCH_ROUTES.some((re) => re.test(location.pathname))

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(t)
  }, [toast])

  async function onLogout() {
    setSidebarOpen(false)
    await logout()
    setToast({ type: 'success', message: 'You have been logged out.' })
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="sticky top-0 z-40 border-b border-border-soft bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-[1600px] flex-wrap items-center gap-x-2 gap-y-2 px-3 py-2 sm:gap-x-3 sm:px-4">
          {/* Hamburger — top-left */}
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-expanded={sidebarOpen}
            aria-controls="mobile-sidebar"
            aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-forest transition hover:bg-cream hover:text-sage-700"
          >
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>

          <Link to="/" aria-label="RentLoop home" className="shrink-0">
            <Logo />
          </Link>

          {/* Single search instance — discovery routes only */}
          {showSearch && (
            <div className="order-3 w-full min-w-0 md:order-none md:mx-3 md:w-auto md:flex-1 lg:mx-6">
              <SearchBar />
            </div>
          )}

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            {loading ? (
              <span className="text-sm text-muted">Loading…</span>
            ) : user ? (
              <>
                <Link
                  to="/notifications"
                  aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-forest transition hover:bg-cream hover:text-sage-700"
                >
                  <Bell className="h-5.5 w-5.5" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1 top-1 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-sage-600 px-1 text-[10px] font-bold text-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
                {/* Profile avatar — top-right, direct navigation */}
                <Link
                  to="/profile"
                  aria-label="Your profile"
                  className="rounded-full transition hover:ring-2 hover:ring-sage-100"
                >
                  <Avatar user={user} size="md" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-3.5 py-2 text-sm font-semibold text-forest transition hover:bg-cream"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-sage-600 px-4 py-2 text-sm font-semibold text-white shadow-soft transition hover:bg-sage-700"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 items-stretch">
        <Sidebar
          open={sidebarOpen}
          user={user}
          unreadCount={unreadCount}
          onClose={() => setSidebarOpen(false)}
          onLogout={onLogout}
          toggleRef={toggleRef}
        />
        <main className="min-w-0 flex-1">
          <Outlet context={{ showToast: setToast }} />
        </main>
      </div>

      {/* Compact footer */}
      <footer className="border-t border-border-soft bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-xs text-muted sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Logo compact />
            <span className="font-bold text-forest">RentLoop</span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} RentLoop. Rent anything, by the hour.</span>
          </span>
          <nav className="flex items-center gap-4" aria-label="Footer">
            <Link to="/" className="font-medium transition hover:text-sage-700">Home</Link>
            <Link to="/items" className="font-medium transition hover:text-sage-700">Browse items</Link>
            <Link to="/nearby" className="font-medium transition hover:text-sage-700">Nearby</Link>
          </nav>
        </div>
      </footer>

      <Toast toast={toast} />
    </div>
  )
}
