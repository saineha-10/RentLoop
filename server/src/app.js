const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const csurf = require('csurf')
const config = require('./config/env')
const { globalLimiter } = require('./middleware/rateLimiter')
const { notFound, errorHandler } = require('./middleware/errorHandler')

const app = express()

app.set('trust proxy', 1)

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
)
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  next()
})
app.use(
  cors({
    origin: config.clientUrl,
    credentials: true,
  }),
)
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false }))
app.use(cookieParser())
app.use(globalLimiter)

app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok', env: config.nodeEnv } })
})

// CSRF: double-submit cookie. The secret cookie is named XSRF-TOKEN and the
// client must send a token derived from it in the XSRF-TOKEN header (csurf
// default header lookup). GET endpoints that are safe methods are exempt.
const csrfProtection = csurf({ cookie: { key: 'XSRF-TOKEN', httpOnly: false } })
app.get('/api/csrf-token', csrfProtection, (req, res) => {
  res.json({ success: true, data: { csrfToken: req.csrfToken() } })
})
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  return csrfProtection(req, res, next)
})

app.use('/api/auth', require('./routes/auth'))
app.use('/api/users', require('./routes/users'))
app.use('/api/items', require('./routes/items'))
app.use('/api/bookings', require('./routes/bookings'))
app.use('/api/reviews', require('./routes/reviews'))
app.use('/api/notifications', require('./routes/notifications'))
app.use('/api/analytics', require('./routes/analytics'))
app.use('/api/uploads', require('./routes/uploads'))
app.use('/api/location', require('./routes/location'))

app.use(notFound)
app.use(errorHandler)

module.exports = app
