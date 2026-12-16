const express = require('express')
const { body, param } = require('express-validator')
const itemController = require('../controllers/itemController')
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
  body('coordinates.lat').optional().isFloat(),
  body('coordinates.lng').optional().isFloat(),
  body('pricePerHourPaise').optional().isInt({ min: 0 }).toInt(),
  body('pricePerDayPaise').optional().isInt({ min: 0 }).toInt(),
  body('securityDepositPaise').optional().isInt({ min: 0 }).toInt(),
  body('lateFeePerHourPaise').optional().isInt({ min: 0 }).toInt(),
  body('isAvailable').optional().isBoolean().toBoolean(),
]

// Must be registered before /:id
router.get('/nearby', itemController.nearby)

router.get('/', optionalAuth, itemController.listItems)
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
  ],
  validate,
  itemController.createItem,
)

router.put('/:id', authenticate, [param('id').isMongoId()], itemValidators, validate, itemController.updateItem)
router.delete('/:id', authenticate, [param('id').isMongoId()], validate, itemController.deleteItem)

module.exports = router
