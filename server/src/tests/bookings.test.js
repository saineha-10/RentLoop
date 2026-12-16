const {
  setupDB,
  teardownDB,
  clearDB,
  makeAgent,
  registerUser,
  createItem,
  futureISO,
} = require('./helpers')

describe('Bookings + lifecycle + OTP', () => {
  beforeAll(async () => {
    await setupDB()
  })
  afterAll(async () => {
    await teardownDB()
  })
  beforeEach(async () => {
    await clearDB()
  })

  async function setupPair() {
    const ownerAgent = await makeAgent()
    const { user: owner } = await registerUser(ownerAgent, { email: 'owner@example.com', name: 'Owner' })
    const { item } = await createItem(ownerAgent)
    const renterAgent = await makeAgent()
    const { user: renter } = await registerUser(renterAgent, { email: 'renter@example.com', name: 'Renter' })
    return { ownerAgent, renterAgent, owner, renter, item }
  }

  test('create booking valid → 201 pending with smart price snapshot', async () => {
    const { renterAgent, item } = await setupPair()
    const res = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(11), // 9h → daily cheaper (80000 vs 90000)
    })
    expect(res.status).toBe(201)
    const b = res.body.data.booking
    expect(b.status).toBe('pending')
    expect(b.totalPricePaise).toBe(80000)
    expect(b.billableHours).toBe(9)
    expect(b.hourlyRatePaise).toBe(10000)
    expect(b.dailyRatePaise).toBe(80000)
    expect(b.lateFeeRatePaise).toBe(5000)
  })

  test('partial hours rounded up (1.5h → 2 billable)', async () => {
    const { renterAgent, item } = await setupPair()
    const start = new Date(Date.now() + 2 * 3600000)
    const end = new Date(start.getTime() + 1.5 * 3600000)
    const res = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: start.toISOString(),
      endDateTime: end.toISOString(),
    })
    expect(res.status).toBe(201)
    expect(res.body.data.booking.billableHours).toBe(2)
    expect(res.body.data.booking.totalPricePaise).toBe(20000)
  })

  test('duration < 1 hour → 400; end <= start → 400; past start → 400', async () => {
    const { renterAgent, item } = await setupPair()
    const short = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(2.5),
    })
    expect(short.status).toBe(400)

    const reversed = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(5),
      endDateTime: futureISO(2),
    })
    expect(reversed.status).toBe(400)

    const past = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: new Date(Date.now() - 7200000).toISOString(),
      endDateTime: new Date(Date.now() - 3600000).toISOString(),
    })
    expect(past.status).toBe(400)
  })

  test('self-booking → 403', async () => {
    const { ownerAgent, item } = await setupPair()
    const res = await ownerAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    expect(res.status).toBe(403)
  })

  test('overlap → 409; adjacent allowed', async () => {
    const { renterAgent, item } = await setupPair()
    const first = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(5),
    })
    expect(first.status).toBe(201)

    const overlap = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(4),
      endDateTime: futureISO(6),
    })
    expect(overlap.status).toBe(409)

    const adjacent = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(5),
      endDateTime: futureISO(7),
    })
    expect(adjacent.status).toBe(201)
  })

  test('concurrent overlapping bookings → exactly one 201', async () => {
    const { renterAgent, item } = await setupPair()
    const payload = {
      itemId: item._id,
      startDateTime: futureISO(3),
      endDateTime: futureISO(6),
    }
    const results = await Promise.all([
      renterAgent.post('/api/bookings').send(payload),
      renterAgent.post('/api/bookings').send(payload),
      renterAgent.post('/api/bookings').send(payload),
    ])
    const created = results.filter((r) => r.status === 201)
    const conflicts = results.filter((r) => r.status === 409)
    expect(created.length).toBe(1)
    expect(conflicts.length).toBe(2)
  })

  test('full lifecycle: confirm → pickup OTP → active → return OTP → completed', async () => {
    const { ownerAgent, renterAgent, item } = await setupPair()
    const created = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(5),
    })
    const bookingId = created.body.data.booking._id

    // renter cannot confirm
    const badConfirm = await renterAgent.patch(`/api/bookings/${bookingId}/confirm`)
    expect(badConfirm.status).toBe(403)

    const confirmed = await ownerAgent.patch(`/api/bookings/${bookingId}/confirm`)
    expect(confirmed.status).toBe(200)
    const pickupCode = confirmed.body.data.pickupCode
    expect(pickupCode).toMatch(/^\d{6}$/)

    // owner cannot verify pickup (renter only)
    const badPickup = await ownerAgent.post(`/api/bookings/${bookingId}/verify-pickup`).send({ otp: pickupCode })
    expect(badPickup.status).toBe(403)

    // wrong OTP → 401
    const wrong = await renterAgent
      .post(`/api/bookings/${bookingId}/verify-pickup`)
      .send({ otp: '000000' })
    expect(wrong.status).toBe(401)

    const picked = await renterAgent
      .post(`/api/bookings/${bookingId}/verify-pickup`)
      .send({ otp: pickupCode })
    expect(picked.status).toBe(200)
    expect(picked.body.data.booking.status).toBe('active')
    const returnCode = picked.body.data.returnCode
    expect(returnCode).toMatch(/^\d{6}$/)

    // reused pickup code → 409
    const reuse = await renterAgent
      .post(`/api/bookings/${bookingId}/verify-pickup`)
      .send({ otp: pickupCode })
    expect(reuse.status).toBe(409)

    // renter cannot verify return (owner only)
    const badReturn = await renterAgent.post(`/api/bookings/${bookingId}/verify-return`).send({ otp: returnCode })
    expect(badReturn.status).toBe(403)

    const returned = await ownerAgent
      .post(`/api/bookings/${bookingId}/verify-return`)
      .send({ otp: returnCode })
    expect(returned.status).toBe(200)
    expect(returned.body.data.booking.status).toBe('completed')
    expect(returned.body.data.booking.lateFeePaise).toBe(0)
  })

  test('reject and cancel transitions; cancel releases slot', async () => {
    const { ownerAgent, renterAgent, item } = await setupPair()
    const c1 = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    const id1 = c1.body.data.booking._id
    const rejected = await ownerAgent.patch(`/api/bookings/${id1}/reject`)
    expect(rejected.status).toBe(200)
    expect(rejected.body.data.booking.status).toBe('rejected')

    // Slot free again after reject
    const c2 = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    expect(c2.status).toBe(201)
    const id2 = c2.body.data.booking._id
    const cancelled = await renterAgent.patch(`/api/bookings/${id2}/cancel`)
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.data.booking.status).toBe('cancelled')

    const c3 = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    expect(c3.status).toBe(201)
  })

  test('invalid transition (confirm twice) → 409', async () => {
    const { ownerAgent, renterAgent, item } = await setupPair()
    const c = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    const id = c.body.data.booking._id
    await ownerAgent.patch(`/api/bookings/${id}/confirm`)
    const again = await ownerAgent.patch(`/api/bookings/${id}/confirm`)
    expect(again.status).toBe(409)
  })

  test('OTP attempts exhausted → 429 after 5 wrong tries', async () => {
    const { ownerAgent, renterAgent, item } = await setupPair()
    const c = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    const id = c.body.data.booking._id
    await ownerAgent.patch(`/api/bookings/${id}/confirm`)
    let last
    for (let i = 0; i < 5; i += 1) {
      last = await renterAgent.post(`/api/bookings/${id}/verify-pickup`).send({ otp: '111111' })
    }
    expect(last.status).toBe(429)
  })

  test('meetup info: non-participant cannot view booking', async () => {
    const { renterAgent, item } = await setupPair()
    expect(item).toBeDefined()
    const c = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    const id = c.body.data.booking._id

    const outsider = await makeAgent()
    await registerUser(outsider, { email: 'outsider@example.com' })
    const res = await outsider.get(`/api/bookings/${id}`)
    expect(res.status).toBe(403)
  })

  test('smart pricing examples (2h, 6h, 9h, 24h, 27h, 48h)', async () => {
    const { renterAgent, item } = await setupPair()
    expect(item).toBeDefined()
    const cases = [
      { hours: 2, expected: 20000 },
      { hours: 6, expected: 60000 },
      { hours: 9, expected: 80000 },
      { hours: 24, expected: 80000 },
      { hours: 27, expected: 110000 },
      { hours: 48, expected: 160000 },
    ]
    let offset = 10
    for (const { hours, expected } of cases) {
      const res = await renterAgent.post('/api/bookings').send({
        itemId: item._id,
        startDateTime: futureISO(offset),
        endDateTime: futureISO(offset + hours),
      })
      expect(res.status).toBe(201)
      expect(res.body.data.booking.totalPricePaise).toBe(expected)
      offset += hours + 2
    }
  })
})
