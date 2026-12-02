import { Router } from 'express';
import Feedback, { feedbackMessageLimit } from '../models/Feedback.js';
import { limitFeedback } from '../middleware/rateLimits.js';
import { fail, fieldText, studyRoute } from '../utils/studyRequest.js';

const router = Router();

router.post('/', limitFeedback, studyRoute(async (req, res) => {
  const message = fieldText(req.body?.message, feedbackMessageLimit, 'Feedback');
  if (!message) fail(400, 'Write a message before submitting.');

  await Feedback.create({ message });
  res.status(201).json({ success: true });
}));

export default router;
