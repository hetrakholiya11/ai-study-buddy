import { Router } from 'express';
import { deleteQuiz, generateQuizFromNotes, getQuizById, getUserQuizzes, submitQuizResult } from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { limitAi, limitUploads } from '../middleware/rateLimits.js';
import { getReviewQueue, retryQuestion } from '../controllers/reviewController.js';

const router = Router();
router.use(protect);
router.post('/generate', limitAi, limitUploads, upload.array('files', 10), generateQuizFromNotes);
router.get('/history', getUserQuizzes);
router.get('/review', getReviewQueue);
router.route('/:id').get(getQuizById).delete(deleteQuiz);
router.put('/:id/submit', submitQuizResult);
router.put('/:id/review/:index', retryQuestion);
export default router;
