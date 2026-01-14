import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { JWTService } from '@/lib/auth/jwt';
import { UserService } from '@/lib/services/user.service';
import { PermissionsService } from '@/lib/auth/permissions';

describe('JWT Service', () => {
  const mockPayload = {
    userId: 'user-123',
    email: 'test@example.com',
    role: 'customer' as const,
  };

  it('should generate an access token', () => {
    const token = JWTService.generateAccessToken(mockPayload);
    expect(token).toBeTruthy();
    expect(typeof token).toBe('string');
  });

  it('should generate a refresh token', () => {
    const token = JWTService.generateRefreshToken(mockPayload);
    expect(token).toBeTruthy();
    expect(typeof token).toBe('string');
  });

  it('should generate a token pair', () => {
    const tokenPair = JWTService.generateTokenPair(mockPayload);
    expect(tokenPair).toHaveProperty('accessToken');
    expect(tokenPair).toHaveProperty('refreshToken');
    expect(tokenPair).toHaveProperty('expiresIn');
    expect(tokenPair.expiresIn).toBeGreaterThan(0);
  });

  it('should verify a valid access token', () => {
    const token = JWTService.generateAccessToken(mockPayload);
    const decoded = JWTService.verifyAccessToken(token);
    expect(decoded).toBeTruthy();
    expect(decoded.userId).toBe(mockPayload.userId);
    expect(decoded.email).toBe(mockPayload.email);
    expect(decoded.role).toBe(mockPayload.role);
    expect(decoded.type).toBe('access');
  });

  it('should verify a valid refresh token', () => {
    const token = JWTService.generateRefreshToken(mockPayload);
    const decoded = JWTService.verifyRefreshToken(token);
    expect(decoded).toBeTruthy();
    expect(decoded.userId).toBe(mockPayload.userId);
    expect(decoded.email).toBe(mockPayload.email);
    expect(decoded.role).toBe(mockPayload.role);
    expect(decoded.type).toBe('refresh');
  });

  it('should throw error for invalid token', () => {
    expect(() => JWTService.verifyAccessToken('invalid-token')).toThrow();
  });

  it('should decode a token', () => {
    const token = JWTService.generateAccessToken(mockPayload);
    const decoded = JWTService.decodeToken(token);
    expect(decoded).toBeTruthy();
    expect(decoded?.userId).toBe(mockPayload.userId);
  });

  it('should check if token is expired', () => {
    const token = JWTService.generateAccessToken(mockPayload);
    const isExpired = JWTService.isTokenExpired(token);
    expect(isExpired).toBe(false);
  });

  it('should get token expiration time', () => {
    const token = JWTService.generateAccessToken(mockPayload);
    const expiration = JWTService.getTokenExpirationTime(token);
    expect(expiration).toBeInstanceOf(Date);
    expect(expiration!.getTime()).toBeGreaterThan(Date.now());
  });

  it('should rotate refresh token', () => {
    const oldRefreshToken = JWTService.generateRefreshToken(mockPayload);
    const newRefreshToken = JWTService.rotateRefreshToken(oldRefreshToken, mockPayload);
    expect(newRefreshToken).toBeTruthy();
    expect(newRefreshToken).not.toBe(oldRefreshToken);
  });
});

