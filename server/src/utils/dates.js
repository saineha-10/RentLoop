const HOUR_MS = 3600000

function billableHours(start, end) {
  const ms = new Date(end).getTime() - new Date(start).getTime()
  if (Number.isNaN(ms) || ms <= 0) return 0
  return Math.ceil(ms / HOUR_MS)
}

function overlaps(newStart, newEnd, existingStart, existingEnd) {
  const s = new Date(newStart).getTime()
  const e = new Date(newEnd).getTime()
  const es = new Date(existingStart).getTime()
  const ee = new Date(existingEnd).getTime()
  return s < ee && e > es
}

module.exports = { billableHours, overlaps, HOUR_MS }
