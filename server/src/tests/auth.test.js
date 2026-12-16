const nodemailer = require('nodemailer')
const env = require('../config/env')
const { setupDB, teardownDB, clearDB, makeAgent, registerUser } = require('./helpers')

const originalSmtp = { ...env.smtp }
let sentMails = []

describe('Auth', () => {
  beforeAll(async () => {
    await setupDB()
  })
  afterAll(async () => {
    env.smtp = originalSmtp
    await teardownDB()
  })
  beforeEach(async () => {
    await clearDB()
    sentMails = []
    env.smtp = {
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      user: 'noreply@example.com',
      pass: 'test-pass',
      from: 'RentLoop <noreply@example.com>',
      configured: true,
    }
    jest.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail: jest.fn(async (mail) => {
        sentMails.push(mail)
        return { messageId: 'mock-id' }
      }),
    })
  })
  afterEach(() => {
    jest.restoreAllMocks()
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

  test('weak password → 400 (too short, missing uppercase, number, or special char)', async () => {
    const agent = await makeAgent()
    const resShort = await agent
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob@example.com', password: 'short' })
    expect(resShort.status).toBe(400)

    const resNoUpper = await agent
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob2@example.com', password: 'password123!' })
    expect(resNoUpper.status).toBe(400)

    const resNoSpecial = await agent
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob3@example.com', password: 'Password123' })
    expect(resNoSpecial.status).toBe(400)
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
      .send({ email: 'dave@example.com', password: 'Password123!' })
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

  test('PATCH profile updates name/phone (Indian mobile) and phoneVerified stays false', async () => {
    const agent = await makeAgent()
    await registerUser(agent, { email: 'grace@example.com' })
    const res = await agent
      .patch('/api/users/me')
      .send({ name: 'Grace H', phoneNumber: '9876543210', phoneVerified: true })
    expect(res.status).toBe(200)
    expect(res.body.data.user.name).toBe('Grace H')
    expect(res.body.data.user.phoneNumber).toBe('+919876543210')
    expect(res.body.data.user.phoneVerified).toBe(false)

    const badPhone = await agent
      .patch('/api/users/me')
      .send({ phoneNumber: '12345' })
    expect(badPhone.status).toBe(400)
  })

  test('register with valid Indian mobile normalizes +91; invalid rejected', async () => {
    const agent = await makeAgent()
    const { res, user } = await registerUser(agent, {
      email: 'phone1@example.com',
      phoneNumber: '+91 9876543210',
    })
    expect(res.status).toBe(201)
    expect(user.phoneNumber).toBe('+919876543210')
    expect(user.phoneVerified).toBe(false)

    const agent2 = await makeAgent()
    const bad = await registerUser(agent2, {
      email: 'phone2@example.com',
      phoneNumber: '5123456789',
    })
    expect(bad.res.status).toBe(400)
  })

  test('forgot password sends mocked email, hides token from response, prevents enumeration, and invalidates sessions on reset', async () => {
    const User = require('../models/User')
    const agent = await makeAgent()
    await registerUser(agent, { email: 'reset@example.com' })

    // Existing session works before reset
    expect((await agent.get('/api/auth/me')).status).toBe(200)

    // Non-existing email returns identical generic 200 without sending email
    const unknownFp = await (await makeAgent())
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' })
    expect(unknownFp.status).toBe(200)
    expect(unknownFp.body.data.devResetToken).toBeUndefined()
    expect(sentMails).toHaveLength(0)

    const fp = await agent.post('/api/auth/forgot-password').send({ email: 'reset@example.com' })
    expect(fp.status).toBe(200)
    expect(fp.body.data.message).toBe(unknownFp.body.data.message)
    expect(fp.body.data.devResetToken).toBeUndefined()
    expect(sentMails).toHaveLength(1)
    expect(sentMails[0].to).toBe('reset@example.com')

    const match = sentMails[0].text.match(/token=([a-f0-9]+)/i)
    expect(match).toBeTruthy()
    const token = decodeURIComponent(match[1])

    // Reset token stored only as hash
    const doc = await User.findOne({ email: 'reset@example.com' }).select('+resetPasswordTokenHash')
    expect(doc.resetPasswordTokenHash).toBeTruthy()
    expect(doc.resetPasswordTokenHash).not.toBe(token)

    // Consume reset token
    const rp = await (await makeAgent())
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewPassword1!' })
    expect(rp.status).toBe(200)

    // Prior authenticated session is invalidated
    expect((await agent.get('/api/auth/me')).status).toBe(401)

    // Reuse fails (single-use)
    const reuse = await (await makeAgent())
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewPassword2!' })
    expect(reuse.status).toBe(400)

    // Old password fails, new password succeeds
    const oldLogin = await (await makeAgent())
      .post('/api/auth/login')
      .send({ email: 'reset@example.com', password: 'Password123!' })
    expect(oldLogin.status).toBe(401)

    const newLogin = await (await makeAgent())
      .post('/api/auth/login')
      .send({ email: 'reset@example.com', password: 'NewPassword1!' })
    expect(newLogin.status).toBe(200)

    // Expired token rejected
    await agent.post('/api/auth/forgot-password').send({ email: 'reset@example.com' })
    const token2 = decodeURIComponent(sentMails[1].text.match(/token=([a-f0-9]+)/i)[1])
    await User.updateOne(
      { email: 'reset@example.com' },
      { $set: { resetPasswordExpiresAt: new Date(Date.now() - 1000) } },
    )
    const expired = await (await makeAgent())
      .post('/api/auth/reset-password')
      .send({ token: token2, password: 'NewPassword3!' })
    expect(expired.status).toBe(400)
  })

  test('change password from profile validates current/new password and invalidates all existing sessions', async () => {
    const agent1 = await makeAgent()
    await registerUser(agent1, { email: 'changepw@example.com' })

    const agent2 = await makeAgent()
    await agent2.post('/api/auth/login').send({ email: 'changepw@example.com', password: 'Password123!' })
    expect((await agent2.get('/api/auth/me')).status).toBe(200)

    const wrong = await agent1
      .patch('/api/users/me/password')
      .send({ currentPassword: 'WrongPassword1!', newPassword: 'BetterPassword1!' })
    expect(wrong.status).toBe(401)

    const weak = await agent1
      .patch('/api/users/me/password')
      .send({ currentPassword: 'Password123!', newPassword: 'BetterPassword1' })
    expect(weak.status).toBe(400)

    const ok = await agent1
      .patch('/api/users/me/password')
      .send({ currentPassword: 'Password123!', newPassword: 'BetterPassword1!' })
    expect(ok.status).toBe(200)

    // Both existing sessions must be invalidated
    expect((await agent1.get('/api/auth/me')).status).toBe(401)
    expect((await agent2.get('/api/auth/me')).status).toBe(401)

    const login = await (await makeAgent())
      .post('/api/auth/login')
      .send({ email: 'changepw@example.com', password: 'BetterPassword1!' })
    expect(login.status).toBe(200)
  })

  test('phone number privacy: hidden on public item and pending booking, visible after confirm', async () => {
    const { createItem, futureISO } = require('./helpers')
    const ownerAgent = await makeAgent()
    await registerUser(ownerAgent, { email: 'powner@example.com', phoneNumber: '9876500001' })
    const { item } = await createItem(ownerAgent)

    // Public item detail never exposes owner phone
    const pub = await makeAgent()
    const pubItem = await pub.get(`/api/items/${item._id}`)
    expect(pubItem.body.data.item.owner.phoneNumber).toBeUndefined()

    const renterAgent = await makeAgent()
    await registerUser(renterAgent, { email: 'prenter@example.com', phoneNumber: '9876500002' })
    const created = await renterAgent.post('/api/bookings').send({
      itemId: item._id,
      startDateTime: futureISO(2),
      endDateTime: futureISO(4),
    })
    const bookingId = created.body.data.booking._id

    // Pending booking hides participant phone numbers
    const pendingView = await renterAgent.get(`/api/bookings/${bookingId}`)
    expect(pendingView.body.data.booking.meetup).toBeUndefined()
    expect(pendingView.body.data.booking.owner.phoneNumber).toBeUndefined()

    // Confirmed booking reveals participant phone numbers in meetup
    await ownerAgent.patch(`/api/bookings/${bookingId}/confirm`)
    const confirmedView = await renterAgent.get(`/api/bookings/${bookingId}`)
    expect(confirmedView.body.data.booking.meetup.ownerPhone).toBe('+919876500001')
    expect(confirmedView.body.data.booking.meetup.renterPhone).toBe('+919876500002')
  })
})
