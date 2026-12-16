const mongoose = require('mongoose')
const config = require('./env')

async function connectDB(uri = config.mongoUri) {
  if (mongoose.connection.readyState === 1) return mongoose.connection
  mongoose.set('strictQuery', true)
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    family: 4
  });
  // eslint-disable-next-line no-console
  console.log(`[RentLoop] MongoDB connected: ${mongoose.connection.name}`)
  return mongoose.connection
}

async function disconnectDB() {
  await mongoose.disconnect()
}

module.exports = { connectDB, disconnectDB }
