const mongoose = require('mongoose');
const { REPORT_CATEGORIES, REPORT_STATUSES } = require('../config/constants');

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reportedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    swap: { type: mongoose.Schema.Types.ObjectId, ref: 'Swap', default: null },
    message: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    category: { type: String, enum: REPORT_CATEGORIES, required: true },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    status: { type: String, enum: REPORT_STATUSES, default: 'open' },
    adminNote: { type: String, trim: true, maxlength: 1000, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ reportedUser: 1, createdAt: -1 });

module.exports = mongoose.model('Report', reportSchema);
