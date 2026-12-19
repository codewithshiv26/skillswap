const express = require('express');
const marketplaceController = require('../controllers/marketplace.controller');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  marketplaceQuerySchema,
  matchesQuerySchema,
} = require('../validators/marketplace.validator');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.use(requireAuth);

router.get(
  '/',
  validate({ query: marketplaceQuerySchema }),
  asyncHandler(marketplaceController.listMarketplace),
);
router.get(
  '/matches',
  validate({ query: matchesQuerySchema }),
  asyncHandler(marketplaceController.listMatches),
);
router.get('/insights', asyncHandler(marketplaceController.getInsights));

module.exports = router;
