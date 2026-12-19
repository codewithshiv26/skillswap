const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    swap: { type: mongoose.Schema.Types.ObjectId, ref: 'Swap', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
    readBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
  },
  { timestamps: true },
);

messageSchema.index({ swap: 1, createdAt: -1, _id: -1 });
messageSchema.index({ swap: 1, sender: 1, readBy: 1 });

module.exports = mongoose.model('Message', messageSchema);
