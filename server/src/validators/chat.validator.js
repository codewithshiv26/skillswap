const { z } = require('zod');
const { REPORT_CATEGORIES } = require('../config/constants');
const { objectIdSchema } = require('./common');

const chatJoinSchema = z.object({ swapId: objectIdSchema }).strict();

const chatSendSchema = z
  .object({
    swapId: objectIdSchema,
    body: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty')
      .max(1000, 'Message must be 1000 characters or fewer'),
    clientTempId: z.string().max(100).optional(),
  })
  .strict();

const chatTypingSchema = z
  .object({
    swapId: objectIdSchema,
    isTyping: z.boolean(),
  })
  .strict();

const chatReadSchema = z.object({ swapId: objectIdSchema }).strict();

const messageHistoryQuerySchema = z
  .object({
    cursor: objectIdSchema.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  })
  .strict();

const blockUserSchema = z.object({ userId: objectIdSchema }).strict();
const userIdParamsSchema = z.object({ userId: objectIdSchema });

const reportSchema = z
  .object({
    reportedUser: objectIdSchema,
    swapId: objectIdSchema.optional(),
    messageId: objectIdSchema.optional(),
    category: z.enum(REPORT_CATEGORIES),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(1000, 'Description must be 1000 characters or fewer'),
  })
  .strict();

module.exports = {
  chatJoinSchema,
  chatSendSchema,
  chatTypingSchema,
  chatReadSchema,
  messageHistoryQuerySchema,
  blockUserSchema,
  userIdParamsSchema,
  reportSchema,
};
