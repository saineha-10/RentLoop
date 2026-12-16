const INDIAN_MOBILE_REGEX = /^(?:\+91[\s-]?)?([6-9]\d{9})$/

function normalizeIndianPhone(value) {
  if (value === undefined || value === null) return undefined
  const trimmed = String(value).trim()
  if (!trimmed) return undefined
  const compact = trimmed.replace(/[\s-]+/g, ' ').trim()
  const match = compact.match(INDIAN_MOBILE_REGEX)
  if (!match) return null
  return `+91${match[1]}`
}

function isValidIndianPhone(value) {
  if (value === undefined || value === null || String(value).trim() === '') return true
  return normalizeIndianPhone(value) !== null
}

function isStrongPassword(password) {
  if (typeof password !== 'string') return false
  if (password.length < 8) return false
  if (!/[A-Z]/.test(password)) return false
  if (!/[a-z]/.test(password)) return false
  if (!/\d/.test(password)) return false
  if (!/[^A-Za-z0-9]/.test(password)) return false
  return true
}

const INDIAN_PHONE_MESSAGE = 'Enter a valid 10-digit Indian mobile number (optional +91)'
const STRONG_PASSWORD_MESSAGE =
  'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character'

module.exports = {
  INDIAN_MOBILE_REGEX,
  normalizeIndianPhone,
  isValidIndianPhone,
  isStrongPassword,
  INDIAN_PHONE_MESSAGE,
  STRONG_PASSWORD_MESSAGE,
}
