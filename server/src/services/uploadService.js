const config = require('../config/env')
const AppError = require('../utils/AppError')
const cloudinary = require('cloudinary').v2

const MAX_FILES = 6
const MAX_FILE_BYTES = 5 * 1024 * 1024
const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000
const SWEEP_INTERVAL_MS = 60 * 60 * 1000

let lastSweepAt = 0
let sweepInFlight = false

// Cloudinary configuration
function assertUploadConfigured() {
  if (!config.cloudinary.configured) {
    throw new AppError(
      503,
      'UPLOADS_NOT_CONFIGURED',
      'Image uploads are not configured on the server. Add Cloudinary credentials to server/.env (see .env.example).'
    )
  }
}

function configureCloudinary() {
  assertUploadConfigured()

  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  })

  return cloudinary
}

// Detect actual image type from file content
function sniffImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null
  }

  // JPEG
  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpg'
  }

  // PNG
  if (
    buffer.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    )
  ) {
    return 'png'
  }

  // WebP
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp'
  }

  // AVIF
  if (
    buffer.toString('ascii', 4, 8) === 'ftyp' &&
    ['avif', 'avis'].includes(
      buffer.toString('ascii', 8, 12)
    )
  ) {
    return 'avif'
  }

  return null
}

// Separate development, testing and production assets
function envPrefix() {
  return process.env.NODE_ENV || 'development'
}

function folderFor(userId, kind = 'items') {
  return `rentloop/${envPrefix()}/${userId}/${kind}`
}

// Signed Cloudinary REST API upload
async function signedMultipartUpload(fileInfo) {
  configureCloudinary()

  const params = {
    folder: fileInfo.folder,
    format: fileInfo.format,
    overwrite: false,
    unique_filename: true,
    timestamp: Math.floor(Date.now() / 1000),
  }

  const signature = cloudinary.utils.api_sign_request(
    params,
    config.cloudinary.apiSecret
  )

  const form = new FormData()

  for (const [key, value] of Object.entries(params)) {
    form.append(key, String(value))
  }

  form.append(
    'api_key',
    config.cloudinary.apiKey
  )

  form.append('signature', signature)

  form.append(
    'file',
    new Blob([fileInfo.buffer], {
      type: fileInfo.contentType,
    }),
    `upload.${fileInfo.format}`
  )

  const endpoint =
    `https://api.cloudinary.com/v1_1/` +
    `${config.cloudinary.cloudName}/image/upload`

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(120000),
    })

    const responseText = await response.text()

    let result

    try {
      result = JSON.parse(responseText)
    } catch {
      console.error(
        '[Cloudinary] HTTP status:',
        response.status
      )

      throw new AppError(
        502,
        'UPLOAD_FAILED',
        `Cloudinary returned HTTP ${response.status}`
      )
    }

    if (!response.ok || result.error) {
      console.error(
        '[Cloudinary] Upload failed:',
        response.status,
        result.error?.message
      )

      throw new AppError(
        502,
        'UPLOAD_FAILED',
        result.error?.message ||
          `Cloudinary returned HTTP ${response.status}`
      )
    }

    if (!result.secure_url || !result.public_id) {
      throw new AppError(
        502,
        'UPLOAD_FAILED',
        'Cloudinary did not return valid image details'
      )
    }

    return result
  } catch (error) {
    if (error instanceof AppError) {
      throw error
    }

    console.error(
      '[Cloudinary] Request failed:',
      error.message,
      error.cause?.code || ''
    )

    if (
      error.name === 'TimeoutError' ||
      error.name === 'AbortError'
    ) {
      throw new AppError(
        504,
        'UPLOAD_TIMEOUT',
        'Image upload timed out. Please try again.'
      )
    }

    throw new AppError(
      502,
      'UPLOAD_FAILED',
      `Image upload failed: ${error.message}`
    )
  }
}

