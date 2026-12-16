const mongoose = require('mongoose')
const Booking = require('../models/Booking')
const Item = require('../models/Item')
const ExtensionRequest = require('../models/ExtensionRequest')
const { computeSmartPrice, computeLateFee, billableHours } = require('./pricingService')
const { hasConflict } = require('./availabilityService')
const { generateCode, hashCode, compareCode } = require('../utils/codes')
const { createNotification } = require('./notificationService')
const reviewService = require('./reviewService')
const AppError = require('../utils/AppError')

const MAX_CODE_ATTEMPTS = 5
const BLOCKING_STATUSES = ['pending', 'confirmed', 'active']

function validateWindow(startDateTime, endDateTime) {
  const start = new Date(startDateTime)
  const end = new Date(endDateTime)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw AppError.badRequest('Invalid startDateTime or endDateTime')
  }
  if (end <= start) throw AppError.badRequest('endDateTime must be after startDateTime')
  const ms = end - start
  if (ms < 3600000) throw AppError.badRequest('Minimum rental duration is 1 hour')
  if (start < new Date()) throw AppError.badRequest('startDateTime cannot be in the past')
  return { start, end }
}

function isWriteConflict(err) {
  return err && (err.code === 112 || /WriteConflict|TransientTransactionError/.test(err.message || ''))
}

async function createBooking({ itemId, renterId, startDateTime, endDateTime }) {
  const { start, end } = validateWindow(startDateTime, endDateTime)

  const itemPeek = await Item.findById(itemId)
  if (!itemPeek) throw AppError.notFound('Item not found')
  if (!itemPeek.isAvailable) throw AppError.badRequest('Item is not available')
  if (String(itemPeek.owner) === String(renterId)) {
    throw AppError.forbidden('You cannot book your own item')
  }

  const hours = billableHours(start, end)
  const { totalPaise } = computeSmartPrice({
    hours,
    pricePerHourPaise: itemPeek.pricePerHourPaise,
    pricePerDayPaise: itemPeek.pricePerDayPaise,
  })

  // Transaction path (Atlas replica set / memory server replica set). Fall back
  // to a non-transactional serialised path when transactions are unavailable
  // (e.g. standalone mongod without replica set) so the app still works locally.
  let lastError
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const session = await mongoose.startSession()
    try {
      session.startTransaction()

      const item = await Item.findById(itemId).session(session)
      if (!item) throw AppError.notFound('Item not found')
      if (!item.isAvailable) throw AppError.badRequest('Item is not available')
      if (String(item.owner) === String(renterId)) {
        throw AppError.forbidden('You cannot book your own item')
      }

      // Explicit bookingVersion bump creates the write-conflict target.
      const bump = await Item.updateOne(
        { _id: itemId, bookingVersion: item.bookingVersion },
        { $inc: { bookingVersion: 1 } },
        { session },
      )
      if (!bump || bump.modifiedCount !== 1) {
        throw AppError.conflict('Concurrent modification, please retry')
      }

      const conflict = await hasConflict(itemId, start, end, { session })
      if (conflict) throw AppError.conflict('Selected slot is already booked')

      const fresh = await computeSmartPriceFromItem(itemId, hours)

      const [booking] = await Booking.create(
        [
          {
            item: itemId,
            renter: renterId,
            owner: item.owner,
            startDateTime: start,
            endDateTime: end,
            status: 'pending',
            totalPricePaise: fresh.totalPaise,
            securityDepositPaise: item.securityDepositPaise,
            lateFeePaise: 0,
            hourlyRatePaise: item.pricePerHourPaise,
            dailyRatePaise: item.pricePerDayPaise,
            lateFeeRatePaise: item.lateFeePerHourPaise,
            billableHours: hours,
            version: 0,
          },
        ],
        { session },
      )

      await session.commitTransaction()
      await createNotification({
        user: item.owner,
        type: 'booking.created',
        message: `New booking request for your item (starts ${start.toISOString()})`,
        dedupeKey: `booking.created:${booking._id}`,
      })
      return booking
    } catch (err) {
      try {
        await session.abortTransaction()
      } catch {
        /* ignore */
      }
      lastError = err
      if (isWriteConflict(err) && attempt < 2) continue
      // Standalone Mongo (no transactions) → fall through to serialised path.
      if (/Transaction numbers are only allowed|not supported.*transaction|replica set/i.test(err.message || '')) {
        return createBookingSerialised({ itemId, renterId, start, end, hours })
      }
      throw err
    } finally {
      await session.endSession()
    }
  }
  throw lastError || AppError.conflict('Could not create booking, please retry')
}

