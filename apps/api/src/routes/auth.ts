import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '@pbf/database';
import { config } from '@pbf/config';
import { ApiResponse, LoginRequest, RegisterRequest, AuthTokens, JwtPayload } from '@pbf/types';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/),
  body('firstName').optional().isString().isLength({ min: 1, max: 50 }),
  body('lastName').optional().isString().isLength({ min: 1, max: 50 }),
  body('organizationName').optional().isString().isLength({ min: 1, max: 100 }),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input data',
          details: errors.array(),
        },
      };
      return res.status(400).json(response);
    }

    const { email, password, firstName, lastName, organizationName }: RegisterRequest = req.body;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'USER_ALREADY_EXISTS',
          message: 'User with this email already exists',
        },
      };
      return res.status(409).json(response);
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, config.security.bcryptRounds);

    // Create organization if provided
    let organizationId: string | undefined;
    if (organizationName) {
      const organization = await prisma.organization.create({
        data: {
          name: organizationName,
          tier: 'FREE',
          status: 'PENDING',
        },
      });
      organizationId = organization.id;
    }

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        organizationId,
        role: 'USER',
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        organizationId: true,
        createdAt: true,
      },
    });

    // Generate tokens
    const tokens = generateTokens(user.id, user.email, user.role, user.organizationId);

    const response: ApiResponse<{ user: typeof user; tokens: AuthTokens }> = {
      success: true,
      data: {
        user,
        tokens,
      },
    };

    res.status(201).json(response);
  } catch (error) {
    console.error('Registration error:', error);
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'REGISTRATION_FAILED',
        message: 'Failed to register user',
      },
    };
    res.status(500).json(response);
  }
});

/**
 * POST /api/auth/login
 * Authenticate user and return tokens
 */
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 1 }),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input data',
          details: errors.array(),
        },
      };
      return res.status(400).json(response);
    }

    const { email, password }: LoginRequest = req.body;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            tier: true,
            status: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      };
      return res.status(401).json(response);
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      };
      return res.status(401).json(response);
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Generate tokens
    const tokens = generateTokens(user.id, user.email, user.role, user.organizationId);

    // Remove password hash from response
    const { passwordHash, ...userWithoutPassword } = user;

    const response: ApiResponse<{ user: typeof userWithoutPassword; tokens: AuthTokens }> = {
      success: true,
      data: {
        user: userWithoutPassword,
        tokens,
      },
    };

    res.json(response);
  } catch (error) {
    console.error('Login error:', error);
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'LOGIN_FAILED',
        message: 'Failed to authenticate user',
      },
    };
    res.status(500).json(response);
  }
});

/**
 * POST /api/auth/refresh
 * Refresh access token
 */
router.post('/refresh', [
  body('refreshToken').isString().isLength({ min: 1 }),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input data',
          details: errors.array(),
        },
      };
      return res.status(400).json(response);
    }

    const { refreshToken } = req.body;

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret) as JwtPayload;
    
    // Get user
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });

    if (!user || !user.isActive) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired refresh token',
        },
      };
      return res.status(401).json(response);
    }

    // Generate new tokens
    const tokens = generateTokens(user.id, user.email, user.role, user.organizationId);

    const response: ApiResponse<{ tokens: AuthTokens }> = {
      success: true,
      data: { tokens },
    };

    res.json(response);
  } catch (error) {
    console.error('Token refresh error:', error);
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid or expired refresh token',
      },
    };
    res.status(401).json(response);
  }
});

/**
 * POST /api/auth/logout
 * Invalidate refresh token (placeholder for now)
 */
router.post('/logout', (req: Request, res: Response) => {
  // In a real implementation, you might want to blacklist the refresh token
  // For now, we'll just return success and let the client handle token cleanup
  
  const response: ApiResponse = {
    success: true,
    data: { message: 'Logged out successfully' },
  };
  res.json(response);
});

/**
 * Generate JWT tokens
 */
function generateTokens(
  userId: string,
  email: string,
  role: string,
  organizationId?: string,
): AuthTokens {
  const payload: JwtPayload = {
    userId,
    email,
    role,
    organizationId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + (15 * 60), // 15 minutes
  };

  const accessToken = jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });

  const refreshToken = jwt.sign(
    { ...payload, tokenId: uuidv4() },
    config.jwt.refreshSecret,
    {
      expiresIn: config.jwt.refreshExpiresIn,
    },
  );

  return {
    accessToken,
    refreshToken,
    expiresIn: 15 * 60, // 15 minutes in seconds
    tokenType: 'Bearer',
  };
}

export default router;