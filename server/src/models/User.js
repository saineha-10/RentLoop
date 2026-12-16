const mongoose = require('mongoose')
const crypto = require('crypto')

function generateUserId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let suffix = ''
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[crypto.randomInt(0, chars.length)]
  }
  return `RL-${suffix}`
}

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },
    passwordHash: { type: String, required: true, select: false },
    profilePhotoUrl: { type: String, trim: true },
    userId: { type: String, unique: true, default: generateUserId },
    phoneNumber: { type: String, trim: true },
    phoneVerified: { type: Boolean, default: false },
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpiresAt: { type: Date, select: false },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
)

userSchema.methods.toPublic = function toPublic() {
  const obj = this.toObject()
  delete obj.passwordHash
  delete obj.resetPasswordTokenHash
  delete obj.resetPasswordExpiresAt
  return obj
}

module.exports = mongoose.models.User || mongoose.model('User', userSchema)
module.exports.generateUserId = generateUserId
