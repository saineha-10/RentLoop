import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, RefreshCw, Trash2, X } from 'lucide-react'
import { uploadApi } from '../api/endpoints.js'

const MAX_IMAGES = 6
const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

let uidCounter = 0
function nextUid() {
  uidCounter += 1
  return `img-${Date.now()}-${uidCounter}`
}

/**
 * Controlled multi-image uploader.
 *
 * Props:
 *  - value: string[] of already-persisted URLs (existing item images).
 *  - onChange(urls): called with the full ordered URL list after every change.
 *  - kind: 'items' | 'avatars' (server folder).
 *  - max: hard cap (default 6).
 *
 * Files are uploaded immediately on selection; the returned Cloudinary URLs
 * replace the local preview. Unsaved uploads are reclaimed server-side by
 * the orphan sweep. Existing URLs (from MongoDB) render as-is.
 */
export default function ImageUploader({ value = [], onChange, kind = 'items', max = MAX_IMAGES }) {
  const [entries, setEntries] = useState(() =>
    (value || []).map((url) => ({ id: nextUid(), url, status: 'done' })),
  )
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef(null)
  const abortRef = useRef({})

  // Keep internal order in sync when the parent seeds/edits externally,
  // but never clobber in-flight uploads.
  useEffect(() => {
    if (entries.some((e) => e.status === 'uploading')) return
    const currentUrls = entries.filter((e) => e.status === 'done').map((e) => e.url)
    const incoming = value || []
    if (currentUrls.join('\n') !== incoming.join('\n')) {
      setEntries(incoming.map((url) => ({ id: nextUid(), url, status: 'done' })))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  useEffect(
    () => () => {
      Object.values(abortRef.current).forEach((c) => c?.abort())
    },
    [],
  )

  function emit(nextEntries) {
    setEntries(nextEntries)
    onChange?.(nextEntries.filter((e) => e.status === 'done' && e.url).map((e) => e.url))
  }

  function validateFile(file) {
    if (!ACCEPTED.includes(file.type)) return `“${file.name}” is not a JPEG, PNG, WebP or AVIF image.`
    if (file.size > MAX_BYTES) return `“${file.name}” is larger than 5MB.`
    if (file.size === 0) return `“${file.name}” is empty.`
    return null
  }

  async function uploadOne(entry, file) {
    const controller = new AbortController()
    abortRef.current[entry.id] = controller
    try {
      const res = await uploadApi.images([file], {
        kind,
        signal: controller.signal,
        onProgress: (pct) =>
          setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, progress: pct } : e))),
      })
      const url = res.data?.data?.urls?.[0]
      if (!url) throw new Error('Server did not return an image URL.')
      setEntries((prev) => {
        const nextEntries = prev.map((e) =>
          e.id === entry.id ? { ...e, url, status: 'done', progress: 100 } : e,
        )
        onChange?.(nextEntries.filter((x) => x.status === 'done' && x.url).map((x) => x.url))
        return nextEntries
      })
    } catch (err) {
      const isCancel = err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError'
      if (isCancel) return
      const message =
        err?.code === 'UPLOADS_NOT_CONFIGURED'
          ? 'Photo uploads are not configured yet. Add Cloudinary keys to server/.env (see .env.example).'
          : err?.message || 'Upload failed.'
      setError(message)
      setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, status: 'error' } : e)))
    } finally {
      delete abortRef.current[entry.id]
    }
  }

  async function handleFiles(fileList) {
    setError('')
    const files = Array.from(fileList || [])
    if (files.length === 0) return
    const room = Math.max(0, max - entries.length)
    if (room === 0) {
      setError(`You can have at most ${max} images. Remove one first.`)
      return
    }
    const accepted = []
    for (const file of files.slice(0, room)) {
      const problem = validateFile(file)
      if (problem) {
        setError(problem)
        continue
      }
      accepted.push(file)
    }
    if (files.length > room) {
      setError(`Only ${room} more image${room === 1 ? '' : 's'} can be added (max ${max}).`)
    }
    if (accepted.length === 0) return

    const newEntries = accepted.map((file) => ({
      id: nextUid(),
      file,
      preview: URL.createObjectURL(file),
      name: file.name,
      status: 'uploading',
      progress: 0,
    }))
    setEntries((prev) => [...prev, ...newEntries])
    // Upload sequentially so progress + errors stay attributable per file.
    for (let i = 0; i < newEntries.length; i++) {
      // eslint-disable-next-line no-await-in-loop
      await uploadOne(newEntries[i], accepted[i])
    }
  }

  function remove(entry) {
    abortRef.current[entry.id]?.abort()
    if (entry.preview) URL.revokeObjectURL(entry.preview)
    emit(entries.filter((e) => e.id !== entry.id))
  }

  function replace(entry) {
    // Re-pick a file for this slot: drop the entry, then let the user choose.
    remove(entry)
    inputRef.current?.click()
  }

  async function retry(entry) {
    if (!entry.file) return
    setError('')
    setEntries((prev) =>
      prev.map((e) => (e.id === entry.id ? { ...e, status: 'uploading', progress: 0 } : e)),
    )
    await uploadOne(entry, entry.file)
  }

  function move(index, delta) {
    const target = index + delta
    if (target < 0 || target >= entries.length) return
    const nextEntries = [...entries]
    const [moved] = nextEntries.splice(index, 1)
    nextEntries.splice(target, 0, moved)
    emit(nextEntries)
  }

  function onDrop(e) {
    e.preventDefault()
    setDragOver(false)
    handleFiles(e.dataTransfer?.files)
  }

  const full = entries.length >= max

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Add images — drag and drop, or activate to browse files"
        aria-disabled={full}
        onClick={() => !full && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !full) {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
          dragOver
            ? 'border-sage-600 bg-sage-50'
            : 'border-border-soft bg-cream hover:border-sage-600/50 hover:bg-sage-50/60'
        } ${full ? 'cursor-not-allowed opacity-60' : ''}`}
      >
        <ImagePlus className="h-7 w-7 text-sage-600" aria-hidden="true" />
        <p className="text-sm font-semibold text-forest">
          Drag &amp; drop photos here, or tap to browse
        </p>
        <p className="text-xs text-muted">
          JPEG, PNG, WebP or AVIF · up to 5MB each · {entries.length}/{max} added
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        className="hidden"
        aria-label="Choose images to upload"
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />

      {error && (
        <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      {entries.length > 0 && (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Uploaded images">
          {entries.map((entry, i) => (
            <li
              key={entry.id}
              className="group relative overflow-hidden rounded-xl border border-border-soft bg-white"
            >
              <div className="aspect-[4/3] w-full bg-sage-50">
                <img
                  src={entry.url || entry.preview}
                  alt={entry.name ? `Photo: ${entry.name}` : 'Listing photo'}
                  className="h-full w-full object-cover"
                />
              </div>

              {entry.status === 'uploading' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-forest/55 px-2 text-white">
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span className="text-[11px] font-bold">Uploading {entry.progress ?? 0}%</span>
                  <span className="h-1.5 w-full overflow-hidden rounded-full bg-white/30">
                    <span
                      className="block h-full rounded-full bg-white transition-all"
                      style={{ width: `${entry.progress ?? 0}%` }}
                    />
                  </span>
                </div>
              )}

              {entry.status === 'error' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-red-700/80 px-2 text-center text-white">
                  <span className="text-[11px] font-bold">Upload failed</span>
                  <button
                    type="button"
                    onClick={() => retry(entry)}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-50"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" /> Retry
                  </button>
                </div>
              )}

              <span className="absolute left-1.5 top-1.5 rounded-full bg-forest/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {i + 1}
              </span>

              <span className="absolute right-1.5 top-1.5 flex gap-1">
                <button
                  type="button"
                  onClick={() => remove(entry)}
                  aria-label="Remove image"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-red-700 shadow-soft transition hover:bg-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>

              <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-forest/60 px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label="Move image earlier"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-white transition hover:bg-white/20 disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => replace(entry)}
                  aria-label="Replace image"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-white transition hover:bg-white/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === entries.length - 1}
                  aria-label="Move image later"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-white transition hover:bg-white/20 disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(entry)}
                  aria-label="Remove image"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-white transition hover:bg-white/20"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
