const userService = require('../services/userService')
const authService = require('../services/authService')
const asyncHandler = require('../utils/asyncHandler')
const AppError = require('../utils/AppError')

const getMe = asyncHandler(async (req, res) => {
  const profile = await userService.getProfile(req.userId)
  if (!profile) throw AppError.notFound('User not found')
  res.json({ success: true, data: { user: profile } })
})

const updateMe = asyncHandler(async (req, res) => {
  const profile = await userService.updateProfile(req.userId, req.body)
  res.json({ success: true, data: { user: profile } })
})

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.userId, {
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  })
  authService.clearCookie(res)
  res.json({ success: true, data: { message: 'Password updated. Please log in again.' } })
})

module.exports = { getMe, updateMe, changePassword }
