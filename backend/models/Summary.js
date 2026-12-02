import mongoose from 'mongoose';

const summarySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    summaryText: {
      type: String,
      required: true,
    },
    chatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chat',
      required: true,
    },
    scenarios: {
      type: Array,
      default: [],
    },
    shared: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

summarySchema.index({ userId: 1, createdAt: -1 });
const Summary = mongoose.model('Summary', summarySchema);

export default Summary;
