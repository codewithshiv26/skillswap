const { z } = require('zod');

const listSkillsQuerySchema = z
  .object({
    q: z.string().trim().max(60, 'Search is too long').optional().default(''),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createSkillSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Skill name is required')
      .max(60, 'Skill name must be 60 characters or fewer'),
  })
  .strict();

module.exports = { listSkillsQuerySchema, createSkillSchema };
