const express = require('express');
const skillController = require('../controllers/skill.controller');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createSkillSchema, listSkillsQuerySchema } = require('../validators/skill.validator');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.use(requireAuth);

router.get(
  '/',
  validate({ query: listSkillsQuerySchema }),
  asyncHandler(skillController.listSkills),
);
router.post('/', validate({ body: createSkillSchema }), asyncHandler(skillController.createSkill));

module.exports = router;
