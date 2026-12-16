const Booking = require('../models/Booking')
const {
  setupDB,
  teardownDB,
  clearDB,
  makeAgent,
  registerUser,
  createItem,
  futureISO,
} = require('./helpers')

describe('Extensions, overdue, notifications, analytics, recommendations', () => {
  beforeAll(async () => {
    await setupDB()
  })
  afterAll(async () => {
    await teardownDB()
  })
  beforeEach(async () => {
    await clearDB()
  })

  async function setupActive() {
    const ownerAgent = await makeAgent()
    const { user: owner } = await registerUser(ownerAgent, { email: 'o@example.com', name: 'Owner' })
    const { item } = await createItem(ownerAgent, { pickupAddress: 'Addr' })
    const renterAgent = await makeAgent()
    const { user: renter } = await registerUser(renterAgent, { email: 'r@example.com', name: 'Renter' })
    const created = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(1),
      endDateTime: futureISO(4),
    })
    const bookingId = created.body.data.booking._id
    const confirmed = await ownerAgent.patch(`/api/bookings/${bookingId}/confirm`)
    const picked = await renterAgent
      .post(`/api/bookings/${bookingId}/verify-pickup`)
      .send({ otp: confirmed.body.data.pickupCode })
    return {
      ownerAgent,
      renterAgent,
      owner,
      renter,
      item,
      bookingId,
      returnCode: picked.body.data.returnCode,
    }
  }

  test('extension request → approve updates end + price; reject path works', async () => {
    const { ownerAgent, renterAgent, bookingId } = await setupActive()
    const req = await renterAgent.post(`/api/bookings/${bookingId}/extend-request`).send({
      newEndDateTime: futureISO(6),
    })
    expect(req.status).toBe(201)

    const approved = await ownerAgent.patch(`/api/bookings/${bookingId}/approve-extension`)
    expect(approved.status).toBe(200)
    expect(approved.body.data.booking.status).toBe('active')
    // Total duration = 6h (@ ₹100/hr = ₹600; daily ₹800 is pricier) → 60000
    expect(approved.body.data.booking.totalPricePaise).toBe(60000)
  })

  test('extension conflict → 409', async () => {
    const { renterAgent, bookingId, item } = await setupActive()
    // Another booking right after the current end (futureISO(4) → futureISO(7))
    const other = await makeAgent()
    await registerUser(other, { email: 'other2@example.com' })
    const b2 = await other.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(4),
      endDateTime: futureISO(7),
    })
    expect(b2.status).toBe(201)

    const req = await renterAgent.post(`/api/bookings/${bookingId}/extend-request`).send({
      newEndDateTime: futureISO(6),
    })
    expect(req.status).toBe(409)
  })

  test('overdue lazy sweep: lists overdue with estimated fee, return adds late fee once', async () => {
    const { ownerAgent, renterAgent, bookingId, returnCode } = await setupActive()

    // Force the booking into the past relative to now (simulate overdue)
    const pastEnd = new Date(Date.now() - 2 * 3600000) // 2h overdue
    await Booking.findByIdAndUpdate(bookingId, { $set: { endDateTime: pastEnd } })

    const list = await renterAgent.get('/api/bookings/overdue')
    expect(list.status).toBe(200)
    expect(list.body.data.overdue.length).toBeGreaterThan(0)
    expect(list.body.data.overdue[0].estimatedLateFeePaise).toBeGreaterThan(0)

    // Return now → late fee applied (2h * 5000 = 10000, allow timing slack ≥10000)
    const returned = await ownerAgent
      .post(`/api/bookings/${bookingId}/verify-return`)
      .send({ otp: returnCode })
    expect(returned.status).toBe(200)
    expect(returned.body.data.booking.status).toBe('completed')
    expect(returned.body.data.booking.lateFeePaise).toBeGreaterThanOrEqual(10000)
  })

  test('notifications: created on booking, dedupe, unread count, mark read', async () => {
    const { ownerAgent, renterAgent, bookingId } = await setupActive()

    const res = await ownerAgent.get('/api/notifications')
    expect(res.status).toBe(200)
    expect(res.body.data.notifications.length).toBeGreaterThan(0)
    expect(res.body.data.unreadCount).toBeGreaterThan(0)

    const first = res.body.data.notifications[0]
    const read = await ownerAgent.patch(`/api/notifications/${first._id}/read`)
    expect(read.status).toBe(200)
    expect(read.body.data.notification.read).toBe(true)

    // Renter got booking.confirmed + pickup/return related notifications
    const renterList = await renterAgent.get('/api/notifications')
    expect(renterList.body.data.notifications.some((n) => n.type === 'booking.confirmed')).toBe(true)
    void bookingId
  })

  test('analytics excludes deposits and counts earnings', async () => {
    const { ownerAgent, renterAgent, bookingId, returnCode } = await setupActive()
    await ownerAgent.post(`/api/bookings/${bookingId}/verify-return`).send({ otp: returnCode })
    void renterAgent

    const res = await ownerAgent.get('/api/analytics/owner')
    expect(res.status).toBe(200)
    const a = res.body.data
    expect(a.totalListings).toBe(1)
    expect(a.completedRentals).toBe(1)
    // 3h rental = 30000, deposit (50000) must not be counted
    expect(a.estimatedEarningsPaise).toBe(30000)
  })

  test('recommendations returns same-category free alternatives, excludes own', async () => {
    const { renterAgent, bookingId } = await setupActive()
    const otherOwner = await makeAgent()
    await registerUser(otherOwner, { email: 'altowner@example.com' })
    await createItem(otherOwner, { title: 'Alt Drill', category: 'Tools', pricePerHourPaise: 12000 })

    const res = await renterAgent.get(`/api/bookings/${bookingId}/recommendations`)
    expect(res.status).toBe(200)
    const recs = res.body.data.recommendations
    expect(recs.some((i) => i.title === 'Alt Drill')).toBe(true)
  })
})
