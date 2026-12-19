const mongoose = require('mongoose');
const { CLOSURE_REASONS, SWAP_STATUSES } = require('../config/constants');

const skillSnapshotSchema = new mongoose.Schema(
  {
    skill: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true },
    slug: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const completionSchema = new mongoose.Schema(
  {
    confirmations: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    firstConfirmedAt: { type: Date, default: null },
    secondConfirmedAt: { type: Date, default: null },
    autoResolveAt: { type: Date, default: null },
    autoResolved: { type: Boolean, default: false },
  },
  { _id: false },
);

const noShowSchema = new mongoose.Schema(
  {
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reportedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false },
);

const swapSchema = new mongoose.Schema(
  {
    requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requestedSkill: { type: skillSnapshotSchema, required: true },
    offeredSkill: { type: skillSnapshotSchema, required: true },
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 500 },
    expectedSessions: { type: Number, required: true, min: 1, max: 20 },
    sessionDurationMinutes: { type: Number, required: true, min: 15, max: 240 },
    status: { type: String, enum: SWAP_STATUSES, default: 'pending' },
    closureReason: { type: String, enum: [...CLOSURE_REASONS, null], default: null },
    scheduledAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
    completion: { type: completionSchema, default: () => ({}) },
    noShow: { type: noShowSchema, default: null },
    noShowReportedAt: { type: Date, default: null },
    flaggedForAdmin: { type: Boolean, default: false },
    flagReason: { type: String, default: null },
  },
  { timestamps: true },
);

swapSchema.index({ requester: 1, status: 1, createdAt: -1 });
swapSchema.index({ recipient: 1, status: 1, createdAt: -1 });
swapSchema.index({ requester: 1, recipient: 1, 'requestedSkill.slug': 1, status: 1 });
swapSchema.index({ status: 1, 'completion.autoResolveAt': 1 });
swapSchema.index({ updatedAt: -1 });

module.exports = mongoose.model('Swap', swapSchema);
