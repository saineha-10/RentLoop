const nodemailer = require('nodemailer')
const config = require('../config/env')

function createTransporter() {
  return nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: {
      user: config.smtp.user,
      pass: config.smtp.pass,
    },
  })
}

async function sendPasswordResetEmail({ to, name, resetUrl }) {
  if (!config.smtp.configured) {
    // eslint-disable-next-line no-console
    console.warn('[RentLoop] SMTP is not configured; password reset email was not sent.')
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' }
  }

  const transporter = createTransporter()
  const safeName = name || 'there'

  await transporter.sendMail({
    from: config.smtp.from,
    to,
    subject: 'Reset your RentLoop password',
    text: [
      `Hi ${safeName},`,
      '',
      'We received a request to reset your RentLoop password.',
      `Use this link within 15 minutes to set a new password: ${resetUrl}`,
      '',
      'If you did not request this, you can safely ignore this email.',
    ].join('\n'),
    html: [
      `<p>Hi ${safeName},</p>`,
      '<p>We received a request to reset your RentLoop password.</p>',
      `<p><a href="${resetUrl}">Reset your password</a> (valid for 15 minutes, single-use).</p>`,
      '<p>If you did not request this, you can safely ignore this email.</p>',
    ].join(''),
  })

  return { sent: true }
}

module.exports = { sendPasswordResetEmail }
