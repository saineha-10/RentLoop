import { useCallback, useEffect, useRef, useState } from 'react'
import { notificationApi } from '../api/endpoints.js'

export function useNotifications({ pollMs = 30000 } = {}) {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const timer = useRef(null)

  const load = useCallback(async () => {
    try {
      const res = await notificationApi.list()
      const data = res.data.data
      const list = Array.isArray(data) ? data : data?.notifications || []
      setNotifications(list)
      setUnreadCount(
        typeof data?.unreadCount === 'number'
          ? data.unreadCount
          : list.filter((n) => !n.read).length,
      )
      setError('')
    } catch (err) {
      setError(err.message || 'Failed to load notifications')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    if (pollMs > 0) {
      timer.current = setInterval(load, pollMs)
    }
    return () => {
      if (timer.current) clearInterval(timer.current)
    }
  }, [load, pollMs])

  const markRead = useCallback(
    async (id) => {
      await notificationApi.markRead(id)
      await load()
    },
    [load],
  )

  return { notifications, unreadCount, loading, error, reload: load, markRead }
}
