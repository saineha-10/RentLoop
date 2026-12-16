const { setupDB, teardownDB, clearDB, makeAgent, registerUser, createItem } = require('./helpers')

describe('Items', () => {
  beforeAll(async () => {
    await setupDB()
  })
  afterAll(async () => {
    await teardownDB()
  })
  beforeEach(async () => {
    await clearDB()
  })

  test('create item → 201, pickup fields hidden from public list', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'owner1@example.com' })
    const { res, item } = await createItem(agent, { pickupAddress: 'Secret Addr 1' })
    expect(res.status).toBe(201)
    expect(item.title).toBe('Cordless Drill')

    const pub = await makeAgent()
    const list = await pub.get('/api/items')
    expect(list.status).toBe(200)
    expect(list.body.data.items[0].pickupAddress).toBeUndefined()

    const detail = await pub.get(`/api/items/${item._id}`)
    expect(detail.body.data.item.pickupAddress).toBeUndefined()
  })

  test('owner sees own pickupAddress on detail', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'owner2@example.com' })
    const { item } = await createItem(agent, { pickupAddress: 'Owner Addr' })
    const detail = await agent.get(`/api/items/${item._id}`)
    expect(detail.body.data.item.pickupAddress).toBe('Owner Addr')
  })

  test('update by non-owner → 403', async () => {
    const ownerAgent = await makeAgent()
    await registerUser(ownerAgent, { email: 'owner3@example.com' })
    const { item } = await createItem(ownerAgent)

    const otherAgent = await makeAgent()
    await registerUser(otherAgent, { email: 'other@example.com' })
    const res = await otherAgent
      .put(`/api/items/${item._id}`)
      .send({ title: 'Hijacked' })
    expect(res.status).toBe(403)
  })

  test('unauthenticated create → 401', async () => {
    const agent = await makeAgent()
    const res = await agent.post('/api/items').send({
      title: 'X',
      description: 'Y',
      category: 'Tools',
      location: 'Pune',
      pricePerHourPaise: 100,
      pricePerDayPaise: 800,
      securityDepositPaise: 100,
      lateFeePerHourPaise: 10,
    })
    expect(res.status).toBe(401)
  })

  test('search by q and category filter', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'owner4@example.com' })
    await createItem(agent, { title: 'Hammer Drill', category: 'Tools' })
    await createItem(agent, { title: 'Tesla Camera', category: 'Electronics', pricePerHourPaise: 50000 })

    const pub = await makeAgent()
    const qRes = await pub.get('/api/items?q=Hammer')
    expect(qRes.body.data.items.some((i) => i.title === 'Hammer Drill')).toBe(true)

    const catRes = await pub.get('/api/items?category=Electronics')
    expect(catRes.body.data.items.every((i) => i.category === 'Electronics')).toBe(true)
  })

  test('nearby returns within-radius items sorted by distance, no private fields', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'owner5@example.com' })
    await createItem(agent, {
      title: 'Near',
      coordinates: { lat: 19.08, lng: 72.88 },
      pickupAddress: 'Hidden',
    })
    await createItem(agent, {
      title: 'Far',
      coordinates: { lat: 28.61, lng: 77.2 },
    })

    const pub = await makeAgent()
    const res = await pub.get('/api/items/nearby?lat=19.07&lng=72.87&radiusKm=5')
    expect(res.status).toBe(200)
    const items = res.body.data.items
    expect(items.length).toBe(1)
    expect(items[0].title).toBe('Near')
    expect(items[0].pickupAddress).toBeUndefined()
    expect(items[0].distanceKm).toBeLessThan(5)
  })

  test('delete blocked with active booking → 409 (setup via direct booking doc)', async () => {
    const Booking = require('../models/Booking')
    const ownerAgent = await makeAgent()
    const { user: owner } = await registerUser(ownerAgent, { email: 'owner6@example.com' })
    const { item } = await createItem(ownerAgent)

    const renterAgent = await makeAgent()
    const { user: renter } = await registerUser(renterAgent, { email: 'renter6@example.com' })

    await Booking.create({
      item: item._id,
      renter: renter._id,
      owner: owner._id,
      startDateTime: new Date(Date.now() + 3600000),
      endDateTime: new Date(Date.now() + 3 * 3600000),
      status: 'confirmed',
      totalPricePaise: 20000,
      securityDepositPaise: 50000,
      hourlyRatePaise: 10000,
      dailyRatePaise: 80000,
      lateFeeRatePaise: 5000,
      billableHours: 2,
    })

    const res = await ownerAgent.delete(`/api/items/${item._id}`)
    expect(res.status).toBe(409)
  })

  test('availability filter returns exact pagination.total and totalPages', async () => {
    const { futureISO } = require('./helpers')
    const ownerAgent = await makeAgent()
    await registerUser(ownerAgent, { email: 'pageowner@example.com' })
    const { item: item1 } = await createItem(ownerAgent, { title: 'Item 1' })
    const { item: item2 } = await createItem(ownerAgent, { title: 'Item 2' })
    const { item: item3 } = await createItem(ownerAgent, { title: 'Item 3' })

    const renterAgent = await makeAgent()
    await registerUser(renterAgent, { email: 'pagerenter@example.com' })

    const from = futureISO(5)
    const to = futureISO(8)
    await renterAgent.post('/api/bookings').send({ itemId: item1._id, startDateTime: from, endDateTime: to })
    await renterAgent.post('/api/bookings').send({ itemId: item2._id, startDateTime: from, endDateTime: to })

    const pub = await makeAgent()
    const res = await pub.get(
      `/api/items?availableFrom=${encodeURIComponent(from)}&availableTo=${encodeURIComponent(to)}&limit=1&page=1`,
    )
    expect(res.status).toBe(200)
    expect(res.body.data.items).toHaveLength(1)
    expect(res.body.data.items[0]._id).toBe(item3._id)
    expect(res.body.data.pagination.total).toBe(1)
    expect(res.body.data.pagination.totalPages).toBe(1)
  })
})
