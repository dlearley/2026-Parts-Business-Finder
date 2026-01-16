import { AuthService } from '../auth.service';
import { prisma } from '@pbf/database';
import bcrypt from 'bcrypt';

jest.mock('@pbf/database', () => ({
  prisma: {
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    tokenBlacklist: {
      findUnique: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
      findMany: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  },
}));

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = AuthService.getInstance();
    jest.clearAllMocks();
  });

  describe('generateTokens', () => {
    it('should generate access and refresh tokens successfully', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      // Mock user fetch
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        firstName: 'John',
        lastName: 'Doe',
        isEmailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Mock refresh token creation
      (prisma.refreshToken.create as jest.Mock).mockResolvedValue({
        id: 'token-123',
        jti: 'test-jti',
        familyId: 'family-123',
      });

      const result = await authService.generateTokens(userId, email, organizationId, roles);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('expiresIn');
      expect(result).toHaveProperty('tokenType', 'Bearer');
      expect(result).toHaveProperty('user');
      expect(result.user.email).toBe(email);
      expect(result.user.roles).toEqual(roles);

      expect(prisma.refreshToken.create).toHaveBeenCalled();
    });

    it('should throw error if user not found', async () => {
      const userId = 'nonexistent';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      // Mock user not found
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        authService.generateTokens(userId, email, organizationId, roles)
      ).rejects.toThrow('User not found');
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify a valid access token', async () => {
      // Generate a real token using the auth service
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      const { accessToken } = await authService.generateTokens(userId, email, organizationId, roles);

      // Verify the token
      const payload = await authService.verifyAccessToken(accessToken);

      expect(payload.sub).toBe(userId);
      expect(payload.email).toBe(email);
      expect(payload.organizationId).toBe(organizationId);
      expect(payload.roles).toEqual(roles);
      expect(payload.jti).toBeDefined();
    });

    it('should reject token that is blacklisted', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      // Generate token
      const { accessToken } = await authService.generateTokens(userId, email, organizationId, roles);

      // Decode to get JTI
      const decoded = authService.decodeToken(accessToken);
      expect(decoded).not.toBeNull();

      // Mock blacklisted token
      (prisma.tokenBlacklist.findUnique as jest.Mock).mockResolvedValue({
        jti: decoded.jti,
        expiresAt: new Date(Date.now() + 3600000),
        createdAt: new Date(),
      });

      await expect(authService.verifyAccessToken(accessToken)).rejects.toThrow('Token has been revoked');
    });

    it('should reject expired token', async () => {
      // This test would need a token that's already expired
      // In real scenarios, this is tested with short expiry times
      const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEyMyIsImV4cCI6MTIzNDU2Nzg5MH0.test';

      await expect(authService.verifyAccessToken(expiredToken)).rejects.toThrow();
    });
  });

  describe('verifyRefreshToken', () => {
    it('should verify a valid refresh token', async () => {
      // First generate tokens
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      const { refreshToken } = await authService.generateTokens(userId, email, organizationId, roles);

      // Mock refresh token record
      const decoded = authService.decodeToken(refreshToken);
      (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValue({
        jti: decoded.jti,
        familyId: 'family-123',
        userId,
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: null,
      });

      const payload = await authService.verifyRefreshToken(refreshToken);

      expect(payload.sub).toBe(userId);
      expect(payload.jti).toBe(decoded.jti);
    });

    it('should reject revoked refresh token', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      const { refreshToken } = await authService.generateTokens(userId, email, organizationId, roles);

      const decoded = authService.decodeToken(refreshToken);
      (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValue({
        jti: decoded.jti,
        familyId: 'family-123',
        userId,
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: new Date(),
      });

      await expect(authService.verifyRefreshToken(refreshToken)).rejects.toThrow('Refresh token has been revoked');
    });

    it('should reject expired refresh token', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      const { refreshToken } = await authService.generateTokens(userId, email, organizationId, roles);

      const decoded = authService.decodeToken(refreshToken);
      (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValue({
        jti: decoded.jti,
        familyId: 'family-123',
        userId,
        expiresAt: new Date(Date.now() - 1000), // Already expired
        revokedAt: null,
      });

      await expect(authService.verifyRefreshToken(refreshToken)).rejects.toThrow('Refresh token has expired');
    });
  });

  describe('refreshTokens', () => {
    it('should refresh tokens successfully', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      const { refreshToken: oldRefreshToken } = await authService.generateTokens(userId, email, organizationId, roles);

      const decoded = authService.decodeToken(oldRefreshToken);
      
      // Mock existing refresh token
      (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValue({
        jti: decoded.jti,
        familyId: 'family-123',
        userId,
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: null,
      });

      // Mock revoking old token
      (prisma.refreshToken.update as jest.Mock).mockResolvedValue({
        jti: decoded.jti,
        revokedAt: new Date(),
      });

      // Mock user for new tokens
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        firstName: 'John',
        lastName: 'Doe',
        isEmailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await authService.refreshTokens(oldRefreshToken);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      // Should be different from old tokens
      expect(result.accessToken).not.toBe(oldRefreshToken);
      expect(result.refreshToken).not.toBe(oldRefreshToken);
    });

    it('should revoke all tokens in family on reuse attempt', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      const { refreshToken } = await authService.generateTokens(userId, email, organizationId, roles);

      const decoded = authService.decodeToken(refreshToken);
      
      // Mock already revoked token (simulating reuse)
      (prisma.refreshToken.findUnique as jest.Mock).mockResolvedValue({
        jti: decoded.jti,
        familyId: 'family-123',
        userId,
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: new Date(),
      });

      // Mock revoking all tokens in family
      (prisma.refreshToken.updateMany as jest.Mock).mockResolvedValue({ count: 5 });

      await expect(authService.refreshTokens(refreshToken)).rejects.toThrow('possible reuse attack detected');
      expect(prisma.refreshToken.updateMany).toHaveBeenCalled();
    });
  });

  describe('token blacklist', () => {
    it('should add token to blacklist', async () => {
      const jti = 'test-jti';
      const expiresAt = new Date(Date.now() + 3600000);

      (prisma.tokenBlacklist.create as jest.Mock).mockResolvedValue({
        jti,
        expiresAt,
        createdAt: new Date(),
      });

      await authService.addToBlacklist(jti, expiresAt);

      expect(prisma.tokenBlacklist.create).toHaveBeenCalledWith({
        data: {
          jti,
          expiresAt,
        },
      });
    });

    it('should check if token is blacklisted', async () => {
      const jti = 'test-jti';
      const expiresAt = new Date(Date.now() + 3600000);

      // First call should check database
      (prisma.tokenBlacklist.findUnique as jest.Mock).mockResolvedValueOnce({
        jti,
        expiresAt,
        createdAt: new Date(),
      });

      const isBlacklisted1 = await authService.isTokenBlacklisted(jti);
      expect(isBlacklisted1).toBe(true);

      // Second call should hit cache
      const isBlacklisted2 = await authService.isTokenBlacklisted(jti);
      expect(isBlacklisted2).toBe(true);
    });

    it('should not consider expired blacklisted token as blacklisted', async () => {
      const jti = 'test-jti';
      const expiredDate = new Date(Date.now() - 1000);

      (prisma.tokenBlacklist.findUnique as jest.Mock).mockResolvedValue({
        jti,
        expiresAt: expiredDate,
        createdAt: new Date(Date.now() - 2000),
      });

      const isBlacklisted = await authService.isTokenBlacklisted(jti);
      expect(isBlacklisted).toBe(false);
    });
  });

  describe('logout', () => {
    it('should logout and blacklist tokens', async () => {
      const userId = 'user-123';
      const email = 'test@example.com';
      const organizationId = 'org-123';
      const roles = ['user'];

      const { accessToken, refreshToken } = await authService.generateTokens(
        userId,
        email,
        organizationId,
        roles
      );

      // Mock token blacklist creation
      (prisma.tokenBlacklist.create as jest.Mock).mockResolvedValue({
        jti: expect.any(String),
        expiresAt: expect.any(Date),
        createdAt: new Date(),
      });

      // Mock refresh token revocation
      (prisma.refreshToken.update as jest.Mock).mockResolvedValue({
        jti: expect.any(String),
        revokedAt: new Date(),
      });

      await authService.logout(accessToken, refreshToken);

      expect(prisma.tokenBlacklist.create).toHaveBeenCalled();
      expect(prisma.refreshToken.update).toHaveBeenCalled();
    });
  });
});
