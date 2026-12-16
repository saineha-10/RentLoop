import { useEffect, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { BadgeCheck, Bell, CalendarClock, ClipboardList, Eye, EyeOff, LayoutGrid, Lock, LogOut, Mail, Phone, Settings, User } from 'lucide-react'
import { userApi } from '../api/endpoints.js'
import { useAuth } from '../context/AuthContext.jsx'
import Avatar from '../components/Avatar.jsx'
import ImageUploader from '../components/ImageUploader.jsx'
import PasswordStrengthField from '../components/PasswordStrengthField.jsx'
import { RatingSummary } from '../components/RatingStars.jsx'
import { Spinner } from '../components/Skeleton.jsx'
import { evaluatePassword, INDIAN_PHONE_HINT, isValidIndianPhone } from '../utils/validation.js'

const inputCls =
  'w-full rounded-lg border border-border-soft bg-white px-3 py-2.5 text-sm text-forest transition focus:border-sage-600 focus:ring-2 focus:ring-sage-100 focus:outline-none'

const QUICK_LINKS = [
  { to: '/dashboard', label: 'My Listings', icon: LayoutGrid },
  { to: '/dashboard', label: 'My Bookings', icon: CalendarClock },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/dashboard', label: 'Account settings', icon: Settings },
]

export default function Profile() {
  const { user, refresh, logout } = useAuth()
  const outlet = useOutletContext()
  const showToast = outlet?.showToast
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', profilePhotoUrl: '', phoneNumber: '' })
  const [count, setCount] = useState(null)
  const [ownerRatingSummary, setOwnerRatingSummary] = useState(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwSaved, setPwSaved] = useState('')
  const [pwSubmitting, setPwSubmitting] = useState(false)

  useEffect(() => {
    userApi
      .me()
      .then((res) => {
        const u = res.data.data?.user || res.data.data
        if (u) {
          setForm({
            name: u.name || '',
            profilePhotoUrl: u.profilePhotoUrl || '',
            phoneNumber: u.phoneNumber || '',
          })
          setCount(u.completedRentalCount ?? u.rentalCount ?? null)
          setOwnerRatingSummary(u.ownerRatingSummary || null)
        }
      })
      .catch(() => {})
  }, [])

  async function onSubmit(e) {
    e.preventDefault()
    if (submitting) return
    setError('')
    setSaved('')
    if (!isValidIndianPhone(form.phoneNumber)) {
      setError(INDIAN_PHONE_HINT)
      return
    }
    setSubmitting(true)
    try {
      await userApi.updateMe(form)
      await refresh()
      setSaved('Profile updated.')
      showToast?.({ type: 'success', message: 'Profile updated.' })
    } catch (err) {
      setError(err.message || 'Update failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function onChangePassword(e) {
    e.preventDefault()
    if (pwSubmitting) return
    setPwError('')
    setPwSaved('')
    const { allMet } = evaluatePassword(newPassword)
    if (!allMet) {
      setPwError('Please meet all new password requirements below.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match.')
      return
    }
    setPwSubmitting(true)
    try {
      await userApi.changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setPwSaved('Password updated. Please log in again.')
      showToast?.({ type: 'success', message: 'Password updated. Please log in again.' })
      await logout()
      navigate('/login')
    } catch (err) {
      setPwError(err.message || 'Password update failed')
    } finally {
      setPwSubmitting(false)
    }
  }

  async function onLogout() {
    await logout()
    navigate('/')
  }

  return (
    <div className="animate-fade-up mx-auto w-full max-w-2xl space-y-5 px-4 py-6 sm:py-8">
      <h1 className="text-2xl font-extrabold tracking-tight text-forest">Profile</h1>

      <section className="rounded-card border border-border-soft bg-white p-5 shadow-soft" aria-label="Your details">
        <div className="flex items-center gap-4">
          <Avatar user={user} src={form.profilePhotoUrl} size="xl" />
          <div className="min-w-0">
            <h2 className="truncate text-lg font-extrabold text-forest">{user?.name || form.name || 'Your profile'}</h2>
            <p className="flex items-center gap-1.5 truncate text-sm text-muted">
              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" /> {user?.email}
            </p>
            <p className="mt-0.5 text-xs text-muted">RentLoop ID: {user?.userId || '—'}</p>
            {count != null && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sage-700">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> {count} completed rental{count === 1 ? '' : 's'}
              </p>
            )}
            {ownerRatingSummary && (
              <div className="mt-1">
                <RatingSummary summary={ownerRatingSummary} />
              </div>
            )}
          </div>
        </div>
        <nav className="mt-5 grid grid-cols-2 gap-2" aria-label="Profile shortcuts">
          {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
            <Link
              key={label}
              to={to}
              className="flex items-center gap-2 rounded-lg border border-border-soft bg-cream px-3.5 py-3 text-sm font-semibold text-forest transition hover:border-sage-600/40 hover:text-sage-700"
            >
              <Icon className="h-4.5 w-4.5 shrink-0 text-sage-600" aria-hidden="true" /> {label}
            </Link>
          ))}
        </nav>
      </section>

      <form onSubmit={onSubmit} className="space-y-4 rounded-card border border-border-soft bg-white p-5 shadow-soft">
        <h2 className="flex items-center gap-2 font-bold text-forest">
          <User className="h-5 w-5 text-sage-600" aria-hidden="true" /> Edit profile
        </h2>

        <div>
          <label htmlFor="profile-name" className="mb-1.5 block text-sm font-semibold text-forest">Full name</label>
          <input id="profile-name" required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-semibold text-forest" id="profile-photo-label">Profile photo</span>
          <ImageUploader
            value={form.profilePhotoUrl ? [form.profilePhotoUrl] : []}
            onChange={(urls) => setForm((f) => ({ ...f, profilePhotoUrl: urls[0] || '' }))}
            kind="avatars"
            max={1}
          />
          <p className="mt-1 text-xs text-muted">
            Optional — without a photo we show your initials. Remove the photo above to clear it.
          </p>
        </div>

        <div>
          <label htmlFor="profile-phone" className="mb-1.5 block text-sm font-semibold text-forest">Phone number</label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="profile-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+91 …"
              value={form.phoneNumber}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              className={`${inputCls} pl-10`}
            />
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted">
            <ClipboardList className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Indian mobile (+91 optional). Verification is not claimed; visible only to your booking partner after a booking is confirmed.
          </p>
        </div>

        {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</p>}
        {saved && <p className="rounded-lg border border-sage-600/25 bg-sage-50 px-3 py-2 text-sm font-medium text-sage-700" role="status">{saved}</p>}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60"
          >
            {submitting && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}
            {submitting ? 'Saving…' : 'Save profile'}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" /> Logout
          </button>
        </div>
      </form>

      <form onSubmit={onChangePassword} className="space-y-4 rounded-card border border-border-soft bg-white p-5 shadow-soft">
        <h2 className="flex items-center gap-2 font-bold text-forest">
          <Lock className="h-5 w-5 text-sage-600" aria-hidden="true" /> Change password
        </h2>

        <div>
          <label htmlFor="profile-current-pw" className="mb-1.5 block text-sm font-semibold text-forest">Current password</label>
          <div className="flex items-center gap-2 rounded-lg border border-border-soft bg-white px-3 transition focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100">
            <Lock className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
            <input
              id="profile-current-pw"
              type={showCurrentPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="Your current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full min-w-0 bg-transparent py-2.5 text-sm text-forest placeholder:text-muted focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowCurrentPassword((v) => !v)}
              aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showCurrentPassword}
              className="shrink-0 rounded-full p-1 text-muted transition hover:text-sage-700"
            >
              {showCurrentPassword ? <EyeOff className="h-4.5 w-4.5" aria-hidden="true" /> : <Eye className="h-4.5 w-4.5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <PasswordStrengthField
          idPrefix="profile-new"
          passwordLabel="New password"
          confirmLabel="Confirm new password"
          password={newPassword}
          confirmPassword={confirmNewPassword}
          onPasswordChange={setNewPassword}
          onConfirmChange={setConfirmNewPassword}
        />

        {pwError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{pwError}</p>}
        {pwSaved && <p className="rounded-lg border border-sage-600/25 bg-sage-50 px-3 py-2 text-sm font-medium text-sage-700" role="status">{pwSaved}</p>}

        <button
          type="submit"
          disabled={pwSubmitting}
          className="inline-flex items-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-sage-700 disabled:opacity-60"
        >
          {pwSubmitting && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}
          {pwSubmitting ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </div>
  )
}
