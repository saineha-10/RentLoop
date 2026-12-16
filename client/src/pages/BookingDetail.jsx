import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { bookingApi } from '../api/endpoints.js'
import { useAuth } from '../context/AuthContext.jsx'
import QrCode from '../components/QrCode.jsx'
import { formatDateTime, formatPaise, toDateTimeLocal } from '../utils/date.js'

const STATUS_STYLES = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-sky-100 text-sky-800',
  active: 'bg-indigo-100 text-indigo-800',
  completed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-slate-200 text-slate-700',
  rejected: 'bg-red-100 text-red-800',
}

export default function BookingDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [revealed, setRevealed] = useState(null) // { pickupCode?, returnCode?, message? }
  const [extensions, setExtensions] = useState([])
  const [pickupOtp, setPickupOtp] = useState('')
  const [returnOtp, setReturnOtp] = useState('')
  const [newEnd, setNewEnd] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const res = await bookingApi.get(id)
      const b = res.data.data?.booking || res.data.data
      setBooking(b)
      try {
        const eRes = await bookingApi.extensions(id)
        const list = eRes.data.data?.extensions || eRes.data.data || []
        setExtensions(Array.isArray(list) ? list : [])
      } catch {
        setExtensions([])
      }
    } catch (err) {
      setError(err.message || 'Failed to load booking')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function run(fn) {
    setActionError('')
    setBusy(true)
    try {
      const res = await fn()
      const data = res.data.data
      if (data?.pickupCode || data?.returnCode || data?.code) {
        setRevealed({
          pickupCode: data.pickupCode || data.code,
          returnCode: data.returnCode || data.code,
        })
      }
      await load()
      return data
    } catch (err) {
      setActionError(err.message || 'Action failed')
      throw err
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="max-w-5xl mx-auto px-4 py-16 text-slate-500">Loading…</div>
  if (error) return <div className="max-w-5xl mx-auto px-4 py-16 text-red-600">{error}</div>
  if (!booking) return <div className="max-w-5xl mx-auto px-4 py-16 text-slate-500">Booking not found.</div>

  const item = typeof booking.item === 'object' ? booking.item : null
  const itemId = item?._id || booking.item
  const renterId = typeof booking.renter === 'object' ? booking.renter?._id : booking.renter
  const ownerId = typeof booking.owner === 'object' ? booking.owner?._id : booking.owner || item?.owner?._id || item?.owner
  const isRenter = user && renterId === user._id
  const isOwner = user && ownerId === user._id
  const isParticipant = isRenter || isOwner
  const meetup = booking.meetup || booking.participantInfo
  const pickupAddress = meetup?.pickupAddress || item?.pickupAddress
  const nearbyLandmark = meetup?.nearbyLandmark || item?.nearbyLandmark

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <Link to="/dashboard" className="text-sm text-indigo-600 hover:underline">← Dashboard</Link>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {item?.title || 'Booking'}
            </h1>
            <p className="text-sm text-slate-500">
              {formatDateTime(booking.startDateTime)} → {formatDateTime(booking.endDateTime)}
            </p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide ${STATUS_STYLES[booking.status] || 'bg-slate-100 text-slate-700'}`}>
            {booking.status}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p className="text-xs text-slate-500">Rental total</p>
            <p className="font-semibold">{formatPaise(booking.totalPricePaise)}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p className="text-xs text-slate-500">Deposit</p>
            <p className="font-semibold">{formatPaise(booking.securityDepositPaise)}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p className="text-xs text-slate-500">Late fee</p>
            <p className="font-semibold">{formatPaise(booking.lateFeePaise || 0)}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p className="text-xs text-slate-500">Billable hours</p>
            <p className="font-semibold">{booking.billableHours}</p>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Item: {itemId ? <Link to={`/items/${itemId}`} className="text-indigo-600 hover:underline">View item</Link> : '—'}
          {' · '}Final total: <strong>{formatPaise((booking.totalPricePaise || 0) + (booking.lateFeePaise || 0))}</strong>
          {' '}(deposit excluded)
        </p>

        {isParticipant && (pickupAddress || nearbyLandmark) && ['confirmed', 'active', 'completed'].includes(booking.status) && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 text-sm space-y-1">
            <p className="font-medium text-indigo-900">Meetup details</p>
            {pickupAddress && <p>Pickup address: {pickupAddress}</p>}
            {nearbyLandmark && <p>Nearby landmark: {nearbyLandmark}</p>}
            {meetup?.renterName && <p>Renter: {meetup.renterName}</p>}
            {meetup?.ownerName && <p>Owner: {meetup.ownerName}</p>}
            {meetup?.mapsUrl && (
              <p><a href={meetup.mapsUrl} target="_blank" rel="noreferrer" className="text-indigo-700 underline">Open in Maps</a></p>
            )}
          </div>
        )}

        {revealed && (revealed.pickupCode || revealed.returnCode) && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex flex-col sm:flex-row gap-4 items-center">
            <QrCode value={revealed.pickupCode || revealed.returnCode} />
            <div className="text-sm space-y-1">
              <p className="font-medium text-emerald-900">Your one-time code</p>
              {revealed.pickupCode && <p>Pickup code: <code className="font-mono font-bold text-lg">{revealed.pickupCode}</code></p>}
              {revealed.returnCode && <p>Return code: <code className="font-mono font-bold text-lg">{revealed.returnCode}</code></p>}
              <p className="text-emerald-700">Share it only at handover. It expires and can be used once.</p>
            </div>
          </div>
        )}

        {actionError && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">{actionError}</p>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {isOwner && booking.status === 'pending' && (
            <>
              <button type="button" disabled={busy} onClick={() => run(() => bookingApi.confirm(id))} className="px-4 py-2 rounded-md bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500 disabled:opacity-50">
                Confirm booking
              </button>
              <button type="button" disabled={busy} onClick={() => run(() => bookingApi.reject(id))} className="px-4 py-2 rounded-md bg-red-600 text-white text-sm font-medium hover:bg-red-500 disabled:opacity-50">
                Reject
              </button>
            </>
          )}
          {isRenter && ['pending', 'confirmed'].includes(booking.status) && (
            <button type="button" disabled={busy} onClick={() => run(() => bookingApi.cancel(id))} className="px-4 py-2 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50">
              Cancel booking
            </button>
          )}
          {isOwner && booking.status === 'confirmed' && (
            <button type="button" disabled={busy} onClick={() => run(() => bookingApi.regeneratePickup(id))} className="px-3 py-2 rounded-md border border-slate-300 bg-white text-sm">
              Regenerate pickup code
            </button>
          )}
          {isRenter && booking.status === 'active' && (
            <button type="button" disabled={busy} onClick={() => run(() => bookingApi.regenerateReturn(id))} className="px-3 py-2 rounded-md border border-slate-300 bg-white text-sm">
              Regenerate return code
            </button>
          )}
        </div>
      </div>

      {isParticipant && booking.status === 'confirmed' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="font-semibold text-slate-900">Verify pickup (renter)</h2>
          <p className="text-sm text-slate-600">Enter the 6-digit pickup code shown to the owner at confirm.</p>
          <form
            className="flex gap-2"
            onSubmit={(e) => { e.preventDefault(); run(() => bookingApi.verifyPickup(id, { otp: pickupOtp })) }}
          >
            <input value={pickupOtp} onChange={(e) => setPickupOtp(e.target.value)} required inputMode="numeric" placeholder="Pickup OTP" className="flex-1 border border-slate-300 rounded-md px-3 py-2" />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-md bg-indigo-600 text-white font-medium hover:bg-indigo-500 disabled:opacity-50">
              Verify pickup
            </button>
          </form>
        </div>
      )}

      {isParticipant && booking.status === 'active' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="font-semibold text-slate-900">Verify return (owner)</h2>
          <p className="text-sm text-slate-600">Enter the return code shown to the renter at pickup. Late fees are added automatically.</p>
          <form
            className="flex gap-2"
            onSubmit={(e) => { e.preventDefault(); run(() => bookingApi.verifyReturn(id, { otp: returnOtp })) }}
          >
            <input value={returnOtp} onChange={(e) => setReturnOtp(e.target.value)} required inputMode="numeric" placeholder="Return OTP" className="flex-1 border border-slate-300 rounded-md px-3 py-2" />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-md bg-emerald-600 text-white font-medium hover:bg-emerald-500 disabled:opacity-50">
              Verify return
            </button>
          </form>

          {isRenter && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <p className="font-medium text-slate-900 text-sm">Request extension</p>
              <form
                className="flex flex-col sm:flex-row gap-2"
                onSubmit={(e) => { e.preventDefault(); run(() => bookingApi.extendRequest(id, { newEndDateTime: new Date(newEnd).toISOString() })) }}
              >
                <input type="datetime-local" required value={newEnd} onChange={(e) => setNewEnd(e.target.value)} className="flex-1 border border-slate-300 rounded-md px-3 py-2" />
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50">
                  Request extension
                </button>
              </form>
              <p className="text-xs text-slate-500">Current end: {formatDateTime(booking.endDateTime)} · {toDateTimeLocal(booking.endDateTime)}</p>
            </div>
          )}
        </div>
      )}

      {extensions.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="font-semibold text-slate-900">Extension requests</h2>
          <ul className="space-y-2">
            {extensions.map((ext) => (
              <li key={ext._id} className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 rounded-lg px-3 py-2 text-sm">
                <span>New end: {formatDateTime(ext.requestedEndDateTime)} · <strong>{ext.status}</strong></span>
                {isOwner && ext.status === 'pending' && booking.status === 'active' && (
                  <span className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => run(() => bookingApi.approveExtension(id))} className="px-3 py-1 rounded-md bg-emerald-600 text-white text-xs font-medium disabled:opacity-50">Approve</button>
                    <button type="button" disabled={busy} onClick={() => run(() => bookingApi.rejectExtension(id))} className="px-3 py-1 rounded-md bg-red-600 text-white text-xs font-medium disabled:opacity-50">Reject</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
