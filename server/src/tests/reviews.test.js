const Booking = require('../models/Booking')
const Review = require('../models/Review')
const {
  setupDB,
  teardownDB,
  clearDB,
  makeAgent,
  registerUser,
  createItem,
  futureISO,
} = require('./helpers')

describe('Reviews and ratings', () => {
  beforeAll(async () => {
    await setupDB()
    await Review.init()
  })
  afterAll(async () => {
    await teardownDB()
  })
  beforeEach(async () => {
    await clearDB()
  })

  async function setupPair() {
    const ownerAgent = await makeAgent()
    const { user: owner } = await registerUser(ownerAgent, { email: 'review-owner@example.com', name: 'Owner' })
    const { item } = await createItem(ownerAgent)
    const renterAgent = await makeAgent()
    const { user: renter } = await registerUser(renterAgent, { email: 'review-renter@example.com', name: 'Renter' })
    return { ownerAgent, renterAgent, owner, renter, item }
  }

  async function createVerifiedCompletedBooking({ owner, renter, item, offset = 2 }) {
    return Booking.create({
      item: item._id,
      renter: renter._id,
      owner: owner._id,
      startDateTime: new Date(Date.now() - (offset + 2) * 3600000),
      endDateTime: new Date(Date.now() - offset * 3600000),
      status: 'completed',
      totalPricePaise: 20000,
      securityDepositPaise: 50000,
      hourlyRatePaise: 10000,
      dailyRatePaise: 80000,
      lateFeeRatePaise: 5000,
      billableHours: 2,
      returnCodeUsedAt: new Date(),
    })
  }

  test('all four review endpoints are mounted on the real application router', async () => {
    const { owner, renterAgent, renter, item } = await setupPair()
    const booking = await createVerifiedCompletedBooking({ owner, renter, item })
    const publicAgent = await makeAgent()

    const listed = await publicAgent.get(`/api/items/${item._id}/reviews?page=1&limit=10`)
    expect(listed.status).toBe(200)
    expect(listed.body).toMatchObject({
      success: true,
      data: { reviews: [], ratingSummary: { average: null, count: 0 }, pagination: { page: 1, limit: 10 } },
    })

    const created = await renterAgent
      .post(`/api/bookings/${booking._id}/review`)
      .send({ rating: 4, comment: 'The router accepted this verified review.' })
    expect(created.status).toBe(201)
    const reviewId = created.body.data.review._id

    const updated = await renterAgent
      .patch(`/api/reviews/${reviewId}`)
      .send({ rating: 5, comment: 'The router accepted this edited review.' })
    expect(updated.status).toBe(200)

    const deleted = await renterAgent.delete(`/api/reviews/${reviewId}`)
    expect(deleted.status).toBe(200)
  })

  test('renter can submit exactly one verified review after the full OTP completion lifecycle', async () => {
    const { ownerAgent, renterAgent, owner, renter, item } = await setupPair()
    const created = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    const bookingId = created.body.data.booking._id
    const confirmed = await ownerAgent.patch(`/api/bookings/${bookingId}/confirm`)
    const pickedUp = await renterAgent.post(`/api/bookings/${bookingId}/verify-pickup`).send({ otp: confirmed.body.data.pickupCode })
    await ownerAgent.post(`/api/bookings/${bookingId}/verify-return`).send({ otp: pickedUp.body.data.returnCode })

    const eligibleBookings = await renterAgent.get('/api/bookings')
    const eligibleBooking = eligibleBookings.body.data.bookings.find((entry) => entry._id === bookingId)
    expect(eligibleBooking).toMatchObject({ status: 'completed', review: null, reviewEligible: true })

    const review = await renterAgent.post(`/api/bookings/${bookingId}/review`).send({ rating: 5, comment: 'Excellent drill and a smooth handover.' })
    expect(review.status).toBe(201)
    expect(review.body.data.review).toMatchObject({ rating: 5, verifiedRental: true, renter: { _id: renter._id, name: 'Renter' } })
    expect(review.body.data.review.renter.email).toBeUndefined()
    expect(review.body.data.itemRatingSummary).toEqual({ average: 5, count: 1 })
    expect(review.body.data.ownerRatingSummary).toEqual({ average: 5, count: 1 })

    const duplicate = await renterAgent.post(`/api/bookings/${bookingId}/review`).send({ rating: 4, comment: 'A second review attempt.' })
    expect(duplicate.status).toBe(409)

    const detail = await renterAgent.get(`/api/bookings/${bookingId}`)
    expect(detail.body.data.booking.review).toMatchObject({ _id: review.body.data.review._id, rating: 5 })
    expect(detail.body.data.booking.reviewEligible).toBe(false)
    expect(detail.body.data.booking.review.renter.email).toBeUndefined()
    expect(owner._id).toBeDefined()
  })

  test('rejects unverified, non-completed, self, and non-renter review attempts', async () => {
    const { ownerAgent, renterAgent, owner, renter, item } = await setupPair()
    const pending = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(3),
      endDateTime: futureISO(5),
    })
    const pendingReview = await renterAgent.post(`/api/bookings/${pending.body.data.booking._id}/review`).send({ rating: 4, comment: 'Too early to review.' })
    expect(pendingReview.status).toBe(409)

    const unverified = await Booking.create({
      item: item._id,
      renter: renter._id,
      owner: owner._id,
      startDateTime: new Date(Date.now() - 4 * 3600000),
      endDateTime: new Date(Date.now() - 2 * 3600000),
      status: 'completed',
      totalPricePaise: 20000,
      securityDepositPaise: 50000,
      hourlyRatePaise: 10000,
      dailyRatePaise: 80000,
      lateFeeRatePaise: 5000,
      billableHours: 2,
    })
    const unverifiedReview = await renterAgent.post(`/api/bookings/${unverified._id}/review`).send({ rating: 4, comment: 'Missing verified return.' })
    expect(unverifiedReview.status).toBe(409)

    const ownerAttempt = await ownerAgent.post(`/api/bookings/${unverified._id}/review`).send({ rating: 5, comment: 'Owner cannot review.' })
    expect(ownerAttempt.status).toBe(403)

    const ownItemBooking = await Booking.create({
      item: item._id,
      renter: owner._id,
      owner: owner._id,
      startDateTime: new Date(Date.now() - 8 * 3600000),
      endDateTime: new Date(Date.now() - 6 * 3600000),
      status: 'completed',
      totalPricePaise: 20000,
      securityDepositPaise: 50000,
      hourlyRatePaise: 10000,
      dailyRatePaise: 80000,
      lateFeeRatePaise: 5000,
      billableHours: 2,
      returnCodeUsedAt: new Date(),
    })
    const selfAttempt = await ownerAgent.post(`/api/bookings/${ownItemBooking._id}/review`).send({ rating: 5, comment: 'Self review must not be allowed.' })
    expect(selfAttempt.status).toBe(403)
  })

  test('validates written review text and rating bounds', async () => {
    const { owner, renterAgent, renter, item } = await setupPair()
    const booking = await createVerifiedCompletedBooking({ owner, renter, item })

    const invalidRating = await renterAgent.post(`/api/bookings/${booking._id}/review`).send({ rating: 6, comment: 'Out of range.' })
    expect(invalidRating.status).toBe(400)
    const blankComment = await renterAgent.post(`/api/bookings/${booking._id}/review`).send({ rating: 4, comment: '   ' })
    expect(blankComment.status).toBe(400)
  })

  test('authors can edit and delete their review while others cannot', async () => {
    const { ownerAgent, renterAgent, owner, renter, item } = await setupPair()
    const booking = await createVerifiedCompletedBooking({ owner, renter, item })
    const created = await renterAgent.post(`/api/bookings/${booking._id}/review`).send({ rating: 2, comment: 'The item needed more care.' })
    const reviewId = created.body.data.review._id

    const ownerUpdate = await ownerAgent.patch(`/api/reviews/${reviewId}`).send({ rating: 5, comment: 'Attempted owner edit.' })
    expect(ownerUpdate.status).toBe(403)

    const updated = await renterAgent.patch(`/api/reviews/${reviewId}`).send({ rating: 4, comment: 'The owner resolved the issue promptly.' })
    expect(updated.status).toBe(200)
    expect(updated.body.data.review).toMatchObject({ rating: 4, comment: 'The owner resolved the issue promptly.' })
    expect(updated.body.data.itemRatingSummary).toEqual({ average: 4, count: 1 })

    const ownerDelete = await ownerAgent.delete(`/api/reviews/${reviewId}`)
    expect(ownerDelete.status).toBe(403)
    const deleted = await renterAgent.delete(`/api/reviews/${reviewId}`)
    expect(deleted.status).toBe(200)
    expect(deleted.body.data.itemRatingSummary).toEqual({ average: null, count: 0 })

    const reviews = await renterAgent.get(`/api/items/${item._id}/reviews`)
    expect(reviews.body.data).toMatchObject({ reviews: [], ratingSummary: { average: null, count: 0 } })
  })

  test('public item listings and owner profile expose aggregation-derived summaries only', async () => {
    const { ownerAgent, renterAgent, owner, renter, item } = await setupPair()
    const booking = await createVerifiedCompletedBooking({ owner, renter, item })
    await renterAgent.post(`/api/bookings/${booking._id}/review`).send({ rating: 3, comment: 'Reliable rental experience.' })

    const [items, detail, ownerProfile, publicReviews] = await Promise.all([
      renterAgent.get('/api/items'),
      renterAgent.get(`/api/items/${item._id}`),
      ownerAgent.get('/api/users/me'),
      renterAgent.get(`/api/items/${item._id}/reviews?limit=1`),
    ])
    expect(items.body.data.items.find((entry) => entry._id === item._id).ratingSummary).toEqual({ average: 3, count: 1 })
    expect(detail.body.data.item.ratingSummary).toEqual({ average: 3, count: 1 })
    expect(detail.body.data.item.owner.ratingSummary).toEqual({ average: 3, count: 1 })
    expect(ownerProfile.body.data.user.ownerRatingSummary).toEqual({ average: 3, count: 1 })
    expect(publicReviews.body.data.reviews[0].renter).toEqual(expect.objectContaining({ _id: renter._id, name: 'Renter' }))
    expect(publicReviews.body.data.reviews[0].renter).not.toHaveProperty('phoneNumber')
  })

  test('concurrent submissions for one booking create exactly one review', async () => {
    const { owner, renterAgent, renter, item } = await setupPair()
    const booking = await createVerifiedCompletedBooking({ owner, renter, item })
    const payload = { rating: 5, comment: 'Concurrent submissions are safe.' }
    const results = await Promise.all([
      renterAgent.post(`/api/bookings/${booking._id}/review`).send(payload),
      renterAgent.post(`/api/bookings/${booking._id}/review`).send(payload),
    ])
    const created = results.filter((result) => result.status === 201)
    const conflicts = results.filter((result) => result.status === 409)
    expect(created).toHaveLength(1)
    expect(conflicts).toHaveLength(1)
    expect(await Review.countDocuments({ booking: booking._id })).toBe(1)
  })

  test('concurrent creates, rating edits, and deletion produce exact aggregate summaries', async () => {
    const ownerAgent = await makeAgent()
    const { user: owner } = await registerUser(ownerAgent, { email: 'aggregate-owner@example.com', name: 'Owner' })
    const { item } = await createItem(ownerAgent)
    const renterOneAgent = await makeAgent()
    const { user: renterOne } = await registerUser(renterOneAgent, { email: 'aggregate-renter-one@example.com', name: 'Renter One' })
    const renterTwoAgent = await makeAgent()
    const { user: renterTwo } = await registerUser(renterTwoAgent, { email: 'aggregate-renter-two@example.com', name: 'Renter Two' })
    const [bookingOne, bookingTwo] = await Promise.all([
      createVerifiedCompletedBooking({ owner, renter: renterOne, item, offset: 2 }),
      createVerifiedCompletedBooking({ owner, renter: renterTwo, item, offset: 5 }),
    ])

    const [first, second] = await Promise.all([
      renterOneAgent.post(`/api/bookings/${bookingOne._id}/review`).send({ rating: 2, comment: 'First concurrent review.' }),
      renterTwoAgent.post(`/api/bookings/${bookingTwo._id}/review`).send({ rating: 5, comment: 'Second concurrent review.' }),
    ])
    expect(first.status).toBe(201)
    expect(second.status).toBe(201)

    const [editedFirst, editedSecond] = await Promise.all([
      renterOneAgent.patch(`/api/reviews/${first.body.data.review._id}`).send({ rating: 4, comment: 'Updated first review.' }),
      renterTwoAgent.patch(`/api/reviews/${second.body.data.review._id}`).send({ rating: 3, comment: 'Updated second review.' }),
    ])
    expect(editedFirst.status).toBe(200)
    expect(editedSecond.status).toBe(200)

    let detail = await ownerAgent.get(`/api/items/${item._id}`)
    expect(detail.body.data.item.ratingSummary).toEqual({ average: 3.5, count: 2 })
    let profile = await ownerAgent.get('/api/users/me')
    expect(profile.body.data.user.ownerRatingSummary).toEqual({ average: 3.5, count: 2 })

    const deleted = await renterOneAgent.delete(`/api/reviews/${first.body.data.review._id}`)
    expect(deleted.status).toBe(200)
    detail = await ownerAgent.get(`/api/items/${item._id}`)
    profile = await ownerAgent.get('/api/users/me')
    expect(detail.body.data.item.ratingSummary).toEqual({ average: 3, count: 1 })
    expect(profile.body.data.user.ownerRatingSummary).toEqual({ average: 3, count: 1 })
  })
})
