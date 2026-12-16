require('dotenv').config()

const nodeEnv = process.env.NODE_ENV || 'development'
const isProduction = nodeEnv === 'production'
const isTest = nodeEnv === 'test'

const mongoUri =
  process.env.MONGODB_URI ||
  (isTest ? process.env.MONGODB_TEST_URI : null) ||
  'mongodb://127.0.0.1:27017/rentloop'

function validateEnv() {
  if (!isTest && !process.env.MONGODB_URI) {
    // eslint-disable-next-line no-console
    console.warn('[RentLoop] MONGODB_URI not set — falling back to local mongodb://127.0.0.1:27017/rentloop')
  }
  if (!process.env.JWT_SECRET) {
    // eslint-disable-next-line no-console
    console.warn('[RentLoop] JWT_SECRET not set — using dev fallback. Set a real secret in production.')
  }
}

// Cloudinary (image uploads). All three vars must be present; when they are
// absent the upload endpoint returns 503 and the app keeps working with
// existing URL-based images. Credentials live only in server/.env — never
// commit them. Dev/test assets are isolated into separate folder prefixes.
const cloudinary = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME || null,
  apiKey: process.env.CLOUDINARY_API_KEY || null,
  apiSecret: process.env.CLOUDINARY_API_SECRET || null,
}
cloudinary.configured = Boolean(cloudinary.cloudName && cloudinary.apiKey && cloudinary.apiSecret)

const smtp = {
  host: process.env.SMTP_HOST || null,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === 'true',
  user: process.env.SMTP_USER || null,
  pass: process.env.SMTP_PASS || null,
  from: process.env.SMTP_FROM || process.env.SMTP_USER || null,
}
smtp.configured = Boolean(smtp.host && smtp.user && smtp.pass)

module.exports = {
  nodeEnv,
  isProduction,
  isTest,
  port: Number(process.env.PORT || 5000),
  mongoUri,
  testMongoUri: process.env.MONGODB_TEST_URI || null,
  jwtSecret: process.env.JWT_SECRET || 'rentloop-dev-secret-change-me',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  cloudinary,
  smtp,
  validateEnv,
}