async function computeSmartPriceFromItem(itemId, hours) {
  const item = await Item.findById(itemId)
  return computeSmartPrice({
    hours,
    pricePerHourPaise: item.pricePerHourPaise,
    pricePerDayPaise: item.pricePerDayPaise,
  })
}

async function createBookingSerialised({ itemId, renterId, start, end, hours }) {
  const item = await Item.findById(itemId)
  if (!item) throw AppError.notFound('Item not found')
  if (!item.isAvailable) throw AppError.badRequest('Item is not available')
  if (String(item.owner) === String(renterId)) throw AppError.forbidden('You cannot book your own item')

  // Serialise creators per item with an atomic version compare-and-swap loop.
  for (let i = 0; i < 10; i += 1) {
    const current = await Item.findById(itemId)
    const conflict = await hasConflict(itemId, start, end)
    if (conflict) throw AppError.conflict('Selected slot is already booked')
    const bump = await Item.updateOne(
      { _id: itemId, bookingVersion: current.bookingVersion },
      { $inc: { bookingVersion: 1 } },
    )
    if (bump.modifiedCount !== 1) continue // lost the race; re-check overlap
    const { totalPaise } = computeSmartPrice({
      hours,
      pricePerHourPaise: current.pricePerHourPaise,
      pricePerDayPaise: current.pricePerDayPaise,
    })
    const booking = await Booking.create({
      item: itemId,
      renter: renterId,
      owner: current.owner,
      startDateTime: start,
      endDateTime: end,
      status: 'pending',
      totalPricePaise,
      securityDepositPaise: current.securityDepositPaise,
      lateFeePaise: 0,
      hourlyRatePaise: current.pricePerHourPaise,
      dailyRatePaise: current.pricePerDayPaise,
      lateFeeRatePaise: current.lateFeePerHourPaise,
      billableHours: hours,
      version: 0,
    })
    await createNotification({
      user: current.owner,
      type: 'booking.created',
      message: `New booking request for your item (starts ${start.toISOString()})`,
      dedupeKey: `booking.created:${booking._id}`,
    })
    return booking
  }
  throw AppError.conflict('Slot was just taken, please retry')
}

function participantIds(booking) {
  const renter = booking.renter?._id || booking.renter
  const owner = booking.owner?._id || booking.owner
  return { renterId: String(renter), ownerId: owner ? String(owner) : null }
}

async function getBookingForUser(bookingId, userId) {
  const booking = await Booking.findById(bookingId)
    .select('+returnCodeUsedAt')
    .populate('item')
    .populate('renter', 'name profilePhotoUrl userId email phoneNumber')
    .populate('owner', 'name profilePhotoUrl userId email phoneNumber')
  if (!booking) throw AppError.notFound('Booking not found')
  const { renterId, ownerId } = participantIds(booking)
  // Owner may only be known via the item if denormalised field is missing (legacy docs)
  const itemOwnerId = booking.item?.owner ? String(booking.item.owner?._id || booking.item.owner) : ownerId
  if (String(userId) !== renterId && String(userId) !== (ownerId || itemOwnerId)) {
    throw AppError.forbidden('You are not a participant in this booking')
  }
  return booking
}

