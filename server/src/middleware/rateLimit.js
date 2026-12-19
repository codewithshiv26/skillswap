const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function createLimiter({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res, next, options) => {
      res.set('Retry-After', String(Math.ceil(options.windowMs / 1000)));
      next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.'));
    },
  });
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const apiLimiter = createLimiter({ windowMs: FIFTEEN_MINUTES, limit: env.API_RATE_LIMIT_MAX });
const authLimiter = createLimiter({ windowMs: FIFTEEN_MINUTES, limit: env.AUTH_RATE_LIMIT_MAX });
const loginLimiter = createLimiter({ windowMs: FIFTEEN_MINUTES, limit: env.LOGIN_RATE_LIMIT_MAX });
const otpLimiter = createLimiter({ windowMs: FIFTEEN_MINUTES, limit: env.OTP_RATE_LIMIT_MAX });

module.exports = { apiLimiter, authLimiter, loginLimiter, otpLimiter };
