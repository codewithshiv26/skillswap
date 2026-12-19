const Swap = require('../models/Swap');
const Message = require('../models/Message');
const Block = require('../models/Block');
const { CHAT_ENABLED_STATUSES, CHAT_SAFETY_NOTICE } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { idOf, toMessageDto } = require('../utils/serializers');
const { maskProfanity } = require('../utils/profanity');
const { isParticipant, otherParticipantId } = require('../utils/swapPolicy');
const {
  chatJoinSchema,
  chatReadSchema,
  chatSendSchema,
  chatTypingSchema,
} = require('../validators/chat.validator');
const { isOnline } = require('./presence');

const PARTICIPANT_FIELDS = 'name avatarUrl branch year isDeleted';

function socketError(error) {
  if (error instanceof ApiError) {
    return { code: error.code, message: error.message };
  }
  if (error?.name === 'ZodError') {
    return {
      code: 'VALIDATION_ERROR',
      message: error.issues?.[0]?.message || 'Invalid request payload',
    };
  }
  return { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' };
}

function ackReply(ack) {
  return typeof ack === 'function' ? ack : () => {};
}

async function loadChatContext(swapId, user) {
  const swap = await Swap.findById(swapId)
    .populate('requester', PARTICIPANT_FIELDS)
    .populate('recipient', PARTICIPANT_FIELDS);

  if (!swap || !isParticipant(swap, user._id)) {
    throw new ApiError(404, 'SWAP_NOT_FOUND', 'Swap request not found');
  }
  if (!CHAT_ENABLED_STATUSES.includes(swap.status)) {
    throw new ApiError(
      403,
      'CHAT_NOT_AVAILABLE',
      'Chat is available after a swap request is accepted',
    );
  }

  const otherId = otherParticipantId(swap, user._id);
  const blocked = await Block.exists({
    $or: [
      { blocker: user._id, blocked: otherId },
      { blocker: otherId, blocked: user._id },
    ],
  });
  if (blocked) {
    throw new ApiError(
      403,
      'USER_BLOCKED',
      'Chat is unavailable because one participant has blocked the other',
    );
  }

  return { swap, otherId, room: `swap:${swap._id}` };
}

function registerChatHandlers(io, socket) {
  const userId = String(socket.user._id);

  socket.on('chat:join', async (payload, ack) => {
    const reply = ackReply(ack);
    try {
      const parsed = chatJoinSchema.parse(payload);
      const { swap, room } = await loadChatContext(parsed.swapId, socket.user);
      await socket.join(room);
      socket.to(room).emit('presence:update', { userId, online: true });

      const requesterId = idOf(swap.requester);
      const recipientId = idOf(swap.recipient);
      reply({
        ok: true,
        swapId: String(swap._id),
        online: {
          [requesterId]: isOnline(requesterId),
          [recipientId]: isOnline(recipientId),
        },
        safetyNotice: CHAT_SAFETY_NOTICE,
      });
    } catch (error) {
      reply({ ok: false, error: socketError(error) });
    }
  });

  socket.on('chat:leave', async (payload, ack) => {
    const reply = ackReply(ack);
    try {
      const parsed = chatJoinSchema.parse(payload);
      await socket.leave(`swap:${parsed.swapId}`);
      reply({ ok: true });
    } catch (error) {
      reply({ ok: false, error: socketError(error) });
    }
  });

  socket.on('chat:send', async (payload, ack) => {
    const reply = ackReply(ack);
    try {
      const parsed = chatSendSchema.parse(payload);
      const { swap, room } = await loadChatContext(parsed.swapId, socket.user);

      const message = await Message.create({
        swap: swap._id,
        sender: socket.user._id,
        body: maskProfanity(parsed.body),
        readBy: [socket.user._id],
      });
      const dto = toMessageDto(message, socket.user);

      io.to(room).emit('chat:message', { message: dto });
      reply({ ok: true, message: dto, clientTempId: parsed.clientTempId || null });
    } catch (error) {
      reply({ ok: false, error: socketError(error) });
    }
  });

  socket.on('chat:typing', async (payload) => {
    try {
      const parsed = chatTypingSchema.parse(payload);
      const { swap, room } = await loadChatContext(parsed.swapId, socket.user);
      socket.to(room).emit('chat:typing', {
        swapId: String(swap._id),
        userId,
        isTyping: parsed.isTyping,
      });
    } catch {
      // Invalid or unauthorized typing events are ignored.
    }
  });

  socket.on('chat:read', async (payload, ack) => {
    const reply = ackReply(ack);
    try {
      const parsed = chatReadSchema.parse(payload);
      const { swap, room } = await loadChatContext(parsed.swapId, socket.user);

      const result = await Message.updateMany(
        {
          swap: swap._id,
          sender: { $ne: socket.user._id },
          readBy: { $ne: socket.user._id },
        },
        { $addToSet: { readBy: socket.user._id } },
      );

      io.to(room).emit('chat:read', {
        swapId: String(swap._id),
        userId,
        readAt: new Date().toISOString(),
      });
      reply({ ok: true, modifiedCount: result.modifiedCount });
    } catch (error) {
      reply({ ok: false, error: socketError(error) });
    }
  });
}

module.exports = { registerChatHandlers };
