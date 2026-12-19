const express = require('express');
const adminController = require('../controllers/admin.controller');
const requireAuth = require('../middleware/auth');
const requireAdmin = require('../middleware/requireAdmin');
const validate = require('../middleware/validate');
const { idParamsSchema } = require('../validators/common');
const {
  adminReportsQuerySchema,
  adminUsersQuerySchema,
  disableUserSchema,
  pendingSkillsQuerySchema,
  updateReportSchema,
} = require('../validators/admin.validator');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get(
  '/reports',
  validate({ query: adminReportsQuerySchema }),
  asyncHandler(adminController.listReports),
);
router.patch(
  '/reports/:id',
  validate({ params: idParamsSchema, body: updateReportSchema }),
  asyncHandler(adminController.updateReport),
);

router.get(
  '/skills/pending',
  validate({ query: pendingSkillsQuerySchema }),
  asyncHandler(adminController.listPendingSkills),
);
router.patch(
  '/skills/:id/approve',
  validate({ params: idParamsSchema }),
  asyncHandler(adminController.approveSkill),
);
router.patch(
  '/skills/:id/reject',
  validate({ params: idParamsSchema }),
  asyncHandler(adminController.rejectSkill),
);

router.get(
  '/users',
  validate({ query: adminUsersQuerySchema }),
  asyncHandler(adminController.listUsers),
);
router.patch(
  '/users/:id/disable',
  validate({ params: idParamsSchema, body: disableUserSchema }),
  asyncHandler(adminController.disableUser),
);
router.patch(
  '/users/:id/enable',
  validate({ params: idParamsSchema }),
  asyncHandler(adminController.enableUser),
);

module.exports = router;