function toBookingResponse(booking, userId, review) {
  const obj = typeof booking.toObject === 'function' ? booking.toObject() : { ...booking }
  const verifiedCompletedRental = obj.status === 'completed' && Boolean(obj.returnCodeUsedAt)
  // Never leak code hashes / secrets
  delete obj.pickupCodeHash
  delete obj.returnCodeHash
  delete obj.pickupCodeExpiresAt
  delete obj.returnCodeExpiresAt
  delete obj.pickupCodeUsedAt
  delete obj.returnCodeUsedAt

  const { renterId, ownerId } = participantIds(obj)
  const itemOwnerId = obj.item?.owner ? String(obj.item.owner?._id || obj.item.owner) : ownerId
  const isParticipant = String(userId) === renterId || String(userId) === (ownerId || itemOwnerId)
  const showMeetup = isParticipant && ['confirmed', 'active', 'completed'].includes(obj.status)

  if (!showMeetup) {
    if (obj.renter && typeof obj.renter === 'object') delete obj.renter.phoneNumber
    if (obj.owner && typeof obj.owner === 'object') delete obj.owner.phoneNumber
    if (obj.item?.owner && typeof obj.item.owner === 'object') delete obj.item.owner.phoneNumber
  }

  if (obj.item && typeof obj.item === 'object') {
    if (!showMeetup) {
      delete obj.item.pickupAddress
      delete obj.item.nearbyLandmark
    }
  }
  if (showMeetup && obj.item) {
    obj.meetup = {
      pickupAddress: obj.item.pickupAddress,
      nearbyLandmark: obj.item.nearbyLandmark,
      renterName: obj.renter?.name,
      ownerName: obj.owner?.name || obj.item.owner?.name,
      renterPhone: obj.renter?.phoneNumber || undefined,
      ownerPhone: obj.owner?.phoneNumber || obj.item.owner?.phoneNumber || undefined,
      mapsUrl:
        obj.item.coordinates?.lat != null && obj.item.coordinates?.lng != null
          ? `https://www.google.com/maps/search/?api=1&query=${obj.item.coordinates.lat},${obj.item.coordinates.lng}`
          : undefined,
    }
  }
  obj.finalTotalPaise = (obj.totalPricePaise || 0) + (obj.lateFeePaise || 0)
  if (obj.status === 'completed') {
    obj.review = review || null
    obj.reviewEligible = Boolean(verifiedCompletedRental && String(userId) === renterId && !review)
  }
  return obj
}

async function listBookingsForUser(userId, { status } = {}) {
  const filter = {
    $or: [{ renter: userId }, { owner: userId }],
  }
  if (status) filter.status = status
  const bookings = await Booking.find(filter)
    .select('+returnCodeUsedAt')
    .populate('item', 'title images location owner')
    .populate('renter', 'name userId')
    .populate('owner', 'name userId')
    .sort({ createdAt: -1 })
  return bookings
}

async function transitionBooking(bookingId, userId, { from, to, role }) {
  const booking = await Booking.findById(bookingId)
  if (!booking) throw AppError.notFound('Booking not found')
  const { renterId, ownerId } = participantIds(booking)
  const item = await Item.findById(booking.item).select('owner')
  const effectiveOwnerId = ownerId || (item ? String(item.owner) : null)

  if (role === 'owner' && String(userId) !== effectiveOwnerId) throw AppError.forbidden('Only the item owner can do this')
  if (role === 'renter' && String(userId) !== renterId) throw AppError.forbidden('Only the renter can do this')

  const expected = Array.isArray(from) ? from : [from]
  const updated = await Booking.findOneAndUpdate(
    { _id: bookingId, status: { $in: expected }, version: booking.version },
    { $set: { status: to }, $inc: { version: 1 } },
    { new: true },
  )
  if (!updated) throw AppError.conflict('Booking state changed concurrently or transition is invalid')
  return updated
}

async function confirmBooking(bookingId, userId) {
  const updated = await transitionBooking(bookingId, userId, {
    from: 'pending',
    to: 'confirmed',
    role: 'owner',
  })
  const code = generateCode()
  const hash = await hashCode(code)
  const expiresAt = new Date(new Date(updated.startDateTime).getTime() + 24 * 3600000)
  await Booking.findByIdAndUpdate(updated._id, {
    $set: { pickupCodeHash: hash, pickupCodeExpiresAt: expiresAt, pickupCodeUsedAt: undefined, pickupAttempts: 0 },
    $unset: { pickupCodeUsedAt: '' },
  })

  await createNotification({
    user: updated.renter,
    type: 'booking.confirmed',
    message: 'Your booking has been confirmed',
    dedupeKey: `booking.confirmed:${updated._id}`,
  })
  const fresh = await Booking.findById(updated._id)
  return { booking: fresh, pickupCode: code }
}

