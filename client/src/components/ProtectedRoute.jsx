import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { Spinner } from './Skeleton.jsx'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-center gap-2 px-4 py-20 text-sm text-muted" role="status">
        <Spinner className="h-6 w-6" />
        <span>Loading your session…</span>
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return children
}
