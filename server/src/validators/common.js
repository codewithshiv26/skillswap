const { z } = require('zod');

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');
const idParamsSchema = z.object({ id: objectIdSchema });

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254, 'Email is too long');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[0-9]/, 'Password must include a number')
  .regex(/[^A-Za-z0-9]/, 'Password must include a special character');

const rollNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9/-]{4,20}$/, 'Roll number must be 4-20 letters, numbers, / or -');

const httpUrlSchema = z
  .string()
  .trim()
  .max(500, 'URL is too long')
  .url('Enter a valid URL')
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must use http or https');

module.exports = {
  objectIdSchema,
  idParamsSchema,
  emailSchema,
  passwordSchema,
  rollNumberSchema,
  httpUrlSchema,
};
