const analyticsService = require('../services/analyticsService')
const asyncHandler = require('../utils/asyncHandler')

const owner = asyncHandler(async (req, res) => {
  const data = await analyticsService.ownerAnalytics(req.userId, {
    from: req.query.from,
    to: req.query.to,
  })
  res.json({ success: true, data })
})

module.exports = { owner }
