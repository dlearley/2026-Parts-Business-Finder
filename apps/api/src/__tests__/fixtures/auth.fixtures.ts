import { AuthTokens, JwtPayload } from '@pbf/types';

/**
 * Test JWT tokens for authentication testing
 */
export const testTokens: { [key: string]: { accessToken: string; refreshToken: string } } = {
  admin: {
    accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
      'eyJzdWIiOiJ1c2VyLTEiLCJlbWFpbCI6ImFkbWluQHRlc3QuY29tIiwib3JnYW5pemF0aW9uSWQiOiJvcmctMSIsInJvbGVzIjpbImFkbWluIl0sInBlcm1pc3Npb25zIjpbInVzZXIucmVhZCIsInVzZXIud3JpdGUiLCJ1c2VyLmRlbGV0ZSIsIm9yZ2FuaXphdGlvbi5yZWFkIiwib3JnYW5pemF0aW9uLndyaXRlIiwicGFydHMucmVhZCIsInBhcnRzLndyaXRlIiwiYnVzaW5lc3MucmVhZCIsImJ1c2luZXNzLndyaXRlIl0sImp0aSI6ImFkbWluLWp0aS0xIiwidHlwZSI6ImFjY2VzcyIsImlhdCI6MTY5NTQ0ODAwMCwiZXhwIjoxNjk1NDQ4NjAwfQ.' +
      'dummy_signature_admin',
    refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
      'eyJzdWIiOiJ1c2VyLTEiLCJlbWFpbCI6ImFkbWluQHRlc3QuY29tIiwib3JnYW5pemF0aW9uSWQiOiJvcmctMSIsInJvbGVzIjpbImFkbWluIl0sInBlcm1pc3Npb25zIjpbInVzZXIucmVhZCIsInVzZXIud3JpdGUiLCJ1c2VyLmRlbGV0ZSIsIm9yZ2FuaXphdGlvbi5yZWFkIiwib3JnYW5pemF0aW9uLndyaXRlIiwicGFydHMucmVhZCIsInBhcnRzLndyaXRlIiwiYnVzaW5lc3MucmVhZCIsImJ1c2luZXNzLndyaXRlIl0sImp0aSI6ImFkbWluLXJlZnJlc2gtaWQiLCJ0eXBlIjoicmVmcmVzaCIsImlhdCI6MTY5NTQ0ODAwMCwiZXhwIjoxNzAxMDI0MDAwfQ.' +
      'dummy_signature_admin_refresh',
  },
  manager: {
    accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
      'eyJzdWIiOiJ1c2VyLTIiLCJlbWFpbCI6Im1hbmFnZXJAdGVzdC5jb20iLCJvcmdhbml6YXRpb25JZCI6Im9yZy0xIiwicm9sZXMiOlsibWFuYWdlciJdLCJwZXJtaXNzaW9ucyI6WyJ1c2VyLnJlYWQiLCJ1c2VyLndyaXRlIiwicGFydHMucmVhZCIsInBhcnRzLndyaXRlIiwiYnVzaW5lc3MucmVhZCIsImJ1c2luZXNzLndyaXRlIl0sImp0aSI6Im1hbmFnZXItanRpLTEiLCJ0eXBlIjoiYWNjZXNzIiwiaWF0IjoxNjk1NDQ4MDAwLCJleHAiOjE2OTU0NDg2MDB9.' +
      'dummy_signature_manager',
    refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
      'eyJzdWIiOiJ1c2VyLTIiLCJlbWFpbCI6Im1hbmFnZXJAdGVzdC5jb20iLCJvcmdhbml6YXRpb25JZCI6Im9yZy0xIiwicm9sZXMiOlsibWFuYWdlciJdLCJwZXJtaXNzaW9ucyI6WyJ1c2VyLnJlYWQiLCJ1c2VyLndyaXRlIiwicGFydHMucmVhZCIsInBhcnRzLndyaXRlIiwiYnVzaW5lc3MucmVhZCIsImJ1c2luZXNzLndyaXRlIl0sImp0aSI6Im1hbmFnZXItcmVmcmVzaC1pZCIsInR5cGUiOiJyZWZyZXNoIiwiaWF0IjoxNjk1NDQ4MDAwLCJleHAiOjE3MDEwMjQwMDB9.' +
      'dummy_signature_manager_refresh',
  },
  user: {
    accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
      'eyJzdWIiOiJ1c2VyLTMiLCJlbWFpbCI6InVzZXJAdGVzdC5jb20iLCJvcmdhbml6YXRpb25JZCI6Im9yZy0xIiwicm9sZXMiOlsidXNlciJdLCJwZXJtaXNzaW9ucyI6WyJ1c2VyLnJlYWQiLCJwYXJ0cy5yZWFkIiwiYnVzaW5lc3MucmVhZCJdLCJqdGkiOiJ1c2VyLWp0aS0xIiwidHlwZSI6ImFjY2VzcyIsImlhdCI6MTY5NTQ0ODAwMCwiZXhwIjoxNjk1NDQ4NjAwfQ.' +
      'dummy_signature_user',
    refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
      'eyJzdWIiOiJ1c2VyLTMiLCJlbWFpbCI6InVzZXJAdGVzdC5jb20iLCJvcmdhbml6YXRpb25JZCI6Im9yZy0xIiwicm9sZXMiOlsidXNlciJdLCJwZXJtaXNzaW9ucyI6WyJ1c2VyLnJlYWQiLCJwYXJ0cy5yZWFkIiwiYnVzaW5lc3MucmVhZCJdLCJqdGkiOiJ1c2VyLXJlZnJlc2gtaWQiLCJ0eXBlIjoicmVmcmVzaCIsImlhdCI6MTY5NTQ0ODAwMCwiZXhwIjoxNzAxMDI0MDAwfQ.' +
      'dummy_signature_user_refresh',
  },
};

/**
 * Generate test tokens with custom payload
 */
export function generateTestToken(payload: Partial<JwtPayload>): string {
  const defaultPayload: JwtPayload = {
    sub: 'test-user',
    email: 'test@example.com',
    organizationId: 'test-org',
    roles: ['user'],
    permissions: ['user.read'],
    jti: 'test-jti',
    type: 'access',
  };

  const finalPayload = { ...defaultPayload, ...payload };
  
  // Return a dummy token (in real implementation, this would use actual JWT signing)
  return `dummy_token_${JSON.stringify(finalPayload)}`;
}

/**
 * Get test token by role
 */
export function getTestToken(role: 'admin' | 'manager' | 'user' = 'admin'): string {
  return testTokens[role].accessToken;
}

/**
 * Get test refresh token by role
 */
export function getTestRefreshToken(role: 'admin' | 'manager' | 'user' = 'admin'): string {
  return testTokens[role].refreshToken;
}

/**
 * Generate expired test token
 */
export function generateExpiredTestToken(): string {
  return generateTestToken({
    exp: Math.floor(Date.now() / 1000) - 3600, // Expired 1 hour ago
  });
}

/**
 * Generate invalid test token
 */
export function generateInvalidTestToken(): string {
  return 'invalid.token.here';
}

/**
 * Generate malformed test token
 */
export function generateMalformedTestToken(): string {
  return 'not.a.jwt.token.at.all';
}

/**
 * Create auth header string
 */
export function createAuthHeader(token: string): string {
  return `Bearer ${token}`;
}