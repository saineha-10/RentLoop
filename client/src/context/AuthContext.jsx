import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authApi } from '../api/endpoints.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      // Ensure CSRF cookie is set before first auth check (harmless if signed in)
      try { await authApi.csrf() } catch { /* ignore */ }
      const res = await authApi.me()
      setUser(res.data.data?.user || res.data.data || null)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const login = useCallback(
    async (payload) => {
      try { await authApi.csrf() } catch { /* ignore */ }
      const res = await authApi.login(payload)
      const u = res.data.data?.user || res.data.data
      setUser(u)
      return u
    },
    [],
  )

  const register = useCallback(
    async (payload) => {
      try { await authApi.csrf() } catch { /* ignore */ }
      const res = await authApi.register(payload)
      const u = res.data.data?.user || res.data.data
      setUser(u)
      return u
    },
    [],
  )

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      /* ignore */
    }
    setUser(null)
  }, [])

  const value = { user, loading, login, register, logout, refresh, setUser }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
