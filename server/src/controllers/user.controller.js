const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { clearAuthCookies } = require('../utils/cookies');
const { revokeAllSessions } = require('../utils/session');
const { recalculateUserTrust } = require('../utils/trust');
const { toPrivateUser, toPublicUser } = require('../utils/serializers');
const {
  buildNeededSkillEntry,
  buildOfferedSkillEntry,
  resolveSkillInput,
} = require('../utils/skills');

async function getMe(req, res) {
  return res.json({
    success: true,
    data: { user: toPrivateUser(req.user) },
  });
}

async function updateMe(req, res) {
  const updates = req.body;

  if (updates.rollNumber && updates.rollNumber !== req.user.rollNumber) {
    const existing = await User.findOne({
      rollNumber: updates.rollNumber,
      _id: { $ne: req.user._id },
    });
    if (existing) {
      throw new ApiError(409, 'ROLL_NUMBER_IN_USE', 'This roll number is already registered');
    }
  }

  Object.assign(req.user, updates);
  await req.user.save();

  const updatedUser = await recalculateUserTrust(req.user._id);
  return res.json({
    success: true,
    data: { user: toPrivateUser(updatedUser || req.user) },
  });
}

async function replaceOfferedSkills(req, res) {
  const existingBySlug = new Map(
    (req.user.skillsOffered || []).map((entry) => [entry.slug, entry]),
  );
  const seenSlugs = new Set();
  const entries = [];

  for (const input of req.body.skills) {
    const skill = await resolveSkillInput(input, req.user);
    if (seenSlugs.has(skill.slug)) {
      throw new ApiError(400, 'DUPLICATE_SKILL', `"${skill.name}" is listed more than once`);
    }
    seenSlugs.add(skill.slug);
    entries.push(buildOfferedSkillEntry(skill, input, existingBySlug.get(skill.slug)));
  }

  req.user.skillsOffered = entries;
  await req.user.save();

  const updatedUser = await recalculateUserTrust(req.user._id);
  return res.json({
    success: true,
    data: { user: toPrivateUser(updatedUser || req.user) },
  });
}

async function replaceNeededSkills(req, res) {
  const seenSlugs = new Set();
  const entries = [];

  for (const input of req.body.skills) {
    const skill = await resolveSkillInput(input, req.user);
    if (seenSlugs.has(skill.slug)) {
      throw new ApiError(400, 'DUPLICATE_SKILL', `"${skill.name}" is listed more than once`);
    }
    seenSlugs.add(skill.slug);
    entries.push(buildNeededSkillEntry(skill));
  }

  req.user.skillsNeeded = entries;
  await req.user.save();

  const updatedUser = await recalculateUserTrust(req.user._id);
  return res.json({
    success: true,
    data: { user: toPrivateUser(updatedUser || req.user) },
  });
}

async function deleteMe(req, res) {
  const { password } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  if (!user || user.isDeleted) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Account is no longer active');
  }

  const matches = await bcrypt.compare(password, user.passwordHash || '');
  if (!matches) {
    throw new ApiError(401, 'INVALID_PASSWORD', 'Password is incorrect');
  }

  const now = new Date();
  const id = user._id.toString();

  user.name = 'Deleted member';
  user.email = `deleted-${id}@removed.skillswap.local`;
  user.rollNumber = `DLT${id.slice(-12).toUpperCase()}`;
  user.passwordHash = `deleted-${id}`;
  user.passwordChangedAt = now;
  user.role = 'user';
  user.branch = 'Other';
  user.year = 1;
  user.bio = '';
  user.avatarUrl = null;
  user.skillsOffered = [];
  user.skillsNeeded = [];
  user.isVerified = false;
  user.isDisabled = false;
  user.disabledReason = null;
  user.disabledAt = null;
  user.isDeleted = true;
  user.deletedAt = now;
  user.otpHash = null;
  user.otpExpiresAt = null;
  user.otpAttempts = 0;
  user.otpLastSentAt = null;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.averageRating = 0;
  user.reviewCount = 0;
  user.completedSwaps = 0;
  user.noShowCount = 0;
  user.trustScore = 0;
  user.trustBreakdown = {
    email: 0,
    profile: 0,
    proofs: 0,
    swaps: 0,
    rating: 0,
    reviewCount: 0,
    noShowPenalty: 0,
  };

  await user.save();
  await revokeAllSessions(user._id);
  const io = req.app.get('io');
  if (io) {
    io.in(`user:${user._id}`).disconnectSockets(true);
  }
  clearAuthCookies(res);

  return res.json({ success: true, data: { deleted: true } });
}

async function getPublicUser(req, res) {
  const user = await User.findById(req.params.id);

  if (!user || user.isDeleted || user.isDisabled || !user.isVerified) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  return res.json({
    success: true,
    data: { user: toPublicUser(user) },
  });
}

module.exports = {
  getMe,
  updateMe,
  replaceOfferedSkills,
  replaceNeededSkills,
  deleteMe,
  getPublicUser,
};
