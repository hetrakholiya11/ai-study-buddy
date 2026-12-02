import Session from '../models/Session.js';
import User from '../models/User.js';
import { isToken, tokenHash } from '../services/sessionService.js';

export async function protect(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer ([a-z0-9_-]+)$/i)?.[1];
  const reject = () => res.status(401).json({ success: false, error: 'Sign in to continue.' });
  if (!isToken(token)) return reject();

  try {
    const session = await Session.findOne({ tokenHash: tokenHash(token), expiresAt: { $gt: new Date() } });
    if (!session) return reject();
    const user = await User.findById(session.userId).select('+authVersion');
    if (!user || (user.authVersion ?? 0) !== session.authVersion) return reject();
    req.sessionId = session.id;
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
