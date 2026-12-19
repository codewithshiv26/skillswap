const Block = require('../models/Block');
const Review = require('../models/Review');
const Swap = require('../models/Swap');
const User = require('../models/User');
const env = require('../config/env');
const { SWAP_ACTIVE_STATUSES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { normalizeSkillSlug } = require('../utils/skillSlug');
const { idString, isParticipant, otherParticipantId } = require('../utils/swapPolicy');
const { toReviewDto, toSwapDto } = require('../utils/serializers');
const { recalculateUserStats } = require('../utils/trust');

const PARTICIPANT_FIELDS = 'name avatarUrl branch year isDeleted';
const DAY_MS = 24 * 60 * 60 * 1000;

async function loadPopulatedSwap(swapId) {
  return Swap.findById(swapId)
    .populate('requester', PARTICIPANT_FIELDS)
    .populate('recipient', PARTICIPANT_FIELDS);
}

async function respondWithSwap(res, swapId, viewerId, status = 200) {
  const populated = await loadPopulatedSwap(swapId);
  return res.status(status).json({
    success: true,
    data: { swap: toSwapDto(populated, viewerId) },
  });
}

async function findSwapForParticipant(req) {
  const swap = await Swap.findById(req.params.id);
  if (!swap || !isParticipant(swap, req.user._id)) {
    throw new ApiError(404, 'SWAP_NOT_FOUND', 'Swap request not found');
  }
  return swap;
}

async function createSwap(req, res) {
  const { recipientId, requestedSkill, offeredSkill, message } = req.body;
  const viewerId = String(req.user._id);

  if (recipientId.toLowerCase() === viewerId) {
    throw new ApiError(
      400,
      'SELF_REQUEST_NOT_ALLOWED',
      'You cannot send a swap request to yourself',
    );
  }

  const recipient = await User.findById(recipientId);
  if (!recipient || recipient.isDeleted || recipient.isDisabled || !recipient.isVerified) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'Recipient not found');
  }

  const blocked = await Block.exists({
    $or: [
      { blocker: req.user._id, blocked: recipient._id },
      { blocker: recipient._id, blocked: req.user._id },
    ],
  });
  if (blocked) {
    throw new ApiError(403, 'USER_BLOCKED', 'You cannot send a swap request to this student');
  }

  const requestedSlug = normalizeSkillSlug(requestedSkill);
  const offeredSlug = normalizeSkillSlug(offeredSkill);
  if (!requestedSlug || !offeredSlug) {
    throw new ApiError(400, 'INVALID_SKILL', 'Enter valid skills for the swap');
  }

  const requestedEntry = (recipient.skillsOffered || []).find(
    (entry) => entry.slug === requestedSlug,
  );
  if (!requestedEntry) {
    throw new ApiError(400, 'SKILL_NOT_OFFERED', 'This student does not offer that skill');
  }

  const offeredEntry = (req.user.skillsOffered || []).find((entry) => entry.slug === offeredSlug);
  if (!offeredEntry) {
    throw new ApiError(400, 'SKILL_NOT_OFFERED', 'Add that skill to your offered skills first');
  }

  const pendingCount = await Swap.countDocuments({
    requester: req.user._id,
    status: 'pending',
  });
  if (pendingCount >= 5) {
    throw new ApiError(
      409,
      'PENDING_LIMIT_REACHED',
      'You can have at most 5 pending swap requests at a time',
    );
  }

  const duplicate = await Swap.exists({
    requester: req.user._id,
    recipient: recipient._id,
    'requestedSkill.slug': requestedSlug,
    status: { $in: SWAP_ACTIVE_STATUSES },
  });
  if (duplicate) {
    throw new ApiError(
      409,
      'DUPLICATE_SWAP',
      'You already have an active request for this skill with this student',
    );
  }

  if (env.REJECTION_COOLDOWN_DAYS > 0) {
    const cooldownMs = env.REJECTION_COOLDOWN_DAYS * DAY_MS;
    const rejected = await Swap.findOne({
      $or: [
        { requester: req.user._id, recipient: recipient._id },
        { requester: recipient._id, recipient: req.user._id },
      ],
      closureReason: 'rejected',
      rejectedAt: { $gte: new Date(Date.now() - cooldownMs) },
    }).sort({ rejectedAt: -1 });

    if (rejected) {
      const retryAfterAt = new Date(rejected.rejectedAt.getTime() + cooldownMs);
      throw new ApiError(
        429,
        'REJECTION_COOLDOWN',
        'Please wait before sending another request to this student',
        { retryAfterAt: retryAfterAt.toISOString() },
      );
    }
  }

  const swap = await Swap.create({
    requester: req.user._id,
    recipient: recipient._id,
    requestedSkill: {
      skill: requestedEntry.skill,
      slug: requestedEntry.slug,
      name: requestedEntry.name,
    },
    offeredSkill: {
      skill: offeredEntry.skill,
      slug: offeredEntry.slug,
      name: offeredEntry.name,
    },
    message,
    expectedSessions: req.body.expectedSessions,
    sessionDurationMinutes: req.body.sessionDurationMinutes,
  });

  return respondWithSwap(res, swap._id, req.user._id, 201);
}

