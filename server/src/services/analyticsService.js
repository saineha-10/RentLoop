const Item = require('../models/Item')
const Booking = require('../models/Booking')

async function ownerAnalytics(ownerId, { from, to } = {}) {
  const itemIds = await Item.find({ owner: ownerId }).select('_id title')
  const ids = itemIds.map((i) => i._id)
  const titleById = new Map(itemIds.map((i) => [String(i._id), i.title]))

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

  const top = await Booking.aggregate([
    { $match: bookingFilter },
    { $group: { _id: '$item', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 5 },
  ])
  const topItems = top.map((t) => ({
    itemId: String(t._id),
    title: titleById.get(String(t._id)) || 'Item',
    count: t.count,
  }))

  const overdueCount = await Booking.countDocuments({
    ...bookingFilter,
    status: 'active',
    endDateTime: { $lt: new Date() },
  })

  return {
    totalListings: itemIds.length,
    totalBookings,
    activeRentals,
    completedRentals,
    estimatedEarningsPaise,
    monthlyRevenue,
    topItems,
    overdueCount,
  }
}

module.exports = { ownerAnalytics }
