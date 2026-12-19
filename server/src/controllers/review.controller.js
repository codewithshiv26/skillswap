const Review = require('../models/Review');
const Swap = require('../models/Swap');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { idString, isParticipant } = require('../utils/swapPolicy');
const { toReviewDto } = require('../utils/serializers');
const { recalculateUserStats } = require('../utils/trust');

const PARTICIPANT_FIELDS = 'name avatarUrl branch year isDeleted';
const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

async function loadPopulatedReview(reviewId) {
  return Review.findById(reviewId)
    .populate('reviewer', PARTICIPANT_FIELDS)
    .populate('reviewee', PARTICIPANT_FIELDS);
}

async function createReview(req, res) {
  const swap = await Swap.findById(req.params.id);
  if (!swap || !isParticipant(swap, req.user._id)) {
    throw new ApiError(404, 'SWAP_NOT_FOUND', 'Swap request not found');
  }
  if (swap.status !== 'completed') {
    throw new ApiError(
      409,
      'SWAP_NOT_COMPLETED',
      'Reviews open after both students confirm the swap is complete',
    );
  }

  const existing = await Review.findOne({ swap: swap._id, reviewer: req.user._id });
  if (existing) {
    throw new ApiError(409, 'REVIEW_EXISTS', 'You have already reviewed this swap');
  }

  const isRequester = idString(swap.requester) === String(req.user._id);
  const revieweeId = isRequester ? idString(swap.recipient) : idString(swap.requester);
  const skillSlug = isRequester ? swap.requestedSkill.slug : swap.offeredSkill.slug;

  let review;
  try {
    review = await Review.create({
      swap: swap._id,
      reviewer: req.user._id,
      reviewee: revieweeId,
      rating: req.body.rating,
      text: req.body.text,
      skillSlug,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'REVIEW_EXISTS', 'You have already reviewed this swap');
    }
    throw error;
  }

  await recalculateUserStats(revieweeId);
  const populated = await loadPopulatedReview(review._id);

  return res.status(201).json({
    success: true,
    data: { review: toReviewDto(populated) },
  });
}

async function updateReview(req, res) {
  const review = await Review.findById(req.params.id);
  if (!review) {
    throw new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found');
  }
  if (String(review.reviewer) !== String(req.user._id)) {
    throw new ApiError(403, 'FORBIDDEN', 'Only the author can edit this review');
  }

  const age = Date.now() - new Date(review.createdAt).getTime();
  if (age > EDIT_WINDOW_MS) {
    throw new ApiError(
      403,
      'REVIEW_EDIT_WINDOW_EXPIRED',
      'Reviews can only be edited within 24 hours of posting',
    );
  }

  if (req.body.rating !== undefined) {
    review.rating = req.body.rating;
  }
  if (req.body.text !== undefined) {
    review.text = req.body.text;
  }
  review.editedAt = new Date();
  await review.save();

  await recalculateUserStats(review.reviewee);
  const populated = await loadPopulatedReview(review._id);

  return res.json({
    success: true,
    data: { review: toReviewDto(populated) },
  });
}

async function listUserReviews(req, res) {
  const user = await User.findById(req.params.id);
  if (!user || user.isDeleted || user.isDisabled || !user.isVerified) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const { page, limit } = req.query;
  const filter = { reviewee: user._id };
  const [total, reviews] = await Promise.all([
    Review.countDocuments(filter),
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('reviewer', PARTICIPANT_FIELDS)
      .populate('reviewee', PARTICIPANT_FIELDS),
  ]);

  return res.json({
    success: true,
    data: { items: reviews.map(toReviewDto) },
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

module.exports = { createReview, updateReview, listUserReviews };
