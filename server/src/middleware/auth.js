const { ACCESS_COOKIE } = require('../utils/cookies');
const { resolveUserFromAccessToken } = require('../utils/authToken');

async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[ACCESS_COOKIE];
    req.user = await resolveUserFromAccessToken(token);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAuth;