// Upload validated images
async function uploadImages(
  userId,
  files,
  kind = 'items'
) {
  assertUploadConfigured()

  const list = Array.isArray(files) ? files : []

  if (list.length === 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'No files provided',
      {
        files: 'Attach at least one image',
      }
    )
  }

  if (list.length > MAX_FILES) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Too many files (max ${MAX_FILES})`,
      {
        files:
          `You can upload at most ${MAX_FILES} images at once`,
      }
    )
  }

  const contentTypes = {
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
  }

  // Validate all files before uploading any image
  const validatedFiles = list.map((file) => {
    const buffer = file.buffer

    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Empty file',
        {
          files: 'One of the selected files is empty',
        }
      )
    }

    if (buffer.length > MAX_FILE_BYTES) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'File too large',
        {
          files: 'Each image must be at most 5MB',
        }
      )
    }

    const ext = sniffImageType(buffer)

    if (!ext) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Unsupported image content',
        {
          files:
            'Only JPEG, PNG, WebP or AVIF images are supported',
        }
      )
    }

    return {
      buffer,
      filename: `upload.${ext}`,
      contentType: contentTypes[ext],
      folder: folderFor(userId, kind),
      format: ext,
    }
  })

  const results = []

  try {
    for (const fileInfo of validatedFiles) {
      const result = await signedMultipartUpload(fileInfo)

      results.push({
        url: result.secure_url,
        publicId: result.public_id,
      })
    }
  } catch (error) {
    // Remove partially uploaded images if a later upload fails
    if (results.length > 0) {
      try {
        configureCloudinary()

        await cloudinary.api.delete_resources(
          results.map((result) => result.publicId),
          {
            resource_type: 'image',
            type: 'upload',
          }
        )
      } catch (cleanupError) {
        console.error(
          '[Cloudinary] Partial upload cleanup failed:',
          cleanupError.message
        )
      }
    }

    throw error
  }

  // Run orphan cleanup without delaying upload response
  maybeSweepOrphans().catch((error) => {
    console.error(
      '[Cloudinary] Orphan cleanup failed:',
      error.message
    )
  })

  return results
}

// Extract public ID from our Cloudinary image URL
function publicIdFromUrl(url) {
  if (!url || typeof url !== 'string') {
    return null
  }

  try {
    const parsed = new URL(url)

    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'res.cloudinary.com'
    ) {
      return null
    }

    const expectedPrefix =
      `/${config.cloudinary.cloudName}/image/upload/`

    if (!parsed.pathname.startsWith(expectedPrefix)) {
      return null
    }

    let rest = parsed.pathname.slice(
      expectedPrefix.length
    )

    // Remove version prefix
    rest = rest.replace(/^v\d+\//, '')

    // Remove file extension
    rest = rest.replace(/\.[a-zA-Z0-9]+$/, '')

    return decodeURIComponent(rest)
  } catch {
    return null
  }
}

// Check whether an image is referenced in the database
async function isAssetReferenced(url) {
  const Item = require('../models/Item')
  const User = require('../models/User')

  const [itemRef, userRef] = await Promise.all([
    Item.exists({ images: url }),
    User.exists({ profilePhotoUrl: url }),
  ])

  return Boolean(itemRef || userRef)
}

// Remove old unreferenced Cloudinary images
async function sweepOrphanedUploads(referencedUrls) {
  if (!config.cloudinary.configured) {
    return {
      deleted: 0,
      skipped: 'unconfigured',
    }
  }

  if (sweepInFlight) {
    return {
      deleted: 0,
      skipped: 'in-flight',
    }
  }

  sweepInFlight = true

  try {
    configureCloudinary()

    const prefix = `rentloop/${envPrefix()}/`

    const referenced = new Set(
      (referencedUrls || []).filter(Boolean)
    )

    const cutoff = Date.now() - ORPHAN_AGE_MS

    let deleted = 0
    let nextCursor

    do {
      const params = {
        type: 'upload',
        resource_type: 'image',
        prefix,
        max_results: 500,
      }

      if (nextCursor) {
        params.next_cursor = nextCursor
      }

      const response =
        await cloudinary.api.resources(params)

      const stale = (response.resources || []).filter(
        (resource) =>
          typeof resource.public_id === 'string' &&
          resource.public_id.startsWith(prefix) &&
          new Date(resource.created_at).getTime() < cutoff &&
          !referenced.has(resource.secure_url)
      )

      const removable = []

      for (const resource of stale) {
        if (
          resource.secure_url &&
          !(await isAssetReferenced(resource.secure_url))
        ) {
          removable.push(resource.public_id)
        }
      }

      // Cloudinary supports deleting batches of public IDs
      for (let i = 0; i < removable.length; i += 100) {
        const batch = removable.slice(i, i + 100)

        const result =
          await cloudinary.api.delete_resources(batch, {
            resource_type: 'image',
            type: 'upload',
          })

        deleted += Object.values(
          result.deleted || {}
        ).filter((status) => status === 'deleted').length
      }

      nextCursor = response.next_cursor
    } while (nextCursor)

    lastSweepAt = Date.now()

    return { deleted }
  } finally {
    sweepInFlight = false
  }
}

// Run orphan cleanup at most once per hour
async function maybeSweepOrphans() {
  if (!config.cloudinary.configured) {
    return
  }

  if (sweepInFlight) {
    return
  }

  if (Date.now() - lastSweepAt < SWEEP_INTERVAL_MS) {
    return
  }

  const Item = require('../models/Item')
  const User = require('../models/User')

  const [itemImages, userPhotos] = await Promise.all([
    Item.find({
      images: {
        $exists: true,
        $ne: [],
      },
    })
      .select('images')
      .lean(),

    User.find({
      profilePhotoUrl: {
        $exists: true,
        $ne: null,
      },
    })
      .select('profilePhotoUrl')
      .lean(),
  ])

  const referenced = []

  itemImages.forEach((document) => {
    ;(document.images || []).forEach((url) => {
      referenced.push(url)
    })
  })

  userPhotos.forEach((document) => {
    if (document.profilePhotoUrl) {
      referenced.push(document.profilePhotoUrl)
    }
  })

  await sweepOrphanedUploads(referenced)
}

// Delete images removed from listings or user profiles
async function deleteUnreferencedAssets(candidateUrls) {
  if (!config.cloudinary.configured) {
    return
  }

  const prefix = `rentloop/${envPrefix()}/`

  const candidates = [
    ...new Set((candidateUrls || []).filter(Boolean)),
  ]
    .map((url) => ({
      url,
      publicId: publicIdFromUrl(url),
    }))
    .filter(
      (candidate) =>
        candidate.publicId &&
        candidate.publicId.startsWith(prefix)
    )

  if (candidates.length === 0) {
    return
  }

  const removable = []

  for (const candidate of candidates) {
    if (!(await isAssetReferenced(candidate.url))) {
      removable.push(candidate.publicId)
    }
  }

  if (removable.length === 0) {
    return
  }

  configureCloudinary()

  for (let i = 0; i < removable.length; i += 100) {
    await cloudinary.api.delete_resources(
      removable.slice(i, i + 100),
      {
        resource_type: 'image',
        type: 'upload',
      }
    )
  }
}

module.exports = {
  MAX_FILES,
  MAX_FILE_BYTES,
  sniffImageType,
  folderFor,
  uploadImages,
  sweepOrphanedUploads,
  deleteUnreferencedAssets,
  publicIdFromUrl,
  assertUploadConfigured,
  signedMultipartUpload,
}