async function listSwaps(req, res) {
  const { role, status, page, limit } = req.query;

  const participantFilter =
    role === 'sent'
      ? { requester: req.user._id }
      : role === 'received'
        ? { recipient: req.user._id }
        : { $or: [{ requester: req.user._id }, { recipient: req.user._id }] };

  const filter = status ? { $and: [participantFilter, { status }] } : participantFilter;

  const [total, swaps] = await Promise.all([
    Swap.countDocuments(filter),
    Swap.find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('requester', PARTICIPANT_FIELDS)
      .populate('recipient', PARTICIPANT_FIELDS),
  ]);

  return res.json({
    success: true,
    data: { items: swaps.map((swap) => toSwapDto(swap, req.user._id)) },
    meta: {
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    },
  });
}

async function getSwap(req, res) {
  const swap = await loadPopulatedSwap(req.params.id);
  if (!swap || !isParticipant(swap, req.user._id)) {
    throw new ApiError(404, 'SWAP_NOT_FOUND', 'Swap request not found');
  }

  const reviews = await Review.find({ swap: swap._id })
    .populate('reviewer', PARTICIPANT_FIELDS)
    .populate('reviewee', PARTICIPANT_FIELDS);

  return res.json({
    success: true,
    data: {
      swap: toSwapDto(swap, req.user._id),
      reviews: reviews.map(toReviewDto),
    },
  });
}

async function acceptSwap(req, res) {
  const swap = await findSwapForParticipant(req);

  if (idString(swap.recipient) !== String(req.user._id)) {
    throw new ApiError(403, 'FORBIDDEN', 'Only the recipient can accept this request');
  }
  if (swap.status !== 'pending') {
    throw new ApiError(409, 'INVALID_SWAP_STATE', 'Only pending requests can be accepted');
  }

  const requesterId = idString(swap.requester);
  const blocked = await Block.exists({
    $or: [
      { blocker: req.user._id, blocked: requesterId },
      { blocker: requesterId, blocked: req.user._id },
    ],
  });
  if (blocked) {
    throw new ApiError(403, 'USER_BLOCKED', 'You cannot accept a request from a blocked student');
  }

  swap.status = 'accepted';
  swap.acceptedAt = new Date();
  await swap.save();

  return respondWithSwap(res, swap._id, req.user._id);
}

async function rejectSwap(req, res) {
  const swap = await findSwapForParticipant(req);

  if (idString(swap.recipient) !== String(req.user._id)) {
    throw new ApiError(403, 'FORBIDDEN', 'Only the recipient can decline this request');
  }
  if (swap.status !== 'pending') {
    throw new ApiError(409, 'INVALID_SWAP_STATE', 'Only pending requests can be declined');
  }

  const now = new Date();
  swap.status = 'cancelled';
  swap.closureReason = 'rejected';
  swap.rejectedAt = now;
  swap.cancelledAt = now;
  swap.cancelledBy = req.user._id;
  await swap.save();

  return respondWithSwap(res, swap._id, req.user._id);
}

