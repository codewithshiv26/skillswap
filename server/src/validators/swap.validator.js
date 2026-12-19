const { z } = require('zod');
const { SWAP_STATUSES } = require('../config/constants');
const { objectIdSchema } = require('./common');

const skillInputSchema = z
  .string()
  .trim()
  .min(1, 'Skill is required')
  .max(60, 'Skill name is too long');

const createSwapSchema = z
  .object({
    recipientId: objectIdSchema,
    requestedSkill: skillInputSchema,
    offeredSkill: skillInputSchema,
    message: z
      .string()
      .trim()
      .min(10, 'Message must be at least 10 characters')
      .max(500, 'Message must be 500 characters or fewer'),
    expectedSessions: z.coerce.number().int().min(1).max(20),
    sessionDurationMinutes: z.coerce.number().int().min(15).max(240),
  })
  .strict();

const listSwapsQuerySchema = z
  .object({
    role: z.enum(['all', 'sent', 'received']).default('all'),
    status: z.enum(SWAP_STATUSES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const scheduleSwapSchema = z
  .object({
    scheduledAt: z.coerce
      .date()
      .refine((date) => date.getTime() > Date.now(), 'Schedule must be in the future')
      .refine(
        (date) => date.getTime() <= Date.now() + 90 * 24 * 60 * 60 * 1000,
        'Schedule must be within 90 days',
      ),
  })
  .strict();

const reportNoShowSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(500, 'Reason must be 500 characters or fewer')
      .optional()
      .default(''),
  })
  .strict();

module.exports = {
  createSwapSchema,
  listSwapsQuerySchema,
  scheduleSwapSchema,
  reportNoShowSchema,
};
