import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { authService } from '../services/auth.service';
import { passwordService } from '../services/password.service';
import { asyncHandler } from '../middleware/error-handler';
import { authMiddleware } from '../middleware/auth';
import { handleValidationErrors } from '../utils/validators';

const router = Router();

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     description: Creates a new user account with authentication
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 8
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *     responses:
 *       201:
 *         description: User registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *                     tokens:
 *                       $ref: '#/components/schemas/AuthTokens'
 *       400:
 *         description: Validation error
 *       409:
 *         description: Email already exists
 */
router.post('/register', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Must be a valid email address'),
  body('password')
    .custom((value) => {
      const result = passwordService.validatePassword(value);
      if (!result.isValid) {
        throw new Error(result.errors.join(', '));
      }
      return true;
    }),
  body('firstName')
    .optional()
    .isString()
    .isLength({ min: 1, max: 100 })
    .trim()
    .withMessage('First name must be between 1 and 100 characters'),
  body('lastName')
    .optional()
    .isString()
    .isLength({ min: 1, max: 100 })
    .trim()
    .withMessage('Last name must be between 1 and 100 characters'),
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array().map(error => ({
        field: error.type === 'field' ? error.path : 'unknown',
        message: error.msg,
      })),
      requestId: req.id,
    });
  }

  const { email, password, firstName, lastName } = req.body;

  // TODO: Check if email already exists in database
  // TODO: Create user in database
  // TODO: Generate password hash
  
  const user = {
    id: 'temp-user-id',
    email,
    firstName,
    lastName,
    organizationId: 'default-org-id',
    roles: ['user'],
    permissions: ['user.read'],
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const tokens = await authService.generateTokens(user);

  res.status(201).json({
    success: true,
    data: {
      user,
      tokens,
    },
    requestId: req.id,
  });
}));

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login user
 *     description: Authenticate user and return access/refresh tokens
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/AuthTokens'
 *       401:
 *         description: Invalid credentials
 */
router.post('/login', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Must be a valid email address'),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array(),
      requestId: req.id,
    });
  }

  const { email, password } = req.body;

  // TODO: Find user by email
  // TODO: Verify password
  // TODO: Update last login
  
  // Mock user for testing
  const user = {
    id: 'temp-user-id',
    email,
    firstName: 'Test',
    lastName: 'User',
    organizationId: 'default-org-id',
    roles: ['user'],
    permissions: ['user.read'],
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const tokens = await authService.generateTokens(user);

  res.json({
    success: true,
    data: tokens,
    requestId: req.id,
  });
}));

/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     description: Use refresh token to get new access token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *       401:
 *         description: Invalid refresh token
 */
router.post('/refresh', [
  body('refreshToken')
    .notEmpty()
    .withMessage('Refresh token is required'),
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array(),
      requestId: req.id,
    });
  }

  const { refreshToken } = req.body;

  try {
    const tokens = await authService.refreshAccessToken(refreshToken);

    res.json({
      success: true,
      data: tokens,
      requestId: req.id,
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid refresh token',
      requestId: req.id,
    });
  }
}));

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Logout user
 *     description: Invalidate current tokens
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Logout successful
 */
router.post('/logout', authMiddleware, asyncHandler(async (req, res) => {
  // TODO: Add refresh token to blacklist
  // TODO: Log logout event
  
  res.json({
    success: true,
    message: 'Logged out successfully',
    requestId: req.id,
  });
}));

/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Request password reset
 *     description: Send password reset instructions to email
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Password reset email sent
 */
router.post('/forgot-password', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Must be a valid email address'),
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array(),
      requestId: req.id,
    });
  }

  const { email } = req.body;

  // TODO: Find user by email
  // TODO: Generate reset token
  // TODO: Send email with reset instructions
  // TODO: Log password reset request
  
  res.json({
    success: true,
    message: 'Password reset instructions sent to your email',
    requestId: req.id,
  });
}));

/**
 * @swagger
 * /api/auth/reset-password:
 *   post:
 *     summary: Reset password
 *     description: Reset password using reset token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - password
 *             properties:
 *               token:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password reset successful
 *       401:
 *         description: Invalid or expired reset token
 */
router.post('/reset-password', [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required'),
  body('password')
    .custom((value) => {
      const result = passwordService.validatePassword(value);
      if (!result.isValid) {
        throw new Error(result.errors.join(', '));
      }
      return true;
    }),
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array(),
      requestId: req.id,
    });
  }

  const { token, password } = req.body;

  // TODO: Verify reset token
  // TODO: Find user by reset token
  // TODO: Update password
  // TODO: Invalidate all refresh tokens for user
  // TODO: Log password reset event
  
  res.json({
    success: true,
    message: 'Password reset successful',
    requestId: req.id,
  });
}));

/**
 * @swagger
 * /api/auth/change-password:
 *   post:
 *     summary: Change password
 *     description: Change password for authenticated user
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Invalid current password
 */
router.post('/change-password', authMiddleware, [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .custom((value) => {
      const result = passwordService.validatePassword(value);
      if (!result.isValid) {
        throw new Error(result.errors.join(', '));
      }
      return true;
    }),
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array(),
      requestId: req.id,
    });
  }

  const { currentPassword, newPassword } = req.body;
  const userId = req.user?.id;

  // TODO: Verify current password
  // TODO: Check password history
  // TODO: Hash new password
  // TODO: Update password in database
  // TODO: Invalidate all refresh tokens
  // TODO: Log password change
  
  res.json({
    success: true,
    message: 'Password changed successfully',
    requestId: req.id,
  });
}));

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get current user profile
 *     description: Returns the authenticated user's profile
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 */
router.get('/me', authMiddleware, asyncHandler(async (req, res) => {
  // TODO: Get user from database
  
  res.json({
    success: true,
    data: req.user,
    requestId: req.id,
  });
}));

export { router as authRoutes };