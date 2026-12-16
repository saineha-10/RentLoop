const express = require('express')
const { query } = require('express-validator')
const locationController = require('../controllers/locationController')
const validate = require('../middleware/validate')
const { locationLimiter } = require('../middleware/rateLimiter')

const router = express.Router()

router.get(
  '/search',
  locationLimiter,
  [
    query('q')
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Enter a village, city, area or PIN code (2–120 characters)'),
  ],
  validate,
  locationController.search,
)

router.get(
  '/reverse',
  locationLimiter,
  [
    query('lat').isFloat({ min: -90, max: 90 }).withMessage('lat must be between -90 and 90'),
    query('lng').isFloat({ min: -180, max: 180 }).withMessage('lng must be between -180 and 180'),
  ],
  validate,
  locationController.reverse,
)

module.exports = router
