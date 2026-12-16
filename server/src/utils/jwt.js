const jwt = require('jsonwebtoken')
const config = require('../config/env')

function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), email: user.email, tv: user.tokenVersion ?? 0 },
    config.jwtSecret,
    { expiresIn: '2h', issuer: 'rentloop', audience: 'rentloop-api' },
  )
}

function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret, {
    issuer: 'rentloop',
    audience: 'rentloop-api',
  })
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/',
    maxAge: 2 * 60 * 60 * 1000,
  }
}

module.exports = { signToken, verifyToken, cookieOptions }
