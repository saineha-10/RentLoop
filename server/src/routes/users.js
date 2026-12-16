const express = require('express')
const { body } = require('express-validator')
const userController = require('../controllers/userController')
const authenticate = require('../middleware/authenticate')
const validate = require('../middleware/validate')
const {
  isValidIndianPhone,
  isStrongPassword,
  INDIAN_PHONE_MESSAGE,
  STRONG_PASSWORD_MESSAGE,
} = require('../utils/validators')

const router = express.Router()

router.get('/me', authenticate, userController.getMe)
router.patch(
  '/me',
  authenticate,
  [
    body('name').optional().trim().notEmpty().isLength({ max: 80 }),
    body('profilePhotoUrl').optional({ values: 'falsy' }).isURL().withMessage('profilePhotoUrl must be a valid URL'),
    body('phoneNumber')
      .optional()
      .trim()
      .custom(isValidIndianPhone)
      .withMessage(INDIAN_PHONE_MESSAGE),
  ],
  validate,
  userController.updateMe,
)

router.patch(
  '/me/password',
  authenticate,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').custom(isStrongPassword).withMessage(STRONG_PASSWORD_MESSAGE),
  ],
  validate,
  userController.changePassword,
)

module.exports = router
