const { z } = require('zod');
const { BRANCHES, SKILL_LEVELS } = require('../config/constants');
const { httpUrlSchema, objectIdSchema, rollNumberSchema } = require('./common');

const proofLinkSchema = z
  .object({
    label: z.string().trim().max(60, 'Proof label is too long').optional().default(''),
    url: httpUrlSchema,
  })
  .strict();

const offeredSkillInputSchema = z
  .object({
    skillId: objectIdSchema.optional(),
    name: z
      .string()
      .trim()
      .min(1, 'Skill name is required')
      .max(60, 'Skill name is too long')
      .optional(),
    level: z.enum(SKILL_LEVELS),
    proofLinks: z
      .array(proofLinkSchema)
      .max(5, 'Add up to 5 proof links per skill')
      .optional()
      .default([]),
  })
  .strict()
  .refine((data) => Boolean(data.skillId || data.name), {
    message: 'Provide a skillId or skill name',
    path: ['name'],
  });

const neededSkillInputSchema = z
  .object({
    skillId: objectIdSchema.optional(),
    name: z
      .string()
      .trim()
      .min(1, 'Skill name is required')
      .max(60, 'Skill name is too long')
      .optional(),
  })
  .strict()
  .refine((data) => Boolean(data.skillId || data.name), {
    message: 'Provide a skillId or skill name',
    path: ['name'],
  });

const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(60, 'Name is too long')
      .optional(),
    branch: z.enum(BRANCHES).optional(),
    year: z.coerce.number().int().min(1).max(4).optional(),
    bio: z.string().trim().max(500, 'Bio must be 500 characters or fewer').optional(),
    avatarUrl: z.union([httpUrlSchema, z.null()]).optional(),
    rollNumber: rollNumberSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field is required',
  });

const updateOfferedSkillsSchema = z
  .object({
    skills: z.array(offeredSkillInputSchema).max(10, 'You can offer at most 10 skills'),
  })
  .strict();

const updateNeededSkillsSchema = z
  .object({
    skills: z.array(neededSkillInputSchema).max(10, 'You can list at most 10 skills you need'),
  })
  .strict();

const deleteAccountSchema = z
  .object({
    password: z.string().min(1, 'Password is required').max(72, 'Password is too long'),
    confirm: z
      .string()
      .refine((value) => value === 'DELETE', 'Type DELETE to confirm account deletion'),
  })
  .strict();

module.exports = {
  updateProfileSchema,
  updateOfferedSkillsSchema,
  updateNeededSkillsSchema,
  deleteAccountSchema,
};
