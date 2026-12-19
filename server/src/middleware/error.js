const { ZodError } = require('zod');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

function formatZodIssues(error) {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

function errorHandler(error, _req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = env.isProduction
    ? 'Internal server error'
    : error.message || 'Internal server error';
  let details;

  if (error instanceof ApiError) {
    status = error.status;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Invalid request data';
    details = formatZodIssues(error);
  } else if (error.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body must be valid JSON';
  } else if (error.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is too large';
  } else if (error.name === 'CastError') {
    status = 400;
    code = 'INVALID_IDENTIFIER';
    message = 'Invalid resource identifier';
  } else if (error.code === 11000) {
    status = 409;
    code = 'CONFLICT';
    message = 'A record with those values already exists';
  }

  if (status >= 500 && !env.isTest) {
    console.error(error);
  }

  const payload = {
    success: false,
    error: { code, message },
  };

  if (details !== undefined) {
    payload.error.details = details;
  }

  return res.status(status).json(payload);
}

module.exports = errorHandler;
