import { useCallback, useEffect, useState } from 'react'
import { itemApi } from '../api/endpoints.js'

export function useItems(params) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await itemApi.list(params)
      const data = res.data.data
      setItems(Array.isArray(data) ? data : data?.items || [])
    } catch (err) {
      setError(err.message || 'Failed to load items')
    } finally {
      setLoading(false)
    }
  }, [JSON.stringify(params || {})])

  useEffect(() => {
    load()
  }, [load])

  return { items, loading, error, reload: load }
}
