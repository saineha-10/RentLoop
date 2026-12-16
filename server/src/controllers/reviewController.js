const reviewService = require('../services/reviewService')
const asyncHandler = require('../utils/asyncHandler')

const createForBooking = asyncHandler(async (req, res) => {
  const result = await reviewService.createReview({
    bookingId: req.params.id,
    renterId: req.userId,
    rating: req.body.rating,
    comment: req.body.comment,
  })
  res.status(201).json({ success: true, data: result })
})

const update = asyncHandler(async (req, res) => {
  const result = await reviewService.updateReview(req.params.id, req.userId, req.body)
  res.json({ success: true, data: result })
})

const remove = asyncHandler(async (req, res) => {
  const result = await reviewService.deleteReview(req.params.id, req.userId)
  res.json({ success: true, data: result })
})

const listForItem = asyncHandler(async (req, res) => {
  const result = await reviewService.listItemReviews(req.params.id, {
    page: req.query.page,
    limit: req.query.limit,
  })
  res.json({ success: true, data: result })
})

module.exports = { createForBooking, update, remove, listForItem }
