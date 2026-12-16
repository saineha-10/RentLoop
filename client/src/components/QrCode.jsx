import { QRCodeSVG } from 'qrcode.react'

export default function QrCode({ value, size = 148 }) {
  if (!value) return null
  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div className="rounded-card border border-border-soft bg-white p-2.5 shadow-soft">
        <QRCodeSVG value={String(value)} size={size} fgColor="#26352d" bgColor="#ffffff" />
      </div>
      <span className="text-xs font-medium text-muted">Scan or enter the code manually</span>
    </div>
  )
}
