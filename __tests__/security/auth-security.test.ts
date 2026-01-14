import { JWTService } from '@/lib/auth/jwt';
import jwt from 'jsonwebtoken';

describe('Auth Security', () => {
  it('should not accept tokens signed with wrong secret', () => {
    const maliciousToken = jwt.sign({ userId: '1', type: 'access' }, 'wrong-secret');
    expect(() => JWTService.verifyAccessToken(maliciousToken)).toThrow();
  });

  it('should not accept access tokens as refresh tokens', () => {
    const accessToken = JWTService.generateAccessToken({ userId: '1' });
    expect(() => JWTService.verifyRefreshToken(accessToken)).toThrow('Invalid token type');
  });
});
