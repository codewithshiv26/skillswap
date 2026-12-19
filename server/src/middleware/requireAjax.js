const ApiError = require('../utils/ApiError');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function requireAjax(req, _res, next) {
  if (!MUTATING_METHODS.has(req.method)) {
    return next();
  }

  if (req.get('x-requested-with') !== 'XMLHttpRequest') {
    return next(
      new ApiError(
        403,
        'AJAX_HEADER_REQUIRED',
        'Mutating requests require the X-Requested-With: XMLHttpRequest header',
      ),
    );
  }

  const hasBody = Boolean(req.get('content-length')) || Boolean(req.get('transfer-encoding'));
  if (hasBody && !req.is('application/json')) {
    return next(
      new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Request body must use application/json'),
    );
  }

  return next();
}

module.exports = requireAjax;
