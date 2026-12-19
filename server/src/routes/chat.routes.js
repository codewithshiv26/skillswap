const express = require('express');
const chatController = require('../controllers/chat.controller');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamsSchema } = require('../validators/common');
const {
  blockUserSchema,
  messageHistoryQuerySchema,
  reportSchema,
  userIdParamsSchema,
} = require('../validators/chat.validator');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.get(
  '/swaps/:id/messages',
  requireAuth,
  validate({ params: idParamsSchema, query: messageHistoryQuerySchema }),
  asyncHandler(chatController.getMessages),
);
router.post(
  '/swaps/:id/messages/read',
  requireAuth,
  validate({ params: idParamsSchema }),
  asyncHandler(chatController.markMessagesRead),
);
router.get('/chat/unread', requireAuth, asyncHandler(chatController.getUnread));

router.get('/blocks', requireAuth, asyncHandler(chatController.getBlocks));
router.post(
  '/blocks',
  requireAuth,
  validate({ body: blockUserSchema }),
  asyncHandler(chatController.blockUser),
);
router.delete(
  '/blocks/:userId',
  requireAuth,
  validate({ params: userIdParamsSchema }),
  asyncHandler(chatController.unblockUser),
);

router.post(
  '/reports',
  requireAuth,
  validate({ body: reportSchema }),
  asyncHandler(chatController.createReport),
);

module.exports = router;
