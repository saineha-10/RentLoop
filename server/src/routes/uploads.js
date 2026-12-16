const express = require('express')
const multer = require('multer')
const authenticate = require('../middleware/authenticate')
const { uploadLimiter } = require('../middleware/rateLimiter')
const uploadController = require('../controllers/uploadController')
const uploadService = require('../services/uploadService')

const router = express.Router()

// Memory storage is enough at <=5MB/file; strict limits fail fast.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: uploadService.MAX_FILE_BYTES, files: uploadService.MAX_FILES },
})

router.post(
  '/images',
  authenticate,
  uploadLimiter,
  upload.array('images', uploadService.MAX_FILES),
  uploadController.handleMulterError,
  uploadController.uploadImages,
)

module.exports = router
