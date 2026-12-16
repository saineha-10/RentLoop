const mongoose = require('mongoose')
const request = require('supertest')
const { MongoMemoryReplSet } = require('mongodb-memory-server')
const app = require('../app')
const User = require('../models/User')
const Item = require('../models/Item')
const Booking = require('../models/Booking')
const ExtensionRequest = require('../models/ExtensionRequest')
const Notification = require('../models/Notification')
const Review = require('../models/Review')

let replSet = null

async function setupDB() {
  if (process.env.RENTLOOP_USE_ATLAS_TEST_URI) {
    await mongoose.connect(process.env.MONGODB_TEST_URI)
    return
  }
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  const uri = replSet.getUri()
  await mongoose.connect(uri)
}

async function teardownDB() {
  await mongoose.disconnect()
  if (replSet) await replSet.stop()
}

async function clearDB() {
  await Promise.all([
    User.deleteMany({}),
    Item.deleteMany({}),
    Booking.deleteMany({}),
    ExtensionRequest.deleteMany({}),
    Notification.deleteMany({}),
    Review.deleteMany({}),
  ])
}

/**
 * Agent with CSRF primed (mirrors the real client flow): fetch a token from
 * /api/csrf-token, then send it as the XSRF-TOKEN header on every mutation.
 * The underlying supertest agent persists the secret cookie automatically.
 */
async function makeAgent() {
  const agent = request.agent(app)
  const wrapped = {
    raw: agent,
    csrfToken: null,
    get: (url) => agent.get(url),
    post: (url) => {
      const req = agent.post(url)
      if (wrapped.csrfToken) req.set('XSRF-TOKEN', wrapped.csrfToken)
      return req
    },
    put: (url) => {
      const req = agent.put(url)
      if (wrapped.csrfToken) req.set('XSRF-TOKEN', wrapped.csrfToken)
      return req
    },
    patch: (url) => {
      const req = agent.patch(url)
      if (wrapped.csrfToken) req.set('XSRF-TOKEN', wrapped.csrfToken)
      return req
    },
    delete: (url) => {
      const req = agent.delete(url)
      if (wrapped.csrfToken) req.set('XSRF-TOKEN', wrapped.csrfToken)
      return req
    },
  }
  const res = await agent.get('/api/csrf-token')
  wrapped.csrfToken = res.body?.data?.csrfToken || null
  return wrapped
}

function csrfHeader() {
  return {}
}

async function registerUser(agent, { name = 'Alice', email, password = 'Password123!', phoneNumber } = {}) {
  const suffix = Math.random().toString(36).slice(2, 8)
  const payload = { name, email: email || `user${suffix}@example.com`, password }
  if (phoneNumber !== undefined) payload.phoneNumber = phoneNumber
  const res = await agent.post('/api/auth/register').send(payload)
  return { res, user: res.body?.data?.user, payload }
}

async function loginUser(email, password = 'Password123!') {
  const agent = await makeAgent()
  const res = await agent.post('/api/auth/login').send({ email, password })
  return { agent, res }
}

async function createItem(agent, overrides = {}) {
  const body = {
    title: 'Cordless Drill',
    description: 'Powerful drill for home use',
    category: 'Tools',
    images: [],
    location: 'Mumbai',
    pricePerHourPaise: 10000,
    pricePerDayPaise: 80000,
    securityDepositPaise: 50000,
    lateFeePerHourPaise: 5000,
    ...overrides,
  }
  const res = await agent.post('/api/items').send(body)
  return { res, item: res.body?.data?.item }
}

function futureISO(hoursFromNow) {
  return new Date(Date.now() + hoursFromNow * 3600000).toISOString()
}

module.exports = {
  app,
  setupDB,
  teardownDB,
  clearDB,
  makeAgent,
  csrfHeader,
  registerUser,
  loginUser,
  createItem,
  futureISO,
}
