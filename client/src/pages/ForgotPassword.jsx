import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { authApi } from '../api/endpoints.js'
import Logo from '../components/Logo.jsx'
import { Spinner } from '../components/Skeleton.jsx'

const inputWrap =
  'flex items-center gap-2 rounded-lg border border-border-soft bg-white px-3 transition focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    if (submitting) return
    setError('')
    setMessage('')
    setSubmitting(true)
    try {
      const res = await authApi.forgotPassword({ email })
      const data = res.data.data || {}
      setMessage(
        data.message ||
          'If an account exists for that email, a password reset link has been sent.',
      )
    } catch (err) {
      setError(err.message || 'Could not process reset request')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-10 sm:py-14">
      <div className="animate-fade-up rounded-card border border-border-soft bg-white p-6 shadow-soft sm:p-8">
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center"><Logo /></div>
          <h1 className="text-2xl font-extrabold tracking-tight text-forest">Forgot password</h1>
          <p className="mt-1 text-sm text-muted">
            Enter your email address and we&apos;ll send a one-time reset link if an account exists.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-sm font-semibold text-forest">Email address</label>
            <div className={inputWrap}>
              <Mail className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                id="fp-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {error}
            </p>
          )}

          {message && (
            <div className="rounded-lg border border-sage-600/25 bg-sage-50 px-3 py-2.5 text-sm font-medium text-sage-700" role="status">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-4 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60"
          >
            {submitting && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}
            {submitting ? 'Sending…' : 'Send reset link'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-sage-700 hover:underline">Log in</Link>
        </p>
      </div>
    </div>
  )
}
