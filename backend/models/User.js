import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { emailCollation } from '../utils/accountIdentity.js';

/**
 * MongoDB Mongoose Schema mapping Study Buddy user accounts.
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a username'],
    },
    email: {
      type: String,
      required: [true, 'Please provide an email address'],
      unique: true,
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    authVersion: { type: Number, default: 0, select: false },
    resetTokenHash: { type: String, select: false },
    resetExpiresAt: { type: Date, select: false },
    resetIssuedAt: { type: Date, select: false },
    studyGoals: {
      type: String,
      default: 'Learn React & AI integrations',
    },
    quizzesCompleted: {
      type: Number,
      default: 0,
    },
    studyStreak: {
      type: Number,
      default: 0,
    },
    summariesGenerated: {
      type: Number,
      default: 0,
    },
    studyMinutes: {
      type: Number,
      default: 0,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save middleware to hash passwords automatically
userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 10);
});

userSchema.index({ email: 1 }, { name: 'email_case_insensitive', collation: emailCollation });
userSchema.index({ resetTokenHash: 1 }, { unique: true, sparse: true });

const User = mongoose.model('User', userSchema);

export default User;
