const Skill = require('../models/Skill');
const { resolveSkillInput } = require('../utils/skills');

function serializeSkill(skill) {
  return {
    id: String(skill._id),
    name: skill.name,
    slug: skill.slug,
    aliases: skill.aliases || [],
    category: skill.category || 'Other',
    status: skill.status,
    isApproved: Boolean(skill.isApproved),
    source: skill.source,
    unreviewed: !skill.isApproved,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listSkills(req, res) {
  const { q, limit } = req.query;
  const visibleFilter = {
    $or: [{ status: 'approved' }, { status: 'pending', createdBy: req.user._id }],
  };

  let filter = visibleFilter;
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter = {
      $and: [
        visibleFilter,
        {
          $or: [{ name: regex }, { slug: regex }, { aliases: regex }, { category: regex }],
        },
      ],
    };
  }

  const skills = await Skill.find(filter).sort({ isApproved: -1, name: 1 }).limit(limit).lean();

  return res.json({
    success: true,
    data: { skills: skills.map(serializeSkill) },
  });
}

async function createSkill(req, res) {
  const skill = await resolveSkillInput({ name: req.body.name }, req.user);

  return res.json({
    success: true,
    data: { skill: serializeSkill(skill) },
  });
}

module.exports = { listSkills, createSkill };