async function rejectBooking(bookingId, userId) {
  const updated = await transitionBooking(bookingId, userId, {
    from: 'pending',
    to: 'rejected',
    role: 'owner',
  })
  await createNotification({
    user: updated.renter,
    type: 'booking.rejected',
    message: 'Your booking request was rejected',
    dedupeKey: `booking.rejected:${updated._id}`,
  })
  return updated
}

async function cancelBooking(bookingId, userId) {
  const updated = await transitionBooking(bookingId, userId, {
    from: ['pending', 'confirmed'],
    to: 'cancelled',
    role: 'renter',
  })
  const other = String(updated.owner)
  if (other && other !== 'null' && other !== 'undefined') {
    await createNotification({
      user: updated.owner,
      type: 'booking.cancelled',
      message: 'A booking for your item was cancelled',
      dedupeKey: `booking.cancelled:${updated._id}`,
    })
  }
  return updated
}

async function verifyPickup(bookingId, renterId, otp) {
  const booking = await Booking.findById(bookingId).select('+pickupCodeHash +pickupCodeExpiresAt +pickupCodeUsedAt')
  if (!booking) throw AppError.notFound('Booking not found')
  if (String(booking.renter) !== String(renterId)) throw AppError.forbidden('Only the renter can verify pickup')

  // Preliminary checks to give precise errors (race-safe path below still applies)
  if (booking.pickupAttempts >= MAX_CODE_ATTEMPTS) throw AppError.tooMany('Too many incorrect attempts')
  if (booking.status !== 'confirmed') throw AppError.conflict('Booking is not in confirmed state')
  if (booking.pickupCodeUsedAt) throw AppError.conflict('Pickup code already used')
  if (!booking.pickupCodeExpiresAt || new Date() > new Date(booking.pickupCodeExpiresAt)) {
    throw AppError.badRequest('Pickup code expired. Ask the owner to regenerate it.')
  }
  const ok = await compareCode(otp, booking.pickupCodeHash)
  if (!ok) {
    await Booking.findByIdAndUpdate(bookingId, { $inc: { pickupAttempts: 1 } })
    const fresh = await Booking.findById(bookingId).select('pickupAttempts')
    if (fresh.pickupAttempts >= MAX_CODE_ATTEMPTS) throw AppError.tooMany('Too many incorrect attempts')
    throw AppError.unauthorized('Incorrect pickup code')
  }

  // Atomic single-use transition
  const now = new Date()
  const returnCode = generateCode()
  const returnHash = await hashCode(returnCode)
  const returnExpiresAt = new Date(new Date(booking.endDateTime).getTime() + 24 * 3600000)
  const updated = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      status: 'confirmed',
      pickupCodeUsedAt: { $exists: false },
      pickupCodeExpiresAt: { $gt: now },
      version: booking.version,
    },
    {
      $set: {
        status: 'active',
        pickupCodeUsedAt: now,
        returnCodeHash: returnHash,
        returnCodeExpiresAt: returnExpiresAt,
        returnAttempts: 0,
      },
      $unset: { returnCodeUsedAt: '' },
      $inc: { pickupAttempts: 1, version: 1 },
    },
    { new: true },
  )
  if (!updated) throw AppError.conflict('Pickup already verified or booking changed')

  await createNotification({
    user: updated.owner,
    type: 'pickup.verified',
    message: 'Pickup verified — rental is now active',
    dedupeKey: `pickup.verified:${updated._id}`,
  })
  return { booking: updated, returnCode }
}

