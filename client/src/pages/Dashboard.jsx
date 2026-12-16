import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { CalendarClock, ClipboardList, LayoutGrid, Pencil, Plus, Trash2 } from 'lucide-react'
import { bookingApi, itemApi, analyticsApi } from '../api/endpoints.js'
import { useAuth } from '../context/AuthContext.jsx'
import Modal from '../components/Modal.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import Avatar from '../components/Avatar.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ImageUploader from '../components/ImageUploader.jsx'
import { SkeletonRow } from '../components/Skeleton.jsx'
import { formatDateTime, formatPaise } from '../utils/date.js'

const TABS = [
  'My Profile',
  'My Listings',
  'My Bookings',
  'Incoming Requests',
  'Active Rentals',
  'Completed Rentals',
  'Extension Requests',
  'Notifications',
  'Analytics',
]

// Sidebar deep links: /dashboard?tab=bookings|incoming|listings (&new=1)
const TAB_PARAM_MAP = {
  bookings: 'My Bookings',
  incoming: 'Incoming Requests',
  listings: 'My Listings',
}

const inPaise = (rupees) => Math.round(Number(rupees || 0) * 100)
const num = (v) => (v === '' || v == null ? 0 : Number(v))

const inputCls =
  'w-full rounded-lg border border-border-soft bg-white px-3 py-2.5 text-sm text-forest transition focus:border-sage-600'

const CATEGORY_SUGGESTIONS = [
  'Tools',
  'Electronics',
  'Gadgets',
  'Bikes',
  'Vehicles',
  'Appliances',
  'Fitness',
  'Outdoor',
  'Fashion',
  'Events',
  'Furniture',
]

function emptyItemForm() {
  return {
    title: '',
    description: '',
    category: '',
    images: [],
    location: '',
    lat: '',
    lng: '',
    pickupAddress: '',
    nearbyLandmark: '',
    pricePerHour: '',
    pricePerDay: '',
    securityDeposit: '',
    lateFeePerHour: '',
    isAvailable: true,
  }
}

function FormSection({ title, children }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-[11px] font-bold uppercase tracking-wider text-sage-700">{title}</legend>
      {children}
    </fieldset>
  )
}

function durationLabel(booking) {
  const ms = new Date(booking.endDateTime) - new Date(booking.startDateTime)
  if (Number.isNaN(ms) || ms <= 0) return ''
  const hours = Math.round((ms / 3600000) * 10) / 10
  if (hours < 24) return `${hours}h`
  const days = Math.round((hours / 24) * 10) / 10
  return `${days}d`
}

