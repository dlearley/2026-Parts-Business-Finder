import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { app } from '../../../app';
import { setupTestDatabase, cleanupTestDatabase } from '../../helpers/test-db';
import { getTestToken, createAuthHeader } from '../../fixtures/auth.fixtures';

describe('Auth Integration Tests', () => {
  let server: any;
  
  beforeAll(async () => {
    // Start test server
    server = app;
    await setupTestDatabase();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  beforeEach(async () => {
    // Clean database before each test
    await cleanupTestDatabase();
    await setupTestDatabase();
  });

  afterEach(async () => {
    // Clean database after each test
    await cleanupTestDatabase();
  });

  describe('POST /api/auth/register', () => {
    it('should register new user and return tokens', async () => {
      const response = await request(server)
        .post('/api/auth/register')
        .send({
          email: 'newuser@example.com',
          password: 'SecurePass123!',
          firstName: 'New',
          lastName: 'User',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('user');
      expect(response.body.data).toHaveProperty('tokens');
      expect(response.body.data.tokens).toHaveProperty('accessToken');
      expect(response.body.data.tokens).toHaveProperty('refreshToken');
      expect(response.body.data.user.email).toBe('newuser@example.com');
    });

    it('should reject registration with weak password', async () => {
      const response = await request(server)
        .post('/api/auth/register')
        .send({
          email: 'weakpass@example.com',
          password: 'weak',
          firstName: 'Weak',
          lastName: 'Password',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeInstanceOf(Array);
      expect(response.body.errors.length).toBeGreaterThan(0);
    });

    it('should reject registration with duplicate email', async () => {
      // First registration
      await request(server)
        .post('/api/auth/register')
        .send({
          email: 'duplicate@example.com',
          password: 'SecurePass123!',
          firstName: 'First',
          lastName: 'User',
        });

      // Second registration with same email
      const response = await request(server)
        .post('/api/auth/register')
        .send({
          email: 'duplicate@example.com',
          password: 'AnotherPass123!',
          firstName: 'Second',
          lastName: 'User',
        });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('already registered');
    });

    it('should reject registration with invalid email', async () => {
      const response = await request(server)
        .post('/api/auth/register')
        .send({
          email: 'invalid-email',
          password: 'SecurePass123!',
          firstName: 'Invalid',
          lastName: 'Email',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeInstanceOf(Array);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      // Create a test user first
      await request(server)
        .post('/api/auth/register')
        .send({
          email: 'testuser@example.com',
          password: 'SecurePass123!',
          firstName: 'Test',
          lastName: 'User',
        });
    });

    it('should login with valid credentials', async () => {
      const response = await request(server)
        .post('/api/auth/login')
        .send({
          email: 'testuser@example.com',
          password: 'SecurePass123!',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('accessToken');
      expect(response.body.data).toHaveProperty('refreshToken');
      expect(response.body.data).toHaveProperty('expiresIn');
    });

    it('should reject login with wrong password', async () => {
      const response = await request(server)
        .post('/api/auth/login')
        .send({
          email: 'testuser@example.com',
          password: 'WrongPassword123!',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid credentials');
    });

    it('should reject login with non-existent email', async () => {
      const response = await request(server)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'AnyPassword123!',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid credentials');
    });

    it('should reject login with missing fields', async () => {
      const response = await request(server)
        .post('/api/auth/login')
        .send({
          email: 'testuser@example.com',
          // Missing password
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeInstanceOf(Array);
    });
  });

  describe('POST /api/auth/refresh', () => {
    let refreshToken: string;

    beforeEach(async () => {
      // Create user and get refresh token
      const registerResponse = await request(server)
        .post('/api/auth/register')
        .send({
          email: 'refreshtest@example.com',
          password: 'SecurePass123!',
          firstName: 'Refresh',
          lastName: 'Test',
        });

      refreshToken = registerResponse.body.data.tokens.refreshToken;
    });

    it('should refresh access token with valid refresh token', async () => {
      const response = await request(server)
        .post('/api/auth/refresh')
        .send({
          refreshToken,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('accessToken');
      expect(response.body.data).toHaveProperty('refreshToken');
    });

    it('should reject refresh with invalid token', async () => {
      const response = await request(server)
        .post('/api/auth/refresh')
        .send({
          refreshToken: 'invalid-refresh-token',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid refresh token');
    });

    it('should reject refresh with missing token', async () => {
      const response = await request(server)
        .post('/api/auth/refresh')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeInstanceOf(Array);
    });
  });

  describe('POST /api/auth/logout', () => {
    let accessToken: string;

    beforeEach(async () => {
      // Create user and get access token
      const registerResponse = await request(server)
        .post('/api/auth/register')
        .send({
          email: 'logouttest@example.com',
          password: 'SecurePass123!',
          firstName: 'Logout',
          lastName: 'Test',
        });

      accessToken = registerResponse.body.data.tokens.accessToken;
    });

    it('should logout with valid token', async () => {
      const response = await request(server)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Logged out successfully');
    });

    it('should reject logout without token', async () => {
      const response = await request(server)
        .post('/api/auth/logout');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Authorization token is required');
    });

    it('should reject logout with invalid token', async () => {
      const response = await request(server)
        .post('/api/auth/logout')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid token');
    });
  });

  describe('Authenticated Routes After Login', () => {
    let authToken: string;

    beforeEach(async () => {
      // Create user and login
      await request(server)
        .post('/api/auth/register')
        .send({
          email: 'authenticated@example.com',
          password: 'SecurePass123!',
          firstName: 'Auth',
          lastName: 'User',
        });

      const loginResponse = await request(server)
        .post('/api/auth/login')
        .send({
          email: 'authenticated@example.com',
          password: 'SecurePass123!',
        });

      authToken = loginResponse.body.data.accessToken;
    });

    it('should access protected route with valid token', async () => {
      const response = await request(server)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should reject access to protected route without token', async () => {
      const response = await request(server)
        .get('/api/users/profile');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Authorization token is required');
    });

    it('should reject access to protected route with invalid token', async () => {
      const response = await request(server)
        .get('/api/users/profile')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid token');
    });
  });

  describe('Password Reset Flow', () => {
    beforeEach(async () => {
      // Create a test user
      await request(server)
        .post('/api/auth/register')
        .send({
          email: 'reset@example.com',
          password: 'SecurePass123!',
          firstName: 'Reset',
          lastName: 'User',
        });
    });

    it('should initiate password reset', async () => {
      const response = await request(server)
        .post('/api/auth/forgot-password')
        .send({
          email: 'reset@example.com',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Password reset instructions sent');
    });

    it('should handle password reset request for non-existent email', async () => {
      const response = await request(server)
        .post('/api/auth/forgot-password')
        .send({
          email: 'nonexistent@example.com',
        });

      // Should still return success for security reasons
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should reset password with valid reset token', async () => {
      // First request reset
      await request(server)
        .post('/api/auth/forgot-password')
        .send({
          email: 'reset@example.com',
        });

      // Then reset password (in real implementation, this would use a real token)
      const response = await request(server)
        .post('/api/auth/reset-password')
        .send({
          token: 'mock-reset-token',
          password: 'NewSecurePass123!',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Password reset successful');
    });

    it('should reject password reset with invalid token', async () => {
      const response = await request(server)
        .post('/api/auth/reset-password')
        .send({
          token: 'invalid-reset-token',
          password: 'NewSecurePass123!',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid or expired reset token');
    });
  });

  describe('Account Lockout', () => {
    beforeEach(async () => {
      // Create a test user
      await request(server)
        .post('/api/auth/register')
        .send({
          email: 'lockout@example.com',
          password: 'SecurePass123!',
          firstName: 'Lockout',
          lastName: 'Test',
        });
    });

    it('should lock account after multiple failed login attempts', async () => {
      // Make multiple failed login attempts
      for (let i = 0; i < 5; i++) {
        await request(server)
          .post('/api/auth/login')
          .send({
            email: 'lockout@example.com',
            password: `WrongPassword${i}!`,
          });
      }

      // Next attempt should be rate limited
      const response = await request(server)
        .post('/api/auth/login')
        .send({
          email: 'lockout@example.com',
          password: 'AnotherWrongPassword!',
        });

      expect(response.status).toBe(429);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Too many requests');
    });
  });
});