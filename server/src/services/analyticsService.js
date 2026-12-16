const Item = require('../models/Item')
const Booking = require('../models/Booking')

const DEFAULT_WINDOW_DAYS = 30

async function ownerAnalytics(ownerId, { from, to } = {}) {
  const itemDocs = await Item.find({ owner: ownerId }).select('_id title')
  const ids = itemDocs.map((i) => i._id)
  const titleById = new Map(itemDocs.map((i) => [String(i._id), i.title]))

  const now = new Date()
  const windowEnd = to ? new Date(to) : now
  const windowStart = from
    ? new Date(from)
    : new Date(windowEnd.getTime() - DEFAULT_WINDOW_DAYS * 24 * 3600000)

  const dateFilter = {}
  if (from) dateFilter.$gte = new Date(from)
  if (to) dateFilter.$lte = new Date(to)
  const bookingFilter = { item: { $in: ids } }
  if (Object.keys(dateFilter).length) bookingFilter.startDateTime = dateFilter

  const [totalBookings, activeRentals, completedRentals] = await Promise.all([
    Booking.countDocuments(bookingFilter),
    Booking.countDocuments({ ...bookingFilter, status: 'active' }),
    Booking.countDocuments({ ...bookingFilter, status: 'completed' }),
  ])

  const earningsAgg = await Booking.aggregate([
    { $match: { ...bookingFilter, status: { $in: ['completed', 'confirmed', 'active'] } } },
    {
      $group: {
        _id: null,
        total: { $sum: '$totalPricePaise' },
      },
    },
  ])
  const estimatedEarningsPaise = earningsAgg[0]?.total || 0

  const monthly = await Booking.aggregate([
    { $match: { ...bookingFilter, status: { $in: ['completed', 'confirmed', 'active'] } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$startDateTime' } },
        revenuePaise: { $sum: '$totalPricePaise' },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ])
  const monthlyRevenue = monthly.map((m) => ({
    month: m._id,
    revenuePaise: m.revenuePaise,
    count: m.count,
  }))

  const statusAgg = await Booking.aggregate([
    { $match: bookingFilter },
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ])
  const statusDistribution = statusAgg.map((s) => ({
    status: s._id,
    count: s.count,
  }))

  const top = await Booking.aggregate([
    { $match: bookingFilter },
    {
      $group: {
        _id: '$item',
        count: { $sum: 1 },
        revenuePaise: {
          $sum: {
            $cond: [{ $in: ['$status', ['completed', 'confirmed', 'active']] }, '$totalPricePaise', 0],
          },
        },
      },
    },
    { $sort: { count: -1, revenuePaise: -1 } },
    { $limit: 5 },
  ])
  const topItems = top.map((t) => ({
    itemId: String(t._id),
    title: titleById.get(String(t._id)) || 'Item',
    count: t.count,
    revenuePaise: t.revenuePaise,
  }))

  const overdueCount = await Booking.countDocuments({
    ...bookingFilter,
    status: 'active',
    endDateTime: { $lt: now },
  })

  // Utilization: booked hours overlapping [windowStart, windowEnd] / (listings * windowHours)
  const validWindow =
    !Number.isNaN(windowStart.getTime()) &&
    !Number.isNaN(windowEnd.getTime()) &&
    windowEnd > windowStart
  const windowHours = validWindow ? (windowEnd.getTime() - windowStart.getTime()) / 3600000 : 0
  const availableHours = Math.round(itemDocs.length * windowHours * 10) / 10

  let bookedHours = 0
  if (validWindow && itemDocs.length > 0) {
    const overlapping = await Booking.find({
      item: { $in: ids },
      status: { $in: ['confirmed', 'active', 'completed'] },
      startDateTime: { $lt: windowEnd },
      endDateTime: { $gt: windowStart },
    }).select('startDateTime endDateTime')

    let totalMs = 0
    for (const b of overlapping) {
      const s = Math.max(new Date(b.startDateTime).getTime(), windowStart.getTime())
      const e = Math.min(new Date(b.endDateTime).getTime(), windowEnd.getTime())
      if (e > s) totalMs += e - s
    }
    bookedHours = Math.round((totalMs / 3600000) * 10) / 10
  }

  const utilizationPercent =
    availableHours > 0 ? Math.min(100, Math.round((bookedHours / availableHours) * 1000) / 10) : 0

  return {
    totalListings: itemDocs.length,
    totalBookings,
    activeRentals,
    completedRentals,
    estimatedEarningsPaise,
    monthlyRevenue,
    statusDistribution,
    topItems,
    overdueCount,
    utilizationPercent,
    bookedHours,
    availableHours,
    period: validWindow
      ? { from: windowStart.toISOString(), to: windowEnd.toISOString() }
      : null,
  }
}

module.exports = { ownerAnalytics }