async function verifyReturn(bookingId, ownerId, otp) {
  const booking = await Booking.findById(bookingId).select('+returnCodeHash +returnCodeExpiresAt +returnCodeUsedAt')
  if (!booking) throw AppError.notFound('Booking not found')
  const item = await Item.findById(booking.item).select('owner')
  const effectiveOwner = booking.owner || item?.owner
  if (String(effectiveOwner) !== String(ownerId)) throw AppError.forbidden('Only the item owner can verify return')

  if (booking.returnAttempts >= MAX_CODE_ATTEMPTS) throw AppError.tooMany('Too many incorrect attempts')
  if (booking.status !== 'active') throw AppError.conflict('Booking is not active')
  if (booking.returnCodeUsedAt) throw AppError.conflict('Return code already used')
  if (!booking.returnCodeExpiresAt || new Date() > new Date(booking.returnCodeExpiresAt)) {
    throw AppError.badRequest('Return code expired. Ask the renter to regenerate it.')
  }
  const ok = await compareCode(otp, booking.returnCodeHash)
  if (!ok) {
    await Booking.findByIdAndUpdate(bookingId, { $inc: { returnAttempts: 1 } })
    const fresh = await Booking.findById(bookingId).select('returnAttempts')
    if (fresh.returnAttempts >= MAX_CODE_ATTEMPTS) throw AppError.tooMany('Too many incorrect attempts')
    throw AppError.unauthorized('Incorrect return code')
  }

  const now = new Date()
  const lateFeePaise = computeLateFee({
    endDateTime: booking.endDateTime,
    lateFeeRatePaise: booking.lateFeeRatePaise,
    now,
  })
  const updated = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      status: 'active',
      returnCodeUsedAt: { $exists: false },
      returnCodeExpiresAt: { $gt: now },
      version: booking.version,
    },
    {
      $set: { status: 'completed', returnCodeUsedAt: now, lateFeePaise },
      $inc: { returnAttempts: 1, version: 1 },
    },
    { new: true },
  )
  if (!updated) throw AppError.conflict('Return already verified or booking changed')

  await createNotification({
    user: updated.renter,
    type: 'return.verified',
    message: `Return verified. Final total ${updated.totalPricePaise + updated.lateFeePaise} paise`,
    dedupeKey: `return.verified:${updated._id}`,
  })
  await createNotification({
    user: updated.renter,
    type: 'rental.completed',
    message: 'Rental completed',
    dedupeKey: `rental.completed:${updated._id}:renter`,
  })
  await createNotification({
    user: updated.owner,
    type: 'rental.completed',
    message: 'Rental completed',
    dedupeKey: `rental.completed:${updated._id}:owner`,
  })
  return updated
}

async function regeneratePickupCode(bookingId, ownerId) {
  const booking = await Booking.findById(bookingId).select('+pickupCodeUsedAt')
  if (!booking) throw AppError.notFound('Booking not found')
  const item = await Item.findById(booking.item).select('owner')
  const effectiveOwner = booking.owner || item?.owner
  if (String(effectiveOwner) !== String(ownerId)) throw AppError.forbidden('Only the owner can regenerate the pickup code')
  if (booking.status !== 'confirmed') throw AppError.conflict('Pickup code can only be regenerated for confirmed bookings')
  if (booking.pickupCodeUsedAt) throw AppError.conflict('Pickup code already used')

  const code = generateCode()
  const hash = await hashCode(code)
  const expiresAt = new Date(new Date(booking.startDateTime).getTime() + 24 * 3600000)
  await Booking.findByIdAndUpdate(bookingId, {
    $set: { pickupCodeHash: hash, pickupCodeExpiresAt: expiresAt, pickupAttempts: 0 },
  })
  return { pickupCode: code }
}

async function regenerateReturnCode(bookingId, renterId) {
  const booking = await Booking.findById(bookingId).select('+returnCodeUsedAt')
  if (!booking) throw AppError.notFound('Booking not found')
  if (String(booking.renter) !== String(renterId)) throw AppError.forbidden('Only the renter can regenerate the return code')
  if (booking.status !== 'active') throw AppError.conflict('Return code can only be regenerated for active bookings')
  if (booking.returnCodeUsedAt) throw AppError.conflict('Return code already used')

  const code = generateCode()
  const hash = await hashCode(code)
  const expiresAt = new Date(new Date(booking.endDateTime).getTime() + 24 * 3600000)
  await Booking.findByIdAndUpdate(bookingId, {
    $set: { returnCodeHash: hash, returnCodeExpiresAt: expiresAt, returnAttempts: 0 },
  })
  return { returnCode: code }
}

