const Report = require('../models/Report');
const Skill = require('../models/Skill');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { revokeAllSessions } = require('../utils/session');
const { toAdminSkillDto, toAdminUserDto, toReportDto } = require('../utils/serializers');
const { recalculateUserStats } = require('../utils/trust');

const PARTICIPANT_FIELDS = 'name avatarUrl branch year isDeleted';

function paginationMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function loadPopulatedReport(reportId) {
  return Report.findById(reportId)
    .populate('reporter', PARTICIPANT_FIELDS)
    .populate('reportedUser', PARTICIPANT_FIELDS)
    .populate('reviewedBy', PARTICIPANT_FIELDS);
}

async function listReports(req, res) {
  const { status, page, limit } = req.query;
  const filter = status ? { status } : {};

  const [total, reports] = await Promise.all([
    Report.countDocuments(filter),
    Report.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('reporter', PARTICIPANT_FIELDS)
      .populate('reportedUser', PARTICIPANT_FIELDS)
      .populate('reviewedBy', PARTICIPANT_FIELDS),
  ]);

  return res.json({
    success: true,
    data: {
      items: reports.map((report) => toReportDto(report, { includePeople: true })),
    },
    meta: { pagination: paginationMeta(page, limit, total) },
  });
}

async function updateReport(req, res) {
  const report = await Report.findById(req.params.id);
  if (!report) {
    throw new ApiError(404, 'REPORT_NOT_FOUND', 'Report not found');
  }

  report.status = req.body.status;
  if (req.body.adminNote !== undefined) {
    report.adminNote = req.body.adminNote;
  }
  report.reviewedBy = req.user._id;
  report.reviewedAt = new Date();
  await report.save();

  const populated = await loadPopulatedReport(report._id);
  return res.json({
    success: true,
    data: { report: toReportDto(populated, { includePeople: true }) },
  });
}

async function listPendingSkills(req, res) {
  const { page, limit } = req.query;
  const filter = { status: 'pending', source: 'custom' };

  const [total, skills] = await Promise.all([
    Skill.countDocuments(filter),
    Skill.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('createdBy', PARTICIPANT_FIELDS),
  ]);

  return res.json({
    success: true,
    data: { items: skills.map(toAdminSkillDto) },
    meta: { pagination: paginationMeta(page, limit, total) },
  });
}

async function approveSkill(req, res) {
  const skill = await Skill.findById(req.params.id);
  if (!skill) {
    throw new ApiError(404, 'SKILL_NOT_FOUND', 'Skill not found');
  }

  skill.status = 'approved';
  skill.isApproved = true;
  skill.approvedBy = req.user._id;
  skill.approvedAt = new Date();
  await skill.save();

  await Promise.all([
    User.updateMany(
      { 'skillsOffered.skill': skill._id },
      { $set: { 'skillsOffered.$[entry].unreviewed': false } },
      { arrayFilters: [{ 'entry.skill': skill._id }] },
    ),
    User.updateMany(
      { 'skillsNeeded.skill': skill._id },
      { $set: { 'skillsNeeded.$[entry].unreviewed': false } },
      { arrayFilters: [{ 'entry.skill': skill._id }] },
    ),
  ]);

  await skill.populate('createdBy', PARTICIPANT_FIELDS);
  return res.json({
    success: true,
    data: { skill: toAdminSkillDto(skill) },
  });
}

async function rejectSkill(req, res) {
  const skill = await Skill.findById(req.params.id);
  if (!skill) {
    throw new ApiError(404, 'SKILL_NOT_FOUND', 'Skill not found');
  }
  if (skill.source === 'catalog') {
    throw new ApiError(400, 'CANNOT_REJECT_CATALOG_SKILL', 'Catalog skills cannot be rejected');
  }

  const affectedUsers = await User.find({
    $or: [{ 'skillsOffered.skill': skill._id }, { 'skillsNeeded.skill': skill._id }],
  }).select('_id');

  skill.status = 'rejected';
  skill.isApproved = false;
  skill.approvedBy = req.user._id;
  skill.approvedAt = new Date();
  await skill.save();

  await User.updateMany(
    {
      $or: [{ 'skillsOffered.skill': skill._id }, { 'skillsNeeded.skill': skill._id }],
    },
    {
      $pull: {
        skillsOffered: { skill: skill._id },
        skillsNeeded: { skill: skill._id },
      },
    },
  );

  for (const affected of affectedUsers) {
    await recalculateUserStats(affected._id);
  }

  await skill.populate('createdBy', PARTICIPANT_FIELDS);
  return res.json({
    success: true,
    data: {
      skill: toAdminSkillDto(skill),
      removedFromProfiles: affectedUsers.length,
    },
  });
}

async function listUsers(req, res) {
  const { q, page, limit } = req.query;
  const filter = { isDeleted: false };

  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { rollNumber: regex }];
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
  ]);

  return res.json({
    success: true,
    data: { items: users.map(toAdminUserDto) },
    meta: { pagination: paginationMeta(page, limit, total) },
  });
}

async function disableUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user || user.isDeleted) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }
  if (String(user._id) === String(req.user._id)) {
    throw new ApiError(400, 'CANNOT_DISABLE_SELF', 'You cannot disable your own admin account');
  }
  if (user.role === 'admin') {
    throw new ApiError(400, 'CANNOT_DISABLE_ADMIN', 'Admin accounts cannot be disabled');
  }

  user.isDisabled = true;
  user.disabledReason = req.body.reason;
  user.disabledAt = new Date();
  await user.save();

  await revokeAllSessions(user._id);
  const io = req.app.get('io');
  if (io) {
    io.in(`user:${user._id}`).disconnectSockets(true);
  }

  return res.json({
    success: true,
    data: { user: toAdminUserDto(user) },
  });
}

async function enableUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user || user.isDeleted) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  user.isDisabled = false;
  user.disabledReason = null;
  user.disabledAt = null;
  await user.save();

  return res.json({
    success: true,
    data: { user: toAdminUserDto(user) },
  });
}

module.exports = {
  listReports,
  updateReport,
  listPendingSkills,
  approveSkill,
  rejectSkill,
  listUsers,
  disableUser,
  enableUser,
};
