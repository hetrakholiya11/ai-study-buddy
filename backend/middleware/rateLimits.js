import { rateLimit } from 'express-rate-limit';

const minutes = (number) => number * 60_000;

function build(windowMs, limit, options = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler(_req, res) {
      res.status(429).json({ success: false, error: 'Too many requests. Wait and try again.' });
    },
    ...options,
  });
}

export function createRateLimits({
  login = 10, registration = 8, reset = 6, ai = 20, uploads = 10, aiPerIp = 80, feedback = 5,
} = {}) {
  const account = (req) => req.user.id;
  return {
    login: build(minutes(15), login, { skipSuccessfulRequests: true }),
    registration: build(minutes(60), registration),
    reset: build(minutes(20), reset),
    feedback: build(minutes(15), feedback),
    ai: build(minutes(10), ai, { keyGenerator: account }),
    aiPerIp: build(minutes(10), aiPerIp),
    uploads: build(minutes(10), uploads, {
      keyGenerator: account,
      skip: (req) => !req.is('multipart/form-data'),
    }),
  };
}

const useLimit = (key) => (req, res, next) => req.app.locals.rateLimits[key](req, res, next);

export const limitLogin = useLimit('login');
export const limitRegistration = useLimit('registration');
export const limitReset = useLimit('reset');
export const limitFeedback = useLimit('feedback');
export const limitAi = [useLimit('aiPerIp'), useLimit('ai')];
export const limitUploads = useLimit('uploads');
