import { useState } from 'react'
import { bookingApi } from '../api/endpoints.js'
import { formatPaise } from '../utils/date.js'

export default function BookingForm({ item, onBooked }) {
  const [startDateTime, setStartDateTime] = useState('')
  const [endDateTime, setEndDateTime] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)

  const billableHours = (() => {
    if (!startDateTime || !endDateTime) return null
    const ms = new Date(endDateTime) - new Date(startDateTime)
    if (Number.isNaN(ms) || ms <= 0) return null
    return Math.ceil(ms / 3600000)
  })()

  const smartTotal = (() => {
    if (billableHours == null) return null
    const hourly = item.pricePerHourPaise
    const daily = item.pricePerDayPaise
    let best = Infinity
    for (let k = 0; k <= Math.floor(billableHours / 24); k++) {
      const total = k * daily + (billableHours - 24 * k) * hourly
      if (total < best) best = total
    }
    return best
  })()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setResult(null)
    setSubmitting(true)
    try {
      const res = await bookingApi.create({
        itemId: item._id,
        startDateTime: new Date(startDateTime).toISOString(),
        endDateTime: new Date(endDateTime).toISOString(),
      })
      setResult(res.data.data)
      onBooked?.(res.data.data)
    } catch (err) {
      setError(err.message || 'Booking failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-semibold text-forest mb-1" htmlFor="start">
          Pickup (start)
        </label>
        <input
          id="start"
          type="datetime-local"
          required
          value={startDateTime}
          onChange={(e) => setStartDateTime(e.target.value)}
          className="w-full rounded-lg border border-border-soft bg-white px-3 py-2.5 text-forest transition focus:border-sage-600"
        />
      </div>
      <div>
        <label className="block text-sm font-semibold text-forest mb-1" htmlFor="end">
          Return (end)
        </label>
        <input
          id="end"
          type="datetime-local"
          required
          value={endDateTime}
          onChange={(e) => setEndDateTime(e.target.value)}
          className="w-full rounded-lg border border-border-soft bg-white px-3 py-2.5 text-forest transition focus:border-sage-600"
        />
      </div>

      {billableHours != null && (
        <div className="space-y-1 rounded-lg border border-border-soft bg-cream p-3 text-sm">
          <p className="text-forest-light">
            Billable hours: <strong className="text-forest">{billableHours}</strong>
          </p>
          <p className="text-forest-light">
            Estimated rental: <strong className="text-sage-700">{formatPaise(smartTotal)}</strong>
          </p>
          <p className="text-muted">
            + {formatPaise(item.securityDepositPaise)} refundable deposit (shown for reference; charged
            total is server-calculated)
          </p>
          {billableHours * item.pricePerHourPaise > smartTotal && (
            <p className="font-medium text-sage-700">
              Daily-rate saving applied:{' '}
              {formatPaise(billableHours * item.pricePerHourPaise - smartTotal)}
            </p>
          )}
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-1 rounded-lg border border-sage-600/25 bg-sage-50 px-3 py-2 text-sm text-forest">
          <p className="font-semibold text-sage-700">Booking created — status: {result.booking?.status || result.status}</p>
          <p>
            Total: {formatPaise(result.booking?.totalPricePaise ?? result.totalPricePaise)} (+ deposit{' '}
            {formatPaise(result.booking?.securityDepositPaise ?? result.securityDepositPaise)})
          </p>
          <p className="text-sage-700">Waiting for the owner to confirm.</p>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-sage-600 px-4 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-50"
      >
        {submitting ? 'Booking…' : 'Request booking'}
      </button>
      <p className="text-xs text-muted">
        Minimum 1 hour. Adjacent slots are allowed. Prices are finalized by the server.
      </p>
    </form>
  )
}
