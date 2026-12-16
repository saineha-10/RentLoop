import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, Phone, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import Logo from '../components/Logo.jsx'
import PasswordStrengthField from '../components/PasswordStrengthField.jsx'
import { Spinner } from '../components/Skeleton.jsx'
import { evaluatePassword, INDIAN_PHONE_HINT, isValidIndianPhone } from '../utils/validation.js'

const inputWrap =
  'flex items-center gap-2 rounded-lg border border-border-soft bg-white px-3 transition focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { allMet } = evaluatePassword(password)
  const phoneValid = isValidIndianPhone(phoneNumber)

  async function onSubmit(e) {
    e.preventDefault()
    if (submitting) return
    setError('')
    if (!phoneValid) {
      setError(INDIAN_PHONE_HINT)
      return
    }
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
      const payload = { name, email, password }
      if (phoneNumber.trim()) payload.phoneNumber = phoneNumber.trim()
      await register(payload)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Registration failed')
    } finally {
      setSubmitting(false)
    }
  }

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
            <label htmlFor="reg-phone" className="mb-1.5 block text-sm font-semibold text-forest">
              Mobile number <span className="font-normal text-muted">(optional)</span>
            </label>
            <div className={inputWrap}>
              <Phone className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+91 9876543210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
              />
            </div>
            {phoneNumber.trim() && !phoneValid ? (
              <p className="mt-1 text-xs font-medium text-red-700" role="status">{INDIAN_PHONE_HINT}</p>
            ) : (
              <p className="mt-1 text-xs text-muted">
                Indian mobile (+91 optional). Shared only with your booking partner after confirmation.
              </p>
            )}
          </div>

          <PasswordStrengthField
            idPrefix="reg"
            password={password}
            confirmPassword={confirmPassword}
            onPasswordChange={setPassword}
            onConfirmChange={setConfirmPassword}
          />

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
      </div>
    </div>
  )
}
