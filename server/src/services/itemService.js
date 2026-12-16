const Item = require('../models/Item')
const Booking = require('../models/Booking')
const { hasConflict } = require('./availabilityService')
const { haversineKm } = require('./nearbyService')
const reviewService = require('./reviewService')
const AppError = require('../utils/AppError')

const PUBLIC_FIELDS = '-pickupAddress -nearbyLandmark'

function toPublicItem(doc, { includePrivate = false } = {}) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }
  if (!includePrivate) {
    delete obj.pickupAddress
    delete obj.nearbyLandmark
  }
  delete obj.bookingVersion
  return obj
}

async function listItems({
  q,
  category,
  location,
  minPrice,
  maxPrice,
  availableFrom,
  availableTo,
  page = 1,
  limit = 12,
  sort,
  requesterId,
} = {}) {
  const filter = { isAvailable: true }
  if (category) filter.category = new RegExp(String(category).trim(), 'i')
  if (location) filter.location = new RegExp(String(location).trim(), 'i')
  if (q) {
    filter.$or = [
      { title: new RegExp(escapeRegExp(String(q).trim()), 'i') },
      { description: new RegExp(escapeRegExp(String(q).trim()), 'i') },
    ]
  }
  // Price filters are against hourly rate (client sends ₹/hr → paise)
  if (minPrice != null && minPrice !== '') filter.pricePerHourPaise = { ...(filter.pricePerHourPaise || {}), $gte: Math.round(Number(minPrice) * 100) }
  if (maxPrice != null && maxPrice !== '') filter.pricePerHourPaise = { ...(filter.pricePerHourPaise || {}), $lte: Math.round(Number(maxPrice) * 100) }

  let sortObj = { createdAt: -1 }
  if (sort === 'priceAsc') sortObj = { pricePerHourPaise: 1 }
  if (sort === 'priceDesc') sortObj = { pricePerHourPaise: -1 }

  // Filter unavailable items at the DB query level so pagination.total and
  // totalPages remain exact when availableFrom/availableTo are provided.
  if (availableFrom && availableTo) {
    const from = new Date(availableFrom)
    const to = new Date(availableTo)
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && to > from) {
      const conflictingIds = await Booking.distinct('item', {
        status: { $in: ['pending', 'confirmed', 'active'] },
        startDateTime: { $lt: to },
        endDateTime: { $gt: from },
      })
      if (conflictingIds.length > 0) {
        filter._id = { $nin: conflictingIds }
      }
    }
  }

  const pageNum = Math.max(1, Number(page) || 1)
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 12))

  const query = Item.find(filter).select(PUBLIC_FIELDS).sort(sortObj)
  const total = await Item.countDocuments(filter)
  const docs = await query.skip((pageNum - 1) * limitNum).limit(limitNum)

  const plainItems = docs.map((d) => toPublicItem(d))
  const summaries = await reviewService.getItemRatingSummaries(plainItems.map((item) => item._id))
  const items = reviewService.attachItemRatingSummaries(plainItems, summaries)

  return {
    items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  }
}

async function getItemById(id, { requesterId } = {}) {
  const item = await Item.findById(id).populate('owner', 'name profilePhotoUrl userId')
  if (!item) throw AppError.notFound('Item not found')
  const ownerId = item.owner?._id || item.owner
  const includePrivate = Boolean(
    requesterId && String(ownerId) === String(requesterId),
  )
  const [itemRatingSummary, ownerRatingSummary] = await Promise.all([
    reviewService.getItemRatingSummary(item._id),
    reviewService.getOwnerRatingSummary(ownerId),
  ])
  const publicItem = toPublicItem(item, { includePrivate })
  publicItem.ratingSummary = itemRatingSummary
  if (publicItem.owner && typeof publicItem.owner === 'object') {
    publicItem.owner.ratingSummary = ownerRatingSummary
  }
  return publicItem
}

