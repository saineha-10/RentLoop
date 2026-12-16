const uploadService = require('../services/uploadService')
const AppError = require('../utils/AppError')

/**
 * POST /api/uploads/images — multipart field `images` (max 6 files).
 * Authenticated + CSRF protected (app-level). Query/body `kind` selects the
 * folder: `items` (default) or `avatars`. Returns { urls, publicIds }.
 */
async function uploadImages(req, res, next) {
  try {
    const kind = req.body?.kind === 'avatars' ? 'avatars' : 'items'
    const files = req.files || []
    const results = await uploadService.uploadImages(req.user._id, files, kind)
    return res.status(201).json({
      success: true,
      data: {
        urls: results.map((r) => r.url),
        publicIds: results.map((r) => r.publicId),
      },
    })
  } catch (err) {
    return next(err)
  }
}

// Multer error → friendly validation error (never a raw 500 stack).
function handleMulterError(err, req, res, next) {
  if (!err) return next()
  if (err.code === 'LIMIT_FILE_SIZE') {
    return next(
      new AppError(400, 'VALIDATION_ERROR', 'File too large', {
        files: `Each image must be at most ${(uploadService.MAX_FILE_BYTES / 1024 / 1024).toFixed(0)}MB`,
      }),
    )
  }
  if (err.code === 'LIMIT_FILE_COUNT') {
    return next(
      new AppError(400, 'VALIDATION_ERROR', 'Too many files', {
        files: `You can upload at most ${uploadService.MAX_FILES} images at once`,
      }),
    )
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return next(
      new AppError(400, 'VALIDATION_ERROR', 'Unexpected file field', {
        files: 'Attach images using the "images" field',
      }),
    )
  }
  return next(err)
}

module.exports = { uploadImages, handleMulterError }
