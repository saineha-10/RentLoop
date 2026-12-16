export const INDIAN_MOBILE_REGEX = /^(?:\+91[\s-]?)?([6-9]\d{9})$/

export function isValidIndianPhone(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return true
  const compact = trimmed.replace(/[\s-]+/g, ' ').trim()
  return INDIAN_MOBILE_REGEX.test(compact)
}

export const INDIAN_PHONE_HINT = 'Enter a valid 10-digit Indian mobile number (optional +91).'

export const PASSWORD_REQUIREMENTS = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'One number', test: (p) => /\d/.test(p) },
  { label: 'One special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
]

export function evaluatePassword(password) {
  const p = String(password || '')
  const requirements = PASSWORD_REQUIREMENTS.map((r) => ({ ...r, met: r.test(p) }))
  const allMet = requirements.every((r) => r.met)

  let score = 0
  if (p.length >= 8) score += 1
  if (p.length >= 12) score += 1
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score += 1
  if (/\d/.test(p)) score += 1
  if (/[^A-Za-z0-9]/.test(p)) score += 1

  const labels = ['', 'Very weak', 'Weak', 'Fair', 'Good', 'Strong']
  return { score, label: labels[score] || '', requirements, allMet }
}
