const notificationService = require('../services/notificationService')
const bookingService = require('../services/bookingService')
const asyncHandler = require('../utils/asyncHandler')
const AppError = require('../utils/AppError')

const list = asyncHandler(async (req, res) => {
  await bookingService.refreshUpcomingReminders(req.userId).catch(() => {})
  const { notifications, unreadCount } = await notificationService.listForUser(req.userId, {
    unreadOnly: req.query.unread === 'true',
  })
  res.json({ success: true, data: { notifications, unreadCount } })
})

const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markRead(req.userId, req.params.id)
  if (!notification) throw AppError.notFound('Notification not found')
  res.json({ success: true, data: { notification } })
})

module.exports = { list, markRead }
