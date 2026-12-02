import { domainToASCII } from 'node:url';
import { fail } from './studyRequest.js';

const emailCollation = { locale: 'en', strength: 2 };
const emailAtom = /^[\p{L}\p{M}\p{N}!#$%&'*+/=?^_\x60{|}~-]+$/u;
const domainLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export function parseEmail(value) {
  if (typeof value !== 'string' || value.length > 254) fail(400, 'Enter a valid email address.');
  const email = value.trim();
  const [local, domain, ...rest] = email.split('@');
  const host = domainToASCII(domain ?? '');
  const labels = host.split('.');
  if (rest.length || !local?.split('.').every((part) => emailAtom.test(part)) ||
      Buffer.byteLength(local) > 64 || !host || labels.length < 2 ||
      !labels.every((label) => domainLabel.test(label)) || Buffer.byteLength(local + '@' + host) > 254) {
    fail(400, 'Enter a valid email address.');
  }
  return { entered: email, normalized: local.toLowerCase() + '@' + host.toLowerCase() };
}

export function emailMatch(User, email) {
  return User.find({ email: email.normalized }).collation(emailCollation);
}

export function newPassword(value) {
  if (typeof value !== 'string' || [...value].length < 12 || Buffer.byteLength(value) > 72) {
    fail(400, 'Use a password with at least 12 characters and at most 72 bytes.');
  }
  return value;
}

export { emailCollation };
