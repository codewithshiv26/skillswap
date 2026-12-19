const express = require('express');
const userController = require('../controllers/user.controller');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamsSchema } = require('../validators/common');
const {
  deleteAccountSchema,
  updateNeededSkillsSchema,
  updateOfferedSkillsSchema,
  updateProfileSchema,
} = require('../validators/user.validator');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.use(requireAuth);

router.get('/me', asyncHandler(userController.getMe));
router.patch('/me', validate({ body: updateProfileSchema }), asyncHandler(userController.updateMe));
router.put(
  '/me/skills/offered',
  validate({ body: updateOfferedSkillsSchema }),
  asyncHandler(userController.replaceOfferedSkills),
);
router.put(
  '/me/skills/needed',
  validate({ body: updateNeededSkillsSchema }),
  asyncHandler(userController.replaceNeededSkills),
);
router.delete(
  '/me',
  validate({ body: deleteAccountSchema }),
  asyncHandler(userController.deleteMe),
);
router.get(
  '/:id',
  validate({ params: idParamsSchema }),
  asyncHandler(userController.getPublicUser),
);

module.exports = router;
