import { useEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  Bell,
  ClipboardList,
  Home,
  LayoutGrid,
  LogOut,
  MapPin,
  PackagePlus,
  Settings,
  X,
} from 'lucide-react'
import Logo from './Logo.jsx'

function isActiveLink(location, to, end = false) {
  const [path, query] = to.split('?')
  if (end) return location.pathname === path && !location.search
  if (location.pathname !== path) return false
  if (!query) return true
  // Dashboard deep links: active only when the tab param matches exactly.
  return new URLSearchParams(location.search).get('tab') === new URLSearchParams(query).get('tab')
}

export default function Sidebar({
  open,
  user,
  unreadCount = 0,
  onClose,
  onLogout,
  toggleRef,
}) {
  const location = useLocation()
  const closeRef = useRef(null)
  const firstRender = useRef(true)

  // Route change closes the (mobile) drawer; desktop column ignores `open`.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    onClose?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search])

  // Escape closes; focus management: move focus into the drawer on mobile
  // open, and return it to the hamburger on close.
  useEffect(() => {
    if (!open) return undefined
    function onKey(e) {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', onKey)
    if (window.matchMedia('(max-width: 1023px)').matches) {
      closeRef.current?.focus()
    }
    return () => document.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function handleClose() {
    onClose?.()
    toggleRef?.current?.focus()
  }

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true, public: true },
    { to: '/dashboard?tab=bookings', label: 'My Orders', icon: ClipboardList },
    { to: '/dashboard?tab=incoming', label: 'My Requests', icon: Bell },
    { to: '/dashboard?tab=listings', label: 'My Items', icon: LayoutGrid },
    { to: '/dashboard?tab=listings&new=1', label: 'Add New Item', icon: PackagePlus },
    { to: '/nearby', label: 'Nearby Rentals', icon: MapPin, public: true },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/profile', label: 'Settings', icon: Settings },
  ]
  const visible = items.filter((i) => i.public || user)

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border-soft px-4 py-3.5">
        <span className="flex items-center gap-2">
          <Logo compact />
          <span className="text-base font-extrabold tracking-tight text-forest">Menu</span>
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={handleClose}
          aria-label="Close menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-cream hover:text-forest lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Sidebar">
        {visible.map(({ to, label, icon: Icon, end, badge }) => {
          const active = isActiveLink(location, to, end)
          return (
            <NavLink
              key={label}
              to={to}
              onClick={() => {
                if (window.matchMedia('(max-width: 1023px)').matches) onClose?.()
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'bg-sage-100 text-sage-700 ring-1 ring-sage-600/20'
                  : 'text-forest-light hover:bg-cream hover:text-forest'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              {badge > 0 && (
                <span className="rounded-full bg-sage-600 px-2 py-0.5 text-[11px] font-bold text-white" aria-label={`${badge} unread`}>
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </NavLink>
          )
        })}

        {!user && (
          <>
            <Link
              to="/login"
              onClick={() => onClose?.()}
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-forest-light transition hover:bg-cream hover:text-forest"
            >
              Login
            </Link>
            <Link
              to="/register"
              onClick={() => onClose?.()}
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-forest-light transition hover:bg-cream hover:text-forest"
            >
              Register
            </Link>
          </>
        )}
      </nav>

      {user && (
        <div className="border-t border-border-soft p-3">
          <button
            type="button"
            onClick={() => {
              onLogout?.()
              onClose?.()
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" /> Logout
          </button>
        </div>
      )}
    </div>
  )

  return (
    <>
      {/* Desktop: in-flow push column. Hidden from AT and tab order while
          collapsed — it is still mounted (same navContent node) so the
          breakpoint swap never produces duplicate focusable navs. */}
      <aside
        className={`invisible sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 overflow-hidden border-r border-border-soft bg-white transition-[width] duration-300 ease-in-out lg:block ${
          open ? 'visible w-64' : 'w-0 border-r-0'
        }`}
        aria-hidden={!open}
        inert={!open ? true : undefined}
      >
        <div className="h-full w-64">{navContent}</div>
      </aside>

      {/* Mobile/tablet: backdrop + drawer (z-[60] per layering contract) */}
      <div
        className={`fixed inset-0 z-[60] lg:hidden ${open ? '' : 'pointer-events-none'}`}
        aria-hidden={!open}
        inert={!open ? true : undefined}
      >
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={open ? 0 : -1}
          onClick={handleClose}
          className={`absolute inset-0 bg-forest/50 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
        />
        <aside
          id="mobile-sidebar"
          className={`absolute left-0 top-0 h-full w-72 max-w-[85vw] bg-white shadow-lift transition-transform duration-300 ease-in-out ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {navContent}
        </aside>
      </div>
    </>
  )
}
