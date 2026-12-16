import { useState } from 'react'
import { Check, Eye, EyeOff, Lock, X } from 'lucide-react'
import { evaluatePassword } from '../utils/validation.js'

const inputWrap =
  'flex items-center gap-2 rounded-lg border border-border-soft bg-white px-3 transition focus-within:border-sage-600 focus-within:ring-2 focus-within:ring-sage-100'

const BAR_COLORS = ['bg-red-500', 'bg-red-400', 'bg-amber-400', 'bg-sage-500', 'bg-sage-600']

function EyeToggle({ visible, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
      className="shrink-0 rounded-full p-1 text-muted transition hover:text-sage-700"
    >
      {visible ? <EyeOff className="h-4.5 w-4.5" aria-hidden="true" /> : <Eye className="h-4.5 w-4.5" aria-hidden="true" />}
    </button>
  )
}

export default function PasswordStrengthField({
  idPrefix = 'pw',
  passwordLabel = 'Password',
  confirmLabel = 'Confirm password',
  passwordPlaceholder = 'Create a strong password',
  confirmPlaceholder = 'Repeat your password',
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmChange,
  autoComplete = 'new-password',
}) {
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const { score, label, requirements } = evaluatePassword(password)
  const passwordsMatch = password === confirmPassword && confirmPassword.length > 0

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={`${idPrefix}-password`} className="mb-1.5 block text-sm font-semibold text-forest">
          {passwordLabel}
        </label>
        <div className={inputWrap}>
          <Lock className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
          <input
            id={`${idPrefix}-password`}
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete={autoComplete}
            placeholder={passwordPlaceholder}
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
          />
          <EyeToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />
        </div>

        {password && (
          <div className="mt-2" aria-live="polite">
            <div
              className="flex gap-1"
              role="progressbar"
              aria-valuenow={score}
              aria-valuemin={0}
              aria-valuemax={5}
              aria-label={`Password strength: ${label}`}
            >
              {[1, 2, 3, 4, 5].map((i) => (
                <span
                  key={i}
                  className={`h-1.5 flex-1 rounded-full ${i <= score ? BAR_COLORS[score - 1] : 'bg-border-soft'}`}
                />
              ))}
            </div>
            <p className="mt-1 text-xs font-semibold text-muted">Strength: {label}</p>
            <ul className="mt-1.5 space-y-1">
              {requirements.map((r) => (
                <li
                  key={r.label}
                  className={`flex items-center gap-1.5 text-xs ${r.met ? 'font-semibold text-sage-700' : 'text-muted'}`}
                >
                  {r.met ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {r.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-confirm`} className="mb-1.5 block text-sm font-semibold text-forest">
          {confirmLabel}
        </label>
        <div className={inputWrap}>
          <Lock className="h-4.5 w-4.5 shrink-0 text-muted" aria-hidden="true" />
          <input
            id={`${idPrefix}-confirm`}
            type={showConfirm ? 'text' : 'password'}
            required
            autoComplete={autoComplete}
            placeholder={confirmPlaceholder}
            value={confirmPassword}
            onChange={(e) => onConfirmChange(e.target.value)}
            className="w-full min-w-0 bg-transparent py-2.5 text-forest placeholder:text-muted focus:outline-none"
          />
          <EyeToggle visible={showConfirm} onToggle={() => setShowConfirm((v) => !v)} />
        </div>
        {confirmPassword && (
          <p
            className={`mt-1.5 flex items-center gap-1.5 text-xs font-semibold ${passwordsMatch ? 'text-sage-700' : 'text-red-700'}`}
            role="status"
          >
            {passwordsMatch ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {passwordsMatch ? 'Passwords match' : 'Passwords do not match yet'}
          </p>
        )}
      </div>
    </div>
  )
}