async function cancelSwap(req, res) {
  const swap = await findSwapForParticipant(req);

  if (!SWAP_ACTIVE_STATUSES.includes(swap.status)) {
    throw new ApiError(409, 'INVALID_SWAP_STATE', 'This swap can no longer be cancelled');
  }
  if ((swap.completion?.confirmations || []).length > 0) {
    throw new ApiError(
      409,
      'COMPLETION_IN_PROGRESS',
      'This swap cannot be cancelled after a completion confirmation',
    );
  }

  const isRequester = idString(swap.requester) === String(req.user._id);
  swap.status = 'cancelled';
  swap.closureReason = isRequester ? 'cancelled_by_requester' : 'cancelled_by_recipient';
  swap.cancelledAt = new Date();
  swap.cancelledBy = req.user._id;
  await swap.save();

  return respondWithSwap(res, swap._id, req.user._id);
}

async function scheduleSwap(req, res) {
  const swap = await findSwapForParticipant(req);

  if (!['accepted', 'scheduled'].includes(swap.status)) {
    throw new ApiError(409, 'INVALID_SWAP_STATE', 'Accept the request before scheduling it');
  }
  if ((swap.completion?.confirmations || []).length > 0) {
    throw new ApiError(
      409,
      'COMPLETION_IN_PROGRESS',
      'The schedule cannot be changed after a completion confirmation',
    );
  }

  swap.scheduledAt = req.body.scheduledAt;
  swap.status = 'scheduled';
  await swap.save();

  return respondWithSwap(res, swap._id, req.user._id);
}

async function confirmCompletion(req, res) {
  const swap = await findSwapForParticipant(req);

  if (swap.status !== 'scheduled') {
    throw new ApiError(409, 'INVALID_SWAP_STATE', 'Only scheduled swaps can be completed');
  }

  const confirmations = swap.completion?.confirmations || [];
  const alreadyConfirmed = confirmations.some((id) => String(id) === String(req.user._id));
  if (alreadyConfirmed) {
    throw new ApiError(409, 'ALREADY_CONFIRMED', 'You have already confirmed this swap');
  }

  const now = new Date();
  if (!swap.completion) {
    swap.completion = {};
  }

  if (confirmations.length === 0) {
    swap.completion.confirmations = [req.user._id];
    swap.completion.firstConfirmedAt = now;
    swap.completion.autoResolveAt = new Date(now.getTime() + env.SWAP_AUTO_RESOLVE_DAYS * DAY_MS);
    await swap.save();
  } else {
    swap.completion.confirmations.push(req.user._id);
    swap.completion.secondConfirmedAt = now;
    swap.completion.autoResolveAt = null;
    swap.status = 'completed';
    swap.completedAt = now;
    await swap.save();
    await Promise.all([recalculateUserStats(swap.requester), recalculateUserStats(swap.recipient)]);
  }

  return respondWithSwap(res, swap._id, req.user._id);
}

async function reportNoShow(req, res) {
  const swap = await findSwapForParticipant(req);

  if (swap.status !== 'scheduled') {
    throw new ApiError(
      409,
      'INVALID_SWAP_STATE',
      'No-show can only be reported for a scheduled swap',
    );
  }
  if ((swap.completion?.confirmations || []).length > 0) {
    throw new ApiError(
      409,
      'COMPLETION_IN_PROGRESS',
      'No-show cannot be reported after a completion confirmation',
    );
  }
  if (!swap.scheduledAt || swap.scheduledAt.getTime() > Date.now()) {
    throw new ApiError(
      409,
      'SWAP_NOT_STARTED',
      'You can report a no-show after the scheduled start time',
    );
  }

  const reportedUser = otherParticipantId(swap, req.user._id);
  swap.status = 'no-show';
  swap.noShow = {
    reportedBy: req.user._id,
    reportedUser,
    reason: req.body.reason || '',
  };
  swap.noShowReportedAt = new Date();
  if (swap.completion) {
    swap.completion.autoResolveAt = null;
  }
  await swap.save();

  await Promise.all([recalculateUserStats(swap.requester), recalculateUserStats(swap.recipient)]);

  return respondWithSwap(res, swap._id, req.user._id);
}

module.exports = {
  createSwap,
  listSwaps,
  getSwap,
  acceptSwap,
  rejectSwap,
  cancelSwap,
  scheduleSwap,
  confirmCompletion,
  reportNoShow,
};
