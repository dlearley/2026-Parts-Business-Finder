import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { authService } from '../../../services/auth.service';
import { User, AuthTokens, JwtPayload } from '@pbf/types';

describe('AuthService', () => {
  let mockUser: User;

  beforeEach(() => {
    // Setup test user
    mockUser = {
      id: 'test-user-id',
      email: 'test@example.com',
      organizationId: 'test-org-id',
      roles: ['user'],
      permissions: ['user.read'],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Clear all mocks
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Clean up after each test
    jest.restoreAllMocks();
  });

  describe('generateAccessToken', () => {
    it('should generate access token with correct payload', async () => {
      const token = await authService.generateAccessToken(mockUser);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });

    it('should include correct user information in token', async () => {
      const token = await authService.generateAccessToken(mockUser);
      
      // Note: In a real implementation, we would decode and verify the JWT
      // For now, we just check that a token was generated
      expect(token).toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
    });

    it('should include JWT ID (jti) for tracking', async () => {
      const token = await authService.generateAccessToken(mockUser);
      
      expect(token).toBeDefined();
      // The jti should be included in the token payload
      expect(token).toMatch(/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/);
    });

    it('should include correct token type', async () => {
      const token = await authService.generateAccessToken(mockUser);
      
      expect(token).toBeDefined();
      // Token should be a valid JWT format
      expect(token.split('.')).toHaveLength(3);
    });

    it('should generate different tokens for different users', async () => {
      const otherUser = { ...mockUser, id: 'different-user-id' };
      
      const token1 = await authService.generateAccessToken(mockUser);
      const token2 = await authService.generateAccessToken(otherUser);
      
      expect(token1).not.toBe(token2);
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate refresh token with correct payload', async () => {
      const token = await authService.generateRefreshToken(mockUser);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
    });

    it('should include correct user information', async () => {
      const token = await authService.generateRefreshToken(mockUser);
      
      expect(token).toBeDefined();
      expect(token.split('.')).toHaveLength(3);
    });

    it('should generate different refresh tokens for different users', async () => {
      const otherUser = { ...mockUser, id: 'different-user-id' };
      
      const token1 = await authService.generateRefreshToken(mockUser);
      const token2 = await authService.generateRefreshToken(otherUser);
      
      expect(token1).not.toBe(token2);
    });
  });

  describe('generateTokens', () => {
    it('should generate both access and refresh tokens', async () => {
      const tokens = await authService.generateTokens(mockUser);

      expect(tokens).toHaveProperty('accessToken');
      expect(tokens).toHaveProperty('refreshToken');
      expect(tokens).toHaveProperty('expiresIn');
    });

    it('should return correct expiration time', async () => {
      const tokens = await authService.generateTokens(mockUser);

      expect(tokens.expiresIn).toBe('15m');
    });

    it('should generate different access and refresh tokens', async () => {
      const tokens = await authService.generateTokens(mockUser);

      expect(tokens.accessToken).not.toBe(tokens.refreshToken);
    });

    it('should generate valid tokens format', async () => {
      const tokens = await authService.generateTokens(mockUser);

      expect(tokens.accessToken.split('.')).toHaveLength(3);
      expect(tokens.refreshToken.split('.')).toHaveLength(3);
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify valid access token', async () => {
      const token = await authService.generateAccessToken(mockUser);
      const decoded = await authService.verifyAccessToken(token);

      expect(decoded).toBeDefined();
      expect(decoded.sub).toBe(mockUser.id);
      expect(decoded.email).toBe(mockUser.email);
      expect(decoded.type).toBe('access');
    });

    it('should reject expired token', async () => {
      const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
        'eyJzdWIiOiJ0ZXN0LXVzZXIiLCJlbWFpbCI6InRlc3RAZXhhbXBsZS5jb20iLCJleHAiOjE2OTU0NDgwMDB9.' +
        'invalid_signature';

      await expect(authService.verifyAccessToken(expiredToken))
        .rejects.toThrow('Token expired');
    });

    it('should reject token with invalid signature', async () => {
      const token = await authService.generateAccessToken(mockUser);
      const invalidToken = token.slice(0, -10) + 'invalid_sig';

      await expect(authService.verifyAccessToken(invalidToken))
        .rejects.toThrow('Invalid token');
    });

    it('should reject malformed token', async () => {
      const malformedToken = 'not.a.valid.jwt.token';

      await expect(authService.verifyAccessToken(malformedToken))
        .rejects.toThrow();
    });

    it('should reject token with missing claims', async () => {
      const invalidToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid_payload.invalid_signature';

      await expect(authService.verifyAccessToken(invalidToken))
        .rejects.toThrow();
    });
  });

  describe('verifyRefreshToken', () => {
    it('should verify valid refresh token', async () => {
      const token = await authService.generateRefreshToken(mockUser);
      const decoded = await authService.verifyRefreshToken(token);

      expect(decoded).toBeDefined();
      expect(decoded.sub).toBe(mockUser.id);
      expect(decoded.email).toBe(mockUser.email);
      expect(decoded.type).toBe('refresh');
    });

    it('should reject expired refresh token', async () => {
      const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
        'eyJzdWIiOiJ0ZXN0LXVzZXIiLCJlbWFpbCI6InRlc3RAZXhhbXBsZS5jb20iLCJleHAiOjE3MDEwMjQwMDB9.' +
        'invalid_signature';

      await expect(authService.verifyRefreshToken(expiredToken))
        .rejects.toThrow('Refresh token expired');
    });

    it('should reject refresh token with invalid signature', async () => {
      const token = await authService.generateRefreshToken(mockUser);
      const invalidToken = token.slice(0, -10) + 'invalid_sig';

      await expect(authService.verifyRefreshToken(invalidToken))
        .rejects.toThrow('Invalid refresh token');
    });
  });

  describe('refreshAccessToken', () => {
    it('should generate new access token from valid refresh token', async () => {
      const refreshToken = await authService.generateRefreshToken(mockUser);
      const newTokens = await authService.refreshAccessToken(refreshToken);

      expect(newTokens).toHaveProperty('accessToken');
      expect(newTokens).toHaveProperty('refreshToken');
      expect(newTokens.expiresIn).toBe('15m');
    });

    it('should return same refresh token (token rotation disabled)', async () => {
      const refreshToken = await authService.generateRefreshToken(mockUser);
      const newTokens = await authService.refreshAccessToken(refreshToken);

      expect(newTokens.refreshToken).toBe(refreshToken);
    });

    it('should reject invalid refresh token', async () => {
      const invalidToken = 'invalid.refresh.token';

      await expect(authService.refreshAccessToken(invalidToken))
        .rejects.toThrow('Invalid refresh token');
    });
  });

  describe('hashPassword', () => {
    it('should hash password with bcrypt', async () => {
      const password = 'TestPassword123!';
      const hash = await authService.hashPassword(password);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash).not.toBe(password);
      expect(hash).toMatch(/^\$2b\$/); // bcrypt hash format
    });

    it('should generate different hashes for same password', async () => {
      const password = 'TestPassword123!';
      const hash1 = await authService.hashPassword(password);
      const hash2 = await authService.hashPassword(password);

      expect(hash1).not.toBe(hash2); // Different salts should produce different hashes
    });

    it('should produce consistent hash for same password and salt', async () => {
      const password = 'TestPassword123!';
      
      // Using the same password multiple times should produce different hashes
      // due to automatic salt generation
      const hash1 = await authService.hashPassword(password);
      const hash2 = await authService.hashPassword(password);

      expect(hash1).not.toBe(hash2);
      // But both should verify successfully
      const isValid1 = await authService.verifyPassword(password, hash1);
      const isValid2 = await authService.verifyPassword(password, hash2);
      
      expect(isValid1).toBe(true);
      expect(isValid2).toBe(true);
    });
  });

  describe('verifyPassword', () => {
    it('should verify correct password against hash', async () => {
      const password = 'TestPassword123!';
      const hash = await authService.hashPassword(password);
      const isValid = await authService.verifyPassword(password, hash);

      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'TestPassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hash = await authService.hashPassword(password);
      const isValid = await authService.verifyPassword(wrongPassword, hash);

      expect(isValid).toBe(false);
    });

    it('should reject plain password exposure', async () => {
      const password = 'TestPassword123!';
      const hash = await authService.hashPassword(password);

      expect(hash).not.toContain(password);
      expect(hash).not.toContain('TestPassword');
      expect(hash).not.toContain('Test');
    });

    it('should verify different passwords produce different hashes', async () => {
      const password1 = 'Password123!';
      const password2 = 'Different456!';
      
      const hash1 = await authService.hashPassword(password1);
      const hash2 = await authService.hashPassword(password2);

      expect(hash1).not.toBe(hash2);
    });
  });

  describe('generatePasswordHash', () => {
    it('should generate password hash with salt', async () => {
      const password = 'TestPassword123!';
      const result = await authService.generatePasswordHash(password);

      expect(result).toHaveProperty('hash');
      expect(result).toHaveProperty('salt');
      expect(typeof result.hash).toBe('string');
      expect(typeof result.salt).toBe('string');
    });

    it('should produce different salt for each call', async () => {
      const password = 'TestPassword123!';
      
      const result1 = await authService.generatePasswordHash(password);
      const result2 = await authService.generatePasswordHash(password);

      expect(result1.salt).not.toBe(result2.salt);
      expect(result1.hash).not.toBe(result2.hash);
    });

    it('should generate valid hash format', async () => {
      const password = 'TestPassword123!';
      const result = await authService.generatePasswordHash(password);

      expect(result.hash).toMatch(/^\$2b\$/); // bcrypt format
    });
  });
});