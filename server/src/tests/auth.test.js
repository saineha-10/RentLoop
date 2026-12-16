const { setupDB, teardownDB, clearDB, makeAgent, registerUser } = require('./helpers')

describe('Auth', () => {
  beforeAll(async () => {
    await setupDB()
  })
  afterAll(async () => {
    await teardownDB()
  })
  beforeEach(async () => {
    await clearDB()
  })

  test('register creates user, sets cookie, GET /me works', async () => {
    const agent = await makeAgent()
    const { res, user } = await registerUser(agent, { name: 'Alice' })
    expect(res.status).toBe(201)
    expect(user.email).toBeDefined()
    expect(user.passwordHash).toBeUndefined()
    expect(user.userId).toMatch(/^RL-/)

    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.data.user.email).toBe(user.email)
  })

  test('duplicate email → 409', async () => {
    const agent = await makeAgent()
    const email = 'dup@example.com'
    await registerUser(agent, { email })
    const second = await makeAgent()
    const { res } = await registerUser(second, { email })
    expect(res.status).toBe(409)
  })

  test('weak password → 400', async () => {
    const agent = await makeAgent()
    const res = await agent
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob@example.com', password: 'short' })
    expect(res.status).toBe(400)
  })

  test('login wrong password → 401', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'carol@example.com' })
    const loginAgent = await makeAgent()
    const res = await loginAgent
      .post('/api/auth/login')
      .send({ email: 'carol@example.com', password: 'wrong-password' })
    expect(res.status).toBe(401)
  })

  test('login valid → 200 and me works', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'dave@example.com' })
    const loginAgent = await makeAgent()
    const res = await loginAgent
      .post('/api/auth/login')
      .send({ email: 'dave@example.com', password: 'password123' })
    expect(res.status).toBe(200)
    const me = await loginAgent.get('/api/auth/me')
    expect(me.status).toBe(200)
  })

  test('logout clears session → me 401', async () => {
    const agent = await makeAgent()
    const { res } = await registerUser(agent, { email: 'erin@example.com' })
    expect(res.status).toBe(201)
    await agent.post('/api/auth/logout')
    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(401)
  })

  test('me without auth → 401', async () => {
    const agent = await makeAgent()
    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(401)
  })

  test('profile: completed rental count present, phone not verified claim', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'frank@example.com' })
    const res = await agent.get('/api/users/me')
    expect(res.status).toBe(200)
    expect(res.body.data.user.completedRentalCount).toBe(0)
    expect(res.body.data.user.phoneVerified).toBeFalsy()
  })

  test('PATCH profile updates name/phone but phoneVerified stays false', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'grace@example.com' })
    const res = await agent
      .patch('/api/users/me')
      .send({ name: 'Grace H', phoneNumber: '9999999999', phoneVerified: true })
    expect(res.status).toBe(200)
    expect(res.body.data.user.name).toBe('Grace H')
    expect(res.body.data.user.phoneNumber).toBe('9999999999')
    expect(res.body.data.user.phoneVerified).toBe(false)
  })
})
