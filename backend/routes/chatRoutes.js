import { Router } from 'express';
import { createChat, deleteChat, getChatById, getUserChats, importChat, sendMessageInChat, updateChatTitle } from '../controllers/chatController.js';
import { protect } from '../middleware/authMiddleware.js';
import { limitAi } from '../middleware/rateLimits.js';

const router = Router();
router.use(protect);
router.route('/').get(getUserChats).post(createChat);
router.post('/import', importChat);
router.route('/:id').get(getChatById).delete(deleteChat);
router.post('/:id/message', limitAi, sendMessageInChat);
router.put('/:id/title', updateChatTitle);
export default router;
