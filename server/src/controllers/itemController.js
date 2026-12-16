const itemService = require('../services/itemService')
const asyncHandler = require('../utils/asyncHandler')

const listItems = asyncHandler(async (req, res) => {
  const result = await itemService.listItems({
    q: req.query.q,
    category: req.query.category,
    location: req.query.location,
    minPrice: req.query.minPrice,
    maxPrice: req.query.maxPrice,
    availableFrom: req.query.availableFrom,
    availableTo: req.query.availableTo,
    page: req.query.page,
    limit: req.query.limit,
    sort: req.query.sort,
    requesterId: req.userId,
  })
  res.json({ success: true, data: result })
})

const nearby = asyncHandler(async (req, res) => {
  const result = await itemService.listNearby({
    lat: req.query.lat,
    lng: req.query.lng,
    radiusKm: req.query.radiusKm || 10,
    category: req.query.category,
    availableFrom: req.query.availableFrom,
    availableTo: req.query.availableTo,
    page: req.query.page,
    limit: req.query.limit,
  })
  res.json({ success: true, data: result })
})

const getItem = asyncHandler(async (req, res) => {
  const item = await itemService.getItemById(req.params.id, { requesterId: req.userId })
  res.json({ success: true, data: { item } })
})

const createItem = asyncHandler(async (req, res) => {
  const { lat, lng, ...rest } = req.body
  const body = { ...rest }
  if (lat != null && lng != null) body.coordinates = { lat: Number(lat), lng: Number(lng) }
  const item = await itemService.createItem(req.userId, body)
  res.status(201).json({ success: true, data: { item } })
})

const updateItem = asyncHandler(async (req, res) => {
  const { lat, lng, ...rest } = req.body
  const body = { ...rest }
  if (lat != null && lng != null) body.coordinates = { lat: Number(lat), lng: Number(lng) }
  const item = await itemService.updateItem(req.userId, req.params.id, body)
  res.json({ success: true, data: { item } })
})

const deleteItem = asyncHandler(async (req, res) => {
  await itemService.deleteItem(req.userId, req.params.id)
  res.json({ success: true, data: { message: 'Item deleted' } })
})

module.exports = { listItems, nearby, getItem, createItem, updateItem, deleteItem }
