const User = require('../models/User')
const Booking = require('../models/Booking')

async function getProfile(userId) {
  const user = await User.findById(userId)
  if (!user) return null
  const completedRentalCount = await Booking.countDocuments({
    renter: userId,
    status: 'completed',
  })
  const pub = user.toPublic()
  return { ...pub, completedRentalCount }
}

async function updateProfile(userId, updates) {
  const allowed = {}
  if (updates.name !== undefined) allowed.name = String(updates.name).trim()
  if (updates.profilePhotoUrl !== undefined) allowed.profilePhotoUrl = String(updates.profilePhotoUrl).trim() || undefined
  if (updates.phoneNumber !== undefined) allowed.phoneNumber = String(updates.phoneNumber).trim() || undefined
  // phoneVerified is never settable via API.
  const previous = await User.findById(userId).select('profilePhotoUrl')
  const user = await User.findByIdAndUpdate(userId, { $set: allowed }, { new: true, runValidators: true })
  // Best-effort cleanup of a replaced/removed avatar upload.
  if (
    updates.profilePhotoUrl !== undefined &&
    previous?.profilePhotoUrl &&
    previous.profilePhotoUrl !== user.profilePhotoUrl
  ) {
    require('./uploadService')
      .deleteUnreferencedAssets([previous.profilePhotoUrl])
      .catch(() => {})
  }
  return getProfile(user._id)
}

module.exports = { getProfile, updateProfile }
