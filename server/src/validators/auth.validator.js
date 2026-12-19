const { z } = require('zod');
const { BRANCHES } = require('../config/constants');
const { emailSchema, passwordSchema, rollNumberSchema } = require('./common');

const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(60, 'Name is too long'),
    email: emailSchema,
    password: passwordSchema,
    rollNumber: rollNumberSchema,
    branch: z.enum(BRANCHES),
    year: z.coerce.number().int().min(1).max(4),
  })
  .strict();

const verifyOtpSchema = z
  .object({
    email: emailSchema,
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
  })
  .strict();

const resendOtpSchema = z.object({ email: emailSchema }).strict();

const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required').max(72, 'Password is too long'),
  })
  .strict();

const forgotPasswordSchema = z.object({ email: emailSchema }).strict();

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(32, 'Reset token is invalid').max(256, 'Reset token is invalid'),
    password: passwordSchema,
  })
  .strict();

module.exports = {
  registerSchema,
  verifyOtpSchema,
  resendOtpSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};
