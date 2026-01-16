import bcrypt from 'bcrypt';
import { prisma } from '@pbf/database';
import { logger } from '../utils/logger';
import { config } from '../config/app.config';

export class PasswordService {
  private static instance: PasswordService;

  private constructor() {}

  public static getInstance(): PasswordService {
    if (!PasswordService.instance) {
      PasswordService.instance = new PasswordService();
    }
    return PasswordService.instance;
  }

  /**
   * Hash password with bcrypt
   */
  async hashPassword(plainPassword: string): Promise<string> {
    const saltRounds = config.security.bcryptCostFactor;
    const hashedPassword = await bcrypt.hash(plainPassword, saltRounds);
    return hashedPassword;
  }

  /**
   * Verify password (timing-safe comparison)
   */
  async comparePassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  /**
   * Validate password strength
   */
  validatePassword(password: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const config = require('../config/app.config').config.password;

    // Check minimum length
    if (password.length < config.minLength) {
      errors.push(`Password must be at least ${config.minLength} characters long`);
    }

    // Check uppercase
    if (config.requireUppercase && !/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    // Check lowercase
    if (config.requireLowercase && !/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    // Check numbers
    if (config.requireNumbers && !/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    // Check symbols
    if (config.requireSymbols && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    // Check common passwords (optional, simple check)
    const commonPasswords = ['password', '12345678', 'qwerty', 'admin', 'letmein'];
    const lowerPassword = password.toLowerCase();
    if (commonPasswords.some(common => lowerPassword.includes(common))) {
      errors.push('Password is too common');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Check if password was used recently (password history)
   */
  async checkPasswordHistory(
    userId: string,
    newPassword: string
  ): Promise<{ valid: boolean; error?: string }> {
    // Get user with password history
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        passwordHash: true,
        previousPasswords: true,
      },
    });

    if (!user) {
      return { valid: false, error: 'User not found' };
    }

    // Check current password
    const isCurrentPassword = await this.comparePassword(newPassword, user.passwordHash);
    if (isCurrentPassword) {
      return { valid: false, error: 'Cannot reuse current password' };
    }

    // Check previous passwords in history
    const previousPasswords = user.previousPasswords || [];
    const historyCount = config.password.historyCount;
    
    // Check the most recent N passwords
    const passwordsToCheck = previousPasswords.slice(-historyCount);
    
    for (const previousHash of passwordsToCheck) {
      const isReused = await this.comparePassword(newPassword, previousHash);
      if (isReused) {
        return { 
          valid: false, 
          error: `Cannot reuse any of your last ${historyCount} passwords` 
        };
      }
    }

    return { valid: true };
  }

  /**
   * Update user password with validation
   */
  async updatePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; errors: string[] }> {
    const errors: string[] = [];

    try {
      // Get user
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        errors.push('User not found');
        return { success: false, errors };
      }

      // Check account lockout
      if (user.accountLockedUntil && user.accountLockedUntil > new Date()) {
        errors.push('Account is locked');
        return { success: false, errors };
      }

      // Verify current password
      const isPasswordValid = await this.comparePassword(currentPassword, user.passwordHash);
      if (!isPasswordValid) {
        errors.push('Current password is incorrect');
        return { success: false, errors };
      }

      // Validate new password strength
      const strengthValidation = this.validatePassword(newPassword);
      if (!strengthValidation.valid) {
        errors.push(...strengthValidation.errors);
        return { success: false, errors };
      }

      // Check password history
      const historyCheck = await this.checkPasswordHistory(userId, newPassword);
      if (!historyCheck.valid) {
        errors.push(historyCheck.error!);
        return { success: false, errors };
      }

      // Hash new password
      const newPasswordHash = await this.hashPassword(newPassword);

      // Update user with new password and history
      const previousPasswords = [
        ...(user.previousPasswords || []),
        user.passwordHash,
      ].slice(-config.password.historyCount);

      await prisma.user.update({
        where: { id: userId },
        data: {
          passwordHash: newPasswordHash,
          passwordChangedAt: new Date(),
          passwordExpiresAt: new Date(Date.now() + config.password.expirationDays * 24 * 60 * 60 * 1000),
          previousPasswords,
          failedLoginAttempts: 0,
        },
      });

      logger.info('Password updated successfully', { userId });

      return { success: true, errors: [] };
    } catch (error) {
      logger.error('Password update failed', { userId, error: error.message });
      errors.push('Failed to update password');
      return { success: false, errors };
    }
  }

  /**
   * Generate secure reset token
   */
  generateResetToken(): string {
    return require('crypto').randomBytes(32).toString('hex');
  }

  /**
   * Create password reset token for user
   */
  async createPasswordResetToken(userId: string): Promise<string> {
    const token = this.generateResetToken();
    const expiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    // Store token in database (not shown in schema for simplicity)
    // In production, create a PasswordResetToken model
    logger.info('Password reset token generated', { userId });

    return token;
  }

  /**
   * Reset password (without current password)
   */
  async resetPassword(
    userId: string,
    newPassword: string
  ): Promise<{ success: boolean; errors: string[] }> {
    const errors: string[] = [];

    try {
      // Get user
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        errors.push('User not found');
        return { success: false, errors };
      }

      // Validate new password strength
      const strengthValidation = this.validatePassword(newPassword);
      if (!strengthValidation.valid) {
        errors.push(...strengthValidation.errors);
        return { success: false, errors };
      }

      // Check password history
      const historyCheck = await this.checkPasswordHistory(userId, newPassword);
      if (!historyCheck.valid) {
        errors.push(historyCheck.error!);
        return { success: false, errors };
      }

      // Hash new password
      const newPasswordHash = await this.hashPassword(newPassword);

      // Update user with new password and history
      const previousPasswords = [
        ...(user.previousPasswords || []),
        user.passwordHash,
      ].slice(-config.password.historyCount);

      await prisma.user.update({
        where: { id: userId },
        data: {
          passwordHash: newPasswordHash,
          passwordChangedAt: new Date(),
          passwordExpiresAt: new Date(Date.now() + config.password.expirationDays * 24 * 60 * 60 * 1000),
          previousPasswords,
          failedLoginAttempts: 0,
          accountLockedUntil: null,
        },
      });

      logger.info('Password reset successfully', { userId });

      return { success: true, errors: [] };
    } catch (error) {
      logger.error('Password reset failed', { userId, error: error.message });
      errors.push('Failed to reset password');
      return { success: false, errors };
    }
  }

  /**
   * Check if password has expired
   */
  async isPasswordExpired(userId: string): Promise<{ expired: boolean; daysUntilExpiry?: number }> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        passwordExpiresAt: true,
        passwordChangedAt: true,
      },
    });

    if (!user || !user.passwordExpiresAt) {
      return { expired: false };
    }

    const now = new Date();
    const expiry = user.passwordExpiresAt;
    const diffMs = expiry.getTime() - now.getTime();
    const daysUntilExpiry = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    return {
      expired: expiry <= now,
      daysUntilExpiry: daysUntilExpiry > 0 ? daysUntilExpiry : 0,
    };
  }
}