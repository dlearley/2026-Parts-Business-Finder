import { test, expect } from '@playwright/test';

test.describe('Authentication E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the API
    await page.goto('/');
  });

  test('should register new user account', async ({ page }) => {
    // This would test the registration flow if we had a frontend
    // For API testing, we'll focus on the API endpoints directly
    const response = await page.request.post('/api/auth/register', {
      data: {
        email: 'newuser@test.com',
        password: 'SecurePass123!',
        firstName: 'New',
        lastName: 'User',
      },
    });

    expect(response.status()).toBe(201);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.data).toHaveProperty('user');
    expect(data.data).toHaveProperty('tokens');
  });

  test('should login with valid credentials', async ({ page }) => {
    const response = await page.request.post('/api/auth/login', {
      data: {
        email: 'test@example.com',
        password: 'TestPassword123!',
      },
    });

    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.data).toHaveProperty('accessToken');
    expect(data.data).toHaveProperty('refreshToken');
  });

  test('should reject login with invalid credentials', async ({ page }) => {
    const response = await page.request.post('/api/auth/login', {
      data: {
        email: 'test@example.com',
        password: 'WrongPassword123!',
      },
    });

    expect(response.status()).toBe(401);
    const data = await response.json();
    expect(data.success).toBe(false);
    expect(data.message).toContain('Invalid credentials');
  });

  test('should refresh access token with valid refresh token', async ({ page }) => {
    // First, get a refresh token
    const loginResponse = await page.request.post('/api/auth/login', {
      data: {
        email: 'test@example.com',
        password: 'TestPassword123!',
      },
    });

    const loginData = await loginResponse.json();
    const refreshToken = loginData.data.refreshToken;

    // Then use it to refresh the access token
    const response = await page.request.post('/api/auth/refresh', {
      data: {
        refreshToken,
      },
    });

    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.data).toHaveProperty('accessToken');
    expect(data.data.accessToken).not.toBe(loginData.data.accessToken);
  });

  test('should reject refresh token request with invalid token', async ({ page }) => {
    const response = await page.request.post('/api/auth/refresh', {
      data: {
        refreshToken: 'invalid-refresh-token',
      },
    });

    expect(response.status()).toBe(401);
    const data = await response.json();
    expect(data.success).toBe(false);
    expect(data.message).toContain('Invalid refresh token');
  });

  test('should logout user and invalidate tokens', async ({ page }) => {
    // First login to get tokens
    const loginResponse = await page.request.post('/api/auth/login', {
      data: {
        email: 'test@example.com',
        password: 'TestPassword123!',
      },
    });

    const loginData = await loginResponse.json();
    const accessToken = loginData.data.accessToken;

    // Then logout
    const response = await page.request.post('/api/auth/logout', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.message).toContain('Logged out successfully');
  });

  test('should handle forgot password flow', async ({ page }) => {
    const response = await page.request.post('/api/auth/forgot-password', {
      data: {
        email: 'test@example.com',
      },
    });

    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.message).toContain('Password reset instructions sent');
  });

  test('should handle password reset', async ({ page }) => {
    const response = await page.request.post('/api/auth/reset-password', {
      data: {
        token: 'reset-token',
        password: 'NewSecurePass123!',
      },
    });

    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.message).toContain('Password reset successful');
  });

  test('should validate password strength requirements', async ({ page }) => {
    // Test weak password
    const response = await page.request.post('/api/auth/register', {
      data: {
        email: 'weakpass@test.com',
        password: 'weak',
      },
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.success).toBe(false);
    expect(data.errors).toBeDefined();
  });

  test('should prevent duplicate email registration', async ({ page }) => {
    // First registration
    await page.request.post('/api/auth/register', {
      data: {
        email: 'duplicate@test.com',
        password: 'SecurePass123!',
      },
    });

    // Second registration with same email
    const response = await page.request.post('/api/auth/register', {
      data: {
        email: 'duplicate@test.com',
        password: 'AnotherPass123!',
      },
    });

    expect(response.status()).toBe(409);
    const data = await response.json();
    expect(data.success).toBe(false);
    expect(data.message).toContain('Email already registered');
  });

  test('should handle rate limiting on login attempts', async ({ page }) => {
    // Make multiple failed login attempts
    for (let i = 0; i < 5; i++) {
      await page.request.post('/api/auth/login', {
        data: {
          email: 'test@example.com',
          password: `WrongPassword${i}!`,
        },
      });
    }

    // Next attempt should be rate limited
    const response = await page.request.post('/api/auth/login', {
      data: {
        email: 'test@example.com',
        password: 'AnotherWrongPassword!',
      },
    });

    expect(response.status()).toBe(429);
    const data = await response.json();
    expect(data.success).toBe(false);
    expect(data.message).toContain('Too many requests');
  });
});