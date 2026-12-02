import mongoose from 'mongoose';

export const feedbackMessageLimit = 2000;

const feedbackSchema = new mongoose.Schema({
  message: { type: String, required: true, trim: true, maxlength: feedbackMessageLimit },
}, {
  collection: 'feedback',
  timestamps: { createdAt: true, updatedAt: false },
});

export default mongoose.model('Feedback', feedbackSchema);