async function requestExtension(bookingId, renterId, newEndDateTime) {
  const booking = await Booking.findById(bookingId)
  if (!booking) throw AppError.notFound('Booking not found')
  if (String(booking.renter) !== String(renterId)) throw AppError.forbidden('Only the renter can request an extension')
  if (booking.status !== 'active') throw AppError.conflict('Extensions require an active booking')
  const newEnd = new Date(newEndDateTime)
  if (Number.isNaN(newEnd.getTime())) throw AppError.badRequest('Invalid newEndDateTime')
  if (newEnd <= booking.endDateTime) throw AppError.badRequest('newEndDateTime must be after the current end time')

  const conflict = await hasConflict(booking.item, booking.endDateTime, newEnd, { excludeBookingId: bookingId })
  if (conflict) throw AppError.conflict('Extension conflicts with another booking')

  const existing = await ExtensionRequest.findOne({ booking: bookingId, status: 'pending' })
  if (existing) throw AppError.conflict('An extension request is already pending')

  const ext = await ExtensionRequest.create({
    booking: bookingId,
    renter: renterId,
    requestedEndDateTime: newEnd,
    status: 'pending',
  })
  await createNotification({
    user: booking.owner,
    type: 'extension.requested',
    message: 'Extension requested for an active rental',
    dedupeKey: `extension.requested:${ext._id}`,
  })
  return ext
}

async function getPendingExtension(bookingId) {
  return ExtensionRequest.findOne({ booking: bookingId, status: 'pending' }).sort({ createdAt: -1 })
}

async function applyExtensionApproval({ booking, ext, session }) {
  const claimed = await ExtensionRequest.findOneAndUpdate(
    { _id: ext._id, status: 'pending', version: ext.version },
    { $set: { status: 'approved' }, $inc: { version: 1 } },
    { new: true, ...(session ? { session } : {}) },
  )
  if (!claimed) throw AppError.conflict('Extension was already decided')

  const conflict = await hasConflict(booking.item, booking.endDateTime, claimed.requestedEndDateTime, {
    excludeBookingId: booking._id,
    ...(session ? { session } : {}),
  })
  if (conflict) {
    throw AppError.conflict('Extension conflicts with another booking')
  }

  const hours = billableHours(booking.startDateTime, claimed.requestedEndDateTime)
  const { totalPaise } = computeSmartPrice({
    hours,
    pricePerHourPaise: booking.hourlyRatePaise,
    pricePerDayPaise: booking.dailyRatePaise,
  })
  const returnExpiresAt = new Date(new Date(claimed.requestedEndDateTime).getTime() + 24 * 3600000)

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'active', version: booking.version },
    {
      $set: {
        endDateTime: claimed.requestedEndDateTime,
        totalPricePaise: totalPaise,
        billableHours: hours,
        returnCodeExpiresAt: returnExpiresAt,
      },
      $inc: { version: 1 },
    },
    { new: true, ...(session ? { session } : {}) },
  )
  if (!updated) throw AppError.conflict('Booking state changed concurrently')

  return { booking: updated, extension: claimed }
}

async function approveExtensionSerialised(bookingId, ownerId) {
  for (let i = 0; i < 10; i += 1) {
    const booking = await Booking.findById(bookingId)
    if (!booking) throw AppError.notFound('Booking not found')
    const item = await Item.findById(booking.item)
    if (!item) throw AppError.notFound('Item not found')
    const effectiveOwner = booking.owner || item.owner
    if (String(effectiveOwner) !== String(ownerId)) throw AppError.forbidden('Only the owner can approve extensions')
    if (booking.status !== 'active') throw AppError.conflict('Booking is not active')

    const ext = await getPendingExtension(bookingId)
    if (!ext) throw AppError.notFound('No pending extension request')

    const bump = await Item.updateOne(
      { _id: item._id, bookingVersion: item.bookingVersion },
      { $inc: { bookingVersion: 1 } },
    )
    if (!bump || bump.modifiedCount !== 1) continue

    const result = await applyExtensionApproval({ booking, ext })
    await createNotification({
      user: booking.renter,
      type: 'extension.approved',
      message: `Extension approved until ${result.extension.requestedEndDateTime.toISOString()}`,
      dedupeKey: `extension.approved:${result.extension._id}`,
    })
    return result
  }
  throw AppError.conflict('Concurrent modification, please retry')
}

