import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    requestId: String,
  }
);

const chatSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      default: 'New Chat',
    },
    notesContext: {
      type: String,
      default: '',
    },
    notesName: {
      type: String,
      default: '',
    },
    messages: [messageSchema],
    localId: String,
  },
  {
    timestamps: true,
  }
);

chatSchema.index({ userId: 1, updatedAt: -1 });
chatSchema.index({ userId: 1, localId: 1 }, { unique: true, partialFilterExpression: { localId: { $type: 'string' } } });
const Chat = mongoose.model('Chat', chatSchema);

export default Chat;
