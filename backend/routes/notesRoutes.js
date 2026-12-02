import { Router } from 'express';
import { deleteSummary, downloadPublicSummaryPDF, downloadSummaryPDF, generateScenariosForSummary, getPublicSummaryById, getSummaryById, getUserSummaries, shareSummary, summarizeNotesFile } from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { limitAi, limitUploads } from '../middleware/rateLimits.js';

const router = Router();
router.get('/public/:id', getPublicSummaryById);
router.get('/public/:id/pdf', downloadPublicSummaryPDF);
router.use(protect);
router.get('/history', getUserSummaries);
router.route('/history/:id').get(getSummaryById).delete(deleteSummary);
router.post('/history/:id/scenarios', limitAi, generateScenariosForSummary);
router.put('/history/:id/share', shareSummary);
router.get('/history/:id/pdf', downloadSummaryPDF);
router.post('/summarize', limitAi, limitUploads, upload.fields([{ name: 'files', maxCount: 10 }, { name: 'file', maxCount: 1 }]), summarizeNotesFile);
export default router;
