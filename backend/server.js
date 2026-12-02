import 'dotenv/config';
import { once } from 'node:events';
import connectDB from './config/db.js';
import { createApp } from './app.js';
import User from './models/User.js';
import Session from './models/Session.js';
import { startupError } from './utils/startupError.js';

let stage = 'configuration';
try {
  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw Object.assign(new Error(), { code: 'PORT_INVALID' });
  }
  const app = createApp();
  stage = 'MongoDB connection';
  await connectDB();
  stage = 'MongoDB indexes';
  await Promise.all([User.init(), Session.init()]);
  stage = 'HTTP listener';
  const host = process.env.RENDER === 'true' ? '0.0.0.0' : process.env.HOST;
  const server = app.listen(port, host);
  server.requestTimeout = 120_000;
  server.headersTimeout = 15_000;
  await once(server, 'listening');
  console.log('Study Buddy API is listening on port ' + port);
} catch (error) {
  console.error(startupError(stage, error));
  process.exitCode = 1;
  // A failed index or configuration check can leave an open database socket.
  const { default: mongoose } = await import('mongoose');
  await mongoose.disconnect();
}
