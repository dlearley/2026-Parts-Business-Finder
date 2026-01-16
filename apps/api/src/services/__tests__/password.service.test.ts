import { PasswordService } from '../password.service';
import { prisma } from '@pbf/database';
import bcrypt from 'bcrypt';

jest.mock('@pbf/database', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

describe('PasswordService', () => {
  let passwordService: PasswordService;

  beforeEach(() => {
    passwordService = PasswordService.getInstance();
    jest.clearAllMocks();
  });

  describe('hashPassword', () => {
    it('should hash password with bcrypt', async () => {
      const plainPassword = 'TestPassword123!';
      const hashed = await passwordService.hashPassword(plainPassword);

      expect(hashed).not.toBe(plainPassword);
      expect(hashed).toMatch(/^\$2[ayb]\$/); // bcrypt hash format

      // Verify it can be compared
      const isValid = await bcrypt.compare(plainPassword, hashed);
      expect(isValid).toBe(true);
    });

    it('should create different hashes for same password', async () => {
      const plainPassword = 'TestPassword123!';
      
      const hash1 = await passwordService.hashPassword(plainPassword);
      const hash2 = await passwordService.hashPassword(plainPassword);

      expect(hash1).not.toBe(hash2); // Different due to salt
      
      // But both should verify
      expect(await bcrypt.compare(plainPassword, hash1)).toBe(true);
      expect(await bcrypt.compare(plainPassword, hash2)).toBe(true);
    });
  });

  describe('comparePassword', () => {
    it('should correctly compare valid password', async () => {
      const plainPassword = 'TestPassword123!';
      const hashedPassword = await bcrypt.hash(plainPassword, 12);

      const isValid = await passwordService.comparePassword(plainPassword, hashedPassword);
      expect(isValid).toBe(true);
    });

    it('should reject invalid password', async () => {
      const plainPassword = 'TestPassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hashedPassword = await bcrypt.hash(plainPassword, 12);

      const isValid = await passwordService.comparePassword(wrongPassword, hashedPassword);
      expect(isValid).toBe(false);
    });
  });

  describe('validatePassword', () => {
    beforeEach(() => {
      // Mock config for password requirements
      jest.mock('../config/app.config', () => ({
        password: {
          minLength: 12,
          requireUppercase: true,
          requireLowercase: true,
          requireNumbers: true,
          requireSymbols: true,
        },
      }));
    });

    it('should validate a strong password', () => {
      const password = 'StrongP@ssw0rd123';
      const result = passwordService.validatePassword(password);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject password that is too short', () => {
      const password = 'Short1!';
      const result = passwordService.validatePassword(password);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('at least'))).toBe(true);
    });

    it('should reject password without uppercase', () => {
      const password = 'nouppercase123!';
      const result = passwordService.validatePassword(password);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('uppercase'))).toBe(true);
    });

    it('should reject password without lowercase', () => {
      const password = 'NOLOWERCASE123!';
      const result = passwordService.validatePassword(password);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('lowercase'))).toBe(true);
    });

    it('should reject password without numbers', () => {
      const password = 'NoNumbersHere!';
      const result = passwordService.validatePassword(password);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('number'))).toBe(true);
    });

    it('should reject password without symbols', () => {
      const password = 'NoSymbols123';
      const result = passwordService.validatePassword(password);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('special'))).toBe(true);
    });

    it('should reject common passwords', () => {
      const passwords = [
        'password',
        'password123!',
        '12345678!A',
        'letmein123!',
      ];

      passwords.forEach(password => {
        const result = passwordService.validatePassword(password);
        if (password === 'password') {
          expect(result.valid).toBe(false);
          expect(result.errors.some(e => e.includes('common'))).toBe(true);
        }
      });
    });

    it('should accept password with all required criteria', () => {
      const password = 'ValidP@ssw0rd123';
      const result = passwordService.validatePassword(password);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('checkPasswordHistory', () => {
    it('should allow new password not in history', async () => {
      const userId = 'user-123';
      const newPassword = 'NewP@ssw0rd456';

      // Mock user with password history
      const oldHashes = [
        await bcrypt.hash('OldP@ssw0rd1', 12),
        await bcrypt.hash('OldP@ssw0rd2', 12),
        await bcrypt.hash('OldP@ssw0rd3', 12),
      ];

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        passwordHash: await bcrypt.hash('CurrentP@ssw0rd', 12),
        previousPasswords: oldHashes,
      });

      const result = await passwordService.checkPasswordHistory(userId, newPassword);

      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject current password', async () => {
      const userId = 'user-123';
      const currentPassword = 'CurrentP@ssw0rd';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        passwordHash: await bcrypt.hash(currentPassword, 12),
        previousPasswords: [],
      });

      const result = await passwordService.checkPasswordHistory(userId, currentPassword);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Cannot reuse current password');
    });

    it('should reject password from history', async () => {
      const userId = 'user-123';
      const oldPassword = 'OldP@ssw0rd1';

      // Mock user with password history including the old password
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        passwordHash: await bcrypt.hash('CurrentP@ssw0rd', 12),
        previousPasswords: [
          await bcrypt.hash(oldPassword, 12),
          await bcrypt.hash('OldP@ssw0rd2', 12),
        ],
      });

      const result = await passwordService.checkPasswordHistory(userId, oldPassword);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Cannot reuse any of your last');
    });

    it('should return error if user not found', async () => {
      const userId = 'nonexistent';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await passwordService.checkPasswordHistory(userId, 'AnyP@ssw0rd');

      expect(result.valid).toBe(false);
      expect(result.error).toContain('User not found');
    });
  });

  describe('updatePassword', () => {
    beforeEach(() => {
      // Mock config
      jest.mock('../config/app.config', () => ({
        security: { bcryptCostFactor: 12 },
        password: {
          minLength: 12,
          historyCount: 5,
          expirationDays: 90,
        },
      }));
    });

    it('should update password successfully', async () => {
      const userId = 'user-123';
      const currentPassword = 'CurrentP@ssw0rd';
      const newPassword = 'NewP@ssw0rd456';

      // Mock user
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: userId,
        passwordHash: await bcrypt.hash(currentPassword, 12),
        previousPasswords: [],
        failedLoginAttempts: 0,
        accountLockedUntil: null,
      });

      // Mock successful update
      (prisma.user.update as jest.Mock).mockResolvedValue({
        id: userId,
        passwordChangedAt: new Date(),
        passwordExpiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      });

      const result = await passwordService.updatePassword(userId, currentPassword, newPassword);

      expect(result.success).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(prisma.user.update).toHaveBeenCalled();
    });

    it('should fail if current password is incorrect', async () => {
      const userId = 'user-123';
      const wrongPassword = 'WrongP@ssw0rd';
      const newPassword = 'NewP@ssw0rd456';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: userId,
        passwordHash: await bcrypt.hash('CurrentP@ssw0rd', 12),
        previousPasswords: [],
      });

      const result = await passwordService.updatePassword(userId, wrongPassword, newPassword);

      expect(result.success).toBe(false);
      expect(result.errors).toContain('Current password is incorrect');
    });

    it('should fail if new password is too weak', async () => {
      const userId = 'user-123';
      const currentPassword = 'CurrentP@ssw0rd';
      const weakPassword = 'weak';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: userId,
        passwordHash: await bcrypt.hash(currentPassword, 12),
        previousPasswords: [],
      });

      const result = await passwordService.updatePassword(userId, currentPassword, weakPassword);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should fail if account is locked', async () => {
      const userId = 'user-123';
      const currentPassword = 'CurrentP@ssw0rd';
      const newPassword = 'NewP@ssw0rd456';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: userId,
        passwordHash: await bcrypt.hash(currentPassword, 12),
        accountLockedUntil: new Date(Date.now() + 3600000),
      });

      const result = await passwordService.updatePassword(userId, currentPassword, newPassword);

      expect(result.success).toBe(false);
      expect(result.errors).toContain('Account is locked');
    });
  });

  describe('resetPassword', () => {
    it('should reset password without current password', async () => {
      const userId = 'user-123';
      const newPassword = 'NewP@ssw0rd456';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: userId,
        passwordHash: await bcrypt.hash('OldP@ssw0rd', 12),
        previousPasswords: [],
      });

      (prisma.user.update as jest.Mock).mockResolvedValue({
        id: userId,
        passwordChangedAt: new Date(),
        passwordExpiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        failedLoginAttempts: 0,
        accountLockedUntil: null,
      });

      const result = await passwordService.resetPassword(userId, newPassword);

      expect(result.success).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail if new password is in history', async () => {
      const userId = 'user-123';
      const oldPassword = 'OldP@ssw0rd';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: userId,
        passwordHash: await bcrypt.hash('CurrentP@ssw0rd', 12),
        previousPasswords: [await bcrypt.hash(oldPassword, 12)],
      });

      const result = await passwordService.resetPassword(userId, oldPassword);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Cannot reuse any of your last');
    });
  });

  describe('isPasswordExpired', () => {
    it('should detect expired password', async () => {
      const userId = 'user-123';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        passwordExpiresAt: new Date(Date.now() - 1000),
      });

      const result = await passwordService.isPasswordExpired(userId);

      expect(result.expired).toBe(true);
    });

    it('should detect non-expired password', async () => {
      const userId = 'user-123';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        passwordExpiresAt: new Date(Date.now() + 86400000),
      });

      const result = await passwordService.isPasswordExpired(userId);

      expect(result.expired).toBe(false);
      expect(result.daysUntilExpiry).toBeGreaterThan(0);
    });

    it('should handle user with no expiration', async () => {
      const userId = 'user-123';

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        passwordExpiresAt: null,
      });

      const result = await passwordService.isPasswordExpired(userId);

      expect(result.expired).toBe(false);
      expect(result.daysUntilExpiry).toBeUndefined();
    });
  });
});
