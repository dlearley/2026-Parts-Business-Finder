import { JWTService } from '@/lib/auth/jwt';
import jwt from 'jsonwebtoken';

describe('JWTService', () => {
  const mockPayload = {
    userId: '123',
    email: 'test@example.com',
    role: 'user',
  };

  describe('generateAccessToken', () => {
    it('should generate a valid access token', () => {
      const token = JWTService.generateAccessToken(mockPayload);
      expect(token).toBeDefined();
      const decoded = jwt.decode(token) as any;
      expect(decoded.userId).toBe(mockPayload.userId);
      expect(decoded.type).toBe('access');
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a valid refresh token', () => {
      const token = JWTService.generateRefreshToken(mockPayload);
      expect(token).toBeDefined();
      const decoded = jwt.decode(token) as any;
      expect(decoded.userId).toBe(mockPayload.userId);
      expect(decoded.type).toBe('refresh');
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify a valid access token', () => {
      const token = JWTService.generateAccessToken(mockPayload);
      const verified = JWTService.verifyAccessToken(token);
      expect(verified.userId).toBe(mockPayload.userId);
    });

    it('should throw error for invalid token', () => {
      expect(() => JWTService.verifyAccessToken('invalid-token')).toThrow('Invalid or expired access token');
    });

    it('should throw error for refresh token passed to verifyAccessToken', () => {
      const token = JWTService.generateRefreshToken(mockPayload);
      expect(() => JWTService.verifyAccessToken(token)).toThrow('Invalid token type');
    });
  });

  describe('isTokenExpired', () => {
    it('should return true for expired token', () => {
      const expiredToken = jwt.sign(
        { ...mockPayload, exp: Math.floor(Date.now() / 1000) - 60 },
        'secret'
      );
      expect(JWTService.isTokenExpired(expiredToken)).toBe(true);
    });

    it('should return false for non-expired token', () => {
      const token = JWTService.generateAccessToken(mockPayload);
      expect(JWTService.isTokenExpired(token)).toBe(false);
    });
  });
});
