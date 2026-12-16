const Booking = require('../models/Booking')
const { overlaps } = require('../utils/dates')

/**
 * Returns true if a blocking booking overlaps [start, end) for the item.
 * Half-open intervals: adjacent bookings (end == start) do NOT conflict.
 */
async function hasConflict(itemId, startDateTime, endDateTime, { excludeBookingId, session } = {}) {
  const query = {
    item: itemId,
    status: { $in: ['pending', 'confirmed', 'active'] },
    startDateTime: { $lt: new Date(endDateTime) },
    endDateTime: { $gt: new Date(startDateTime) },
  }
  if (excludeBookingId) query._id = { $ne: excludeBookingId }
  const opts = session ? { session } : {}
  const found = await Booking.findOne(query, null, opts).select('_id')
  return Boolean(found)
}

async function findConflicts(itemId, startDateTime, endDateTime, opts = {}) {
  const query = {
    item: itemId,
    status: { $in: ['pending', 'confirmed', 'active'] },
    startDateTime: { $lt: new Date(endDateTime) },
    endDateTime: { $gt: new Date(startDateTime) },
  }
  if (opts.excludeBookingId) query._id = { $ne: opts.excludeBookingId }
  const q = Booking.find(query)
  if (opts.session) q.session(opts.session)
  return q
}

module.exports = { hasConflict, findConflicts, overlaps }
