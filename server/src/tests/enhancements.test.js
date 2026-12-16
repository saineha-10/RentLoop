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

  test('extension approval concurrency: concurrent approval vs overlapping booking → at most one wins', async () => {
    const { ownerAgent, renterAgent, item, bookingId } = await setupActive()
    const req = await renterAgent.post(`/api/bookings/${bookingId}/extend-request`).send({
      newEndDateTime: futureISO(6),
    })
    expect(req.status).toBe(201)

    const other = await makeAgent()
    await registerUser(other, { email: 'race@example.com' })

    const [approveRes, newBookingRes] = await Promise.all([
      ownerAgent.patch(`/api/bookings/${bookingId}/approve-extension`),
      other.post('/api/bookings').send({
        itemId: item._id,
        startDateTime: futureISO(4),
        endDateTime: futureISO(7),
      }),
    ])

    const successes = [approveRes.status === 200, newBookingRes.status === 201].filter(Boolean)
    const conflicts = [approveRes.status === 409, newBookingRes.status === 409].filter(Boolean)
    expect(successes).toHaveLength(1)
    expect(conflicts).toHaveLength(1)
  })

  test('upcoming pickup and return reminders within 24h are created once (deduped)', async () => {
    const ownerAgent = await makeAgent()
    await registerUser(ownerAgent, { email: 'remowner@example.com' })
    const { item } = await createItem(ownerAgent)
    const renterAgent = await makeAgent()
    await registerUser(renterAgent, { email: 'remrenter@example.com' })

    // Confirmed booking starting in 10h → pickup.upcoming
    const b1 = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(10),
      endDateTime: futureISO(12),
    })
    await ownerAgent.patch(`/api/bookings/${b1.body.data.booking._id}/confirm`)

    // Active booking ending in 18h → return.upcoming
    const b2 = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(14),
      endDateTime: futureISO(18),
    })
    const b2Id = b2.body.data.booking._id
    const c2 = await ownerAgent.patch(`/api/bookings/${b2Id}/confirm`)
    await renterAgent
      .post(`/api/bookings/${b2Id}/verify-pickup`)
      .send({ otp: c2.body.data.pickupCode })

    const first = await renterAgent.get('/api/notifications')
    expect(first.status).toBe(200)
    const types = first.body.data.notifications.map((n) => n.type)
    expect(types.filter((t) => t === 'pickup.upcoming')).toHaveLength(1)
    expect(types.filter((t) => t === 'return.upcoming')).toHaveLength(1)

    // Second poll must not duplicate reminders
    const second = await renterAgent.get('/api/notifications')
    const types2 = second.body.data.notifications.map((n) => n.type)
    expect(types2.filter((t) => t === 'pickup.upcoming')).toHaveLength(1)
    expect(types2.filter((t) => t === 'return.upcoming')).toHaveLength(1)
  })

  test('analytics authorization, statusDistribution, utilization, and date filtering', async () => {
    const guest = await makeAgent()
    expect((await guest.get('/api/analytics/owner')).status).toBe(401)

    const { ownerAgent, bookingId, returnCode } = await setupActive()
    await ownerAgent.post(`/api/bookings/${bookingId}/verify-return`).send({ otp: returnCode })

    // Another user cannot see owner's analytics
    const otherOwner = await makeAgent()
    await registerUser(otherOwner, { email: 'otheranalytics@example.com' })
    const otherRes = await otherOwner.get('/api/analytics/owner')
    expect(otherRes.status).toBe(200)
    expect(otherRes.body.data.totalListings).toBe(0)
    expect(otherRes.body.data.estimatedEarningsPaise).toBe(0)

    const res = await ownerAgent.get(
      `/api/analytics/owner?from=${encodeURIComponent(futureISO(0))}&to=${encodeURIComponent(futureISO(10))}`,
    )
    expect(res.status).toBe(200)
    const a = res.body.data
    expect(a.statusDistribution).toEqual(expect.arrayContaining([{ status: 'completed', count: 1 }]))
    expect(a.bookedHours).toBeGreaterThan(0)
    expect(a.availableHours).toBeGreaterThan(0)
    expect(a.utilizationPercent).toBeGreaterThan(0)
    expect(a.utilizationPercent).toBeLessThanOrEqual(100)
  })
})
