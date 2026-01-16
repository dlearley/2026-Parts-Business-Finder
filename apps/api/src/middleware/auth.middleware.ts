import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { prisma } from '@pbf/database';

import { AuthService } from '../services/auth.service';
import { TokenPayload, AuthenticatedUser } from '../types/auth.types';
import { SecurityAuditService } from '../services/security-audit.service';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  token?: string;
  requestId?: string;
}

export interface UserContext {
  id: string;
  email: string;
  organizationId: string;
  roles: string[];
}

export class AuthMiddleware {
  private static instance: AuthMiddleware;
  private authService: AuthService;
  private auditService: SecurityAuditService;

  private constructor() {
    this.authService = AuthService.getInstance();
    this.auditService = SecurityAuditService.getInstance();
  }

  public static getInstance(): AuthMiddleware {
    if (!AuthMiddleware.instance) {
      AuthMiddleware.instance = new AuthMiddleware();
    }
    return AuthMiddleware.instance;
  }

  /**
   * Require authentication middleware
   * Verifies JWT token from Authorization header
   */
  requireAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = this.extractToken(req);

      if (!token) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'No token provided',
        });
        return;
      }

      // Verify token
      const payload = await this.authService.verifyAccessToken(token);
      
      // Attach user context to request
      req.user = {
        id: payload.sub,
        email: payload.email,
        organizationId: payload.organizationId,
        roles: payload.roles,
      };
      req.token = token;

      // Log successful authentication for tracking
      logger.debug('User authenticated', { userId: payload.sub });
      
      next();
    } catch (error) {
      logger.warn('Authentication failed', { error: error.message });
      
      this.auditService.logAuthentication(
        'failed_login',
        null,
        null,
        'failed',
        req.ip,
        req.get('user-agent'),
        error.message
      );

      if (error.name === 'TokenExpiredError') {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Token expired',
          message: 'Your session has expired. Please log in again.',
        });
      } else if (error.name === 'JsonWebTokenError') {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Invalid token',
          message: 'The token provided is invalid.',
        });
      } else {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication failed',
          message: 'Unable to authenticate with the provided token.',
        });
      }
    }
  };

  /**
   * Optional authentication (doesn't fail if no token)
   */
  optionalAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = this.extractToken(req);

      if (token) {
        const payload = await this.authService.verifyAccessToken(token);
        req.user = {
          id: payload.sub,
          email: payload.email,
          organizationId: payload.organizationId,
          roles: payload.roles,
        };
        req.token = token;
      }

      next();
    } catch (error) {
      // Continue without authentication
      logger.debug('Optional auth failed, continuing without user', { error: error.message });
      next();
    }
  };

  /**
   * Extract JWT token from Authorization header
   */
  private extractToken(req: Request): string | null {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }

    return authHeader.substring(7); // Remove 'Bearer ' prefix
  }

  /**
   * Extract token from Authorization header (public method for controller use)
   */
  extractTokenFromRequest(req: Request): string | null {
    return this.extractToken(req);
  }

  /**
   * Verify and get user context from token
   */
  async verifyToken(token: string): Promise<UserContext | null> {
    try {
      const payload = await this.authService.verifyAccessToken(token);
      return {
        id: payload.sub,
        email: payload.email,
        organizationId: payload.organizationId,
        roles: payload.roles,
      };
    } catch (error) {
      logger.debug('Token verification failed', { error: error.message });
      return null;
    }
  }

  /**
   * Get user information from token
   */
  async getUserFromToken(token: string): Promise<UserContext | null> {
    return this.verifyToken(token);
  }

  /**
   * Refresh token middleware (for use in controller)
   */
  async refreshTokens(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const result = await this.authService.refreshTokens(refreshToken);
      return {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      };
    } catch (error) {
      logger.error('Token refresh failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Logout handler
   */
  async logout(accessToken: string, refreshToken?: string): Promise<void> {
    try {
      await this.authService.logout(accessToken, refreshToken);
      logger.info('User logged out successfully');
    } catch (error) {
      logger.error('Logout failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Check if a specific path requires authentication
   */
  static isPublicPath(path: string): boolean {
    const publicPaths = [
      '/api/v1/health',
      '/api/v1/auth/login',
      '/api/v1/auth/register',
      '/api/v1/auth/refresh',
      '/api/v1/auth/forgot-password',
      '/api/v1/auth/reset-password',
      '/api/v1/auth/verify-email',
      '/api/docs',
      '/api/swagger',
    ];

    // Most OAuth/SSO endpoints should be considered public as well
    const oauthPaths = [
      '/api/v1/auth/oauth',
      '/api/v1/auth/callback',
      '/api/v1/auth/sso',
    ];

    return [...publicPaths, ...oauthPaths].some(publicPath =>
      path.startsWith(publicPath)
    );
  }

  /**
   * Generate secure token for testing
   */
  generateTestToken(userId: string): string {
    const jwt = require('jsonwebtoken');
    return jwt.sign(
      {
        sub: userId,
        email: 'test@example.com',
        organizationId: 'test-org',
        roles: ['user'],
      },
      this.authService['config'].jwt.accessSecret,
      {
        expiresIn: '1h',
      }
    );
  }
}

// Export singleton instance
export const authMiddleware = AuthMiddleware.getInstance();