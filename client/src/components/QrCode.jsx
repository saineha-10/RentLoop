import { QRCodeSVG } from 'qrcode.react'

export default function QrCode({ value, size = 160 }) {
  if (!value) return null
  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div className="bg-white p-2 rounded-lg border border-slate-200">
        <QRCodeSVG value={String(value)} size={size} />
      </div>
      <span className="text-xs text-slate-500">Scan or enter the code manually</span>
    </div>
  )
}
