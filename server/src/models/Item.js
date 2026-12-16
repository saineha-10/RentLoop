const mongoose = require('mongoose')

const itemSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: String, required: true, trim: true, index: true },
    images: { type: [String], default: [] },
    location: { type: String, required: true, trim: true },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
    pickupAddress: { type: String, trim: true },
    nearbyLandmark: { type: String, trim: true },
    pricePerHourPaise: { type: Number, required: true, integer: true, min: 0 },
    pricePerDayPaise: { type: Number, required: true, integer: true, min: 0 },
    securityDepositPaise: { type: Number, required: true, integer: true, min: 0 },
    lateFeePerHourPaise: { type: Number, required: true, integer: true, min: 0 },
    bookingVersion: { type: Number, required: true, default: 0 },
    isAvailable: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
)

itemSchema.index({ title: 'text', description: 'text' })
itemSchema.index({ category: 1, isAvailable: 1 })

module.exports = mongoose.models.Item || mongoose.model('Item', itemSchema)
