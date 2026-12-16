const mongoose = require('mongoose')

const NOTIFICATION_TYPES = [
  'booking.created',
  'booking.confirmed',
  'booking.rejected',
  'booking.cancelled',
  'pickup.verified',
  'return.verified',
  'rental.completed',
  'extension.requested',
  'extension.approved',
  'extension.rejected',
  'overdue.detected',
  'pickup.upcoming',
  'return.upcoming',
]

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    dedupeKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
)

notificationSchema.index({ user: 1, read: 1 })

module.exports =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema)
module.exports.NOTIFICATION_TYPES = NOTIFICATION_TYPES
