const User = require('../models/User')
const { hashPassword, comparePassword } = require('../utils/password')
const { signToken, cookieOptions } = require('../utils/jwt')
const AppError = require('../utils/AppError')

async function register({ name, email, password }) {
  const normalizedEmail = String(email).toLowerCase().trim()
  const existing = await User.findOne({ email: normalizedEmail })
  if (existing) throw new AppError(409, 'DUPLICATE', 'Email already registered')
  const passwordHash = await hashPassword(password)
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
  })
  return user
}

async function login({ email, password }) {
  const normalizedEmail = String(email).toLowerCase().trim()
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash')
  if (!user) throw AppError.unauthorized('Invalid email or password')
  const ok = await comparePassword(password, user.passwordHash)
  if (!ok) throw AppError.unauthorized('Invalid email or password')
  return user
}

function issueCookie(res, user) {
  const token = signToken(user)
  res.cookie('token', token, cookieOptions())
  return token
}

function clearCookie(res) {
  res.clearCookie('token', { ...cookieOptions(), maxAge: undefined })
}

module.exports = { register, login, issueCookie, clearCookie }
