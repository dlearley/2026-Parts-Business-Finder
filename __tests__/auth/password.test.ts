import { describe, it, expect, beforeEach } from '@jest/globals';
import { UserService } from '@/services/user.service';
import { EncryptionService } from '@/lib/security/encryption';

describe('Password Security', () => {
  beforeEach(() => {
    UserService['users'].clear();
    UserService['emailIndex'].clear();
  });

  describe('Password Hashing', () => {
    it('should hash password with bcrypt', async () => {
      const password = 'TestPassword123!';
      const hash = await UserService.hashPassword(password);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(50);
    });

    it('should generate different hashes for same password', async () => {
      const password = 'TestPassword123!';
      const hash1 = await UserService.hashPassword(password);
      const hash2 = await UserService.hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });

    it('should verify correct password', async () => {
      const password = 'TestPassword123!';
      const hash = await UserService.hashPassword(password);
      const isValid = await UserService.verifyPassword(password, hash);

      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'TestPassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hash = await UserService.hashPassword(password);
      const isValid = await UserService.verifyPassword(wrongPassword, hash);

      expect(isValid).toBe(false);
    });

    it('should handle empty passwords', async () => {
      const password = '';
      const hash = await UserService.hashPassword(password);
      const isValid = await UserService.verifyPassword('', hash);

      expect(isValid).toBe(true);
    });

    it('should handle special characters in passwords', async () => {
      const password = '!@#$%^&*()_+-=[]{}|;:,.<>?';
      const hash = await UserService.hashPassword(password);
      const isValid = await UserService.verifyPassword(password, hash);

      expect(isValid).toBe(true);
    });

    it('should handle Unicode characters in passwords', async () => {
      const password = 'パスワード123!🔐';
      const hash = await UserService.hashPassword(password);
      const isValid = await UserService.verifyPassword(password, hash);

      expect(isValid).toBe(true);
    });

    it('should handle very long passwords', async () => {
      const password = 'a'.repeat(100) + 'A1!';
      const hash = await UserService.hashPassword(password);
      const isValid = await UserService.verifyPassword(password, hash);

      expect(isValid).toBe(true);
    });
  });

  describe('Password Strength Validation', () => {
    it('should require minimum 8 characters', () => {
      const result = UserService.validatePasswordStrength('Short1!');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must be at least 8 characters long');
    });

    it('should require uppercase letter', () => {
      const result = UserService.validatePasswordStrength('lowercase123!');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one uppercase letter');
    });

    it('should require lowercase letter', () => {
      const result = UserService.validatePasswordStrength('UPPERCASE123!');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one lowercase letter');
    });

    it('should require number', () => {
      const result = UserService.validatePasswordStrength('NoNumbers!');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one number');
    });

    it('should require special character', () => {
      const result = UserService.validatePasswordStrength('NoSpecialChars123');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one special character');
    });

    it('should accept strong password', () => {
      const result = UserService.validatePasswordStrength('StrongPassword123!');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject all requirements missing', () => {
      const result = UserService.validatePasswordStrength('weak');
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should accept password with all requirements', () => {
      const result = UserService.validatePasswordStrength('ComplexP@ssw0rd2024!');
      expect(result.valid).toBe(true);
    });

    it('should handle edge case with exactly 8 characters', () => {
      const result = UserService.validatePasswordStrength('Pass1a@b');
      expect(result.valid).toBe(true);
    });
  });

  describe('Password Change', () => {
    it('should allow user to change password', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'OldPassword123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      const user = await UserService.createUser(userData);

      await UserService.updatePassword(user.id, {
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword456!',
      });

      const updatedUser = UserService.findById(user.id);
      const isValidNew = await UserService.verifyPassword('NewPassword456!', updatedUser!.passwordHash);
      const isValidOld = await UserService.verifyPassword('OldPassword123!', updatedUser!.passwordHash);

      expect(isValidNew).toBe(true);
      expect(isValidOld).toBe(false);
    });

    it('should reject password change with incorrect current password', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'OldPassword123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      const user = await UserService.createUser(userData);

      await expect(
        UserService.updatePassword(user.id, {
          currentPassword: 'WrongPassword123!',
          newPassword: 'NewPassword456!',
        }),
      ).rejects.toThrow('Current password is incorrect');
    });

    it('should require new password to meet strength requirements', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'OldPassword123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      const user = await UserService.createUser(userData);

      const originalUser = UserService.findById(user.id);

      await UserService.updatePassword(user.id, {
        currentPassword: 'OldPassword123!',
        newPassword: 'weak',
      }).catch(() => {
        // Expected to fail validation
      });

      // Password should not have changed
      const updatedUser = UserService.findById(user.id);
      expect(updatedUser?.passwordHash).toBe(originalUser?.passwordHash);
    });
  });

  describe('Password Reset', () => {
    it('should generate password reset token', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'OldPassword123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      await UserService.createUser(userData);
      const resetToken = await UserService.generatePasswordResetToken('test@example.com');

      expect(resetToken).toBeDefined();
      expect(typeof resetToken).toBe('string');
    });

    it('should reset password with valid token', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'OldPassword123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      const user = await UserService.createUser(userData);
      const resetToken = await UserService.generatePasswordResetToken('test@example.com');

      await UserService.resetPassword(resetToken, 'NewPassword456!');

      const updatedUser = UserService.findById(user.id);
      const isValidNew = await UserService.verifyPassword('NewPassword456!', updatedUser!.passwordHash);

      expect(isValidNew).toBe(true);
    });

    it('should reject reset with invalid token', async () => {
      await expect(UserService.resetPassword('invalid-token', 'NewPassword456!')).rejects.toThrow('Invalid or expired reset token');
    });

    it('should reject reset with expired token', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'OldPassword123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      const user = await UserService.createUser(userData);
      const resetToken = await UserService.generatePasswordResetToken('test@example.com');

      // Manually set expiration to past
      const updatedUser = UserService.findById(user.id);
      if (updatedUser) {
        updatedUser.passwordResetExpires = new Date(Date.now() - 1000);
        UserService['users'].set(user.id, updatedUser);
      }

      await expect(UserService.resetPassword(resetToken, 'NewPassword456!')).rejects.toThrow('Invalid or expired reset token');
    });

    it('should clear reset token after successful password reset', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'OldPassword123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      const user = await UserService.createUser(userData);
      const resetToken = await UserService.generatePasswordResetToken('test@example.com');

      await UserService.resetPassword(resetToken, 'NewPassword456!');

      const updatedUser = UserService.findById(user.id);
      expect(updatedUser?.passwordResetToken).toBeUndefined();
      expect(updatedUser?.passwordResetExpires).toBeUndefined();
    });
  });
});

