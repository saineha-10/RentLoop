const AppError = require('../utils/AppError')
const config = require('../config/env')

function notFound(req, res, next) {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`))
}

function errorHandler(err, req, res, next) {
  let error = err

  if (err && err.name === 'ValidationError') {
    const details = {}
    if (err.errors) {
      Object.entries(err.errors).forEach(([k, v]) => {
        details[k] = v.message
      })
    }
    error = new AppError(400, 'VALIDATION_ERROR', err.message || 'Validation failed', details)
  } else if (err && err.name === 'CastError') {
    error = new AppError(400, 'BAD_REQUEST', `Invalid ${err.path}: ${err.value}`)
  } else if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field'
    error = new AppError(409, 'DUPLICATE', `Duplicate value for ${field}`)
  } else if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    error = AppError.unauthorized('Invalid or expired token')
  } else if (err && err.code === 'EBADCSRFTOKEN') {
    error = new AppError(403, 'CSRF_TOKEN_INVALID', 'Invalid CSRF token')
  }

  const status = error.statusCode || error.status || 500
  const body = {
    success: false,
    error: {
      code: error.code || 'INTERNAL_ERROR',
      message:
        status >= 500 && config.isProduction
          ? 'Internal server error'
          : error.message || 'Internal server error',
      details: error.details || undefined,
    },
  }
  // Strip undefined details for cleanliness
  if (body.error.details === undefined) delete body.error.details
  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error(err)
  }
  return res.status(status).json(body)
}

module.exports = { notFound, errorHandler }
