import { useEffect, useId, useRef, useState } from 'react'
import { Camera, X } from 'lucide-react'
import { Spinner } from './Skeleton.jsx'

export default function QrScannerModal({ open, title = 'Scan handover QR code', onScan, onClose }) {
  const regionId = useId().replace(/:/g, '_')
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const handledRef = useRef(false)
  const scannerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    let active = true
    handledRef.current = false
    setError('')
    setStarting(true)

    async function stopScanner() {
      const inst = scannerRef.current
      scannerRef.current = null
      if (!inst) return
      try {
        await inst.stop()
      } catch {
        /* already stopped */
      }
      try {
        inst.clear()
      } catch {
        /* ignore */
      }
    }

    async function start() {
      try {
        const { Html5Qrcode } = await import('html5-qrcode')
        if (!active) return
        const scanner = new Html5Qrcode(regionId)
        scannerRef.current = scanner

        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decodedText) => {
            if (handledRef.current || !active) return
            const otp = String(decodedText || '').trim()
            if (!/^\d{6}$/.test(otp)) {
              setError('QR code does not contain a valid 6-digit RentLoop code.')
              return
            }
            handledRef.current = true
            await stopScanner()
            if (active) onScan?.(otp)
          },
          () => {
            // Per-frame decode miss is expected while aiming; ignore.
          },
        )
        if (active) setStarting(false)
        else await stopScanner()
      } catch (err) {
        if (!active) return
        setStarting(false)
        const msg = String(err?.message || err || '')
        if (/Permission|NotAllowedError/i.test(msg)) {
          setError('Camera permission was denied. Close this dialog and enter the 6-digit OTP manually.')
        } else if (/NotFoundError|no camera/i.test(msg)) {
          setError('No camera was found on this device. Please enter the 6-digit OTP manually.')
        } else {
          setError('Unable to start camera. Please enter the 6-digit OTP manually.')
        }
      }
    }

    start()

    return () => {
      active = false
      stopScanner()
    }
  }, [open, regionId, onScan])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Close scanner"
        className="absolute inset-0 bg-forest/50 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="animate-fade-up relative w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-lift sm:rounded-card">
        <div className="flex items-center justify-between border-b border-border-soft px-5 py-4">
          <h2 className="flex items-center gap-2 font-bold text-forest">
            <Camera className="h-5 w-5 text-sage-600" aria-hidden="true" /> {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-cream hover:text-forest"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          {starting && (
            <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted">
              <Spinner /> Starting camera…
            </div>
          )}

          <div
            id={regionId}
            className="overflow-hidden rounded-lg border border-border-soft bg-cream"
          />

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <p className="text-xs text-muted">Point your camera at the 6-digit handover QR code.</p>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-full border border-border-soft bg-white px-4 py-2 text-xs font-semibold text-forest transition hover:bg-cream"
            >
              Enter manually
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
