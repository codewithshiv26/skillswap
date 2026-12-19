const Skill = require('../models/Skill');
const ApiError = require('./ApiError');
const { cleanSkillName, normalizeSkillSlug } = require('./skillSlug');

async function resolveSkillInput({ skillId, name }, user) {
  if (skillId) {
    const skill = await Skill.findById(skillId);
    if (!skill || skill.status === 'rejected') {
      throw new ApiError(400, 'SKILL_NOT_FOUND', 'Selected skill is not available');
    }
    return skill;
  }

  const displayName = cleanSkillName(name || '');
  const slug = normalizeSkillSlug(displayName);

  if (!slug) {
    throw new ApiError(400, 'INVALID_SKILL_NAME', 'Enter a valid skill name');
  }

  let skill = await Skill.findOne({ $or: [{ slug }, { aliases: slug }] });

  if (skill?.status === 'rejected') {
    throw new ApiError(400, 'SKILL_NOT_FOUND', 'Selected skill is not available');
  }

  if (!skill) {
    try {
      skill = await Skill.create({
        name: displayName,
        slug,
        aliases: [],
        category: 'Other',
        status: 'pending',
        isApproved: false,
        source: 'custom',
        createdBy: user?._id || user?.id || null,
      });
    } catch (error) {
      if (error?.code === 11000) {
        skill = await Skill.findOne({ slug });
      } else {
        throw error;
      }
    }
  }

  if (!skill) {
    throw new ApiError(500, 'SKILL_RESOLUTION_FAILED', 'Could not resolve that skill');
  }

  return skill;
}

function buildOfferedSkillEntry(skill, input, previousEntry) {
  const proofLinks = (input.proofLinks || []).map((link) => ({
    label: (link.label || '').trim(),
    url: link.url,
  }));

  const previousStats = previousEntry?.stats;
  const stats = {
    completedSwaps: previousStats?.completedSwaps || 0,
    ratingCount: previousStats?.ratingCount || 0,
    ratingSum: previousStats?.ratingSum || 0,
    averageRating: previousStats?.averageRating || 0,
  };

  let badge = 'Self-declared';
  if (stats.completedSwaps >= 3 && stats.ratingCount > 0 && stats.averageRating >= 4) {
    badge = 'Community Verified';
  } else if (proofLinks.length > 0) {
    badge = 'Proof added';
  }

  return {
    skill: skill._id,
    slug: skill.slug,
    name: skill.name,
    level: input.level,
    proofLinks,
    badge,
    unreviewed: !skill.isApproved,
    stats,
  };
}

function buildNeededSkillEntry(skill) {
  return {
    skill: skill._id,
    slug: skill.slug,
    name: skill.name,
    unreviewed: !skill.isApproved,
  };
}

module.exports = {
  resolveSkillInput,
  buildOfferedSkillEntry,
  buildNeededSkillEntry,
};
