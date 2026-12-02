import nodemailer from 'nodemailer';

const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);

export function createPasswordMailer(env = process.env) {
  if (!env.SMTP_HOST || !env.SMTP_FROM || !env.APP_BASE_URL) return null;
  const base = new URL(env.APP_BASE_URL);
  if ((base.protocol !== 'https:' && !(base.protocol === 'http:' && loopback.has(base.hostname))) ||
      base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
    throw new Error('APP_BASE_URL must be the HTTPS frontend origin, or a local HTTP origin.');
  }
  const port = Number(env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error('SMTP_PORT is invalid.');
  if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASS)) throw new Error('Configure both SMTP_USER and SMTP_PASS.');
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    logger: false,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return async (recipient, token) => {
    const link = new URL('/reset-password', base);
    link.hash = new URLSearchParams({ token }).toString();
    await transport.sendMail({
      from: env.SMTP_FROM,
      to: recipient,
      subject: 'Reset your StudyBuddy password',
      text: [
        'Use this link within 20 minutes to reset your StudyBuddy password.',
        link.href,
        'If you did not request a reset, you can ignore this email.',
      ].join('\n\n'),
    });
  };
}
