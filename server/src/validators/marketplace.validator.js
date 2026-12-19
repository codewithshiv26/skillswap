const { z } = require('zod');
const { BRANCHES, SKILL_LEVELS } = require('../config/constants');

const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => value === true || value === 'true');

const marketplaceQuerySchema = z
  .object({
    q: z.string().trim().max(80, 'Search query is too long').optional().default(''),
    skill: z.string().trim().max(60, 'Skill filter is too long').optional().default(''),
    branch: z.enum(BRANCHES).optional(),
    year: z.coerce.number().int().min(1).max(4).optional(),
    level: z.enum(SKILL_LEVELS).optional(),
    verifiedOnly: booleanQuerySchema.optional().default(false),
    sort: z.enum(['trust', 'rating', 'newest']).default('trust'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(24).default(12),
  })
  .strict();

const matchesQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(24).default(12),
  })
  .strict();

module.exports = { marketplaceQuerySchema, matchesQuerySchema };
