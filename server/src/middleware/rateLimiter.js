const rateLimit = require('express-rate-limit')

const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests, please try again later' } },
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many auth attempts, please try again later' } },
})

const verifyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.userId || req.ip}:${req.baseUrl || ''}${req.path || ''}`,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many verification attempts' } },
})

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isTest ? 10000 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.userId || req.ip}:${req.baseUrl || ''}${req.path || ''}`,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many upload attempts, please try again later' } },
})

const locationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many location lookups, please wait a moment' } },
})

module.exports = { globalLimiter, authLimiter, verifyLimiter, uploadLimiter, locationLimiter }
