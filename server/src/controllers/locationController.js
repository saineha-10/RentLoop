const locationService = require('../services/locationService')
const asyncHandler = require('../utils/asyncHandler')

const search = asyncHandler(async (req, res) => {
  const results = await locationService.searchLocation(req.query.q)
  res.json({ success: true, data: { results } })
})

const reverse = asyncHandler(async (req, res) => {
  const place = await locationService.reverseLocation(req.query.lat, req.query.lng)
  res.json({ success: true, data: { place } })
})

module.exports = { search, reverse }
