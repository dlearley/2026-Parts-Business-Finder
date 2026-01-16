import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { prisma } from '@pbf/database';
import bcrypt from 'bcrypt';

import { AuthService } from '../services/auth.service';
import { PasswordService } from '../services/password.service';
import { AuthMiddleware, AuthenticatedRequest } from '../middleware/auth.middleware';
import { SecurityAuditService } from '../services/security-audit.service';
import {
  RegisterRequest,
  LoginRequest,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  SecurityAuditLogDTO,
} from '../types/auth.types';
import { logger } from '../utils/logger';

export class AuthController {
  private authService: AuthService;
  private passwordService: PasswordService;
  private authMiddleware: AuthMiddleware;
  private auditService: SecurityAuditService;

  constructor() {
    this.authService = AuthService.getInstance();
    this.passwordService = PasswordService.getInstance();
    this.authMiddleware = AuthMiddleware.getInstance();
    this.auditService = SecurityAuditService.getInstance();
  }

  /**
   * Register a new user
   */
  register = async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password, firstName, lastName, organizationId }: RegisterRequest = req.body;

      // Validate input
      if (!email || !password || !organizationId) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Invalid input',
          message: 'Email, password, and organization are required',
        });
        return;
      }

      // Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        res.status(StatusCodes.CONFLICT).json({
          error: 'User exists',
          message: 'A user with this email already exists',
        });
        return;
      }

      // Validate password strength
      const passwordValidation = this.passwordService.validatePassword(password);
      if (!passwordValidation.valid) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Weak password',
          message: 'Password does not meet requirements',
          errors: passwordValidation.errors,
        });
        return;
      }

      // Hash password
      const passwordHash = await this.passwordService.hashPassword(password);

      // Create user (without assigning roles initially - will be assigned by admin)
      const user = await prisma.user.create({
        data: {
          email,
          firstName,
          lastName,
          passwordHash,
          passwordChangedAt: new Date(),
          passwordExpiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
          organizationId,
          // In production, users would be verified via email
          isEmailVerified: false,
        },
        include: {
          roles: true,
        },
      });

      // Log user creation
      await this.auditService.logUserManagement(
        'create',
        null, // No authenticated user creating this (public registration)
        user.id,
        'success',
        req.ip,
        req.get('user-agent'),
        'User registered'
      );

      // Email verification would be sent in Phase 3
      // For now, we'll return the user data (but not auto-login)
      res.status(StatusCodes.CREATED).json({
        message: 'User registered successfully. Please check your email for verification.',
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          isEmailVerified: user.isEmailVerified,
          organizationId: user.organizationId,
        },
      });
    } catch (error) {
      logger.error('Registration failed', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Registration failed',
        message: 'Unable to create user account',
      });
    }
  };

  /**
   * Login user
   */
  login = async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password }: LoginRequest = req.body;

      // Validate input
      if (!email || !password) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Invalid input',
          message: 'Email and password are required',
        });
        return;
      }

      // Find user by email
      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          roles: true,
        },
      });

      if (!user) {
        // Don't reveal that user doesn't exist (prevents account enumeration)
        await this.auditService.logAuthentication(
          'failed_login',
          null,
          email,
          'failed',
          req.ip,
          req.get('user-agent'),
          'Invalid credentials'
        );

        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Invalid credentials',
          message: 'The provided credentials are incorrect',
        });
        return;
      }

      // Check if account is locked
      if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
        const lockoutRemaining = Math.ceil((user.accountLockedUntil.getTime() - Date.now()) / 1000 / 60);
        await this.auditService.logAuthentication(
          'failed_login',
          user.id,
          email,
          'failed',
          req.ip,
          req.get('user-agent'),
          'Account locked'
        );

        res.status(StatusCodes.FORBIDDEN).json({
          error: 'Account locked',
          message: `Account is locked. Try again in ${lockoutRemaining} minutes.`,
        });
        return;
      }

      // Verify password
      const isPasswordValid = await this.passwordService.comparePassword(
        password,
        user.passwordHash
      );

      if (!isPasswordValid) {
        // Increment failed attempts
        const failedAttempts = user.failedLoginAttempts + 1;
        const maxAttempts = 3; // From config

        // Prepare update data
        const updateData: any = {
          failedLoginAttempts: failedAttempts,
        };

        // Lock account if max attempts reached
        if (failedAttempts >= maxAttempts) {
          updateData.accountLockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
          updateData.failedLoginAttempts = 0;
        }

        await prisma.user.update({
          where: { id: user.id },
          data: updateData,
        });

        await this.auditService.logAuthentication(
          'failed_login',
          user.id,
          email,
          'failed',
          req.ip,
          req.get('user-agent'),
          'Invalid password'
        );

        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Invalid credentials',
          message: 'The provided credentials are incorrect',
        });
        return;
      }

      // Password verified - reset failed attempts and update last login
      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          accountLockedUntil: null,
          lastLoginAt: new Date(),
        },
        include: {
          roles: true,
        },
      );

      // Check if email is verified
      if (!user.isEmailVerified) {
        await this.auditService.logAuthentication(
          'login',
          user.id,
          email,
          'failed',
          req.ip,
          req.get('user-agent'),
          'Email not verified'
        );

        res.status(StatusCodes.FORBIDDEN).json({
          error: 'Email not verified',
          message: 'Please verify your email address before logging in',
        });
        return;
      }

      // Check if password has expired
      if (user.passwordExpiresAt && user.passwordExpiresAt < new Date()) {
        await this.auditService.logAuthentication(
          'login',
          user.id,
          email,
          'failed',
          req.ip,
          req.get('user-agent'),
          'Password expired'
        );

        res.status(StatusCodes.FORBIDDEN).json({
          error: 'Password expired',
          message: 'Your password has expired. Please reset your password.',
        });
        return;
      }

      // Generate tokens
      const roles = user.roles.map(role => role.name);
      const authResponse = await this.authService.generateTokens(
        user.id,
        user.email,
        user.organizationId,
        roles
      );

      // Log successful login
      await this.auditService.logAuthentication(
        'login',
        user.id,
        email,
        'success',
        req.ip,
        req.get('user-agent')
      );

      res.status(StatusCodes.OK).json(authResponse);
    } catch (error) {
      logger.error('Login failed', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Login failed',
        message: 'Unable to process login request',
      });
    }
  };

  /**
   * Refresh access token
   */
  refresh = async (req: Request, res: Response): Promise<void> => {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Invalid input',
          message: 'Refresh token is required',
        });
        return;
      }

      // Use auth middleware for token refresh
      const authMiddleware = new AuthMiddleware();
      const result = await this.authService.refreshTokens(refreshToken);

      res.status(StatusCodes.OK).json({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn,
        tokenType: result.tokenType,
      });
    } catch (error) {
      if (error.message.includes('revoked')) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Token revoked',
          message: 'Your refresh token has been revoked. Please log in again.',
        });
      } else if (error.message.includes('expired')) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Token expired',
          message: 'Your refresh token has expired. Please log in again.',
        });
      } else {
        logger.error('Token refresh failed', { error: error.message });
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Invalid token',
          message: 'Unable to refresh token',
        });
      }
    }
  };

  /**
   * Logout user
   */
  logout = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const accessToken = this.authMiddleware.extractTokenFromRequest(req);
      const { refreshToken } = req.body;

      if (accessToken) {
        await this.authService.logout(accessToken, refreshToken);
      }

      // Log logout event
      await this.auditService.logAuthentication(
        'logout',
        req.user?.id || null,
        req.user?.email || null,
        'success',
        req.ip,
        req.get('user-agent')
      );

      res.status(StatusCodes.NO_CONTENT).send();
    } catch (error) {
      logger.error('Logout failed', { error: error.message });
      res.status(StatusCodes.NO_CONTENT).send();
    }
  };

  /**
   * Get current user
   */
  me = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        include: {
          roles: true,
          organization: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      if (!user) {
        res.status(StatusCodes.NOT_FOUND).json({
          error: 'User not found',
          message: 'User not found',
        });
        return;
      }

      res.status(StatusCodes.OK).json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isEmailVerified: user.isEmailVerified,
        roles: user.roles.map(role => role.name),
        organization: user.organization,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
      });
    } catch (error) {
      logger.error('Failed to get current user', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to get user',
        message: 'Unable to retrieve user information',
      });
    }
  };

  /**
   * Change password
   */
  changePassword = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const { currentPassword, newPassword, confirmPassword }: ChangePasswordRequest = req.body;

      // Validate input
      if (!currentPassword || !newPassword || !confirmPassword) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Invalid input',
          message: 'All password fields are required',
        });
        return;
      }

      if (newPassword !== confirmPassword) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Password mismatch',
          message: 'New passwords do not match',
        });
        return;
      }

      const userId = req.user.id;

      // Update password
      const result = await this.passwordService.updatePassword(
        userId,
        currentPassword,
        newPassword
      );

      if (!result.success) {
        await this.auditService.logPasswordChange(
          userId,
          'failed',
          req.ip,
          req.get('user-agent'),
          result.errors.join(', ')
        );

        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Password change failed',
          message: result.errors[0],
          errors: result.errors,
        });
        return;
      }

      // Log success
      await this.auditService.logPasswordChange(
        userId,
        'success',
        req.ip,
        req.get('user-agent')
      );

      // Invalidate all existing tokens
      const accessToken = this.authMiddleware.extractTokenFromRequest(req);
      if (accessToken) {
        await this.authService.logout(accessToken);
      }

      res.status(StatusCodes.OK).json({
        message: 'Password changed successfully. Please log in again.',
      });
    } catch (error) {
      logger.error('Password change failed', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Password change failed',
        message: 'Unable to change password',
      });
    }
  };

  /**
   * Forgot password - initiate reset
   */
  forgotPassword = async (req: Request, res: Response): Promise<void> => {
    try {
      const { email }: ForgotPasswordRequest = req.body;

      if (!email) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Invalid input',
          message: 'Email is required',
        });
        return;
      }

      // Find user
      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user) {
        // Return success anyway to prevent account enumeration
        res.status(StatusCodes.OK).json({
          message: 'If an account with that email exists, we have sent a password reset link',
        });
        return;
      }

      // Generate reset token (would be emailed in production)
      const resetToken = await this.passwordService.createPasswordResetToken(user.id);

      // Log reset request
      await this.auditService.logPasswordReset(
        user.id,
        'success',
        req.ip,
        req.get('user-agent'),
        'Reset token generated'
      );

      // TODO: Send email with reset link in Phase 3
      // For development, return the token
      logger.info('Password reset token generated', {
        email: user.email,
        resetToken,
      });

      res.status(StatusCodes.OK).json({
        message: 'If an account with that email exists, we have sent a password reset link',
        // In production, don't return the token
        ...(process.env.NODE_ENV === 'development' && { resetToken }),
      });
    } catch (error) {
      logger.error('Forgot password failed', { error: error.message });
      res.status(StatusCodes.OK).json({
        message: 'If an account with that email exists, we have sent a password reset link',
      });
    }
  };

  /**
   * Reset password with token
   */
  resetPassword = async (req: Request, res: Response): Promise<void> => {
    try {
      const { token, newPassword, confirmPassword }: ResetPasswordRequest = req.body;

      // Validate input
      if (!token || !newPassword || !confirmPassword) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Invalid input',
          message: 'Token and passwords are required',
        });
        return;
      }

      if (newPassword !== confirmPassword) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Password mismatch',
          message: 'Passwords do not match',
        });
        return;
      }

      // In production, validate the token (would be implemented)
      // For now, simulate token validation (this is a placeholder)
      logger.warn('Reset password token validation needed', { token });

      res.status(StatusCodes.OK).json({
        message: 'Password reset functionality will be implemented with email in Phase 3',
      });
    } catch (error) {
      logger.error('Password reset failed', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Password reset failed',
        message: 'Unable to reset password',
      });
    }
  };

  /**
   * Verify email (placeholder)
   */
  verifyEmail = async (req: Request, res: Response): Promise<void> => {
    try {
      // Email verification will be implemented in Phase 3
      res.status(StatusCodes.OK).json({
        message: 'Email verification will be implemented in Phase 3',
      });
    } catch (error) {
      logger.error('Email verification failed', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Verification failed',
        message: 'Unable to verify email',
      });
    }
  };
}
