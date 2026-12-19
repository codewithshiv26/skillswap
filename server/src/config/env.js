const path = require('node:path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const booleanFromString = z
  .string()
  .optional()
  .default('false')
  .transform((value) => value.toLowerCase() === 'true');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    CLIENT_URLS: z.string().default('http://localhost:5173'),
    COLLEGE_EMAIL_DOMAINS: z.string().default('abes.ac.in'),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    ACCESS_TOKEN_TTL: z.string().default('15m'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(12).default(12),
    OTP_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(0).default(60),
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(1).max(120).default(15),
    REJECTION_COOLDOWN_DAYS: z.coerce.number().int().min(0).max(90).default(7),
    SWAP_AUTO_RESOLVE_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    SMTP_HOST: z.string().optional().default(''),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: booleanFromString,
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASS: z.string().optional().default(''),
    EMAIL_FROM: z.string().default('SkillSwap <no-reply@abes.ac.in>'),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(60),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
    OTP_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
    API_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== 'production') {
      return;
    }

    if (data.JWT_ACCESS_SECRET.startsWith('replace-with')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET must be replaced in production',
      });
    }

    if (data.MONGODB_URI.includes('USER:PASSWORD')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI must be replaced in production',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${details}`);
}

const data = parsed.data;

const clientUrls = data.CLIENT_URLS.split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (clientUrls.length === 0) {
  throw new Error(
    'Invalid environment configuration:\nCLIENT_URLS: at least one origin is required',
  );
}

const env = Object.freeze({
  ...data,
  clientUrls,
  collegeEmailDomains: data.COLLEGE_EMAIL_DOMAINS.split(',')
    .map((domain) => domain.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean),
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
});

module.exports = env;
