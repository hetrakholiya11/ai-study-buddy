import { Router } from 'express';
import { generateRoadmap, getUserRoadmaps, getRoadmapById, toggleRoadmapTask, deleteRoadmap } from '../controllers/roadmapController.js';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { limitAi, limitUploads } from '../middleware/rateLimits.js';

const router = Router();
router.use(protect);
router.post('/generate', limitAi, limitUploads, upload.array('files', 1), generateRoadmap);
router.get('/history', getUserRoadmaps);
router.route('/:id').get(getRoadmapById).delete(deleteRoadmap);
router.put('/:id/task', toggleRoadmapTask);
export default router;
