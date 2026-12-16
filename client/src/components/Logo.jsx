export default function Logo({ compact = false }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sage-600 text-white shadow-soft">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 11.5 12 4l8 7.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 9.5V20h11V9.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 20v-5.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="text-xl font-extrabold tracking-tight text-forest">
          Rent<span className="text-sage-600">Loop</span>
        </span>
      )}
    </span>
  )
}
