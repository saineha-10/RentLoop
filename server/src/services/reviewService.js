const mongoose = require('mongoose')
const Review = require('../models/Review')
const Booking = require('../models/Booking')
const Item = require('../models/Item')
const AppError = require('../utils/AppError')

const REVIEWER_FIELDS = 'name userId profilePhotoUrl'

function idString(value) {
  return String(value?._id || value)
}

function roundRating(value) {
  return Math.round(Number(value) * 10) / 10
}

function emptyRatingSummary() {
  return { average: null, count: 0 }
}

function toPublicReview(review) {
  if (!review) return null
  const obj = typeof review.toObject === 'function' ? review.toObject() : { ...review }
  const renter = obj.renter && typeof obj.renter === 'object'
    ? {
        _id: obj.renter._id,
        name: obj.renter.name,
        userId: obj.renter.userId,
        profilePhotoUrl: obj.renter.profilePhotoUrl,
      }
    : undefined

  return {
    _id: obj._id,
    rating: obj.rating,
    comment: obj.comment,
    verifiedRental: obj.verifiedRental === true,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    ...(renter ? { renter } : {}),
  }
}

async function aggregateRatingSummaries(field, ids) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean).map((id) => idString(id)))]
  if (uniqueIds.length === 0) return new Map()

  const objectIds = uniqueIds.map((id) => new mongoose.Types.ObjectId(id))
  const rows = await Review.aggregate([
    { $match: { [field]: { $in: objectIds }, verifiedRental: true } },
    { $group: { _id: `$${field}`, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])

  const summaries = new Map()
  rows.forEach((row) => {
    summaries.set(String(row._id), { average: roundRating(row.average), count: row.count })
  })
  return summaries
}

async function getItemRatingSummaries(itemIds) {
  return aggregateRatingSummaries('item', itemIds)
}

async function getOwnerRatingSummaries(ownerIds) {
  return aggregateRatingSummaries('owner', ownerIds)
}

async function getItemRatingSummary(itemId) {
  const summaries = await getItemRatingSummaries([itemId])
  return summaries.get(idString(itemId)) || emptyRatingSummary()
}

async function getOwnerRatingSummary(ownerId) {
  const summaries = await getOwnerRatingSummaries([ownerId])
  return summaries.get(idString(ownerId)) || emptyRatingSummary()
}

function attachItemRatingSummaries(items, summaries) {
  return items.map((item) => ({
    ...item,
    ratingSummary: summaries.get(idString(item._id)) || emptyRatingSummary(),
  }))
}

async function listItemReviews(itemId, { page = 1, limit = 10 } = {}) {
  const item = await Item.findById(itemId).select('_id')
  if (!item) throw AppError.notFound('Item not found')

  const pageNum = Math.max(1, Number(page) || 1)
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 10))
  const filter = { item: item._id, verifiedRental: true }
  const [reviews, total, ratingSummary] = await Promise.all([
    Review.find(filter)
      .populate('renter', REVIEWER_FIELDS)
      .sort({ createdAt: -1, _id: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Review.countDocuments(filter),
    getItemRatingSummary(item._id),
  ])

  return {
    reviews: reviews.map(toPublicReview),
    ratingSummary,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  }
}

async function getReviewForBooking(bookingId) {
  return Review.findOne({ booking: bookingId }).populate('renter', REVIEWER_FIELDS)
}

async function getReviewMapForBookings(bookings) {
  const ids = (bookings || []).map((booking) => booking?._id || booking).filter(Boolean)
  if (ids.length === 0) return new Map()
  const reviews = await Review.find({ booking: { $in: ids } }).populate('renter', REVIEWER_FIELDS)
  return new Map(reviews.map((review) => [idString(review.booking), toPublicReview(review)]))
}

async function getTrustedCompletedBooking(bookingId, renterId) {
  const booking = await Booking.findById(bookingId)
    .select('+returnCodeUsedAt')
    .populate('item', 'owner')
  if (!booking) throw AppError.notFound('Booking not found')
  if (idString(booking.renter) !== String(renterId)) {
    throw AppError.forbidden('Only the renter on this booking can write a review')
  }
  if (booking.status !== 'completed' || !booking.returnCodeUsedAt) {
    throw AppError.conflict('Reviews are available only after a verified completed rental')
  }

  const itemId = booking.item?._id || booking.item
  const ownerId = booking.owner || booking.item?.owner
  if (!itemId || !ownerId) throw AppError.conflict('This completed booking is missing review details')
  if (idString(ownerId) === String(renterId)) {
    throw AppError.forbidden('You cannot review your own item')
  }
  return { booking, itemId, ownerId }
}

async function reviewMutationResponse(review, { includeReview = true } = {}) {
  const [itemRatingSummary, ownerRatingSummary] = await Promise.all([
    getItemRatingSummary(review.item),
    getOwnerRatingSummary(review.owner),
  ])
  return {
    ...(includeReview ? { review: toPublicReview(review) } : {}),
    itemRatingSummary,
    ownerRatingSummary,
  }
}

async function createReview({ bookingId, renterId, rating, comment }) {
  const trusted = await getTrustedCompletedBooking(bookingId, renterId)
  const alreadyReviewed = await Review.exists({ booking: trusted.booking._id })
  if (alreadyReviewed) throw AppError.conflict('A review already exists for this booking')

  let created
  try {
    created = await Review.create({
      booking: trusted.booking._id,
      item: trusted.itemId,
      renter: renterId,
      owner: trusted.ownerId,
      rating,
      comment: String(comment).trim(),
      verifiedRental: true,
    })
  } catch (err) {
    if (err?.code === 11000) throw AppError.conflict('A review already exists for this booking')
    throw err
  }

  const review = await Review.findById(created._id).populate('renter', REVIEWER_FIELDS)
  return reviewMutationResponse(review)
}

async function updateReview(reviewId, renterId, { rating, comment }) {
  const current = await Review.findById(reviewId)
  if (!current) throw AppError.notFound('Review not found')
  if (idString(current.renter) !== String(renterId)) throw AppError.forbidden('You can only edit your own review')

  const updates = {}
  if (rating !== undefined) updates.rating = rating
  if (comment !== undefined) updates.comment = String(comment).trim()
  const review = await Review.findOneAndUpdate(
    { _id: reviewId, renter: renterId },
    { $set: updates },
    { new: true, runValidators: true },
  ).populate('renter', REVIEWER_FIELDS)
  if (!review) throw AppError.conflict('Review changed concurrently; please retry')
  return reviewMutationResponse(review)
}

async function deleteReview(reviewId, renterId) {
  const current = await Review.findById(reviewId)
  if (!current) throw AppError.notFound('Review not found')
  if (idString(current.renter) !== String(renterId)) throw AppError.forbidden('You can only delete your own review')

  const deleted = await Review.findOneAndDelete({ _id: reviewId, renter: renterId })
  if (!deleted) throw AppError.conflict('Review changed concurrently; please retry')
  return reviewMutationResponse(deleted, { includeReview: false })
}

module.exports = {
  emptyRatingSummary,
  toPublicReview,
  getItemRatingSummaries,
  getOwnerRatingSummaries,
  getItemRatingSummary,
  getOwnerRatingSummary,
  attachItemRatingSummaries,
  listItemReviews,
  getReviewForBooking,
  getReviewMapForBookings,
  createReview,
  updateReview,
  deleteReview,
}
