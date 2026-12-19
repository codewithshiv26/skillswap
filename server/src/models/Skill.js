const mongoose = require('mongoose');
const { SKILL_SOURCES, SKILL_STATUSES } = require('../config/constants');

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    aliases: { type: [String], default: [] },
    category: { type: String, trim: true, maxlength: 40, default: 'Other' },
    status: { type: String, enum: SKILL_STATUSES, default: 'pending' },
    isApproved: { type: Boolean, default: false },
    source: { type: String, enum: SKILL_SOURCES, default: 'custom' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

skillSchema.index(
  { name: 'text', aliases: 'text', category: 'text' },
  { name: 'skill_text_search', weights: { name: 5, aliases: 4, category: 1 } },
);
skillSchema.index({ status: 1, name: 1 });

module.exports = mongoose.model('Skill', skillSchema);
