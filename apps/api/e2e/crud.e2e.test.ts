import { test, expect } from '@playwright/test';

test.describe('CRUD Operations E2E Tests', () => {
  let adminToken: string;
  let managerToken: string;
  let userToken: string;

  test.beforeAll(async ({ page }) => {
    // Set up authentication tokens for different user roles
    const adminLogin = await page.request.post('/api/auth/login', {
      data: {
        email: 'admin@test.com',
        password: 'TestPassword123!',
      },
    });
    const adminData = await adminLogin.json();
    adminToken = adminData.data.accessToken;

    const managerLogin = await page.request.post('/api/auth/login', {
      data: {
        email: 'manager@test.com',
        password: 'TestPassword123!',
      },
    });
    const managerData = await managerLogin.json();
    managerToken = managerData.data.accessToken;

    const userLogin = await page.request.post('/api/auth/login', {
      data: {
        email: 'user@test.com',
        password: 'TestPassword123!',
      },
    });
    const userData = await userLogin.json();
    userToken = userData.data.accessToken;
  });

  test.describe('Organizations CRUD', () => {
    test('should create organization with admin token', async ({ page }) => {
      const response = await page.request.post('/api/organizations', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          name: 'Test Organization',
          description: 'A test organization',
          tier: 'basic',
        },
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('id');
      expect(data.data.name).toBe('Test Organization');
      expect(data.data.tier).toBe('basic');
    });

    test('should list organizations with pagination', async ({ page }) => {
      const response = await page.request.get('/api/organizations?page=1&limit=10', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
      expect(data.pagination).toHaveProperty('page', 1);
      expect(data.pagination).toHaveProperty('limit', 10);
    });

    test('should get organization by ID', async ({ page }) => {
      // First create an organization
      const createResponse = await page.request.post('/api/organizations', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          name: 'Get Test Organization',
          tier: 'premium',
        },
      });
      const createData = await createResponse.json();
      const orgId = createData.data.id;

      // Then get it
      const response = await page.request.get(`/api/organizations/${orgId}`, {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.id).toBe(orgId);
      expect(data.data.name).toBe('Get Test Organization');
    });

    test('should update organization', async ({ page }) => {
      // First create an organization
      const createResponse = await page.request.post('/api/organizations', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          name: 'Update Test Organization',
          tier: 'basic',
        },
      });
      const createData = await createResponse.json();
      const orgId = createData.data.id;

      // Then update it
      const response = await page.request.patch(`/api/organizations/${orgId}`, {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          name: 'Updated Organization Name',
          tier: 'premium',
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.name).toBe('Updated Organization Name');
      expect(data.data.tier).toBe('premium');
    });

    test('should delete organization', async ({ page }) => {
      // First create an organization
      const createResponse = await page.request.post('/api/organizations', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          name: 'Delete Test Organization',
          tier: 'basic',
        },
      });
      const createData = await createResponse.json();
      const orgId = createData.data.id;

      // Then delete it
      const response = await page.request.delete(`/api/organizations/${orgId}`, {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.message).toContain('deleted');
    });

    test('should filter organizations by status', async ({ page }) => {
      const response = await page.request.get('/api/organizations?status=active', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
    });

    test('should filter organizations by tier', async ({ page }) => {
      const response = await page.request.get('/api/organizations?tier=premium', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
    });
  });

  test.describe('Users CRUD', () => {
    test('should create user with admin token', async ({ page }) => {
      const response = await page.request.post('/api/users', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          email: 'newuser@test.com',
          password: 'SecurePass123!',
          firstName: 'New',
          lastName: 'User',
          roles: ['user'],
        },
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('id');
      expect(data.data.email).toBe('newuser@test.com');
      expect(data.data.roles).toContain('user');
    });

    test('should list users with pagination', async ({ page }) => {
      const response = await page.request.get('/api/users?page=1&limit=10', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
      expect(data.pagination).toHaveProperty('page', 1);
    });

    test('should get user by ID', async ({ page }) => {
      const response = await page.request.get('/api/users/user-1', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.id).toBe('user-1');
    });

    test('should update user', async ({ page }) => {
      const response = await page.request.patch('/api/users/user-2', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          firstName: 'Updated',
          lastName: 'Name',
          roles: ['manager'],
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.firstName).toBe('Updated');
      expect(data.data.roles).toContain('manager');
    });

    test('should deactivate user', async ({ page }) => {
      const response = await page.request.patch('/api/users/user-3/deactivate', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.isActive).toBe(false);
    });
  });

  test.describe('Parts CRUD', () => {
    test('should create part with proper permissions', async ({ page }) => {
      const response = await page.request.post('/api/parts', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          partNumber: 'ABC123',
          name: 'Test Part',
          description: 'A test part',
          category: 'mechanical',
          price: 99.99,
          stock: 50,
          minimumStock: 10,
        },
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.partNumber).toBe('ABC123');
      expect(data.data.price).toBe(99.99);
      expect(data.data.stock).toBe(50);
    });

    test('should list parts with filtering', async ({ page }) => {
      const response = await page.request.get('/api/parts?category=mechanical&isActive=true', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
    });

    test('should get part by ID', async ({ page }) => {
      const response = await page.request.get('/api/parts/part-1', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.id).toBe('part-1');
    });

    test('should update part stock', async ({ page }) => {
      const response = await page.request.patch('/api/parts/part-1/stock', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          stock: 75,
          operation: 'set', // set, add, subtract
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.stock).toBe(75);
    });

    test('should search parts by part number or name', async ({ page }) => {
      const response = await page.request.get('/api/parts/search?q=ABC', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
    });
  });

  test.describe('Businesses CRUD', () => {
    test('should create business', async ({ page }) => {
      const response = await page.request.post('/api/business', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          name: 'Test Business',
          description: 'A test business',
          type: 'supplier',
          address: {
            street: '123 Test St',
            city: 'Test City',
            state: 'Test State',
            country: 'Test Country',
            postalCode: '12345',
          },
          contact: {
            email: 'contact@testbusiness.com',
            phone: '+1234567890',
          },
        },
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.name).toBe('Test Business');
      expect(data.data.type).toBe('supplier');
    });

    test('should list businesses', async ({ page }) => {
      const response = await page.request.get('/api/business', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
    });

    test('should get business by ID', async ({ page }) => {
      const response = await page.request.get('/api/business/business-1', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.id).toBe('business-1');
    });

    test('should update business information', async ({ page }) => {
      const response = await page.request.patch('/api/business/business-1', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          name: 'Updated Business Name',
          description: 'Updated description',
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.name).toBe('Updated Business Name');
    });
  });

  test.describe('Error Handling', () => {
    test('should return 404 for non-existent organization', async ({ page }) => {
      const response = await page.request.get('/api/organizations/non-existent-id', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(404);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toContain('not found');
    });

    test('should return 400 for invalid data', async ({ page }) => {
      const response = await page.request.post('/api/organizations', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          name: '', // Empty name should be invalid
          tier: 'invalid-tier',
        },
      });

      expect(response.status()).toBe(400);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.errors).toBeInstanceOf(Array);
    });

    test('should handle database constraint violations', async ({ page }) => {
      const response = await page.request.post('/api/parts', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          partNumber: 'ABC123', // Duplicate part number
          name: 'Duplicate Part',
          category: 'mechanical',
          price: 99.99,
          stock: 50,
        },
      });

      expect(response.status()).toBe(409);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toContain('conflict');
    });
  });
});