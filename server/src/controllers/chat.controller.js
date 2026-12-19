const Block = require('../models/Block');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Swap = require('../models/Swap');
const User = require('../models/User');
const { CHAT_SAFETY_NOTICE } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { isParticipant, otherParticipantId } = require('../utils/swapPolicy');
const { toBlockDto, toMessageDto, toReportDto } = require('../utils/serializers');

const PARTICIPANT_FIELDS = 'name avatarUrl branch year isDeleted';

async function getMessages(req, res) {
  const swap = await Swap.findById(req.params.id);
  if (!swap || !isParticipant(swap, req.user._id)) {
    throw new ApiError(404, 'SWAP_NOT_FOUND', 'Swap request not found');
  }
  if (!swap.acceptedAt) {
    throw new ApiError(
      403,
      'CHAT_NOT_AVAILABLE',
      'Chat is available after a swap request is accepted',
    );
  }

  const { cursor, limit } = req.query;
  const filter = { swap: swap._id };
  if (cursor) {
    filter._id = { $lt: cursor };
  }

  const docs = await Message.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .populate('sender', PARTICIPANT_FIELDS);

  const hasMore = docs.length > limit;
  const page = docs.slice(0, limit);
  const nextCursor = hasMore ? String(page[page.length - 1]._id) : null;
  const messages = [...page].reverse().map((message) => toMessageDto(message));

  return res.json({
    success: true,
    data: {
      messages,
      nextCursor,
      hasMore,
      safetyNotice: CHAT_SAFETY_NOTICE,
    },
  });
}

async function markMessagesRead(req, res) {
  const swap = await Swap.findById(req.params.id);
  if (!swap || !isParticipant(swap, req.user._id)) {
    throw new ApiError(404, 'SWAP_NOT_FOUND', 'Swap request not found');
  }
  if (!swap.acceptedAt) {
    throw new ApiError(
      403,
      'CHAT_NOT_AVAILABLE',
      'Chat is available after a swap request is accepted',
    );
  }

  const result = await Message.updateMany(
    {
      swap: swap._id,
      sender: { $ne: req.user._id },
      readBy: { $ne: req.user._id },
    },
    { $addToSet: { readBy: req.user._id } },
  );

  return res.json({
    success: true,
    data: { modifiedCount: result.modifiedCount },
  });
}

async function getUnread(req, res) {
  const swaps = await Swap.find({
    $or: [{ requester: req.user._id }, { recipient: req.user._id }],
    acceptedAt: { $ne: null },
  }).select('_id');
  const swapIds = swaps.map((swap) => swap._id);

  const rows =
    swapIds.length === 0
      ? []
      : await Message.aggregate([
          {
            $match: {
              swap: { $in: swapIds },
              sender: { $ne: req.user._id },
              readBy: { $ne: req.user._id },
            },
          },
          { $group: { _id: '$swap', unread: { $sum: 1 } } },
        ]);

  const bySwap = rows.map((row) => ({ swapId: String(row._id), unread: row.unread }));
  const total = bySwap.reduce((sum, row) => sum + row.unread, 0);

  return res.json({
    success: true,
    data: { total, bySwap },
  });
}

async function getBlocks(req, res) {
  const blocks = await Block.find({ blocker: req.user._id })
    .populate('blocked', PARTICIPANT_FIELDS)
    .sort({ createdAt: -1 });

  return res.json({
    success: true,
    data: { items: blocks.map(toBlockDto) },
  });
}

async function blockUser(req, res) {
  const { userId } = req.body;
  if (userId.toLowerCase() === String(req.user._id)) {
    throw new ApiError(400, 'SELF_BLOCK_NOT_ALLOWED', 'You cannot block yourself');
  }

  const target = await User.findById(userId);
  if (!target || target.isDeleted) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const block = await Block.findOneAndUpdate(
    { blocker: req.user._id, blocked: userId },
    { $setOnInsert: { blocker: req.user._id, blocked: userId } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).populate('blocked', PARTICIPANT_FIELDS);

  return res.json({
    success: true,
    data: { block: toBlockDto(block) },
  });
}

async function unblockUser(req, res) {
  const result = await Block.deleteOne({
    blocker: req.user._id,
    blocked: req.params.userId,
  });

  return res.json({
    success: true,
    data: { removed: result.deletedCount > 0 },
  });
}

async function createReport(req, res) {
  const { reportedUser, swapId, messageId, category, description } = req.body;
  const reportedId = reportedUser.toLowerCase();

  if (reportedId === String(req.user._id)) {
    throw new ApiError(400, 'SELF_REPORT_NOT_ALLOWED', 'You cannot report yourself');
  }

  const target = await User.findById(reportedId);
  if (!target || target.isDeleted) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'Reported user not found');
  }

  let swap = null;
  if (swapId) {
    swap = await Swap.findById(swapId);
    if (!swap || !isParticipant(swap, req.user._id)) {
      throw new ApiError(404, 'SWAP_NOT_FOUND', 'Swap request not found');
    }
    if (otherParticipantId(swap, req.user._id) !== reportedId) {
      throw new ApiError(400, 'INVALID_REPORT', 'Reported user is not part of that swap');
    }
  }

  let message = null;
  if (messageId) {
    message = await Message.findById(messageId);
    if (!message) {
      throw new ApiError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
    }
    if (!swap) {
      swap = await Swap.findById(message.swap);
      if (!swap || !isParticipant(swap, req.user._id)) {
        throw new ApiError(404, 'SWAP_NOT_FOUND', 'Swap request not found');
      }
      if (otherParticipantId(swap, req.user._id) !== reportedId) {
        throw new ApiError(400, 'INVALID_REPORT', 'Reported user is not part of that swap');
      }
    } else if (String(message.swap) !== String(swap._id)) {
      throw new ApiError(400, 'INVALID_REPORT', 'Message does not belong to that swap');
    }
  }

  const report = await Report.create({
    reporter: req.user._id,
    reportedUser: reportedId,
    swap: swap?._id || null,
    message: message?._id || null,
    category,
    description,
  });

  return res.status(201).json({
    success: true,
    data: { report: toReportDto(report) },
  });
}

module.exports = {
  getMessages,
  markMessagesRead,
  getUnread,
  getBlocks,
  blockUser,
  unblockUser,
  createReport,
};
