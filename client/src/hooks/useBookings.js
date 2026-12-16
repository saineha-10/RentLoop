import { useCallback, useEffect, useState } from 'react'
import { bookingApi } from '../api/endpoints.js'

export function useBookings(params) {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await bookingApi.list(params)
      const data = res.data.data
      setBookings(Array.isArray(data) ? data : data?.bookings || [])
    } catch (err) {
      setError(err.message || 'Failed to load bookings')
    } finally {
      setLoading(false)
    }
  }, [JSON.stringify(params || {})])

  useEffect(() => {
    load()
  }, [load])

  return { bookings, loading, error, reload: load }
}
