const { z } = require('zod');

const createReviewSchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5),
    text: z
      .string()
      .trim()
      .min(5, 'Review must be at least 5 characters')
      .max(1000, 'Review must be 1000 characters or fewer'),
  })
  .strict();

const updateReviewSchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5).optional(),
    text: z
      .string()
      .trim()
      .min(5, 'Review must be at least 5 characters')
      .max(1000, 'Review must be 1000 characters or fewer')
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide a rating or review text',
  });

const reviewsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

module.exports = { createReviewSchema, updateReviewSchema, reviewsQuerySchema };
