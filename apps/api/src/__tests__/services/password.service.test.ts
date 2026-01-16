import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { passwordService } from '../../../services/password.service';

describe('PasswordService', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Clean up after each test
    jest.restoreAllMocks();
  });

  describe('validatePassword', () => {
    it('should accept valid strong password', () => {
      const password = 'StrongPass123!';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject too short password', () => {
      const password = 'Short1!';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must be at least 8 characters long');
    });

    it('should reject password missing uppercase letter', () => {
      const password = 'lowercase123!';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one uppercase letter');
    });

    it('should reject password missing lowercase letter', () => {
      const password = 'UPPERCASE123!';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one lowercase letter');
    });

    it('should reject password missing number', () => {
      const password = 'NoNumbers!';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one number');
    });

    it('should reject password missing special character', () => {
      const password = 'NoSpecialChars123';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one special character');
    });

    it('should accept password that meets all requirements', () => {
      const password = 'ValidPass123!';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should return multiple errors for password that fails multiple checks', () => {
      const password = 'weak';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
      expect(result.errors).toContain('Password must be at least 8 characters long');
      expect(result.errors).toContain('Password must contain at least one uppercase letter');
      expect(result.errors).toContain('Password must contain at least one number');
      expect(result.errors).toContain('Password must contain at least one special character');
    });

    it('should handle empty password', () => {
      const password = '';
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle null password', () => {
      const password = null as any;
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle undefined password', () => {
      const password = undefined as any;
      const result = passwordService.validatePassword(password);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('isCommonPassword', () => {
    it('should return true for common passwords', () => {
      const commonPasswords = [
        'password',
        '123456',
        '123456789',
        'qwerty',
        'abc123',
        'password123',
        'admin',
        'letmein',
        'welcome',
        'monkey',
      ];

      commonPasswords.forEach(password => {
        expect(passwordService.isCommonPassword(password)).toBe(true);
      });
    });

    it('should return false for non-common passwords', () => {
      const passwords = [
        'MySecurePassword123!',
        'R4nd0mP@ssw0rd',
        'Tr0ub4dor&3',
        'CorrectHorseBatteryStaple!',
      ];

      passwords.forEach(password => {
        expect(passwordService.isCommonPassword(password)).toBe(false);
      });
    });

    it('should be case insensitive', () => {
      expect(passwordService.isCommonPassword('PASSWORD')).toBe(true);
      expect(passwordService.isCommonPassword('Password')).toBe(true);
      expect(passwordService.isCommonPassword('password')).toBe(true);
    });

    it('should return false for empty string', () => {
      expect(passwordService.isCommonPassword('')).toBe(false);
    });
  });

  describe('checkPasswordHistory', () => {
    it('should return true when password is not in history (mock implementation)', async () => {
      const result = await passwordService.checkPasswordHistory('newPassword123!', 'user-id');
      
      expect(result).toBe(true);
    });

    it('should handle different user IDs', async () => {
      const result1 = await passwordService.checkPasswordHistory('password123!', 'user-1');
      const result2 = await passwordService.checkPasswordHistory('password123!', 'user-2');
      
      expect(result1).toBe(true);
      expect(result2).toBe(true);
    });

    it('should handle different passwords for same user', async () => {
      const result1 = await passwordService.checkPasswordHistory('password1!', 'user-1');
      const result2 = await passwordService.checkPasswordHistory('password2!', 'user-1');
      
      expect(result1).toBe(true);
      expect(result2).toBe(true);
    });
  });

  describe('generateSecurePassword', () => {
    it('should generate password of specified length', () => {
      const password = passwordService.generateSecurePassword(16);
      
      expect(password).toHaveLength(16);
    });

    it('should generate password with default length', () => {
      const password = passwordService.generateSecurePassword();
      
      expect(password).toHaveLength(16);
    });

    it('should contain at least one lowercase letter', () => {
      const password = passwordService.generateSecurePassword(20);
      
      expect(/[a-z]/.test(password)).toBe(true);
    });

    it('should contain at least one uppercase letter', () => {
      const password = passwordService.generateSecurePassword(20);
      
      expect(/[A-Z]/.test(password)).toBe(true);
    });

    it('should contain at least one number', () => {
      const password = passwordService.generateSecurePassword(20);
      
      expect(/\d/.test(password)).toBe(true);
    });

    it('should contain at least one special character', () => {
      const password = passwordService.generateSecurePassword(20);
      
      expect(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)).toBe(true);
    });

    it('should generate different passwords on subsequent calls', () => {
      const password1 = passwordService.generateSecurePassword(16);
      const password2 = passwordService.generateSecurePassword(16);
      
      expect(password1).not.toBe(password2);
    });

    it('should handle minimum length', () => {
      const password = passwordService.generateSecurePassword(4);
      
      expect(password).toHaveLength(4);
      expect(/[a-z]/.test(password)).toBe(true);
      expect(/[A-Z]/.test(password)).toBe(true);
      expect(/\d/.test(password)).toBe(true);
      expect(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)).toBe(true);
    });

    it('should handle very long passwords', () => {
      const password = passwordService.generateSecurePassword(100);
      
      expect(password).toHaveLength(100);
      expect(/[a-z]/.test(password)).toBe(true);
      expect(/[A-Z]/.test(password)).toBe(true);
      expect(/\d/.test(password)).toBe(true);
      expect(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)).toBe(true);
    });
  });

  describe('hashPassword', () => {
    it('should hash password', async () => {
      const password = 'TestPassword123!';
      const hash = await passwordService.hashPassword(password);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash).not.toBe(password);
    });

    it('should return different hashes for same password (different salts)', async () => {
      const password = 'TestPassword123!';
      const hash1 = await passwordService.hashPassword(password);
      const hash2 = await passwordService.hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });

    it('should return hash in expected format', async () => {
      const password = 'TestPassword123!';
      const hash = await passwordService.hashPassword(password);

      expect(hash).toMatch(/^hashed_/);
    });
  });

  describe('verifyPassword', () => {
    it('should verify correct password', async () => {
      const password = 'TestPassword123!';
      const hash = `hashed_${password}`;
      const isValid = await passwordService.verifyPassword(password, hash);

      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'TestPassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hash = `hashed_${password}`;
      const isValid = await passwordService.verifyPassword(wrongPassword, hash);

      expect(isValid).toBe(false);
    });

    it('should handle empty password', async () => {
      const hash = 'hashed_';
      const isValid = await passwordService.verifyPassword('', hash);

      expect(isValid).toBe(false);
    });

    it('should handle empty hash', async () => {
      const password = 'TestPassword123!';
      const isValid = await passwordService.verifyPassword(password, '');

      expect(isValid).toBe(false);
    });

    it('should handle null password', async () => {
      const hash = 'hashed_password';
      const isValid = await passwordService.verifyPassword(null as any, hash);

      expect(isValid).toBe(false);
    });

    it('should handle null hash', async () => {
      const password = 'TestPassword123!';
      const isValid = await passwordService.verifyPassword(password, null as any);

      expect(isValid).toBe(false);
    });
  });
});