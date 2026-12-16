const userService = require('../services/userService')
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

module.exports = { getMe, updateMe }
