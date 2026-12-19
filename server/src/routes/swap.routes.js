const express = require('express');
const swapController = require('../controllers/swap.controller');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamsSchema } = require('../validators/common');
const {
  createSwapSchema,
  listSwapsQuerySchema,
  reportNoShowSchema,
  scheduleSwapSchema,
} = require('../validators/swap.validator');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.use(requireAuth);

router.post('/', validate({ body: createSwapSchema }), asyncHandler(swapController.createSwap));
router.get('/', validate({ query: listSwapsQuerySchema }), asyncHandler(swapController.listSwaps));
router.get('/:id', validate({ params: idParamsSchema }), asyncHandler(swapController.getSwap));
router.patch(
  '/:id/accept',
  validate({ params: idParamsSchema }),
  asyncHandler(swapController.acceptSwap),
);
router.patch(
  '/:id/reject',
  validate({ params: idParamsSchema }),
  asyncHandler(swapController.rejectSwap),
);
router.patch(
  '/:id/cancel',
  validate({ params: idParamsSchema }),
  asyncHandler(swapController.cancelSwap),
);
router.patch(
  '/:id/schedule',
  validate({ params: idParamsSchema, body: scheduleSwapSchema }),
  asyncHandler(swapController.scheduleSwap),
);
router.patch(
  '/:id/confirm-completion',
  validate({ params: idParamsSchema }),
  asyncHandler(swapController.confirmCompletion),
);
router.patch(
  '/:id/report-no-show',
  validate({ params: idParamsSchema, body: reportNoShowSchema }),
  asyncHandler(swapController.reportNoShow),
);

module.exports = router;
