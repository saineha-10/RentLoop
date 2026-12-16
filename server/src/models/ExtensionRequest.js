const mongoose = require('mongoose')

const extensionRequestSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    renter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requestedEndDateTime: { type: Date, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    version: { type: Number, default: 0 },
  },
  { timestamps: true },
)

module.exports =
  mongoose.models.ExtensionRequest ||
  mongoose.model('ExtensionRequest', extensionRequestSchema)
