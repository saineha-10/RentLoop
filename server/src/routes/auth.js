const express = require('express')
const { body } = require('express-validator')
const authController = require('../controllers/authController')
const authenticate = require('../middleware/authenticate')
const validate = require('../middleware/validate')
const { authLimiter } = require('../middleware/rateLimiter')

const router = express.Router()

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }),
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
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

module.exports = router
