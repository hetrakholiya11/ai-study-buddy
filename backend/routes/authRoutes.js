import { Router } from 'express';
import {
  registerUser, loginUser, logoutUser, getUserProfile, updateUserProfile, updateUserStats,
  requestPasswordReset, resetPassword,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { limitLogin, limitRegistration, limitReset } from '../middleware/rateLimits.js';

const router = Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

router.post('/register', limitRegistration, registerUser);
router.post('/login', limitLogin, loginUser);
router.post('/password-reset', limitReset, requestPasswordReset);
router.post('/password-reset/confirm', limitReset, resetPassword);
router.post('/logout', protect, logoutUser);
router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, updateUserProfile);
router.put('/stats', protect, updateUserStats);

export default router;
