import { User, AuthTokens } from '@pbf/types';
import { getTestToken, getTestRefreshToken } from '../fixtures/auth.fixtures';

/**
 * Get authenticated test user with token
 */
export function getAuthenticatedUser(role: 'admin' | 'manager' | 'user' = 'admin') {
  const user: User = {
    id: `user-${role}-1`,
    email: `${role}@test.com`,
    firstName: 'Test',
    lastName: 'User',
    organizationId: 'org-1',
    roles: [role],
    permissions: getPermissionsForRole(role),
    isActive: true,
    lastLoginAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const tokens: AuthTokens = {
    accessToken: getTestToken(role),
    refreshToken: getTestRefreshToken(role),
    expiresIn: '15m',
  };

  return { user, tokens };
}

/**
 * Get permissions for role
 */
function getPermissionsForRole(role: string): string[] {
  const permissionMap: { [key: string]: string[] } = {
    admin: [
      'user.read',
      'user.write',
      'user.delete',
      'organization.read',
      'organization.write',
      'parts.read',
      'parts.write',
      'business.read',
      'business.write',
    ],
    manager: [
      'user.read',
      'user.write',
      'parts.read',
      'parts.write',
      'business.read',
      'business.write',
    ],
    user: [
      'user.read',
      'parts.read',
      'business.read',
    ],
  };

  return permissionMap[role] || [];
}

/**
 * Create authenticated request object
 */
export function createAuthenticatedRequest(user: User, token: string) {
  return {
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    user,
    token,
    id: 'test-request-id',
  } as any;
}

/**
 * Create unauthorized request object
 */
export function createUnauthorizedRequest() {
  return {
    headers: {
      'content-type': 'application/json',
    },
    id: 'test-request-id',
  } as any;
}

/**
 * Create request with invalid token
 */
export function createInvalidTokenRequest() {
  return {
    headers: {
      authorization: 'Bearer invalid-token',
      'content-type': 'application/json',
    },
    id: 'test-request-id',
  } as any;
}

/**
 * Create request with missing authorization header
 */
export function createMissingAuthRequest() {
  return {
    headers: {
      'content-type': 'application/json',
    },
    id: 'test-request-id',
  } as any;
}