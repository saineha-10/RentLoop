const bookingService = require('../services/bookingService')
const reviewService = require('../services/reviewService')
const asyncHandler = require('../utils/asyncHandler')

const create = asyncHandler(async (req, res) => {
  const booking = await bookingService.createBooking({
    itemId: req.body.itemId,
    renterId: req.userId,
    startDateTime: req.body.startDateTime,
    endDateTime: req.body.endDateTime,
  })
  res.status(201).json({
    success: true,
    data: { booking: bookingService.toBookingResponse(booking, req.userId) },
  })
})

const list = asyncHandler(async (req, res) => {
  await bookingService.refreshOverdue().catch(() => {})
  const bookings = await bookingService.listBookingsForUser(req.userId, { status: req.query.status })
  const reviewMap = await reviewService.getReviewMapForBookings(bookings)
  res.json({
    success: true,
    data: { bookings: bookings.map((b) => bookingService.toBookingResponse(b, req.userId, reviewMap.get(String(b._id)))) },
  })
})

const overdue = asyncHandler(async (req, res) => {
  const list = await bookingService.listOverdueForUser(req.userId)
  res.json({ success: true, data: { overdue: list } })
})

const getOne = asyncHandler(async (req, res) => {
  const booking = await bookingService.getBookingForUser(req.params.id, req.userId)
  const review = booking.status === 'completed' ? await reviewService.getReviewForBooking(booking._id) : null
  res.json({ success: true, data: { booking: bookingService.toBookingResponse(booking, req.userId, review && reviewService.toPublicReview(review)) } })
})

const confirm = asyncHandler(async (req, res) => {
  const { booking, pickupCode } = await bookingService.confirmBooking(req.params.id, req.userId)
  res.json({
    success: true,
    data: { booking: bookingService.toBookingResponse(booking, req.userId), pickupCode },
  })
})

const reject = asyncHandler(async (req, res) => {
  const booking = await bookingService.rejectBooking(req.params.id, req.userId)
  res.json({ success: true, data: { booking: bookingService.toBookingResponse(booking, req.userId) } })
})

const cancel = asyncHandler(async (req, res) => {
  const booking = await bookingService.cancelBooking(req.params.id, req.userId)
  res.json({ success: true, data: { booking: bookingService.toBookingResponse(booking, req.userId) } })
})

const verifyPickup = asyncHandler(async (req, res) => {
  const { booking, returnCode } = await bookingService.verifyPickup(req.params.id, req.userId, req.body.otp)
  res.json({
    success: true,
    data: { booking: bookingService.toBookingResponse(booking, req.userId), returnCode },
  })
})

const verifyReturn = asyncHandler(async (req, res) => {
  const booking = await bookingService.verifyReturn(req.params.id, req.userId, req.body.otp)
  res.json({ success: true, data: { booking: bookingService.toBookingResponse(booking, req.userId) } })
})

const regeneratePickup = asyncHandler(async (req, res) => {
  const { pickupCode } = await bookingService.regeneratePickupCode(req.params.id, req.userId)
  res.json({ success: true, data: { pickupCode } })
})

const regenerateReturn = asyncHandler(async (req, res) => {
  const { returnCode } = await bookingService.regenerateReturnCode(req.params.id, req.userId)
  res.json({ success: true, data: { returnCode } })
})

const extendRequest = asyncHandler(async (req, res) => {
  const extension = await bookingService.requestExtension(
    req.params.id,
    req.userId,
    req.body.newEndDateTime,
  )
  res.status(201).json({ success: true, data: { extension } })
})

const approveExtension = asyncHandler(async (req, res) => {
  const { booking, extension } = await bookingService.approveExtension(req.params.id, req.userId)
  res.json({
    success: true,
    data: { booking: bookingService.toBookingResponse(booking, req.userId), extension },
  })
})

const rejectExtension = asyncHandler(async (req, res) => {
  const extension = await bookingService.rejectExtension(req.params.id, req.userId)
  res.json({ success: true, data: { extension } })
})

const listExtensions = asyncHandler(async (req, res) => {
  const extensions = await bookingService.listExtensions(req.params.id, req.userId)
  res.json({ success: true, data: { extensions } })
})

const recommendations = asyncHandler(async (req, res) => {
  const items = await bookingService.getRecommendations(req.params.id, req.userId)
  res.json({ success: true, data: { recommendations: items } })
})

module.exports = {
  create,
  list,
  overdue,
  getOne,
  confirm,
  reject,
  cancel,
  verifyPickup,
  verifyReturn,
  regeneratePickup,
  regenerateReturn,
  extendRequest,
  approveExtension,
  rejectExtension,
  listExtensions,
  recommendations,
}
