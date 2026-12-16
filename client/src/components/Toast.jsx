import { AlertCircle, CheckCircle2, Info } from 'lucide-react'

const ICONS = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
}

export default function Toast({ toast }) {
  if (!toast) return null
  const Icon = ICONS[toast.type] || Info
  const styles =
    toast.type === 'error'
      ? 'bg-red-700 text-white'
      : toast.type === 'success'
        ? 'bg-sage-700 text-white'
        : 'bg-forest text-white'
  return (
    <div
      className={`animate-fade-up fixed bottom-20 right-4 z-[80] flex max-w-sm items-start gap-2.5 rounded-xl px-4 py-3 text-sm shadow-lift sm:bottom-6 ${styles}`}
      role="status"
    >
      <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
      <span>{toast.message}</span>
    </div>
  )
}
