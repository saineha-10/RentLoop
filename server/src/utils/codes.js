const crypto = require('crypto')
const bcrypt = require('bcryptjs')

function generateCode() {
  return String(crypto.randomInt(100000, 1000000))
}

async function hashCode(code) {
  return bcrypt.hash(String(code), 10)
}

async function compareCode(code, hash) {
  if (!hash) return false
  return bcrypt.compare(String(code), hash)
}

module.exports = { generateCode, hashCode, compareCode }
