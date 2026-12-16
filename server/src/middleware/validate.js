const { validationResult } = require('express-validator')
const AppError = require('../utils/AppError')

function validate(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    const details = {}
    errors.array().forEach((e) => {
      const key = e.path || e.param || 'field'
      if (!details[key]) details[key] = e.msg
    })
    return next(
      new AppError(400, 'VALIDATION_ERROR', 'Validation failed', details),
    )
  }
  return next()
}

module.exports = validate
