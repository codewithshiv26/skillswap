const mongoose = require('mongoose');
const { BRANCHES, ROLES, SKILL_BADGES, SKILL_LEVELS, YEARS } = require('../config/constants');

const proofLinkSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 60, default: '' },
    url: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: false },
);

const skillStatsSchema = new mongoose.Schema(
  {
    completedSwaps: { type: Number, default: 0, min: 0 },
    ratingCount: { type: Number, default: 0, min: 0 },
    ratingSum: { type: Number, default: 0, min: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
  },
  { _id: false },
);

const offeredSkillSchema = new mongoose.Schema(
  {
    skill: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true },
    slug: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    level: { type: String, enum: SKILL_LEVELS, default: 'Beginner' },
    proofLinks: { type: [proofLinkSchema], default: [] },
    badge: { type: String, enum: SKILL_BADGES, default: 'Self-declared' },
    unreviewed: { type: Boolean, default: false },
    stats: { type: skillStatsSchema, default: () => ({}) },
  },
  { _id: false },
);

const neededSkillSchema = new mongoose.Schema(
  {
    skill: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true },
    slug: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    unreviewed: { type: Boolean, default: false },
  },
  { _id: false },
);

const trustBreakdownSchema = new mongoose.Schema(
  {
    email: { type: Number, default: 0 },
    profile: { type: Number, default: 0 },
    proofs: { type: Number, default: 0 },
    swaps: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    noShowPenalty: { type: Number, default: 0 },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    rollNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 4,
      maxlength: 20,
    },
    passwordHash: { type: String, required: true, select: false },
    passwordChangedAt: { type: Date, default: null },
    role: { type: String, enum: ROLES, default: 'user' },
    branch: { type: String, enum: BRANCHES, required: true },
    year: { type: Number, enum: YEARS, required: true },
    bio: { type: String, trim: true, maxlength: 500, default: '' },
    avatarUrl: { type: String, trim: true, maxlength: 500, default: null },

    isVerified: { type: Boolean, default: false },
    isDisabled: { type: Boolean, default: false },
    disabledReason: { type: String, maxlength: 300, default: null },
    disabledAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },

    otpHash: { type: String, select: false, default: null },
    otpExpiresAt: { type: Date, select: false, default: null },
    otpAttempts: { type: Number, select: false, default: 0 },
    otpLastSentAt: { type: Date, select: false, default: null },
    passwordResetTokenHash: { type: String, select: false, default: null },
    passwordResetExpiresAt: { type: Date, select: false, default: null },

    skillsOffered: { type: [offeredSkillSchema], default: [] },
    skillsNeeded: { type: [neededSkillSchema], default: [] },

    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    completedSwaps: { type: Number, default: 0, min: 0 },
    noShowCount: { type: Number, default: 0, min: 0 },
    trustScore: { type: Number, default: 0, min: 0, max: 100 },
    trustBreakdown: { type: trustBreakdownSchema, default: () => ({}) },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.passwordChangedAt;
        delete ret.otpHash;
        delete ret.otpExpiresAt;
        delete ret.otpAttempts;
        delete ret.otpLastSentAt;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        delete ret.__v;
        return ret;
      },
    },
  },
);

userSchema.index(
  {
    name: 'text',
    bio: 'text',
    'skillsOffered.name': 'text',
    'skillsOffered.slug': 'text',
    'skillsNeeded.name': 'text',
    'skillsNeeded.slug': 'text',
  },
  {
    name: 'user_text_search',
    weights: {
      name: 5,
      'skillsOffered.name': 4,
      'skillsNeeded.name': 3,
      'skillsOffered.slug': 2,
      'skillsNeeded.slug': 2,
      bio: 1,
    },
  },
);
userSchema.index({ branch: 1, year: 1, trustScore: -1 });
userSchema.index({ 'skillsOffered.slug': 1, 'skillsOffered.level': 1, 'skillsOffered.badge': 1 });
userSchema.index({ isDisabled: 1, isDeleted: 1, trustScore: -1 });

module.exports = mongoose.model('User', userSchema);
