const express = require('express')
const { body, param } = require('express-validator')
const reviewController = require('../controllers/reviewController')
const authenticate = require('../middleware/authenticate')
const validate = require('../middleware/validate')

const router = express.Router()

const reviewBody = [
  body('rating').isInt({ min: 1, max: 5 }).toInt().withMessage('rating must be an integer from 1 to 5'),
  body('comment').trim().isLength({ min: 1, max: 1000 }).withMessage('comment must be between 1 and 1000 characters'),
]

router.patch('/:id', authenticate, [param('id').isMongoId().withMessage('Invalid review id'), ...reviewBody], validate, reviewController.update)
router.delete('/:id', authenticate, [param('id').isMongoId().withMessage('Invalid review id')], validate, reviewController.remove)

module.exports = router
