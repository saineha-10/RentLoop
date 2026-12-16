import { useState } from 'react'
import { BarChart3 } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { analyticsApi } from '../api/endpoints.js'
import EmptyState from './EmptyState.jsx'
import { Spinner } from './Skeleton.jsx'
import { formatPaise } from '../utils/date.js'

const STATUS_COLORS = {
  completed: '#345544',
  active: '#426b58',
  confirmed: '#54826c',
  pending: '#d97706',
  cancelled: '#78716c',
  rejected: '#dc2626',
}

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-card border border-border-soft bg-cream p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 text-lg font-extrabold text-forest">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted">{hint}</p>}
    </div>
  )
}

export default function OwnerAnalytics({ initialData, fallbackCounts = {} }) {
  const [data, setData] = useState(initialData)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function fetchRange(nextFrom, nextTo) {
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (nextFrom) params.from = new Date(`${nextFrom}T00:00:00`).toISOString()
      if (nextTo) params.to = new Date(`${nextTo}T23:59:59`).toISOString()
      const res = await analyticsApi.owner(params)
      setData(res.data.data || null)
    } catch (err) {
      setError(err.message || 'Failed to load analytics')
    } finally {
      setLoading(false)
    }
  }

  function onApply(e) {
    e.preventDefault()
    fetchRange(from, to)
  }

  function onReset() {
    setFrom('')
    setTo('')
    fetchRange('', '')
  }

  if (!data) {
    return (
      <EmptyState
        icon={BarChart3}
        title="Analytics unavailable"
        message="Analytics could not be loaded right now. Try refreshing in a moment."
      />
    )
  }

  const monthlyData = (data.monthlyRevenue || []).map((m) => ({
    month: m.month,
    revenueRupees: Math.round((m.revenuePaise || 0) / 100),
    count: m.count || 0,
  }))

  const statusData = (data.statusDistribution || []).map((s) => ({
    name: String(s.status || '').replace(/^\w/, (c) => c.toUpperCase()),
    key: s.status,
    value: s.count,
  }))

  const topItemsData = (data.topItems || []).map((t) => ({
    title: t.title.length > 18 ? `${t.title.slice(0, 18)}…` : t.title,
    bookings: t.count,
    revenueRupees: Math.round((t.revenuePaise || 0) / 100),
  }))

  return (
    <div className="space-y-5 text-sm">
      <form
        onSubmit={onApply}
        className="flex flex-wrap items-end gap-3 rounded-card border border-border-soft bg-cream p-3.5"
      >
        <label className="block text-xs">
          <span className="mb-1 block font-semibold text-forest">From</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-lg border border-border-soft bg-white px-3 py-2 text-sm text-forest focus:border-sage-600 focus:outline-none"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-semibold text-forest">To</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-lg border border-border-soft bg-white px-3 py-2 text-sm text-forest focus:border-sage-600 focus:outline-none"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full bg-sage-600 px-4 py-2 text-xs font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60"
          >
            {loading && <Spinner className="h-3.5 w-3.5 border-white/40 border-t-white" />}
            Apply filter
          </button>
          {(from || to) && (
            <button
              type="button"
              onClick={onReset}
              disabled={loading}
              className="rounded-full border border-border-soft bg-white px-4 py-2 text-xs font-semibold text-forest transition hover:bg-white/80"
            >
              Reset
            </button>
          )}
        </div>
      </form>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Listings" value={data.totalListings ?? fallbackCounts.listings ?? 0} />
        <StatCard label="Total bookings" value={data.totalBookings ?? 0} />
        <StatCard label="Active rentals" value={data.activeRentals ?? fallbackCounts.active ?? 0} />
        <StatCard label="Completed" value={data.completedRentals ?? fallbackCounts.completed ?? 0} />
        <StatCard
          label="Est. earnings"
          value={formatPaise(data.estimatedEarningsPaise ?? 0)}
          hint="Excludes refundable deposits"
        />
        <StatCard
          label="Rental utilization"
          value={`${data.utilizationPercent ?? 0}%`}
          hint={`${data.bookedHours ?? 0}h / ${data.availableHours ?? 0}h`}
        />
        <StatCard label="Overdue" value={data.overdueCount ?? fallbackCounts.overdue ?? 0} />
      </div>

      {data.totalBookings === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No booking data in this period"
          message="Once renters book your listings, revenue, status, and item performance charts will appear here."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-card border border-border-soft bg-cream p-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sage-700">
              Monthly rental revenue (₹)
            </h3>
            {monthlyData.length === 0 ? (
              <p className="py-12 text-center text-xs text-muted">No confirmed or completed revenue yet.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8df" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#3c4f45' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#3c4f45' }} />
                    <Tooltip
                      formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Revenue']}
                    />
                    <Bar dataKey="revenueRupees" fill="#426b58" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-card border border-border-soft bg-cream p-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sage-700">
              Booking status distribution
            </h3>
            {statusData.length === 0 ? (
              <p className="py-12 text-center text-xs text-muted">No status data available.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {statusData.map((entry) => (
                        <Cell key={entry.key} fill={STATUS_COLORS[entry.key] || '#54826c'} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-card border border-border-soft bg-cream p-4 lg:col-span-2">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-sage-700">
              Top-performing rental items
            </h3>
            {topItemsData.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted">No item booking data yet.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topItemsData} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8df" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#3c4f45' }} />
                    <YAxis type="category" dataKey="title" width={130} tick={{ fontSize: 12, fill: '#26352d' }} />
                    <Tooltip />
                    <Bar dataKey="bookings" name="Bookings" fill="#54826c" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
