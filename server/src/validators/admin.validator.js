const { z } = require('zod');
const { REPORT_STATUSES } = require('../config/constants');

const adminReportsQuerySchema = z
  .object({
    status: z.enum(REPORT_STATUSES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const updateReportSchema = z
  .object({
    status: z.enum(REPORT_STATUSES),
    adminNote: z.string().trim().max(1000, 'Admin note is too long').optional(),
  })
  .strict();

const pendingSkillsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const adminUsersQuerySchema = z
  .object({
    q: z.string().trim().max(80, 'Search query is too long').optional().default(''),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const disableUserSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(3, 'Provide a reason of at least 3 characters')
      .max(300, 'Reason must be 300 characters or fewer'),
  })
  .strict();

module.exports = {
  adminReportsQuerySchema,
  updateReportSchema,
  pendingSkillsQuerySchema,
  adminUsersQuerySchema,
  disableUserSchema,
};