describe('User Service', () => {
  beforeEach(() => {
    // Clear any existing test data
    UserService['users'].clear();
    UserService['emailIndex'].clear();
  });

  it('should hash a password', async () => {
    const password = 'TestPassword123!';
    const hash = await UserService.hashPassword(password);
    expect(hash).toBeTruthy();
    expect(hash).not.toBe(password);
    expect(hash.length).toBeGreaterThan(50);
  });

  it('should verify a correct password', async () => {
    const password = 'TestPassword123!';
    const hash = await UserService.hashPassword(password);
    const isValid = await UserService.verifyPassword(password, hash);
    expect(isValid).toBe(true);
  });

  it('should reject an incorrect password', async () => {
    const password = 'TestPassword123!';
    const wrongPassword = 'WrongPassword123!';
    const hash = await UserService.hashPassword(password);
    const isValid = await UserService.verifyPassword(wrongPassword, hash);
    expect(isValid).toBe(false);
  });

  it('should create a new user', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    const user = await UserService.createUser(userData);
    expect(user).toBeTruthy();
    expect(user.id).toBeTruthy();
    expect(user.email).toBe(userData.email.toLowerCase());
    expect(user.firstName).toBe(userData.firstName);
    expect(user.lastName).toBe(userData.lastName);
    expect(user.isEmailVerified).toBe(false);
    expect(user.isActive).toBe(true);
  });

  it('should not allow duplicate email', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    await UserService.createUser(userData);
    await expect(UserService.createUser(userData)).rejects.toThrow('User with this email already exists');
  });

  it('should find user by email', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    const createdUser = await UserService.createUser(userData);
    const foundUser = UserService.findByEmail(userData.email);
    expect(foundUser).toBeTruthy();
    expect(foundUser!.id).toBe(createdUser.id);
  });

  it('should find user by ID', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    const createdUser = await UserService.createUser(userData);
    const foundUser = UserService.findById(createdUser.id);
    expect(foundUser).toBeTruthy();
    expect(foundUser!.id).toBe(createdUser.id);
  });

  it('should verify credentials correctly', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    await UserService.createUser(userData);
    const user = await UserService.verifyCredentials(userData.email, userData.password);
    expect(user).toBeTruthy();
    expect(user!.email).toBe(userData.email.toLowerCase());
  });

  it('should reject incorrect credentials', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    await UserService.createUser(userData);
    const user = await UserService.verifyCredentials(userData.email, 'WrongPassword123!');
    expect(user).toBeNull();
  });

  it('should validate password strength', () => {
    const weakPassword = 'weak';
    const result = UserService.validatePasswordStrength(weakPassword);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('should accept strong password', () => {
    const strongPassword = 'StrongPassword123!';
    const result = UserService.validatePasswordStrength(strongPassword);
    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);
  });

  it('should update user', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    const user = await UserService.createUser(userData);
    const updatedUser = await UserService.updateUser(user.id, {
      firstName: 'Jane',
    });

    expect(updatedUser.firstName).toBe('Jane');
  });

  it('should deactivate user', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    const user = await UserService.createUser(userData);
    const deactivatedUser = await UserService.deactivateUser(user.id);

    expect(deactivatedUser.isActive).toBe(false);
  });

  it('should activate user', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    const user = await UserService.createUser(userData);
    await UserService.deactivateUser(user.id);
    const activatedUser = await UserService.activateUser(user.id);

    expect(activatedUser.isActive).toBe(true);
  });

  it('should assign role', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    const user = await UserService.createUser(userData);
    const updatedUser = await UserService.assignRole(user.id, 'admin');

    expect(updatedUser.role).toBe('admin');
  });

  it('should delete user', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'John',
      lastName: 'Doe',
    };

    const user = await UserService.createUser(userData);
    await UserService.deleteUser(user.id);

    const foundUser = UserService.findById(user.id);
    expect(foundUser).toBeUndefined();
  });
});

describe('Permissions Service', () => {
  it('should check if role has permission', () => {
    expect(PermissionsService.hasPermission('admin', 'users:manage')).toBe(true);
    expect(PermissionsService.hasPermission('customer', 'users:manage')).toBe(false);
  });

  it('should check if role has any of the permissions', () => {
    const permissions = ['users:read', 'users:update'];
    expect(PermissionsService.hasAnyPermission('admin', permissions)).toBe(true);
    expect(PermissionsService.hasAnyPermission('customer', permissions)).toBe(false);
  });

  it('should check if role has all permissions', () => {
    const permissions = ['users:read', 'users:update'];
    expect(PermissionsService.hasAllPermissions('admin', permissions)).toBe(true);
    expect(PermissionsService.hasAllPermissions('customer', permissions)).toBe(false);
  });

  it('should check if role can perform action on resource', () => {
    expect(PermissionsService.canPerformAction('admin', 'users', 'read')).toBe(true);
    expect(PermissionsService.canPerformAction('customer', 'users', 'create')).toBe(false);
  });

  it('should get permissions by role', () => {
    const adminPermissions = PermissionsService.getPermissionsByRole('admin');
    expect(adminPermissions.length).toBeGreaterThan(0);
    expect(adminPermissions).toContain('users:manage');
  });

  it('should get all permissions', () => {
    const allPermissions = PermissionsService.getAllPermissions();
    expect(allPermissions.length).toBeGreaterThan(0);
  });

  it('should check permission and return result', () => {
    const result = PermissionsService.checkPermission('admin', 'users:manage');
    expect(result.granted).toBe(true);
    expect(result.reason).toBeUndefined();

    const failResult = PermissionsService.checkPermission('customer', 'users:manage');
    expect(failResult.granted).toBe(false);
    expect(failResult.reason).toBeDefined();
  });

  it('should require permission or throw', () => {
    expect(() => PermissionsService.requirePermission('admin', 'users:manage')).not.toThrow();
    expect(() => PermissionsService.requirePermission('customer', 'users:manage')).toThrow();
  });

  it('should check if role is admin', () => {
    expect(PermissionsService.isAdmin('admin')).toBe(true);
    expect(PermissionsService.isAdmin('customer')).toBe(false);
  });

  it('should check if role is dealer or admin', () => {
    expect(PermissionsService.isDealer('admin')).toBe(true);
    expect(PermissionsService.isDealer('dealer')).toBe(true);
    expect(PermissionsService.isDealer('customer')).toBe(false);
  });

  it('should check if role can manage users', () => {
    expect(PermissionsService.canManageUsers('admin')).toBe(true);
    expect(PermissionsService.canManageUsers('customer')).toBe(false);
  });
});
