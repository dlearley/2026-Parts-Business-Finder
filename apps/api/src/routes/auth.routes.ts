import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { rateLimitMiddleware } from '../middleware/rate-limit.middleware';

const router = Router();

// Rate limit authentication endpoints
const authRateLimit = rateLimitMiddleware.createAuthRateLimiter();
const refreshRateLimit = rateLimitMiddleware.createRefreshRateLimiter();

// Public routes
router.post('/register', authRateLimit, authController.register);
router.post('/login', authRateLimit, authController.login);
router.post('/refresh', refreshRateLimit, authController.refresh);
router.post('/forgot-password', authRateLimit, authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.post('/verify-email', authController.verifyEmail);

// Protected routes
router.get('/me', authMiddleware.requireAuth, authController.me);
router.post('/logout', authMiddleware.requireAuth, authController.logout);
router.post('/change-password', authMiddleware.requireAuth, authController.changePassword);

export default router;
