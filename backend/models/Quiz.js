import mongoose from 'mongoose';

const mcqSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
  },
  question: {
    type: String,
    required: true,
  },
  options: {
    type: [String],
    required: true,
  },
  correctAnswer: {
    type: Number,
    required: true,
  },
  explanation: {
    type: String,
    required: true,
  },
});

const quizSchema = new mongoose.Schema(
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
    difficulty: {
      type: String,
      required: true,
    },
    questions: [mcqSchema],
    questionCount: Number,
    sourceSummaryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Summary' },
    reviewedQuestions: { type: [Number], default: [] },
    selectedAnswers: {
      type: Map,
      of: Number,
      default: {},
    },
    score: {
      type: Number,
      default: 0,
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

quizSchema.index({ userId: 1, createdAt: -1 });
quizSchema.index({ userId: 1, completed: 1, _id: -1 });
const Quiz = mongoose.model('Quiz', quizSchema);

export default Quiz;
