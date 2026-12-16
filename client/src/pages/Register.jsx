import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import Logo from '../components/Logo.jsx'
import { Spinner } from '../components/Skeleton.jsx'

const inputWrap =
  'flex items-center gap-2 rounded-lg border border-border-soft bg-white px-3 transition focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100'

const REQUIREMENTS = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'One number', test: (p) => /\d/.test(p) },
]

function passwordStrength(p) {
  if (!p) return { score: 0, label: '' }
  let score = 0
  if (p.length >= 8) score += 1
  if (p.length >= 12) score += 1
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score += 1
  if (/\d/.test(p)) score += 1
  if (/[^A-Za-z0-9]/.test(p)) score += 1
  const labels = ['', 'Very weak', 'Weak', 'Fair', 'Good', 'Strong']
  return { score, label: labels[score] }
}

const BAR_COLORS = ['bg-red-500', 'bg-red-400', 'bg-amber-400', 'bg-sage-500', 'bg-sage-600']

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const strength = passwordStrength(password)
  const requirements = REQUIREMENTS.map((r) => ({ ...r, met: r.test(password) }))
  const allMet = requirements.every((r) => r.met)
  const passwordsMatch = password === confirmPassword && confirmPassword.length > 0

  async function onSubmit(e) {
    e.preventDefault()
    if (submitting) return
    setError('')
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
      await register({ name, email, password })
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Registration failed')
    } finally {
      setSubmitting(false)
    }
  }

  const eyeButton = (visible, toggle) => (
    <button
      type="button"
      onClick={toggle}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
      className="shrink-0 rounded-full p-1 text-muted transition hover:text-sage-700"
    >
      {visible ? <EyeOff className="h-4.5 w-4.5" aria-hidden="true" /> : <Eye className="h-4.5 w-4.5" aria-hidden="true" />}
    </button>
  )

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-14">
      <div className="animate-fade-up rounded-card border border-border-soft bg-white p-6 shadow-soft sm:p-8">
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center"><Logo /></div>
          <h1 className="text-2xl font-extrabold tracking-tight text-forest">Create your account</h1>
          <p className="mt-1 text-sm text-muted">Start renting — or earning — in a couple of minutes.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-sm font-semibold text-forest">Full name</label>
            <div className={inputWrap}>
              <User className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                id="reg-name"
                required
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold text-forest">Email address</label>
            <div className={inputWrap}>
              <Mail className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                id="reg-email"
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

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-sm font-semibold text-forest">Password</label>
            <div className={inputWrap}>
              <Lock className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
              />
              {eyeButton(showPassword, () => setShowPassword((v) => !v))}
            </div>

            {password && (
              <div className="mt-2" aria-live="polite">
                <div className="flex gap-1" role="progressbar" aria-valuenow={strength.score} aria-valuemin={0} aria-valuemax={5} aria-label={`Password strength: ${strength.label}`}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= strength.score ? BAR_COLORS[strength.score - 1] : 'bg-border-soft'}`} />
                  ))}
                </div>
                <p className="mt-1 text-xs font-semibold text-muted">Strength: {strength.label}</p>
                <ul className="mt-1.5 space-y-1">
                  {requirements.map((r) => (
                    <li key={r.label} className={`flex items-center gap-1.5 text-xs ${r.met ? 'font-semibold text-sage-700' : 'text-muted'}`}>
                      {r.met ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}
                      {r.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-sm font-semibold text-forest">Confirm password</label>
            <div className={inputWrap}>
              <Lock className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                id="reg-confirm"
                type={showConfirm ? 'text' : 'password'}
                required
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
              />
              {eyeButton(showConfirm, () => setShowConfirm((v) => !v))}
            </div>
            {confirmPassword && (
              <p className={`mt-1.5 flex items-center gap-1.5 text-xs font-semibold ${passwordsMatch ? 'text-sage-700' : 'text-red-700'}`} role="status">
                {passwordsMatch ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}
                {passwordsMatch ? 'Passwords match' : 'Passwords do not match yet'}
              </p>
            )}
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
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-sage-700 hover:underline">Log in</Link>
        </p>
        <p className="mt-1.5 text-center text-xs text-muted">
          Phone number collection arrives in Phase 2; you can add it to your profile anytime.
        </p>
      </div>
    </div>
  )
}
