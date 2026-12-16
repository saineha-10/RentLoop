const crypto = require('crypto')
const User = require('../models/User')
const { hashPassword, comparePassword } = require('../utils/password')
const { signToken, cookieOptions } = require('../utils/jwt')
const { normalizeIndianPhone, INDIAN_PHONE_MESSAGE } = require('../utils/validators')
const emailService = require('./emailService')
const config = require('../config/env')
const AppError = require('../utils/AppError')

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000

function hashResetToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex')
}

async function register({ name, email, password, phoneNumber }) {
  const normalizedEmail = String(email).toLowerCase().trim()
  const existing = await User.findOne({ email: normalizedEmail })
  if (existing) throw new AppError(409, 'DUPLICATE', 'Email already registered')

  let normalizedPhone
  if (phoneNumber !== undefined && String(phoneNumber).trim() !== '') {
    normalizedPhone = normalizeIndianPhone(phoneNumber)
    if (!normalizedPhone) {
      throw AppError.badRequest(INDIAN_PHONE_MESSAGE, { phoneNumber: INDIAN_PHONE_MESSAGE })
    }
  }

  const passwordHash = await hashPassword(password)
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    ...(normalizedPhone ? { phoneNumber: normalizedPhone } : {}),
    phoneVerified: false,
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

async function requestPasswordReset(email) {
  const normalizedEmail = String(email).toLowerCase().trim()
  const user = await User.findOne({ email: normalizedEmail })
  if (!user) return { sent: false }

  const token = crypto.randomBytes(32).toString('hex')
  const tokenHash = hashResetToken(token)
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS)

  await User.findByIdAndUpdate(user._id, {
    $set: {
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: expiresAt,
    },
  })

  const resetUrl = `${config.clientUrl}/reset-password?token=${encodeURIComponent(token)}`
  try {
    await emailService.sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
    })
  } catch (err) {
    // Do not leak email delivery failures or account existence via forgot-password response.
    // eslint-disable-next-line no-console
    console.error('[RentLoop] Failed to send password reset email:', err.message)
  }

  return { sent: true }
}

async function resetPassword({ token, password }) {
  if (!token || typeof token !== 'string') {
    throw AppError.badRequest('Reset token is required')
  }
  const tokenHash = hashResetToken(token.trim())
  const newHash = await hashPassword(password)

  // Atomic check + single-use consumption via $unset + invalidate existing sessions
  const user = await User.findOneAndUpdate(
    {
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    },
    {
      $set: { passwordHash: newHash },
      $unset: { resetPasswordTokenHash: '', resetPasswordExpiresAt: '' },
      $inc: { tokenVersion: 1 },
    },
    { new: true },
  )

  if (!user) {
    throw AppError.badRequest('Invalid or expired password reset token')
  }
  return user
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash')
  if (!user) throw AppError.notFound('User not found')

  const ok = await comparePassword(currentPassword, user.passwordHash)
  if (!ok) throw AppError.unauthorized('Current password is incorrect')

  if (currentPassword === newPassword) {
    throw AppError.badRequest('New password must be different from your current password')
  }

  const newHash = await hashPassword(newPassword)
  await User.findByIdAndUpdate(user._id, {
    $set: { passwordHash: newHash },
    $unset: { resetPasswordTokenHash: '', resetPasswordExpiresAt: '' },
    $inc: { tokenVersion: 1 },
  })
  return true
}

function issueCookie(res, user) {
  const token = signToken(user)
  res.cookie('token', token, cookieOptions())
  return token
}

function clearCookie(res) {
  res.clearCookie('token', { ...cookieOptions(), maxAge: undefined })
}

module.exports = {
  register,
  login,
  requestPasswordReset,
  resetPassword,
  changePassword,
  issueCookie,
  clearCookie,
}
