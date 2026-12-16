const User = require('../models/User')
const Booking = require('../models/Booking')
const { normalizeIndianPhone, INDIAN_PHONE_MESSAGE } = require('../utils/validators')
const { getOwnerRatingSummary } = require('./reviewService')
const AppError = require('../utils/AppError')

async function getProfile(userId) {
  const user = await User.findById(userId)
  if (!user) return null
  const [completedRentalCount, ownerRatingSummary] = await Promise.all([
    Booking.countDocuments({ renter: userId, status: 'completed' }),
    getOwnerRatingSummary(userId),
  ])
  const pub = user.toPublic()
  return { ...pub, completedRentalCount, ownerRatingSummary }
}

async function updateProfile(userId, updates) {
  const allowed = {}
  const unset = {}
  if (updates.name !== undefined) allowed.name = String(updates.name).trim()
  if (updates.profilePhotoUrl !== undefined) allowed.profilePhotoUrl = String(updates.profilePhotoUrl).trim() || undefined
  if (updates.phoneNumber !== undefined) {
    const raw = String(updates.phoneNumber).trim()
    if (!raw) {
      unset.phoneNumber = ''
    } else {
      const normalized = normalizeIndianPhone(raw)
      if (!normalized) {
        throw AppError.badRequest(INDIAN_PHONE_MESSAGE, { phoneNumber: INDIAN_PHONE_MESSAGE })
      }
      allowed.phoneNumber = normalized
    }
  }
  // phoneVerified is never settable via API.
  const previous = await User.findById(userId).select('profilePhotoUrl')
  const updateOp = {}
  if (Object.keys(allowed).length > 0) updateOp.$set = allowed
  if (Object.keys(unset).length > 0) updateOp.$unset = unset
  const user = await User.findByIdAndUpdate(userId, updateOp, { new: true, runValidators: true })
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