async function approveExtension(bookingId, ownerId) {
  let lastError
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const session = await mongoose.startSession()
    try {
      session.startTransaction()

      const booking = await Booking.findById(bookingId).session(session)
      if (!booking) throw AppError.notFound('Booking not found')
      const item = await Item.findById(booking.item).session(session)
      if (!item) throw AppError.notFound('Item not found')
      const effectiveOwner = booking.owner || item.owner
      if (String(effectiveOwner) !== String(ownerId)) throw AppError.forbidden('Only the owner can approve extensions')
      if (booking.status !== 'active') throw AppError.conflict('Booking is not active')

      const ext = await ExtensionRequest.findOne({ booking: bookingId, status: 'pending' })
        .sort({ createdAt: -1 })
        .session(session)
      if (!ext) throw AppError.notFound('No pending extension request')

      const bump = await Item.updateOne(
        { _id: item._id, bookingVersion: item.bookingVersion },
        { $inc: { bookingVersion: 1 } },
        { session },
      )
      if (!bump || bump.modifiedCount !== 1) {
        throw AppError.conflict('Concurrent modification, please retry')
      }

      const result = await applyExtensionApproval({ booking, ext, session })
      await session.commitTransaction()

      await createNotification({
        user: booking.renter,
        type: 'extension.approved',
        message: `Extension approved until ${result.extension.requestedEndDateTime.toISOString()}`,
        dedupeKey: `extension.approved:${result.extension._id}`,
      })
      return result
    } catch (err) {
      try {
        await session.abortTransaction()
      } catch {
        /* ignore */
      }
      lastError = err
      if (isWriteConflict(err) && attempt < 2) continue
      if (/Transaction numbers are only allowed|not supported.*transaction|replica set/i.test(err.message || '')) {
        return approveExtensionSerialised(bookingId, ownerId)
      }
      throw err
    } finally {
      await session.endSession()
    }
  }
  throw lastError || AppError.conflict('Could not approve extension, please retry')
}

async function rejectExtension(bookingId, ownerId) {
  const booking = await Booking.findById(bookingId)
  if (!booking) throw AppError.notFound('Booking not found')
  const item = await Item.findById(booking.item).select('owner')
  const effectiveOwner = booking.owner || item?.owner
  if (String(effectiveOwner) !== String(ownerId)) throw AppError.forbidden('Only the owner can reject extensions')

  const ext = await getPendingExtension(bookingId)
  if (!ext) throw AppError.notFound('No pending extension request')
  const claimed = await ExtensionRequest.findOneAndUpdate(
    { _id: ext._id, status: 'pending', version: ext.version },
    { $set: { status: 'rejected' }, $inc: { version: 1 } },
    { new: true },
  )
  if (!claimed) throw AppError.conflict('Extension was already decided')
  await createNotification({
    user: booking.renter,
    type: 'extension.rejected',
    message: 'Extension request rejected',
    dedupeKey: `extension.rejected:${claimed._id}`,
  })
  return claimed
}

async function listExtensions(bookingId, userId) {
  const booking = await Booking.findById(bookingId)
  if (!booking) throw AppError.notFound('Booking not found')
  const { renterId, ownerId } = participantIds(booking)
  const item = await Item.findById(booking.item).select('owner')
  const effectiveOwner = ownerId || (item ? String(item.owner) : null)
  if (String(userId) !== renterId && String(userId) !== effectiveOwner) {
    throw AppError.forbidden('Not a participant')
  }
  return ExtensionRequest.find({ booking: bookingId }).sort({ createdAt: -1 })
}

// Lazy overdue sweep: lock in late fee once per booking, notify both parties.
async function refreshOverdue() {
  const now = new Date()
  const candidates = await Booking.find({
    status: 'active',
    endDateTime: { $lt: now },
    lateFeePaise: 0,
  })
  const results = []
  for (const booking of candidates) {
    const lateFeePaise = computeLateFee({
      endDateTime: booking.endDateTime,
      lateFeeRatePaise: booking.lateFeeRatePaise,
      now,
    })
    if (lateFeePaise <= 0) continue
    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'active', lateFeePaise: 0 },
      { $set: { lateFeePaise } },
      { new: true },
    )
    if (!updated) continue
    results.push(updated)
    await createNotification({
      user: updated.renter,
      type: 'overdue.detected',
      message: `Rental is overdue. Late fee so far: ${lateFeePaise} paise`,
      dedupeKey: `overdue:${updated._id}:renter`,
    })
    if (updated.owner) {
      await createNotification({
        user: updated.owner,
        type: 'overdue.detected',
        message: `Rental is overdue. Late fee so far: ${lateFeePaise} paise`,
        dedupeKey: `overdue:${updated._id}:owner`,
      })
    }
  }
  return results
}

