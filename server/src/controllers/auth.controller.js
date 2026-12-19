const bcrypt = require('bcryptjs');
const User = require('../models/User');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const mailer = require('../utils/mailer');
const { isCollegeEmail } = require('../utils/collegeEmail');
const { generateOtp, generateOpaqueToken, hashToken } = require('../utils/tokens');
const { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } = require('../utils/cookies');
const {
  createSession,
  revokeAllSessions,
  revokeSession,
  rotateSession,
} = require('../utils/session');
const { toPrivateUser } = require('../utils/serializers');
const { recalculateUserTrust } = require('../utils/trust');

const OTP_HASH_ROUNDS = 10;

function otpExpiryDate(from = Date.now()) {
  return new Date(from + env.OTP_TTL_MINUTES * 60 * 1000);
}

async function sendOtp(user, otp) {
  try {
    await mailer.sendOtpEmail({
      to: user.email,
      name: user.name,
      otp,
      expiresInMinutes: env.OTP_TTL_MINUTES,
    });
  } catch (error) {
    if (!env.isTest) {
      console.error('Failed to send OTP email', error);
    }
    throw new ApiError(
      503,
      'EMAIL_SEND_FAILED',
      'Could not send the verification email. Please try resending the code.',
    );
  }
}

async function register(req, res) {
  const { name, email, password, rollNumber, branch, year } = req.body;

  if (!isCollegeEmail(email)) {
    throw new ApiError(400, 'INVALID_EMAIL_DOMAIN', 'Register with a valid college email address');
  }

  const existingByEmail = await User.findOne({ email });
  if (existingByEmail) {
    if (existingByEmail.isDeleted || existingByEmail.isDisabled || existingByEmail.isVerified) {
      throw new ApiError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
    }
  }

  const rollOwner = await User.findOne({ rollNumber });
  if (rollOwner && (!existingByEmail || !rollOwner._id.equals(existingByEmail._id))) {
    throw new ApiError(409, 'ROLL_NUMBER_IN_USE', 'This roll number is already registered');
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const otp = generateOtp();
  const otpHash = await bcrypt.hash(otp, OTP_HASH_ROUNDS);
  const now = new Date();
  let user;

  try {
    if (existingByEmail) {
      existingByEmail.name = name;
      existingByEmail.rollNumber = rollNumber;
      existingByEmail.branch = branch;
      existingByEmail.year = year;
      existingByEmail.passwordHash = passwordHash;
      existingByEmail.otpHash = otpHash;
      existingByEmail.otpExpiresAt = otpExpiryDate(now.getTime());
      existingByEmail.otpAttempts = 0;
      existingByEmail.otpLastSentAt = now;
      user = await existingByEmail.save();
    } else {
      user = await User.create({
        name,
        email,
        rollNumber,
        passwordHash,
        branch,
        year,
        otpHash,
        otpExpiresAt: otpExpiryDate(now.getTime()),
        otpAttempts: 0,
        otpLastSentAt: now,
      });
    }
  } catch (error) {
    if (error?.code === 11000) {
      if (error.keyPattern?.email) {
        throw new ApiError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
      }
      if (error.keyPattern?.rollNumber) {
        throw new ApiError(409, 'ROLL_NUMBER_IN_USE', 'This roll number is already registered');
      }
    }
    throw error;
  }

  await sendOtp(user, otp);

  return res.status(201).json({
    success: true,
    data: {
      message: 'Verification code sent. Check your college email.',
      email: user.email,
      requiresVerification: true,
    },
  });
}

async function verifyOtp(req, res) {
  const { email, otp } = req.body;
  const user = await User.findOne({ email }).select(
    '+otpHash +otpExpiresAt +otpAttempts +otpLastSentAt',
  );

  if (!user || user.isDeleted) {
    throw new ApiError(400, 'INVALID_OTP', 'Verification code is invalid or expired');
  }
  if (user.isVerified) {
    throw new ApiError(409, 'ALREADY_VERIFIED', 'This email is already verified');
  }
  if (user.isDisabled) {
    throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
  }
  if (!user.otpHash || !user.otpExpiresAt) {
    throw new ApiError(400, 'OTP_EXPIRED', 'Verification code has expired. Request a new code.');
  }
  if (user.otpExpiresAt <= new Date()) {
    user.otpHash = null;
    user.otpExpiresAt = null;
    await user.save();
    throw new ApiError(400, 'OTP_EXPIRED', 'Verification code has expired. Request a new code.');
  }
  if ((user.otpAttempts || 0) >= env.OTP_MAX_ATTEMPTS) {
    throw new ApiError(
      429,
      'OTP_ATTEMPTS_EXCEEDED',
      'Too many incorrect attempts. Request a new code.',
    );
  }

  const matches = await bcrypt.compare(otp, user.otpHash);
  if (!matches) {
    user.otpAttempts = (user.otpAttempts || 0) + 1;
    await user.save();
    if (user.otpAttempts >= env.OTP_MAX_ATTEMPTS) {
      throw new ApiError(
        429,
        'OTP_ATTEMPTS_EXCEEDED',
        'Too many incorrect attempts. Request a new code.',
      );
    }
    throw new ApiError(400, 'INVALID_OTP', 'Verification code is incorrect');
  }

  user.isVerified = true;
  user.otpHash = null;
  user.otpExpiresAt = null;
  user.otpAttempts = 0;
  user.otpLastSentAt = null;
  await user.save();

  const updatedUser = (await recalculateUserTrust(user._id)) || user;
  const session = await createSession(updatedUser);
  setAuthCookies(res, session);

  return res.json({
    success: true,
    data: { user: toPrivateUser(updatedUser) },
  });
}

async function resendOtp(req, res) {
  const { email } = req.body;
  const user = await User.findOne({ email }).select('+otpLastSentAt');

  if (!user || user.isDeleted || user.isVerified) {
    return res.json({
      success: true,
      data: { message: 'If an unverified account exists, a new code has been sent.' },
    });
  }
  if (user.isDisabled) {
    throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
  }

  const now = Date.now();
  const cooldownMs = env.OTP_RESEND_COOLDOWN_SECONDS * 1000;
  if (user.otpLastSentAt && now - user.otpLastSentAt.getTime() < cooldownMs) {
    const retryAfterSeconds = Math.ceil((cooldownMs - (now - user.otpLastSentAt.getTime())) / 1000);
    throw new ApiError(429, 'OTP_RESEND_COOLDOWN', 'Please wait before requesting another code', {
      retryAfterSeconds,
    });
  }

  const otp = generateOtp();
  user.otpHash = await bcrypt.hash(otp, OTP_HASH_ROUNDS);
  user.otpExpiresAt = otpExpiryDate(now);
  user.otpAttempts = 0;
  user.otpLastSentAt = new Date(now);
  await user.save();

  await sendOtp(user, otp);

  return res.json({
    success: true,
    data: { message: 'If an unverified account exists, a new code has been sent.' },
  });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user || user.isDeleted) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  if (user.isDisabled) {
    throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
  }
  if (!user.isVerified) {
    throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Verify your college email before signing in');
  }

  const matches = await bcrypt.compare(password, user.passwordHash || '');
  if (!matches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const session = await createSession(user);
  setAuthCookies(res, session);

  return res.json({
    success: true,
    data: { user: toPrivateUser(user) },
  });
}

async function refresh(req, res) {
  try {
    const session = await rotateSession(req.cookies?.[REFRESH_COOKIE]);
    setAuthCookies(res, session);
    return res.json({
      success: true,
      data: { user: toPrivateUser(session.user) },
    });
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
}

async function logout(req, res) {
  await revokeSession(req.cookies?.[REFRESH_COOKIE]);
  clearAuthCookies(res);
  return res.json({ success: true, data: { loggedOut: true } });
}

async function forgotPassword(req, res) {
  const { email } = req.body;
  const user = await User.findOne({ email });

  if (user && !user.isDeleted && !user.isDisabled && user.isVerified) {
    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawToken);
    const now = new Date();

    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = new Date(
      now.getTime() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
    );
    await user.save();

    const resetUrl = `${env.clientUrls[0]}/reset-password?token=${encodeURIComponent(rawToken)}`;

    try {
      await mailer.sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
        expiresInMinutes: env.PASSWORD_RESET_TTL_MINUTES,
      });
    } catch (error) {
      if (!env.isTest) {
        console.error('Failed to send password reset email', error);
      }
    }
  }

  return res.json({
    success: true,
    data: { message: 'If an account exists for that email, a reset link has been sent.' },
  });
}

async function resetPassword(req, res) {
  const { token, password } = req.body;
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
    isDeleted: false,
  });

  if (!user) {
    throw new ApiError(400, 'INVALID_RESET_TOKEN', 'Reset link is invalid or has expired');
  }
  if (user.isDisabled) {
    throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
  }

  const now = new Date();
  user.passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  user.passwordChangedAt = now;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  await revokeAllSessions(user._id);
  clearAuthCookies(res);

  return res.json({
    success: true,
    data: { message: 'Password updated. Please sign in with your new password.' },
  });
}

module.exports = {
  register,
  verifyOtp,
  resendOtp,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
};
