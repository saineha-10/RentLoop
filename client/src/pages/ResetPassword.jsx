import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { authApi } from '../api/endpoints.js'
import Logo from '../components/Logo.jsx'
import PasswordStrengthField from '../components/PasswordStrengthField.jsx'
import { Spinner } from '../components/Skeleton.jsx'
import { evaluatePassword } from '../utils/validation.js'

const inputWrap =
  'flex items-center gap-2 rounded-lg border border-border-soft bg-white px-3 transition focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const [token, setToken] = useState(searchParams.get('token') || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    if (submitting) return
    setError('')
    const { allMet } = evaluatePassword(password)
    if (!allMet) {
      setError('Please meet all password requirements below.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await authApi.resetPassword({ token: token.trim(), password })
      setDone(true)
    } catch (err) {
      setError(err.message || 'Password reset failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-10 sm:py-14">
      <div className="animate-fade-up rounded-card border border-border-soft bg-white p-6 shadow-soft sm:p-8">
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center"><Logo /></div>
          <h1 className="text-2xl font-extrabold tracking-tight text-forest">Reset password</h1>
          <p className="mt-1 text-sm text-muted">Choose a strong new password for your account.</p>
        </div>

        {done ? (
          <div className="space-y-4 text-center">
            <p className="rounded-lg border border-sage-600/25 bg-sage-50 px-3 py-3 text-sm font-medium text-sage-700" role="status">
              Your password has been reset successfully.
            </p>
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center rounded-full bg-sage-600 px-4 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700"
            >
              Log in with new password
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            {!searchParams.get('token') && (
              <div>
                <label htmlFor="rp-token" className="mb-1.5 block text-sm font-semibold text-forest">Reset token</label>
                <div className={inputWrap}>
                  <KeyRound className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
                  <input
                    id="rp-token"
                    required
                    placeholder="Paste your reset token"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
                  />
                </div>
              </div>
            )}

            <PasswordStrengthField
              idPrefix="rp"
              passwordLabel="New password"
              confirmLabel="Confirm new password"
              password={password}
              confirmPassword={confirmPassword}
              onPasswordChange={setPassword}
              onConfirmChange={setConfirmPassword}
            />

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-4 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60"
            >
              {submitting && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}
              {submitting ? 'Resetting…' : 'Reset password'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
