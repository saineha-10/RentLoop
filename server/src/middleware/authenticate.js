const User = require('../models/User')
const { verifyToken } = require('../utils/jwt')
const AppError = require('../utils/AppError')

async function authenticate(req, res, next) {
  try {
    const token =
      req.cookies?.token ||
      (req.headers.authorization || '').replace(/^Bearer\s+/i, '') ||
      null
    if (!token) throw AppError.unauthorized('Authentication required')
    let payload
    try {
      payload = verifyToken(token)
    } catch {
      throw AppError.unauthorized('Invalid or expired token')
    }
    const userId = payload.sub || payload.id || payload._id
    const user = await User.findById(userId)
    if (!user) throw AppError.unauthorized('User no longer exists')
    req.user = user
    req.userId = String(user._id)
    return next()
  } catch (err) {
    return next(err)
  }
}

function optionalAuth(req, res, next) {
  const token =
    req.cookies?.token ||
    (req.headers.authorization || '').replace(/^Bearer\s+/i, '') ||
    null
  if (!token) {
    req.user = null
    return next()
  }
  try {
    const payload = verifyToken(token)
    const userId = payload.sub || payload.id || payload._id
    User.findById(userId)
      .then((user) => {
        req.user = user || null
        if (user) req.userId = String(user._id)
        next()
      })
      .catch(() => {
        req.user = null
        next()
      })
  } catch {
    req.user = null
    next()
  }
  return undefined
}

module.exports = authenticate
module.exports.optionalAuth = optionalAuth
