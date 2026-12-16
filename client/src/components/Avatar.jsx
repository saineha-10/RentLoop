function initialsOf(name) {
  if (!name) return '?'
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

const SIZES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-24 w-24 text-3xl',
}

export default function Avatar({ user, name, src, size = 'md', className = '' }) {
  const photo = src || user?.profilePhotoUrl
  const displayName = name || user?.name || user?.email || 'User'
  const cls = `${SIZES[size] || SIZES.md} shrink-0 rounded-full ${className}`

  if (photo) {
    return (
      <img
        src={photo}
        alt={displayName}
        className={`${cls} object-cover ring-1 ring-border-soft`}
        loading="lazy"
      />
    )
  }
  return (
    <span
      className={`${cls} inline-flex items-center justify-center bg-sage-100 font-bold text-sage-700 ring-1 ring-border-soft`}
      aria-label={displayName}
      role="img"
    >
      {initialsOf(displayName)}
    </span>
  )
}
