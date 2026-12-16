const express = require('express')
const analyticsController = require('../controllers/analyticsController')
const authenticate = require('../middleware/authenticate')

const router = express.Router()

router.get('/owner', authenticate, analyticsController.owner)

module.exports = router
