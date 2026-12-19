const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.API_RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res, next, options) => {
    res.set('Retry-After', String(Math.ceil(options.windowMs / 1000)));
    next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.'));
  },
});

module.exports = apiLimiter;
