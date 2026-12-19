const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

function isSmtpConfigured() {
  return Boolean(env.SMTP_HOST);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

async function sendOtpEmail({ to, name, otp, expiresInMinutes }) {
  const subject = 'Your SkillSwap verification code';
  const text = [
    `Hi ${name},`,
    '',
    `Your SkillSwap verification code is ${otp}. It expires in ${expiresInMinutes} minutes.`,
    '',
    'If you did not create this account, you can ignore this email.',
  ].join('\n');

  if (!isSmtpConfigured()) {
    if (env.isProduction) {
      throw new Error('SMTP is not configured');
    }
    console.log(`[dev-email] OTP for ${to}: ${otp} (expires in ${expiresInMinutes} minutes)`);
    return;
  }

  await getTransporter().sendMail({ from: env.EMAIL_FROM, to, subject, text });
}

async function sendPasswordResetEmail({ to, name, resetUrl, expiresInMinutes }) {
  const subject = 'Reset your SkillSwap password';
  const text = [
    `Hi ${name},`,
    '',
    `Use this link to reset your SkillSwap password. It expires in ${expiresInMinutes} minutes:`,
    resetUrl,
    '',
    'If you did not request a password reset, you can ignore this email.',
  ].join('\n');

  if (!isSmtpConfigured()) {
    if (env.isProduction) {
      throw new Error('SMTP is not configured');
    }
    console.log(`[dev-email] Password reset for ${to}: ${resetUrl}`);
    return;
  }

  await getTransporter().sendMail({ from: env.EMAIL_FROM, to, subject, text });
}

module.exports = { sendOtpEmail, sendPasswordResetEmail, isSmtpConfigured };
