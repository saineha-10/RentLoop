const authService = require('../services/authService')
const asyncHandler = require('../utils/asyncHandler')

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

module.exports = { register, login, logout, me }
