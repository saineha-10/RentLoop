import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarClock,
  Camera,
  CheckCircle2,
  KeyRound,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react'

const QrScannerModal = lazy(() => import('../components/QrScannerModal.jsx'))
import { bookingApi, reviewApi } from '../api/endpoints.js'
import { useAuth } from '../context/AuthContext.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import QrCode from '../components/QrCode.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import ReviewForm from '../components/ReviewForm.jsx'
import { RatingStars } from '../components/RatingStars.jsx'
import { SkeletonRow, Spinner } from '../components/Skeleton.jsx'
import { formatDateTime, formatPaise, toDateTimeLocal } from '../utils/date.js'

const inputCls =
  'w-full rounded-lg border border-border-soft bg-white px-3 py-2.5 text-sm text-forest transition focus:border-sage-600 focus:ring-2 focus:ring-sage-100 focus:outline-none'

export default function BookingDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const outlet = useOutletContext()
  const showToast = outlet?.showToast

  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [revealed, setRevealed] = useState(null)
  const [extensions, setExtensions] = useState([])
  const [pickupOtp, setPickupOtp] = useState('')
  const [returnOtp, setReturnOtp] = useState('')
  const [newEnd, setNewEnd] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmAction, setConfirmAction] = useState(null)
  const [scannerMode, setScannerMode] = useState(null) // 'pickup' | 'return' | null
  const [reviewSuccess, setReviewSuccess] = useState('')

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

  async function run(fn, successMessage) {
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
      if (successMessage) {
        showToast?.({ type: 'success', message: successMessage })
      }
      await load()
      return data
    } catch (err) {
      const msg = err.message || 'Action failed'
      setActionError(msg)
      showToast?.({ type: 'error', message: msg })
      throw err
    } finally {
      setBusy(false)
    }
  }

  async function saveReview(payload) {
    setReviewSuccess('')
    try {
      const data = await run(
        () => (booking.review ? reviewApi.update(booking.review._id, payload) : reviewApi.createForBooking(id, payload)),
      )
      const summary = data?.itemRatingSummary
      setReviewSuccess(
        summary?.count
          ? `Review saved. This item is now rated ${Number(summary.average).toFixed(1)} from ${summary.count} verified review${summary.count === 1 ? '' : 's'}.`
          : 'Review saved.',
      )
    } catch {
      // run() already presents the server error in the review form and toast.
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-3 px-4 py-8" role="status" aria-label="Loading booking">
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <p className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {error}
        </p>
      </div>
    )
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-muted">
        Booking not found.
      </div>
    )
  }

  const item = typeof booking.item === 'object' ? booking.item : null
  const itemId = item?._id || booking.item
  const renterId = typeof booking.renter === 'object' ? booking.renter?._id : booking.renter
  const ownerId =
    typeof booking.owner === 'object'
      ? booking.owner?._id
      : booking.owner || item?.owner?._id || item?.owner
  const isRenter = user && renterId === user._id
  const isOwner = user && ownerId === user._id
  const isParticipant = isRenter || isOwner
  const meetup = booking.meetup || booking.participantInfo
  const pickupAddress = meetup?.pickupAddress || item?.pickupAddress
  const nearbyLandmark = meetup?.nearbyLandmark || item?.nearbyLandmark
  const canManageReview = isRenter && (booking.reviewEligible || booking.review)

  return (
    <div className="animate-fade-up mx-auto max-w-5xl space-y-5 px-4 py-6 sm:py-8">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-sage-700 transition hover:text-sage-600"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Dashboard
      </Link>

      <div className="space-y-4 rounded-card border border-border-soft bg-white p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-forest sm:text-2xl">
              {item?.title || 'Booking'}
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
              <CalendarClock className="h-4 w-4 shrink-0 text-sage-600" aria-hidden="true" />
              <span>
                {formatDateTime(booking.startDateTime)} → {formatDateTime(booking.endDateTime)}
              </span>
            </p>
          </div>
          <StatusBadge status={booking.status} />
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
          <div className="rounded-lg border border-sage-600/25 bg-sage-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Rental total</p>
            <p className="mt-0.5 font-extrabold text-sage-700">{formatPaise(booking.totalPricePaise)}</p>
          </div>
          <div className="rounded-lg border border-border-soft bg-cream p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Refundable deposit</p>
            <p className="mt-0.5 font-extrabold text-forest">{formatPaise(booking.securityDepositPaise)}</p>
          </div>
          <div className="rounded-lg border border-border-soft bg-cream p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Late fee</p>
            <p className="mt-0.5 font-extrabold text-forest">{formatPaise(booking.lateFeePaise || 0)}</p>
          </div>
          <div className="rounded-lg border border-border-soft bg-cream p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Billable hours</p>
            <p className="mt-0.5 font-extrabold text-forest">{booking.billableHours}</p>
          </div>
        </div>

        <p className="text-sm text-forest-light">
          Item:{' '}
          {itemId ? (
            <Link to={`/items/${itemId}`} className="font-semibold text-sage-700 hover:underline">
              View listing
            </Link>
          ) : (
            '—'
          )}
          {' · '}Final total:{' '}
          <strong className="text-forest">
            {formatPaise((booking.totalPricePaise || 0) + (booking.lateFeePaise || 0))}
          </strong>{' '}
          <span className="text-xs text-muted">(deposit excluded)</span>
        </p>

        {isParticipant &&
          (pickupAddress || nearbyLandmark || meetup?.renterPhone || meetup?.ownerPhone) &&
          ['confirmed', 'active', 'completed'].includes(booking.status) && (
            <div className="space-y-1.5 rounded-card border border-sage-600/25 bg-sage-50 p-4 text-sm text-forest">
              <p className="flex items-center gap-1.5 font-bold text-sage-700">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> Meetup details
              </p>
              {pickupAddress && (
                <p>
                  <span className="font-semibold">Pickup address:</span> {pickupAddress}
                </p>
              )}
              {nearbyLandmark && (
                <p>
                  <span className="font-semibold">Nearby landmark:</span> {nearbyLandmark}
                </p>
              )}
              {meetup?.renterName && (
                <p>
                  <span className="font-semibold">Renter:</span> {meetup.renterName}
                </p>
              )}
              {meetup?.renterPhone && (
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-sage-700" aria-hidden="true" />
                  <span className="font-semibold">Renter phone:</span> {meetup.renterPhone}
                </p>
              )}
              {meetup?.ownerName && (
                <p>
                  <span className="font-semibold">Owner:</span> {meetup.ownerName}
                </p>
              )}
              {meetup?.ownerPhone && (
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-sage-700" aria-hidden="true" />
                  <span className="font-semibold">Owner phone:</span> {meetup.ownerPhone}
                </p>
              )}
              {meetup?.mapsUrl && (
                <p className="pt-0.5">
                  <a
                    href={meetup.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-sage-700 underline hover:text-sage-600"
                  >
                    Open in Google Maps →
                  </a>
                </p>
              )}
            </div>
          )}

        {revealed && (revealed.pickupCode || revealed.returnCode) && (
          <div className="flex flex-col items-center gap-4 rounded-card border border-sage-600/30 bg-sage-50 p-4 sm:flex-row">
            <QrCode value={revealed.pickupCode || revealed.returnCode} />
            <div className="space-y-1 text-sm">
              <p className="flex items-center gap-1.5 font-bold text-sage-700">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Your one-time handover code
              </p>
              {revealed.pickupCode && (
                <p className="text-forest">
                  Pickup code:{' '}
                  <code className="rounded bg-white px-2 py-0.5 font-mono text-lg font-extrabold text-forest ring-1 ring-border-soft">
                    {revealed.pickupCode}
                  </code>
                </p>
              )}
              {revealed.returnCode && (
                <p className="text-forest">
                  Return code:{' '}
                  <code className="rounded bg-white px-2 py-0.5 font-mono text-lg font-extrabold text-forest ring-1 ring-border-soft">
                    {revealed.returnCode}
                  </code>
                </p>
              )}
              <p className="text-xs text-muted">
                Share this code only at handover. It expires after 24 hours and works once.
              </p>
            </div>
          </div>
        )}

        {actionError && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {actionError}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {isOwner && booking.status === 'pending' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => bookingApi.confirm(id), 'Booking confirmed. Share the pickup code at handover.')}
                className="inline-flex items-center gap-1.5 rounded-full bg-sage-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-50"
              >
                {busy && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Confirm booking
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmAction({ type: 'reject' })}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-red-700 disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" /> Reject
              </button>
            </>
          )}

          {isRenter && ['pending', 'confirmed'].includes(booking.status) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmAction({ type: 'cancel' })}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" /> Cancel booking
            </button>
          )}

          {isOwner && booking.status === 'confirmed' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => bookingApi.regeneratePickup(id), 'New pickup code generated.')}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-white px-4 py-2.5 text-sm font-semibold text-forest transition hover:border-sage-600/40 hover:text-sage-700 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Regenerate pickup code
            </button>
          )}

          {isRenter && booking.status === 'active' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => bookingApi.regenerateReturn(id), 'New return code generated.')}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-white px-4 py-2.5 text-sm font-semibold text-forest transition hover:border-sage-600/40 hover:text-sage-700 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Regenerate return code
            </button>
          )}
        </div>
      </div>

      {isRenter && booking.status === 'confirmed' && (
        <div className="space-y-3 rounded-card border border-border-soft bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-forest">
              <KeyRound className="h-5 w-5 text-sage-600" aria-hidden="true" /> Verify pickup (renter)
            </h2>
            <button
              type="button"
              disabled={busy}
              onClick={() => setScannerMode('pickup')}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-cream px-3.5 py-1.5 text-xs font-bold text-forest transition hover:border-sage-600/40 hover:text-sage-700 disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5 text-sage-600" aria-hidden="true" /> Scan QR code
            </button>
          </div>
          <p className="text-sm text-muted">
            Scan the owner&apos;s QR code or enter the 6-digit pickup code shown to the owner when the booking was confirmed.
          </p>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault()
              run(() => bookingApi.verifyPickup(id, { otp: pickupOtp }), 'Pickup verified — rental is now active.')
            }}
          >
            <input
              value={pickupOtp}
              onChange={(e) => setPickupOtp(e.target.value)}
              required
              inputMode="numeric"
              placeholder="6-digit pickup OTP"
              className={`${inputCls} sm:flex-1`}
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-50"
            >
              Verify pickup
            </button>
          </form>
        </div>
      )}

      {isParticipant && booking.status === 'active' && (
        <div className="space-y-4 rounded-card border border-border-soft bg-white p-5 shadow-soft">
          {isOwner && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-bold text-forest">
                  <KeyRound className="h-5 w-5 text-sage-600" aria-hidden="true" /> Verify return (owner)
                </h2>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setScannerMode('return')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-cream px-3.5 py-1.5 text-xs font-bold text-forest transition hover:border-sage-600/40 hover:text-sage-700 disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5 text-sage-600" aria-hidden="true" /> Scan QR code
                </button>
              </div>
              <p className="text-sm text-muted">
                Scan the renter&apos;s QR code or enter the 6-digit return code shown to the renter at pickup. Any overdue late fees are calculated automatically.
              </p>
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  run(() => bookingApi.verifyReturn(id, { otp: returnOtp }), 'Return verified — rental completed.')
                }}
              >
                <input
                  value={returnOtp}
                  onChange={(e) => setReturnOtp(e.target.value)}
                  required
                  inputMode="numeric"
                  placeholder="6-digit return OTP"
                  className={`${inputCls} sm:flex-1`}
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-50"
                >
                  Verify return
                </button>
              </form>
            </div>
          )}

          {isRenter && (
            <div className={`space-y-2 ${isOwner ? 'border-t border-border-soft pt-4' : ''}`}>
              <p className="text-sm font-bold text-forest">Request extension</p>
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  run(
                    () => bookingApi.extendRequest(id, { newEndDateTime: new Date(newEnd).toISOString() }),
                    'Extension request sent to owner.',
                  )
                }}
              >
                <input
                  type="datetime-local"
                  required
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                  className={`${inputCls} sm:flex-1`}
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center justify-center rounded-full border border-border-soft bg-cream px-5 py-2.5 text-sm font-bold text-forest transition hover:border-sage-600/40 hover:text-sage-700 disabled:opacity-50"
                >
                  Request extension
                </button>
              </form>
              <p className="text-xs text-muted">
                Current end: {formatDateTime(booking.endDateTime)} ({toDateTimeLocal(booking.endDateTime)})
              </p>
            </div>
          )}
        </div>
      )}

      {extensions.length > 0 && (
        <div className="space-y-3 rounded-card border border-border-soft bg-white p-5 shadow-soft">
          <h2 className="font-bold text-forest">Extension requests</h2>
          <ul className="space-y-2">
            {extensions.map((ext) => (
              <li
                key={ext._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-soft bg-cream px-3.5 py-2.5 text-sm"
              >
                <span className="flex flex-wrap items-center gap-2 text-forest-light">
                  <span>New end: {formatDateTime(ext.requestedEndDateTime)}</span>
                  <StatusBadge status={ext.status} />
                </span>
                {isOwner && ext.status === 'pending' && booking.status === 'active' && (
                  <span className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => bookingApi.approveExtension(id), 'Extension approved.')}
                      className="rounded-full bg-sage-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-sage-700 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmAction({ type: 'rejectExtension' })}
                      className="rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {canManageReview && (
        <ReviewForm
          key={booking.review?._id || 'new'}
          review={booking.review}
          busy={busy}
          error={actionError}
          success={reviewSuccess}
          onSubmit={saveReview}
          onDelete={() => setConfirmAction({ type: 'deleteReview' })}
        />
      )}

      {isOwner && booking.review && (
        <section className="space-y-2 rounded-card border border-border-soft bg-white p-5 shadow-soft" aria-label="Renter review">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-forest">Renter review</h2>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-sage-700">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified rental
            </span>
          </div>
          <RatingStars rating={booking.review.rating} />
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-forest-light">{booking.review.comment}</p>
        </section>
      )}

      <ConfirmDialog
        open={!!confirmAction}
        title={
          confirmAction?.type === 'cancel'
            ? 'Cancel this booking?'
            : confirmAction?.type === 'reject'
              ? 'Reject this booking request?'
              : confirmAction?.type === 'deleteReview'
                ? 'Delete your review?'
              : 'Reject this extension request?'
        }
        message={
          confirmAction?.type === 'cancel'
            ? 'Your reserved time slot will be released immediately.'
            : confirmAction?.type === 'reject'
              ? 'The renter will be notified that the request was declined.'
              : confirmAction?.type === 'deleteReview'
                ? 'This will remove your rating and written review. This action cannot be undone.'
              : 'The original return time will remain unchanged.'
        }
        confirmLabel={
          confirmAction?.type === 'cancel'
            ? 'Cancel booking'
            : confirmAction?.type === 'deleteReview'
              ? 'Delete review'
              : 'Reject'
        }
        danger
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          const action = confirmAction?.type
          setConfirmAction(null)
          if (action === 'cancel') await run(() => bookingApi.cancel(id), 'Booking cancelled.')
          else if (action === 'reject') await run(() => bookingApi.reject(id), 'Booking rejected.')
          else if (action === 'rejectExtension') await run(() => bookingApi.rejectExtension(id), 'Extension rejected.')
          else if (action === 'deleteReview') {
            try {
              const data = await run(() => reviewApi.remove(booking.review._id))
              const summary = data?.itemRatingSummary
              setReviewSuccess(
                summary?.count
                  ? `Review deleted. This item is now rated ${Number(summary.average).toFixed(1)} from ${summary.count} verified review${summary.count === 1 ? '' : 's'}.`
                  : 'Review deleted. This item has no reviews yet.',
              )
            } catch {
              // run() already presents the error.
            }
          }
        }}
      />
      {scannerMode && (
        <Suspense fallback={null}>
          <QrScannerModal
            open={!!scannerMode}
            title={scannerMode === 'pickup' ? 'Scan pickup QR code' : 'Scan return QR code'}
            onClose={() => setScannerMode(null)}
            onScan={async (otp) => {
              const mode = scannerMode
              setScannerMode(null)
              if (mode === 'pickup') {
                setPickupOtp(otp)
                await run(() => bookingApi.verifyPickup(id, { otp }), 'Pickup verified — rental is now active.')
              } else if (mode === 'return') {
                setReturnOtp(otp)
                await run(() => bookingApi.verifyReturn(id, { otp }), 'Return verified — rental completed.')
              }
            }}
          />
        </Suspense>
      )}
    </div>
  )
}
