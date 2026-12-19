const express = require('express');
const authController = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const { loginLimiter, otpLimiter } = require('../middleware/rateLimit');
const {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} = require('../validators/auth.validator');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.post(
  '/register',
  otpLimiter,
  validate({ body: registerSchema }),
  asyncHandler(authController.register),
);
router.post(
  '/verify-otp',
  otpLimiter,
  validate({ body: verifyOtpSchema }),
  asyncHandler(authController.verifyOtp),
);
router.post(
  '/resend-otp',
  otpLimiter,
  validate({ body: resendOtpSchema }),
  asyncHandler(authController.resendOtp),
);
router.post(
  '/login',
  loginLimiter,
  validate({ body: loginSchema }),
  asyncHandler(authController.login),
);
router.post('/refresh', asyncHandler(authController.refresh));
router.post('/logout', asyncHandler(authController.logout));
router.post(
  '/forgot-password',
  otpLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(authController.forgotPassword),
);
router.post(
  '/reset-password',
  otpLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(authController.resetPassword),
);

module.exports = router;
