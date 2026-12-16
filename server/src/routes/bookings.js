const express = require('express')
const { body, param } = require('express-validator')
const bookingController = require('../controllers/bookingController')
const authenticate = require('../middleware/authenticate')
const validate = require('../middleware/validate')
const { verifyLimiter } = require('../middleware/rateLimiter')

const router = express.Router()

const idParam = [param('id').isMongoId().withMessage('Invalid booking id')]

// Overdue must be registered before /:id
router.get('/overdue', authenticate, bookingController.overdue)

router.post(
  '/',
  authenticate,
  [
    body('itemId').isMongoId().withMessage('itemId must be a valid id'),
    body('startDateTime').isISO8601().withMessage('startDateTime must be ISO 8601'),
    body('endDateTime').isISO8601().withMessage('endDateTime must be ISO 8601'),
  ],
  validate,
  bookingController.create,
)

router.get('/', authenticate, bookingController.list)
router.get('/:id', authenticate, idParam, validate, bookingController.getOne)

router.patch('/:id/confirm', authenticate, idParam, validate, bookingController.confirm)
router.patch('/:id/reject', authenticate, idParam, validate, bookingController.reject)
router.patch('/:id/cancel', authenticate, idParam, validate, bookingController.cancel)

router.post(
  '/:id/verify-pickup',
  authenticate,
  verifyLimiter,
  [...idParam, body('otp').trim().notEmpty().withMessage('otp is required')],
  validate,
  bookingController.verifyPickup,
)

router.post(
  '/:id/verify-return',
  authenticate,
  verifyLimiter,
  [...idParam, body('otp').trim().notEmpty().withMessage('otp is required')],
  validate,
  bookingController.verifyReturn,
)

router.post('/:id/regenerate-pickup-code', authenticate, idParam, validate, bookingController.regeneratePickup)
router.post('/:id/regenerate-return-code', authenticate, idParam, validate, bookingController.regenerateReturn)

router.post(
  '/:id/extend-request',
  authenticate,
  [...idParam, body('newEndDateTime').isISO8601().withMessage('newEndDateTime must be ISO 8601')],
  validate,
  bookingController.extendRequest,
)

router.patch('/:id/approve-extension', authenticate, idParam, validate, bookingController.approveExtension)
router.patch('/:id/reject-extension', authenticate, idParam, validate, bookingController.rejectExtension)
router.get('/:id/extensions', authenticate, idParam, validate, bookingController.listExtensions)
router.get('/:id/recommendations', authenticate, idParam, validate, bookingController.recommendations)

module.exports = router
