const authService = require('../services/authService')
const asyncHandler = require('../utils/asyncHandler')
const config = require('../config/env')

const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body)
  authService.issueCookie(res, user)
  res.status(201).json({ success: true, data: { user: user.toPublic() } })
})

const login = asyncHandler(async (req, res) => {
  const user = await authService.login(req.body)
  authService.issueCookie(res, user)
  res.json({ success: true, data: { user: user.toPublic() } })
})

const logout = asyncHandler(async (req, res) => {
  authService.clearCookie(res)
  res.json({ success: true, data: { message: 'Logged out' } })
})

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user.toPublic() } })
})

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset(req.body.email)
  res.json({
    success: true,
    data: {
      message: 'If an account exists for that email, a password reset link has been sent.',
    },
  })
})

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword({
    token: req.body.token,
    password: req.body.password,
  })
  authService.clearCookie(res)
  res.json({ success: true, data: { message: 'Password has been reset. You can now log in.' } })
})

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.userId, {
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  })
  authService.clearCookie(res)
  res.json({ success: true, data: { message: 'Password updated. Please log in again.' } })
})

module.exports = { register, login, logout, me, forgotPassword, resetPassword, changePassword }
