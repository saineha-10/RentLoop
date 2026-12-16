const AppError = require('../utils/AppError')

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org'
const USER_AGENT = 'RentLoop/1.0 (https://github.com/saineha-10/RentLoop)'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const MAX_CACHE_ENTRIES = 500
const MIN_REQUEST_INTERVAL_MS = 1100

const cache = new Map()
let lastRequestAt = 0
let throttleQueue = Promise.resolve()

function getCached(key) {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    cache.delete(key)
    return null
  }
  return entry.value
}

function setCached(key, value) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value
    if (oldestKey !== undefined) cache.delete(oldestKey)
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
}

function clearCache() {
  cache.clear()
  lastRequestAt = 0
}

function scheduleThrottled(fn) {
  const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined
  const run = async () => {
    if (!isTest) {
      const wait = Math.max(0, lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now())
      if (wait > 0) await new Promise((r) => setTimeout(r, wait))
      lastRequestAt = Date.now()
    }
    return fn()
  }
  const next = throttleQueue.then(run, run)
  throttleQueue = next.catch(() => {})
  return next
}

function formatPlace(raw) {
  const lat = Number(raw.lat)
  const lng = Number(raw.lon ?? raw.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null
  }
  const addr = raw.address || {}
  const area =
    addr.suburb ||
    addr.neighbourhood ||
    addr.village ||
    addr.town ||
    addr.city ||
    addr.county ||
    addr.state_district
  const city = addr.city || addr.town || addr.village || addr.state_district || addr.state
  const parts = [area, city !== area ? city : null, addr.postcode].filter(Boolean)
  const label = parts.length > 0 ? parts.join(', ') : raw.display_name
  return {
    label,
    displayName: raw.display_name || label,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    attribution: '© OpenStreetMap contributors',
  }
}

async function searchLocation(query) {
  const q = String(query || '').trim()
  if (q.length < 2 || q.length > 120) {
    throw AppError.badRequest('Enter a village, city, area or PIN code (2–120 characters)')
  }

  const cacheKey = `search:${q.toLowerCase()}`
  const cached = getCached(cacheKey)
  if (cached) return cached

  const url = `${NOMINATIM_BASE}/search?format=jsonv2&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`
  const results = await scheduleThrottled(async () => {
    let response
    try {
      response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        signal: AbortSignal.timeout(8000),
      })
    } catch {
      throw new AppError(502, 'GEOCODING_FAILED', 'Location lookup service is temporarily unavailable')
    }
    if (!response.ok) {
      throw new AppError(502, 'GEOCODING_FAILED', `Location lookup failed (HTTP ${response.status})`)
    }
    const data = await response.json()
    return (Array.isArray(data) ? data : []).map(formatPlace).filter(Boolean)
  })

  setCached(cacheKey, results)
  return results
}

async function reverseLocation(lat, lng) {
  const latNum = Number(lat)
  const lngNum = Number(lng)
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum) || latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
    throw AppError.badRequest('Invalid coordinates')
  }

  const cacheKey = `reverse:${latNum.toFixed(3)},${lngNum.toFixed(3)}`
  const cached = getCached(cacheKey)
  if (cached) return cached

  const url = `${NOMINATIM_BASE}/reverse?format=jsonv2&addressdetails=1&zoom=14&lat=${encodeURIComponent(latNum)}&lon=${encodeURIComponent(lngNum)}`
  const place = await scheduleThrottled(async () => {
    let response
    try {
      response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
        signal: AbortSignal.timeout(8000),
      })
    } catch {
      throw new AppError(502, 'GEOCODING_FAILED', 'Location lookup service is temporarily unavailable')
    }
    if (!response.ok) {
      throw new AppError(502, 'GEOCODING_FAILED', `Reverse geocoding failed (HTTP ${response.status})`)
    }
    const data = await response.json()
    return data && !data.error ? formatPlace(data) : null
  })

  if (place) setCached(cacheKey, place)
  return place
}

module.exports = { searchLocation, reverseLocation, clearCache }
