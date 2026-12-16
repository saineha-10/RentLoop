const express = require('express')
const { body } = require('express-validator')
const userController = require('../controllers/userController')
const authenticate = require('../middleware/authenticate')
const validate = require('../middleware/validate')

const router = express.Router()

router.get('/me', authenticate, userController.getMe)
router.patch(
  '/me',
  authenticate,
  [
    body('name').optional().trim().notEmpty().isLength({ max: 80 }),
    body('profilePhotoUrl').optional().isURL().withMessage('profilePhotoUrl must be a valid URL'),
    body('phoneNumber').optional().trim().isLength({ max: 20 }),
  ],
  validate,
  userController.updateMe,
)

module.exports = router
