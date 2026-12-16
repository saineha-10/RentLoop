const mongoose = require('mongoose')

const reviewSchema = new mongoose.Schema(
  {
    // A review is permanently tied to the verified rental that earned it.
    // The unique index is the authoritative one-review-per-booking guard.
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
      index: true,
      immutable: true,
    },
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
      immutable: true,
    },
    renter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
      immutable: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
      immutable: true,
    },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
    // This is assigned from the completed booking in reviewService, never from
    // request input. Only verified-rental reviews contribute to summaries.
    verifiedRental: { type: Boolean, required: true, default: false, immutable: true, index: true },
  },
  { timestamps: true },
)

reviewSchema.index({ item: 1, verifiedRental: 1, createdAt: -1 })
reviewSchema.index({ owner: 1, verifiedRental: 1 })

module.exports = mongoose.models.Review || mongoose.model('Review', reviewSchema)