function BookingRow({ booking, mine }) {
  const item = typeof booking.item === 'object' ? booking.item : null
  const image = item?.images?.[0]
  return (
    <li className="flex items-center gap-3 rounded-card border border-border-soft bg-white p-3 shadow-soft transition hover:shadow-lift">
      {image ? (
        <img src={image} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" loading="lazy" />
      ) : (
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-sage-50 text-sage-600">
          <ClipboardList className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Link to={`/bookings/${booking._id}`} className="block truncate font-bold text-forest transition hover:text-sage-700">
          {item?.title || 'Booking'}
        </Link>
        <p className="truncate text-xs text-muted sm:text-sm">
          {formatDateTime(booking.startDateTime)} → {formatDateTime(booking.endDateTime)}
          {durationLabel(booking) && ` · ${durationLabel(booking)}`}
        </p>
        <p className="text-sm font-extrabold text-sage-700">{formatPaise(booking.totalPricePaise)}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <StatusBadge status={booking.status} />
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">{mine ? 'Mine' : 'Incoming'}</span>
      </div>
    </li>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-card border border-border-soft bg-cream p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 text-lg font-extrabold text-forest">{value}</p>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const outlet = useOutletContext()
  const showToast = outlet?.showToast
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState('My Profile')
  const [items, setItems] = useState([])
  const [bookings, setBookings] = useState([])
  const [extensions, setExtensions] = useState([])
  const [overdue, setOverdue] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyItemForm())
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const lastHandledDeepLink = useRef('')

  // Sidebar deep links. Keyed on the raw search string so EVERY change is
  // honoured — including a repeated "Add New Item" click while already on
  // /dashboard (the link re-adds &new=1 after we strip it below).
  const searchString = searchParams.toString()
  useEffect(() => {
    if (!searchString || searchString === lastHandledDeepLink.current) return
    lastHandledDeepLink.current = searchString
    const params = new URLSearchParams(searchString)
    const mapped = TAB_PARAM_MAP[params.get('tab')]
    if (mapped) setTab(mapped)
    if (params.get('new') === '1') {
      setEditing(null)
      setForm(emptyItemForm())
      setFormError('')
      setModalOpen(true)
    }
    // Consume the one-shot params so in-page tab clicks stay clean; repeated
    // sidebar clicks re-add them and fire this effect again.
    const next = new URLSearchParams(searchString)
    next.delete('tab')
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [searchString, setSearchParams])

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [iRes, bRes] = await Promise.all([itemApi.list({ limit: 100 }), bookingApi.list()])
      const allItems = iRes.data.data?.items || iRes.data.data || []
      setItems((Array.isArray(allItems) ? allItems : []).filter((it) => {
        const oid = typeof it.owner === 'object' ? it.owner?._id : it.owner
        return oid === user?._id
      }))
      const allBookings = bRes.data.data?.bookings || bRes.data.data || []
      setBookings(Array.isArray(allBookings) ? allBookings : [])

      const lists = await Promise.allSettled(
        (Array.isArray(allBookings) ? allBookings : []).map((b) => bookingApi.extensions(b._id)),
      )
      const flat = []
      lists.forEach((r, idx) => {
        if (r.status === 'fulfilled') {
          const list = r.value.data.data?.extensions || r.value.data.data || []
          ;(Array.isArray(list) ? list : []).forEach((e) => flat.push({ ...e, bookingId: allBookings[idx]._id }))
        }
      })
      setExtensions(flat)

      try {
        const oRes = await bookingApi.overdue()
        const od = oRes.data.data?.overdue || oRes.data.data || []
        setOverdue(Array.isArray(od) ? od : [])
      } catch {
        setOverdue([])
      }

      try {
        const aRes = await analyticsApi.owner()
        setAnalytics(aRes.data.data || null)
      } catch {
        setAnalytics(null)
      }
    } catch (err) {
      setError(err.message || 'Failed to load dashboard')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const myBookings = useMemo(
    () => bookings.filter((b) => (typeof b.renter === 'object' ? b.renter?._id : b.renter) === user?._id),
    [bookings, user],
  )
  const incoming = useMemo(
    () =>
      bookings.filter((b) => {
        const oid =
          typeof b.owner === 'object'
            ? b.owner?._id
            : b.owner || (typeof b.item === 'object' ? b.item?.owner?._id || b.item?.owner : null)
        return user && oid === user._id && (typeof b.renter === 'object' ? b.renter?._id : b.renter) !== user._id
      }),
    [bookings, user],
  )
  const active = bookings.filter((b) => b.status === 'active')
  const completed = bookings.filter((b) => b.status === 'completed')

  function openCreate() {
    setEditing(null)
    setForm(emptyItemForm())
    setFormError('')
    setModalOpen(true)
  }

  function openEdit(item) {
    setEditing(item)
    setForm({
      title: item.title || '',
      description: item.description || '',
      category: item.category || '',
      images: item.images || [],
      location: item.location || '',
      lat: item.coordinates?.lat ?? '',
      lng: item.coordinates?.lng ?? '',
      pickupAddress: item.pickupAddress || '',
      nearbyLandmark: item.nearbyLandmark || '',
      pricePerHour: item.pricePerHourPaise != null ? item.pricePerHourPaise / 100 : '',
      pricePerDay: item.pricePerDayPaise != null ? item.pricePerDayPaise / 100 : '',
      securityDeposit: item.securityDepositPaise != null ? item.securityDepositPaise / 100 : '',
      lateFeePerHour: item.lateFeePerHourPaise != null ? item.lateFeePerHourPaise / 100 : '',
      isAvailable: item.isAvailable !== false,
    })
    setFormError('')
    setModalOpen(true)
  }

  function buildPayload() {
    const payload = {
      title: form.title,
      description: form.description,
      category: form.category,
      // URLs returned by the uploader (existing/existing images preserved).
      images: form.images,
      location: form.location,
      pickupAddress: form.pickupAddress || undefined,
      nearbyLandmark: form.nearbyLandmark || undefined,
      pricePerHourPaise: inPaise(form.pricePerHour),
      pricePerDayPaise: inPaise(form.pricePerDay),
      securityDepositPaise: inPaise(form.securityDeposit),
      lateFeePerHourPaise: inPaise(form.lateFeePerHour),
      isAvailable: form.isAvailable,
    }
    if (form.lat !== '' && form.lng !== '') {
      payload.coordinates = { lat: num(form.lat), lng: num(form.lng) }
    }
    return payload
  }

  async function onSave(e) {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const payload = buildPayload()
      if (editing) await itemApi.update(editing._id, payload)
      else await itemApi.create(payload)
      setModalOpen(false)
      showToast?.({ type: 'success', message: editing ? 'Listing updated.' : 'Listing published.' })
      await load()
    } catch (err) {
      setFormError(err.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function onConfirmDelete() {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await itemApi.remove(pendingDelete._id)
      showToast?.({ type: 'success', message: 'Listing deleted.' })
      setPendingDelete(null)
      await load()
    } catch (err) {
      setError(err.message || 'Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="animate-fade-up mx-auto max-w-7xl space-y-5 px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-forest">Dashboard</h1>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-full bg-sage-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-sage-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add listing
        </button>
      </div>

      {error && (
        <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {error}
        </p>
      )}

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Dashboard sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
              tab === t
                ? 'bg-sage-600 text-white shadow-soft'
                : 'border border-border-soft bg-white text-forest hover:border-sage-600/40 hover:text-sage-700'
            }`}
          >
            {t}
            {t === 'Incoming Requests' && incoming.filter((b) => b.status === 'pending').length > 0 && (
              <span className="ml-1.5 rounded-full bg-white/25 px-1.5 text-[11px] font-bold">
                {incoming.filter((b) => b.status === 'pending').length}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : (
        <div className="rounded-card border border-border-soft bg-white p-4 shadow-soft sm:p-5">
          {tab === 'My Profile' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Avatar user={user} size="lg" />
                <div className="min-w-0">
                  <p className="truncate font-extrabold text-forest">{user?.name}</p>
                  <p className="truncate text-sm text-muted">{user?.email}</p>
                  <p className="text-xs text-muted">RentLoop ID: {user?.userId || '—'}</p>
                </div>
              </div>
              <Link to="/profile" className="inline-block text-sm font-semibold text-sage-700 hover:underline">
                Edit profile →
              </Link>
              {overdue.length > 0 && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-800" role="alert">
                  {overdue.length} overdue rental(s) need attention.
                </p>
              )}
            </div>
          )}

          {tab === 'My Listings' && (
            <div className="space-y-2">
              {items.length === 0 ? (
                <EmptyState
                  icon={LayoutGrid}
                  title="No listings yet"
                  message="Publish your first item and start earning from things you already own."
                  action={
                    <button type="button" onClick={openCreate} className="mt-1 rounded-full bg-sage-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sage-700">
                      Add a listing
                    </button>
                  }
                />
              ) : (
                items.map((item) => (
                  <div key={item._id} className="flex items-center gap-3 rounded-card border border-border-soft p-3">
                    {item.images?.[0] ? (
                      <img src={item.images[0]} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" loading="lazy" />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-sage-50 text-sage-600">
                        <LayoutGrid className="h-5 w-5" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <Link to={`/items/${item._id}`} className="block truncate font-bold text-forest transition hover:text-sage-700">
                        {item.title}
                      </Link>
                      <p className="text-xs text-muted">
                        {formatPaise(item.pricePerDayPaise)}/day · {item.location}
                      </p>
                    </div>
                    <StatusBadge status={item.isAvailable === false ? 'unavailable' : 'available'} className="hidden sm:inline-flex" />
                    <span className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={`Edit ${item.title}`}
                        className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-white px-3 py-1.5 text-xs font-semibold text-forest transition hover:border-sage-600/40 hover:text-sage-700"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(item)}
                        aria-label={`Delete ${item.title}`}
                        className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                      </button>
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'My Bookings' && (
            <ul className="space-y-2">
              {myBookings.length === 0 && (
                <li><EmptyState icon={CalendarClock} title="No bookings yet" message="When you rent something, it will show up here with dates, price and status." /></li>
              )}
              {myBookings.map((b) => <BookingRow key={b._id} booking={b} mine />)}
            </ul>
          )}

          {tab === 'Incoming Requests' && (
            <ul className="space-y-2">
              {incoming.length === 0 && (
                <li><EmptyState icon={ClipboardList} title="No incoming requests" message="Booking requests for your listings will appear here for you to accept or reject." /></li>
              )}
              {incoming.map((b) => <BookingRow key={b._id} booking={b} mine={false} />)}
            </ul>
          )}

          {tab === 'Active Rentals' && (
            <div className="space-y-3">
              {overdue.length > 0 && (
                <div className="rounded-card border border-red-200 bg-red-50 p-3 text-sm">
                  <p className="font-bold text-red-800">Overdue ({overdue.length})</p>
                  <ul className="mt-1 space-y-1">
                    {overdue.map((o) => (
                      <li key={o._id || o.booking?._id}>
                        <Link to={`/bookings/${o._id || o.booking?._id}`} className="font-medium text-sage-700 hover:underline">
                          {o._id || o.booking?._id}
                        </Link>
                        {' · late fee est. '}
                        {formatPaise(o.estimatedLateFeePaise ?? o.lateFeePaise)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <ul className="space-y-2">
                {active.length === 0 && <li className="text-sm text-muted">No active rentals.</li>}
                {active.map((b) => <BookingRow key={b._id} booking={b} mine={false} />)}
              </ul>
            </div>
          )}

          {tab === 'Completed Rentals' && (
            <ul className="space-y-2">
              {completed.length === 0 && <li className="text-sm text-muted">No completed rentals yet.</li>}
              {completed.map((b) => <BookingRow key={b._id} booking={b} mine={false} />)}
            </ul>
          )}

          {tab === 'Extension Requests' && (
            <ul className="space-y-2">
              {extensions.length === 0 && <li className="text-sm text-muted">No extension requests.</li>}
              {extensions.map((e) => (
                <li key={e._id} className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border-soft px-3 py-2.5 text-sm">
                  <span className="text-forest-light">
                    Booking{' '}
                    <Link to={`/bookings/${e.bookingId}`} className="font-semibold text-sage-700 hover:underline">{String(e.bookingId).slice(-6)}</Link>
                    {' · '}new end {formatDateTime(e.requestedEndDateTime)} · <StatusBadge status={e.status} />
                  </span>
                  {e.status === 'pending' && (
                    <Link to={`/bookings/${e.bookingId}`} className="font-semibold text-sage-700 hover:underline">Review →</Link>
                  )}
                </li>
              ))}
            </ul>
          )}

          {tab === 'Notifications' && (
            <p className="text-sm">
              <Link to="/notifications" className="font-semibold text-sage-700 hover:underline">Open notifications →</Link>
            </p>
          )}

          {tab === 'Analytics' && (
            <div className="space-y-3 text-sm">
              {analytics ? (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatCard label="Listings" value={analytics.totalListings ?? items.length} />
                  <StatCard label="Bookings" value={analytics.totalBookings ?? bookings.length} />
                  <StatCard label="Active" value={analytics.activeRentals ?? active.length} />
                  <StatCard label="Completed" value={analytics.completedRentals ?? completed.length} />
                  <StatCard label="Est. earnings" value={formatPaise(analytics.estimatedEarningsPaise ?? 0)} />
                  <StatCard label="Overdue" value={analytics.overdueCount ?? overdue.length} />
                  {analytics.monthlyRevenue?.length > 0 && (
                    <div className="col-span-2 rounded-card border border-border-soft bg-cream p-3.5">
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Monthly revenue</p>
                      {analytics.monthlyRevenue.map((m) => (
                        <p key={m.month || m._id} className="text-sm text-forest">{m.month || m._id}: {formatPaise(m.revenuePaise ?? m.totalPaise ?? 0)}</p>
                      ))}
                    </div>
                  )}
                  {analytics.topItems?.length > 0 && (
                    <div className="col-span-2 rounded-card border border-border-soft bg-cream p-3.5">
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Most rented</p>
                      {analytics.topItems.map((t) => (
                        <p key={t.itemId || t._id} className="text-sm text-forest">{t.title || t.itemId}: {t.count} bookings</p>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-muted">Analytics unavailable for now.</p>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this listing?"
        message={pendingDelete ? `"${pendingDelete.title}" will be permanently removed. This cannot be undone.` : ''}
        confirmLabel="Delete listing"
        danger
        busy={deleting}
        onConfirm={onConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <Modal open={modalOpen} title={editing ? 'Edit listing' : 'Add listing'} onClose={() => setModalOpen(false)}>
        <form onSubmit={onSave} className="space-y-5 text-sm">
          <FormSection title="Basics">
            <label className="block">
              <span className="mb-1 block font-semibold text-forest">Title</span>
              <input required placeholder="e.g. Cordless drill — 18V, two batteries" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-forest">Description</span>
              <textarea required rows={3} placeholder="Condition, what's included, pickup notes…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-semibold text-forest">Category</span>
                <input required list="rentloop-categories" placeholder="Pick or type your own" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls} />
                <datalist id="rentloop-categories">
                  {CATEGORY_SUGGESTIONS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-forest">Location (area / city)</span>
                <input required placeholder="e.g. HSR Layout, Bengaluru" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
              </label>
            </div>
          </FormSection>

          <FormSection title="Photos">
            <ImageUploader
              value={form.images}
              onChange={(urls) => setForm((f) => ({ ...f, images: urls }))}
              kind="items"
            />
            <p className="text-xs text-muted">
              Photos upload instantly and are saved with your listing. First photo is the cover — reorder with the arrows.
            </p>
          </FormSection>

          <FormSection title="Pickup location">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-semibold text-forest">Latitude</span>
                <input type="number" step="any" placeholder="12.9716" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-forest">Longitude</span>
                <input type="number" step="any" placeholder="77.5946" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block font-semibold text-forest">Pickup address</span>
              <input placeholder="Shown to the renter after booking" value={form.pickupAddress} onChange={(e) => setForm({ ...form, pickupAddress: e.target.value })} className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-forest">Nearby landmark</span>
              <input placeholder="e.g. opposite City Mall" value={form.nearbyLandmark} onChange={(e) => setForm({ ...form, nearbyLandmark: e.target.value })} className={inputCls} />
            </label>
            <p className="text-xs text-muted">Address lookup replaces manual coordinates in Phase 3.</p>
          </FormSection>

          <FormSection title="Pricing &amp; availability">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-semibold text-forest">Price / hour (₹)</span>
                <input required type="number" min="0" step="any" placeholder="100" value={form.pricePerHour} onChange={(e) => setForm({ ...form, pricePerHour: e.target.value })} className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-forest">Price / day (₹)</span>
                <input required type="number" min="0" step="any" placeholder="800" value={form.pricePerDay} onChange={(e) => setForm({ ...form, pricePerDay: e.target.value })} className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-forest">Refundable deposit (₹)</span>
                <input required type="number" min="0" step="any" placeholder="500" value={form.securityDeposit} onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })} className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-forest">Late fee / hour (₹)</span>
                <input required type="number" min="0" step="any" placeholder="50" value={form.lateFeePerHour} onChange={(e) => setForm({ ...form, lateFeePerHour: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="flex items-center gap-2 font-medium text-forest">
              <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} className="h-4 w-4 accent-[#426b58]" />
              Available for booking
            </label>
          </FormSection>

          {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800" role="alert">{formError}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" disabled={saving} className="rounded-full bg-sage-600 px-5 py-2.5 font-semibold text-white transition hover:bg-sage-700 disabled:opacity-50">
              {saving ? 'Saving…' : 'Save listing'}
            </button>
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-full border border-border-soft bg-white px-5 py-2.5 font-semibold text-forest transition hover:bg-cream">
              Cancel
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