async function listNearby({
  lat,
  lng,
  radiusKm = 10,
  category,
  availableFrom,
  availableTo,
  page = 1,
  limit = 12,
}) {
  const latNum = Number(lat)
  const lngNum = Number(lng)
  const radiusNum = Number(radiusKm)
  if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90 || !Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
    throw AppError.badRequest('Valid latitude and longitude are required')
  }

  const filter = { isAvailable: true }
  if (category) filter.category = new RegExp(String(category).trim(), 'i')
  if (availableFrom && availableTo) {
    const from = new Date(availableFrom)
    const to = new Date(availableTo)
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && to > from) {
      const conflictingIds = await Booking.distinct('item', {
        status: { $in: ['pending', 'confirmed', 'active'] },
        startDateTime: { $lt: to },
        endDateTime: { $gt: from },
      })
      if (conflictingIds.length > 0) {
        filter._id = { $nin: conflictingIds }
      }
    }
  }

  const items = await Item.find(filter).select(PUBLIC_FIELDS)
  const matches = []
  for (const item of items) {
    const c = item.coordinates
    if (!c || c.lat == null || c.lng == null) continue
    const distanceKm = haversineKm(latNum, lngNum, Number(c.lat), Number(c.lng))
    if (distanceKm <= radiusNum) {
      const obj = toPublicItem(item)
      delete obj.coordinates
      obj.distanceKm = Number(distanceKm.toFixed(3))
      matches.push(obj)
    }
  }
  matches.sort((a, b) => a.distanceKm - b.distanceKm)

  const pageNum = Math.max(1, Number(page) || 1)
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 12))
  const total = matches.length
  const totalPages = Math.max(1, Math.ceil(total / limitNum))
  const pagedWithoutRatings = matches.slice((pageNum - 1) * limitNum, pageNum * limitNum)
  const summaries = await reviewService.getItemRatingSummaries(pagedWithoutRatings.map((item) => item._id))
  const paged = reviewService.attachItemRatingSummaries(pagedWithoutRatings, summaries)

  return {
    items: paged,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages,
    },
  }
}

const ITEM_FIELDS = [
  'title',
  'description',
  'category',
  'images',
  'location',
  'coordinates',
  'pickupAddress',
  'nearbyLandmark',
  'pricePerHourPaise',
  'pricePerDayPaise',
  'securityDepositPaise',
  'lateFeePerHourPaise',
  'isAvailable',
]

function pickItemFields(body) {
  const out = {}
  ITEM_FIELDS.forEach((f) => {
    if (body[f] !== undefined) out[f] = body[f]
  })
  return out
}

async function createItem(ownerId, body) {
  const data = pickItemFields(body)
  data.owner = ownerId
  const item = await Item.create(data)
  return { ...toPublicItem(item, { includePrivate: true }), ratingSummary: reviewService.emptyRatingSummary() }
}

async function updateItem(ownerId, id, body) {
  const item = await Item.findById(id)
  if (!item) throw AppError.notFound('Item not found')
  if (String(item.owner) !== String(ownerId)) throw AppError.forbidden('Only the owner can update this item')
  const data = pickItemFields(body)
  const previousImages = item.images || []
  const updated = await Item.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true })
  // Best-effort orphan cleanup: images removed by this edit are destroyed
  // only when no other record still references them (checked in the service).
  if (Array.isArray(data.images)) {
    const removed = previousImages.filter((u) => !data.images.includes(u))
    if (removed.length > 0) {
      require('./uploadService')
        .deleteUnreferencedAssets(removed)
        .catch(() => {})
    }
  }
  const ratingSummary = await reviewService.getItemRatingSummary(updated._id)
  return { ...toPublicItem(updated, { includePrivate: true }), ratingSummary }
}

async function deleteItem(ownerId, id) {
  const item = await Item.findById(id)
  if (!item) throw AppError.notFound('Item not found')
  if (String(item.owner) !== String(ownerId)) throw AppError.forbidden('Only the owner can delete this item')
  const blocking = await Booking.countDocuments({
    item: id,
    status: { $in: ['pending', 'confirmed', 'active'] },
  })
  if (blocking > 0) throw AppError.conflict('Cannot delete item with pending, confirmed or active bookings')
  const images = item.images || []
  await Item.findByIdAndDelete(id)
  // Best-effort: destroy this item's uploads now that nothing references
  // them (the service re-checks references, so shared images survive).
  if (images.length > 0) {
    require('./uploadService')
      .deleteUnreferencedAssets(images)
      .catch(() => {})
  }
  return true
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

module.exports = {
  listItems,
  getItemById,
  listNearby,
  createItem,
  updateItem,
  deleteItem,
  toPublicItem,
}
