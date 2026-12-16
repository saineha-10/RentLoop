const express = require('express')
const { body, param, query } = require('express-validator')
const itemController = require('../controllers/itemController')
const reviewController = require('../controllers/reviewController')
const authenticate = require('../middleware/authenticate')
const { optionalAuth } = require('../middleware/authenticate')
const validate = require('../middleware/validate')

const router = express.Router()

const itemValidators = [
  body('title').optional().trim().notEmpty().isLength({ max: 120 }),
  body('description').optional().trim().notEmpty().isLength({ max: 2000 }),
  body('category').optional().trim().notEmpty(),
  body('location').optional().trim().notEmpty(),
  body('images').optional().isArray(),
  body('coordinates.lat').optional().isFloat({ min: -90, max: 90 }).withMessage('Latitude must be between -90 and 90'),
  body('coordinates.lng').optional().isFloat({ min: -180, max: 180 }).withMessage('Longitude must be between -180 and 180'),
  body('pricePerHourPaise').optional().isInt({ min: 0 }).toInt(),
  body('pricePerDayPaise').optional().isInt({ min: 0 }).toInt(),
  body('securityDepositPaise').optional().isInt({ min: 0 }).toInt(),
  body('lateFeePerHourPaise').optional().isInt({ min: 0 }).toInt(),
  body('isAvailable').optional().isBoolean().toBoolean(),
]

// Must be registered before /:id
router.get(
  '/nearby',
  [
    query('lat').isFloat({ min: -90, max: 90 }).withMessage('lat must be between -90 and 90'),
    query('lng').isFloat({ min: -180, max: 180 }).withMessage('lng must be between -180 and 180'),
    query('radiusKm').optional().isFloat({ min: 1, max: 200 }).withMessage('radiusKm must be between 1 and 200'),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  validate,
  itemController.nearby,
)

router.get('/', optionalAuth, itemController.listItems)
router.get(
  '/:id/reviews',
  [
    param('id').isMongoId(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
  ],
  validate,
  reviewController.listForItem,
)
router.get('/:id', optionalAuth, [param('id').isMongoId()], validate, itemController.getItem)

// Create requires the price fields
router.post(
  '/',
  authenticate,
  [
    body('title').trim().notEmpty().isLength({ max: 120 }),
    body('description').trim().notEmpty().isLength({ max: 2000 }),
    body('category').trim().notEmpty(),
    body('location').trim().notEmpty(),
    body('pricePerHourPaise').isInt({ min: 0 }).toInt(),
    body('pricePerDayPaise').isInt({ min: 0 }).toInt(),
    body('securityDepositPaise').isInt({ min: 0 }).toInt(),
    body('lateFeePerHourPaise').isInt({ min: 0 }).toInt(),
    body('coordinates.lat').optional().isFloat({ min: -90, max: 90 }).withMessage('Latitude must be between -90 and 90'),
    body('coordinates.lng').optional().isFloat({ min: -180, max: 180 }).withMessage('Longitude must be between -180 and 180'),
  ],
  validate,
  itemController.createItem,
)

router.put('/:id', authenticate, [param('id').isMongoId()], itemValidators, validate, itemController.updateItem)
router.delete('/:id', authenticate, [param('id').isMongoId()], validate, itemController.deleteItem)

module.exports = router