describe('Encryption Service - Password Security', () => {
  it('should generate secure random key', () => {
    const key1 = EncryptionService.generateKey();
    const key2 = EncryptionService.generateKey();

    expect(key1).toBeDefined();
    expect(key2).toBeDefined();
    expect(key1).not.toBe(key2);
    expect(key1.length).toBeGreaterThan(0);
  });

  it('should generate secure random token', () => {
    const token = EncryptionService.generateSecureToken();
    expect(token).toBeDefined();
    expect(token.length).toBe(64); // 32 bytes = 64 hex chars
  });

  it('should generate CSRF token', () => {
    const token = EncryptionService.generateCSRFToken();
    expect(token).toBeDefined();
    expect(token.length).toBeGreaterThan(0);
  });

  it('should verify CSRF token', () => {
    const token = EncryptionService.generateCSRFToken();
    const isValid = EncryptionService.verifyCSRFToken(token, token);
    expect(isValid).toBe(true);
  });

  it('should reject invalid CSRF token', () => {
    const token1 = EncryptionService.generateCSRFToken();
    const token2 = EncryptionService.generateCSRFToken();
    const isValid = EncryptionService.verifyCSRFToken(token1, token2);
    expect(isValid).toBe(false);
  });

  it('should generate salt', () => {
    const salt = EncryptionService.generateSalt();
    expect(salt).toBeDefined();
    expect(salt.length).toBeGreaterThan(0);
  });

  it('should hash password with salt', () => {
    const password = 'TestPassword123!';
    const salt = EncryptionService.generateSalt();
    const hash = EncryptionService.hashPasswordWithSalt(password, salt);

    expect(hash).toBeDefined();
    expect(hash).not.toBe(password);
  });

  it('should generate different hashes for same password with different salts', () => {
    const password = 'TestPassword123!';
    const salt1 = EncryptionService.generateSalt();
    const salt2 = EncryptionService.generateSalt();
    const hash1 = EncryptionService.hashPasswordWithSalt(password, salt1);
    const hash2 = EncryptionService.hashPasswordWithSalt(password, salt2);

    expect(hash1).not.toBe(hash2);
  });

  it('should sign data with HMAC', () => {
    const data = 'test data';
    const signature = EncryptionService.hmacSign(data);
    expect(signature).toBeDefined();
    expect(signature.length).toBeGreaterThan(0);
  });

  it('should verify HMAC signature', () => {
    const data = 'test data';
    const signature = EncryptionService.hmacSign(data);
    const isValid = EncryptionService.hmacVerify(data, signature);
    expect(isValid).toBe(true);
  });

  it('should reject invalid HMAC signature', () => {
    const data = 'test data';
    const signature = EncryptionService.hmacSign(data);
    const isValid = EncryptionService.hmacVerify('different data', signature);
    expect(isValid).toBe(false);
  });
});