async function refreshUpcomingReminders(userId) {
  const now = new Date()
  const in24h = new Date(now.getTime() + 24 * 3600000)
  const scope = userId ? { $or: [{ renter: userId }, { owner: userId }] } : {}

  const [upcomingPickups, upcomingReturns] = await Promise.all([
    Booking.find({
      ...scope,
      status: 'confirmed',
      startDateTime: { $gt: now, $lte: in24h },
    }).select('_id renter startDateTime'),
    Booking.find({
      ...scope,
      status: 'active',
      endDateTime: { $gt: now, $lte: in24h },
    }).select('_id renter endDateTime'),
  ])

  const created = []
  for (const b of upcomingPickups) {
    const n = await createNotification({
      user: b.renter,
      type: 'pickup.upcoming',
      message: `Upcoming pickup within 24 hours (${b.startDateTime.toISOString()})`,
      dedupeKey: `pickup.upcoming:${b._id}:renter`,
    })
    if (n) created.push(n)
  }
  for (const b of upcomingReturns) {
    const n = await createNotification({
      user: b.renter,
      type: 'return.upcoming',
      message: `Upcoming return within 24 hours (${b.endDateTime.toISOString()})`,
      dedupeKey: `return.upcoming:${b._id}:renter`,
    })
    if (n) created.push(n)
  }
  return created
}

async function listOverdueForUser(userId) {
  await refreshOverdue()
  const overdue = await Booking.find({
    status: 'active',
    endDateTime: { $lt: new Date() },
  })
    .populate('item', 'title location')
    .populate('renter', 'name userId')
    .populate('owner', 'name userId')
    .sort({ endDateTime: 1 })

  const now = new Date()
  const visible = overdue.filter((b) => {
    const { renterId, ownerId } = participantIds(b)
    return String(userId) === renterId || String(userId) === ownerId
  })
  return visible.map((b) => {
    const obj = b.toObject()
    const estimated = computeLateFee({
      endDateTime: b.endDateTime,
      lateFeeRatePaise: b.lateFeeRatePaise,
      now,
    })
    return {
      ...toBookingResponse(b, userId),
      lateDurationHours: Math.ceil((now - new Date(b.endDateTime)) / 3600000),
      estimatedLateFeePaise: Math.max(obj.lateFeePaise || 0, estimated),
    }
  })
}

async function getRecommendations(bookingId, userId) {
  const booking = await Booking.findById(bookingId).populate('item')
  if (!booking) throw AppError.notFound('Booking not found')
  if (!booking.item) return []

  const item = booking.item
  const itemOwnerId = item.owner?._id || item.owner
  const candidates = await Item.find({
    _id: { $ne: item._id },
    isAvailable: true,
    // Never recommend the requester's own listings
    owner: { $ne: userId, $nin: [itemOwnerId].filter(Boolean) },
    category: item.category,
  }).limit(50)

  const scored = []
  for (const c of candidates) {
    const conflict = await hasConflict(c._id, booking.startDateTime, booking.endDateTime)
    if (conflict) continue
    const priceDiff = Math.abs((c.pricePerHourPaise || 0) - (item.pricePerHourPaise || 0))
    scored.push({ item: c, priceDiff })
  }
  scored.sort((a, b) => a.priceDiff - b.priceDiff)
  const recommended = scored.slice(0, 6).map(({ item: it }) => {
    const obj = it.toObject()
    delete obj.pickupAddress
    delete obj.nearbyLandmark
    delete obj.bookingVersion
    return obj
  })
  const summaries = await reviewService.getItemRatingSummaries(recommended.map((item) => item._id))
  return reviewService.attachItemRatingSummaries(recommended, summaries)
}

module.exports = {
  createBooking,
  getBookingForUser,
  toBookingResponse,
  listBookingsForUser,
  confirmBooking,
  rejectBooking,
  cancelBooking,
  verifyPickup,
  verifyReturn,
  regeneratePickupCode,
  regenerateReturnCode,
  requestExtension,
  approveExtension,
  rejectExtension,
  listExtensions,
  refreshOverdue,
  refreshUpcomingReminders,
  listOverdueForUser,
  getRecommendations,
  BLOCKING_STATUSES,
}
