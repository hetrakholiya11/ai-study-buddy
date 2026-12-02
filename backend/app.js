import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import notesRoutes from './routes/notesRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import roadmapRoutes from './routes/roadmapRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import { createRateLimits } from './middleware/rateLimits.js';
import { createPasswordMailer } from './services/passwordMailer.js';

const devOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];

function configuredOrigins(env) {
  const raw = env.FRONTEND_ORIGINS?.trim();
  const candidates = raw ? raw.split(',') : env.NODE_ENV === 'production' ? [] : devOrigins;
  return new Set([...candidates, env.APP_BASE_URL].filter((value) => value?.trim()).map((value) => {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) throw new Error('Frontend origins must be HTTP(S) origins without a path.');
    return url.origin;
  }));
}

export function createApp({ env = process.env, mailer = createPasswordMailer(env), limits } = {}) {
  const app = express();
  const allowedOrigins = configuredOrigins(env);
  const proxyHops = Number(env.TRUST_PROXY_HOPS || 0);
  if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 5) throw new Error('Invalid TRUST_PROXY_HOPS.');
  app.disable('x-powered-by');
  if (proxyHops > 0) app.set('trust proxy', proxyHops);
  app.locals.rateLimits = createRateLimits(limits);
  app.locals.sendPasswordReset = mailer;

  app.use((req, res, next) => {
    const origin = req.get('Origin');
    res.vary('Origin');
    if (origin && !allowedOrigins.has(origin)) {
      return res.status(403).json({ success: false, error: 'This frontend origin is not allowed.' });
    }
    next();
  });
  app.use(cors({
    origin: [...allowedOrigins],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['Retry-After'],
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb', parameterLimit: 20 }));
  app.use((req, _res, next) => { req.body ??= {}; next(); });

  app.use('/api/auth', authRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/notes', notesRoutes);
  app.use('/api/quiz', quizRoutes);
  app.use('/api/chats', chatRoutes);
  app.use('/api/roadmaps', roadmapRoutes);
  app.use('/api/feedback', feedbackRoutes);

  app.get('/health', (_req, res) => res.json({ success: true, status: 'Study Buddy backend is operational!' }));
  app.get('/', (_req, res) => res.json({ success: true, message: 'Welcome to the Study Buddy API.' }));
  app.use((_req, res) => res.status(404).json({ success: false, error: 'This route was not found.' }));
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.name === 'MulterError' ? (error.code === 'LIMIT_FILE_SIZE' ? 413 : 400) :
      Number.isInteger(error.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
    if (status >= 500 && !error.expose) console.error('Study Buddy request error:', error.name, status);
    res.status(status).json({
      success: false,
      error: error.expose || status < 500 ? error.message : 'Study Buddy could not complete this request.',
    });
  });
  return app;
}
