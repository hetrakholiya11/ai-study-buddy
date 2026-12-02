import express from 'express';
import { chatWithBuddy } from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import { limitAi } from '../middleware/rateLimits.js';

const router = express.Router();

// Define protected AI Chat route
router.post('/chat', protect, limitAi, chatWithBuddy);

export default router;
