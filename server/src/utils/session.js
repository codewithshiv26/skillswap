const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const env = require('../config/env');
const ApiError = require('./ApiError');
const { generateOpaqueToken, hashToken, signAccessToken } = require('./tokens');

const REFRESH_TTL_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

async function createSession(user) {
  const refreshToken = generateOpaqueToken();
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  await RefreshToken.create({ user: user._id, tokenHash, expiresAt });

  return {
    accessToken: signAccessToken(user),
    refreshToken,
  };
}

async function revokeAllSessions(userId) {
  await RefreshToken.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

async function revokeSession(rawToken) {
  if (!rawToken) {
    return;
  }
  await RefreshToken.updateOne(
    { tokenHash: hashToken(rawToken), revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

async function rotateSession(rawToken) {
  if (!rawToken) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Refresh token is missing');
  }

  const existing = await RefreshToken.findOne({ tokenHash: hashToken(rawToken) });
  if (!existing) {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid');
  }

  if (existing.revokedAt) {
    await revokeAllSessions(existing.user);
    throw new ApiError(
      401,
      'REFRESH_TOKEN_REUSED',
      'Refresh token reuse detected. Please sign in again.',
    );
  }

  if (existing.expiresAt <= new Date()) {
    await RefreshToken.updateOne({ _id: existing._id }, { $set: { revokedAt: new Date() } });
    throw new ApiError(
      401,
      'REFRESH_TOKEN_EXPIRED',
      'Refresh token expired. Please sign in again.',
    );
  }

  const user = await User.findById(existing.user);
  if (!user || user.isDeleted) {
    await revokeAllSessions(existing.user);
    throw new ApiError(401, 'UNAUTHENTICATED', 'Account is no longer active');
  }
  if (user.isDisabled) {
    await revokeAllSessions(user._id);
    throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
  }
  if (!user.isVerified) {
    await revokeAllSessions(user._id);
    throw new ApiError(401, 'UNAUTHENTICATED', 'Email is not verified');
  }

  const revoked = await RefreshToken.findOneAndUpdate(
    { _id: existing._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true },
  );

  if (!revoked) {
    await revokeAllSessions(user._id);
    throw new ApiError(
      401,
      'REFRESH_TOKEN_REUSED',
      'Refresh token reuse detected. Please sign in again.',
    );
  }

  const refreshToken = generateOpaqueToken();
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  await RefreshToken.create({ user: user._id, tokenHash, expiresAt });
  await RefreshToken.updateOne({ _id: revoked._id }, { $set: { replacedByTokenHash: tokenHash } });

  return {
    user,
    accessToken: signAccessToken(user),
    refreshToken,
  };
}

module.exports = { createSession, rotateSession, revokeSession, revokeAllSessions };
