const config = require('./src/config/env')
const { connectDB } = require('./src/config/db')
const app = require('./src/app')

async function start() {
  config.validateEnv()
  await connectDB()
  app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[RentLoop] API listening on http://localhost:${config.port} (${config.nodeEnv})`)
  })
}

if (require.main === module) {
  start().catch((err) => {
    // eslint-disable-next-line no-console
    console.error('[RentLoop] Failed to start', err)
    process.exit(1)
  })
}

module.exports = { start }
