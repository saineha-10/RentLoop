const mongoose = require('mongoose')

const BOOKING_STATUSES = ['pending', 'confirmed', 'active', 'completed', 'cancelled', 'rejected']

const bookingSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true, index: true },
    renter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Denormalized owner for fast "incoming requests" queries / analytics
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date, required: true },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'pending',
      index: true,
    },
    totalPricePaise: { type: Number, required: true, integer: true, min: 0 },
    securityDepositPaise: { type: Number, required: true, integer: true, min: 0 },
    lateFeePaise: { type: Number, default: 0, integer: true, min: 0 },
    hourlyRatePaise: { type: Number, required: true, integer: true, min: 0 },
    dailyRatePaise: { type: Number, required: true, integer: true, min: 0 },
    lateFeeRatePaise: { type: Number, required: true, integer: true, min: 0 },
    billableHours: { type: Number, required: true, min: 1 },
    pickupCodeHash: { type: String, select: false },
    returnCodeHash: { type: String, select: false },
    pickupCodeExpiresAt: { type: Date, select: false },
    returnCodeExpiresAt: { type: Date, select: false },
    pickupAttempts: { type: Number, default: 0 },
    returnAttempts: { type: Number, default: 0 },
    pickupCodeUsedAt: { type: Date, select: false },
    returnCodeUsedAt: { type: Date, select: false },
    version: { type: Number, default: 0 },
  },
  { timestamps: true },
)

bookingSchema.pre('validate', function preventBadRange(next) {
  if (this.startDateTime && this.endDateTime && this.endDateTime <= this.startDateTime) {
    const err = new Error('endDateTime must be after startDateTime')
    err.name = 'ValidationError'
    return next(err)
  }
  return next()
})

bookingSchema.index({ item: 1, startDateTime: 1, endDateTime: 1 })
bookingSchema.index({ renter: 1, status: 1 })

module.exports = mongoose.models.Booking || mongoose.model('Booking', bookingSchema)
module.exports.BOOKING_STATUSES = BOOKING_STATUSES
