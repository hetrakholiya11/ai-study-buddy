import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Session from '../models/Session.js';
import { createToken, isToken, issueSession, tokenHash } from '../services/sessionService.js';
import { emailMatch, newPassword, parseEmail } from '../utils/accountIdentity.js';
import { fail, fieldText, requireItem, studyRoute } from '../utils/studyRequest.js';

const dummyHash = bcrypt.hash('unused-account-password-check', 10);

function publicProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    studyGoals: user.studyGoals,
    quizzesCompleted: user.quizzesCompleted,
    studyStreak: user.studyStreak,
    summariesGenerated: user.summariesGenerated,
    studyMinutes: user.studyMinutes,
    joinedDate: new Date(user.createdAt).toLocaleDateString(),
  };
}

async function accountFor(email, projection = '') {
  const exact = await User.findOne({ email: email.entered }).select(projection);
  if (exact) return exact;
  const candidates = await emailMatch(User, email).limit(2).select(projection);
  // An exact match still works for legacy accounts that share a case-insensitive address.
  return candidates.length === 1 ? candidates[0] : null;
}

export const registerUser = studyRoute(async (req, res) => {
  const name = fieldText(req.body.name, 100, 'Name');
  const email = parseEmail(req.body.email);
  const password = newPassword(req.body.password);
  if (!name) fail(400, 'Enter your name.');
  if ((await emailMatch(User, email).select('_id').limit(1)).length) fail(409, 'This email already has an account.');
  let user;
  try {
    user = await User.create({ name, email: email.normalized, password });
  } catch (error) {
    if (error.code === 11000) fail(409, 'This email already has an account.');
    throw error;
  }
  res.status(201).json({ success: true, token: await issueSession(user), user: publicProfile(user) });
});

export const loginUser = studyRoute(async (req, res) => {
  const email = parseEmail(req.body.email);
  const { password } = req.body;
  if (typeof password !== 'string' || !password || Buffer.byteLength(password) > 1024) fail(400, 'Enter your password.');
  const user = await accountFor(email, '+password +authVersion');
  const valid = await bcrypt.compare(password, user?.password ?? await dummyHash);
  if (!user || !valid) fail(401, 'Invalid email or password.');
  res.json({ success: true, token: await issueSession(user), user: publicProfile(user) });
});

export const logoutUser = studyRoute(async (req, res) => {
  await Session.deleteOne({ _id: req.sessionId, userId: req.user.id });
  res.status(204).end();
});

async function sendReset(email, mailer) {
  const user = await accountFor(email);
  if (!user) return;
  const token = createToken();
  const hash = tokenHash(token);
  const now = Date.now();
  const issued = await User.updateOne({
    _id: user.id,
    $or: [{ resetIssuedAt: { $exists: false } }, { resetIssuedAt: { $lt: new Date(now - 60_000) } }],
  }, {
    $set: { resetTokenHash: hash, resetExpiresAt: new Date(now + 20 * 60_000), resetIssuedAt: new Date(now) },
  });
  if (!issued.modifiedCount) return;
  try {
    await mailer(user.email, token);
  } catch (error) {
    await User.updateOne({ _id: user.id, resetTokenHash: hash }, { $unset: { resetTokenHash: '', resetExpiresAt: '', resetIssuedAt: '' } });
    throw error;
  }
}

export const requestPasswordReset = studyRoute(async (req, res) => {
  const email = parseEmail(req.body.email);
  const mailer = req.app.locals.sendPasswordReset;
  if (!mailer) fail(503, 'Password reset email is unavailable right now.');
  res.status(202).json({ success: true });
  // Deliver after replying so SMTP timing does not reveal which addresses have an account.
  void sendReset(email, mailer).catch((error) => console.error('Password reset delivery failed:', error.name));
});

export const resetPassword = studyRoute(async (req, res) => {
  const { token } = req.body;
  if (!isToken(token)) fail(400, 'This reset link is invalid or has expired.');
  const password = newPassword(req.body.password);
  const filter = { resetTokenHash: tokenHash(token), resetExpiresAt: { $gt: new Date() } };
  if (!await User.exists(filter)) fail(400, 'This reset link is invalid or has expired.');
  const hash = await bcrypt.hash(password, 10);
  const user = await User.findOneAndUpdate({ ...filter, resetExpiresAt: { $gt: new Date() } }, {
    $set: { password: hash },
    $inc: { authVersion: 1 },
    $unset: { resetTokenHash: '', resetExpiresAt: '', resetIssuedAt: '' },
  }, { new: true }).select('+authVersion');
  if (!user) fail(400, 'This reset link is invalid or has expired.');
  // The version check rejects old sessions immediately, even if cleanup needs retrying.
  await Session.deleteMany({ userId: user.id, authVersion: { $lt: user.authVersion } })
    .catch((error) => console.error('Session cleanup failed:', error.name));
  res.status(204).end();
});

export const getUserProfile = studyRoute(async (req, res) => {
  res.json({ success: true, user: publicProfile(req.user) });
});

export const updateUserProfile = studyRoute(async (req, res) => {
  const updates = {};
  if (req.body.name !== undefined) {
    const name = fieldText(req.body.name, 100, 'Name');
    if (!name) fail(400, 'Enter your name.');
    updates.name = name;
  }
  if (req.body.studyGoals !== undefined) updates.studyGoals = fieldText(req.body.studyGoals, 2000, 'Study goals');
  const user = requireItem(await User.findByIdAndUpdate(req.user.id, { $set: updates }, { new: true }), 'Account not found.');
  res.json({ success: true, user: publicProfile(user) });
});

export const updateUserStats = studyRoute(async (req, res) => {
  const { studyStreak, studyMinutes } = req.body;
  const update = {};
  if (studyStreak !== undefined) {
    if (!Number.isSafeInteger(studyStreak) || studyStreak < 0 || studyStreak > 36_600) fail(400, 'Invalid study streak.');
    update.$set = { studyStreak };
  }
  if (studyMinutes !== undefined) {
    if (!Number.isSafeInteger(studyMinutes) || studyMinutes < 0 || studyMinutes > 52_596_000) fail(400, 'Invalid study time.');
    update.$max = { studyMinutes };
  }
  const user = Object.keys(update).length ? await User.findByIdAndUpdate(req.user.id, update, { new: true }) : req.user;
  res.json({ success: true, user: publicProfile(requireItem(user, 'Account not found.')) });
});
