const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { ACCESS_COOKIE } = require('../utils/cookies');
const { verifyAccessToken } = require('../utils/tokens');

async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[ACCESS_COOKIE];
    if (!token) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new ApiError(401, 'ACCESS_TOKEN_EXPIRED', 'Access token has expired');
      }
      throw new ApiError(401, 'INVALID_ACCESS_TOKEN', 'Access token is invalid');
    }

    if (payload.type !== 'access' || !payload.sub) {
      throw new ApiError(401, 'INVALID_ACCESS_TOKEN', 'Access token is invalid');
    }

    const user = await User.findById(payload.sub);
    if (!user || user.isDeleted) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Account is no longer active');
    }
    if (user.isDisabled) {
      throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
    }
    if (!user.isVerified) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Email is not verified');
    }

    if (
      user.passwordChangedAt &&
      payload.iat &&
      Math.floor(user.passwordChangedAt.getTime() / 1000) > payload.iat
    ) {
      throw new ApiError(
        401,
        'ACCESS_TOKEN_REVOKED',
        'Session is no longer valid. Please sign in again.',
      );
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAuth;
