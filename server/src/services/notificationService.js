const Notification = require('../models/Notification')

async function createNotification({ user, type, message, dedupeKey }) {
  if (!user || !type || !message) return null
  try {
    return await Notification.create({ user, type, message, dedupeKey: dedupeKey || undefined })
  } catch (err) {
    // Duplicate dedupeKey → already notified; ignore.
    if (err && err.code === 11000) return null
    throw err
  }
}

async function listForUser(userId, { unreadOnly = false } = {}) {
  const query = { user: userId }
  if (unreadOnly) query.read = false
  const [notifications, unreadCount] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).limit(100),
    Notification.countDocuments({ user: userId, read: false }),
  ])
  return { notifications, unreadCount }
}

async function markRead(userId, notificationId) {
  return Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { read: true } },
    { new: true },
  )
}

module.exports = { createNotification, listForUser, markRead }
