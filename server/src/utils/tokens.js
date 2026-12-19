const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const DURATION_UNITS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

function parseDurationMs(value, fallbackMs) {
  const match = /^(\d+)([smhd])$/.exec(String(value).trim());
  if (!match) {
    return fallbackMs;
  }
  return Number(match[1]) * DURATION_UNITS[match[2]];
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.ACCESS_TOKEN_TTL },
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

function generateOpaqueToken(bytes = 48) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateOtp() {
  return crypto.randomInt(0, 1000000).toString().padStart(6, '0');
}

module.exports = {
  parseDurationMs,
  signAccessToken,
  verifyAccessToken,
  generateOpaqueToken,
  hashToken,
  generateOtp,
};
