const express = require('express');
const reviewController = require('../controllers/review.controller');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamsSchema } = require('../validators/common');
const {
  createReviewSchema,
  reviewsQuerySchema,
  updateReviewSchema,
} = require('../validators/review.validator');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.post(
  '/swaps/:id/reviews',
  requireAuth,
  validate({ params: idParamsSchema, body: createReviewSchema }),
  asyncHandler(reviewController.createReview),
);
router.patch(
  '/reviews/:id',
  requireAuth,
  validate({ params: idParamsSchema, body: updateReviewSchema }),
  asyncHandler(reviewController.updateReview),
);
router.get(
  '/users/:id/reviews',
  requireAuth,
  validate({ params: idParamsSchema, query: reviewsQuerySchema }),
  asyncHandler(reviewController.listUserReviews),
);

module.exports = router;
