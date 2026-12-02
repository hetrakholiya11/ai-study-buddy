import { createHash, randomBytes } from 'node:crypto';
import Session from '../models/Session.js';

const lifetimeMs = 7 * 24 * 60 * 60 * 1000;

export function createToken() {
  return randomBytes(32).toString('base64url');
}

export function isToken(value) {
  return typeof value === 'string' && /^[a-z0-9_-]{43}$/i.test(value);
}

export function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function issueSession(user) {
  const token = createToken();
  await Session.create({
    userId: user.id,
    tokenHash: tokenHash(token),
    authVersion: user.authVersion ?? 0,
    expiresAt: new Date(Date.now() + lifetimeMs),
  });
  return token;
}
