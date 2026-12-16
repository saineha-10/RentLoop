import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import Logo from '../components/Logo.jsx'
import Avatar from '../components/Avatar.jsx'
import { Spinner } from '../components/Skeleton.jsx'

const inputWrap =
  'flex items-center gap-2 rounded-lg border border-border-soft bg-white px-3 transition focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    if (submitting) return
    setError('')
    setSubmitting(true)
    try {
      await login({ email, password })
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-10 sm:py-14">
      <div className="animate-fade-up rounded-card border border-border-soft bg-white p-6 shadow-soft sm:p-8" style={{ borderRadius: 'var(--radius-card)' }}>
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center"><Logo /></div>
          <h1 className="text-2xl font-extrabold tracking-tight text-forest">Welcome back</h1>
          <p className="mt-1 text-sm text-muted">Log in to borrow, lend and manage your rentals.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-forest">Email address</label>
            <div className={inputWrap}>
              <Mail className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="username"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-forest">Password</label>
            <div className={inputWrap}>
              <Lock className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="shrink-0 rounded-full p-1 text-muted transition hover:text-sage-700"
              >
                {showPassword ? <EyeOff className="h-4.5 w-4.5" aria-hidden="true" /> : <Eye className="h-4.5 w-4.5" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-4 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60"
          >
            {submitting && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          No account?{' '}
          <Link to="/register" className="font-semibold text-sage-700 hover:underline">Register</Link>
        </p>
        <p className="mt-2 text-center text-xs text-muted">
          <Link to="/forgot-password" className="font-semibold text-sage-700 hover:underline">
            Forgot your password?
          </Link>
        </p>
      </div>
      <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted">
        <Avatar size="sm" name="RentLoop" className="h-5 w-5 text-[9px]" /> Rent anything, by the hour
      </p>
    </div>
  )
}
