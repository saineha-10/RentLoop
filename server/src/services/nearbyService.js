function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180
  const R = 6371
  const dLat = toRad(Number(lat2) - Number(lat1))
  const dLng = toRad(Number(lng2) - Number(lng1))
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) *
      Math.sin(dLng / 2) *
      Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2))
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

function withinRadius(lat, lng, radiusKm, item) {
  const coords = item.coordinates
  if (!coords || coords.lat == null || coords.lng == null) return null
  const distance = haversineKm(lat, lng, coords.lat, coords.lng)
  return distance <= Number(radiusKm) ? distance : null
}

module.exports = { haversineKm, withinRadius }
