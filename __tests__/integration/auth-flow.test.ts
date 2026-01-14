import { JWTService } from '@/lib/auth/jwt';

describe('Auth Flow Integration', () => {
  it('should handle full authentication lifecycle', async () => {
    // 1. Generate token pair
    const payload = { userId: '1', email: 'user@example.com', role: 'user' };
    const tokens = JWTService.generateTokenPair(payload);
    
    expect(tokens.accessToken).toBeDefined();
    expect(tokens.refreshToken).toBeDefined();

    // 2. Verify access token
    const decoded = JWTService.verifyAccessToken(tokens.accessToken);
    expect(decoded.userId).toBe('1');

    // 3. Rotate refresh token
    const newTokens = JWTService.rotateRefreshToken(tokens.refreshToken, payload);
    expect(newTokens).toBeDefined();
    expect(newTokens).not.toBe(tokens.refreshToken);
  });
});
