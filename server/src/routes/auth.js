const express = require('express')
const { body } = require('express-validator')
const authController = require('../controllers/authController')
const authenticate = require('../middleware/authenticate')
const validate = require('../middleware/validate')
const { authLimiter } = require('../middleware/rateLimiter')
const {
  isValidIndianPhone,
  isStrongPassword,
  INDIAN_PHONE_MESSAGE,
  STRONG_PASSWORD_MESSAGE,
} = require('../utils/validators')

const router = express.Router()

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }),
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password').custom(isStrongPassword).withMessage(STRONG_PASSWORD_MESSAGE),
    body('phoneNumber')
      .optional({ values: 'falsy' })
      .trim()
      .custom(isValidIndianPhone)
      .withMessage(INDIAN_PHONE_MESSAGE),
  ],
  validate,
  authController.register,
)

router.post(
  '/login',
  authLimiter,
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  authController.login,
)

router.post('/logout', authenticate, authController.logout)
router.get('/me', authenticate, authController.me)

router.post(
  '/forgot-password',
  authLimiter,
  [body('email').isEmail().withMessage('Valid email is required').normalizeEmail()],
  validate,
  authController.forgotPassword,
)

router.post(
  '/reset-password',
  authLimiter,
  [
    body('token').trim().notEmpty().withMessage('Reset token is required'),
    body('password').custom(isStrongPassword).withMessage(STRONG_PASSWORD_MESSAGE),
  ],
  validate,
  authController.resetPassword,
)

router.post(
  '/change-password',
  authenticate,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').custom(isStrongPassword).withMessage(STRONG_PASSWORD_MESSAGE),
  ],
  validate,
  authController.changePassword,
)

module.exports = router
