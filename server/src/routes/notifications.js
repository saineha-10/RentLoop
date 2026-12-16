const express = require('express')
const { param } = require('express-validator')
const notificationController = require('../controllers/notificationController')
const authenticate = require('../middleware/authenticate')
const validate = require('../middleware/validate')

const router = express.Router()

router.get('/', authenticate, notificationController.list)
router.patch(
  '/:id/read',
  authenticate,
  [param('id').isMongoId()],
  validate,
  notificationController.markRead,
)

module.exports = router
