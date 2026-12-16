const { billableHours } = require('../utils/dates')

function computeSmartPrice({ hours, pricePerHourPaise, pricePerDayPaise }) {
  const hourly = Number(pricePerHourPaise)
  const daily = Number(pricePerDayPaise)
  const h = Number(hours)
  if (!Number.isFinite(h) || h <= 0 || !Number.isFinite(hourly) || !Number.isFinite(daily)) {
    return { totalPaise: 0, savingsPaise: 0 }
  }

  // Per plan §7: optimise over full 24h blocks + hourly remainder, and a
  // partial day may be priced as one day when cheaper (9h @ ₹100/hr, ₹800/day
  // → ₹800). Guard against zero/negative rates so a malformed item can never
  // produce a negative (or zero) charge for a positive duration.
  const safeHourly = Math.max(0, hourly)
  const safeDaily = Math.max(0, daily)
  let best = h * safeHourly
  const fullDays = Math.floor(h / 24)
  const remainder = h - fullDays * 24

  // Option A: all full days billed as days, remainder billed hourly.
  const daysPlusHourly = fullDays * safeDaily + remainder * safeHourly
  if (daysPlusHourly < best) best = daysPlusHourly

  // Option B: round the remainder up to one extra day (when there is one).
  if (remainder > 0) {
    const rounded = (fullDays + 1) * safeDaily
    if (rounded < best) best = rounded
  }

  const pureHourly = h * safeHourly
  return {
    totalPaise: Math.round(best),
    savingsPaise: Math.max(0, pureHourly - Math.round(best)),
  }
}

function computeLateFee({ endDateTime, lateFeeRatePaise, now = new Date() }) {
  const end = new Date(endDateTime).getTime()
  const t = new Date(now).getTime()
  if (Number.isNaN(end) || Number.isNaN(t) || t <= end) return 0
  const hours = Math.ceil((t - end) / 3600000)
  return hours * Number(lateFeeRatePaise || 0)
}

module.exports = { billableHours, computeSmartPrice, computeLateFee }
