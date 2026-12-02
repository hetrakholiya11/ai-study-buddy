import 'dotenv/config';
import connectDB from './config/db.js';
import { createApp } from './app.js';
import User from './models/User.js';
import Session from './models/Session.js';

try {
  const app = createApp();
  await connectDB();
  await Promise.all([User.init(), Session.init()]);
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port, process.env.HOST, () => {
    console.log('Study Buddy API is listening on port ' + port);
  });
  server.requestTimeout = 120_000;
  server.headersTimeout = 15_000;
} catch (error) {
  console.error('Study Buddy failed to start:', error.name);
  process.exitCode = 1;
  // A failed index or configuration check can leave an open database socket.
  const { default: mongoose } = await import('mongoose');
  await mongoose.disconnect();
}
