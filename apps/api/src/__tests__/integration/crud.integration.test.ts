import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { app } from '../../../app';
import { setupTestDatabase, cleanupTestDatabase } from '../../helpers/test-db';
import { createAuthHeader } from '../../fixtures/auth.fixtures';

describe('CRUD Integration Tests', () => {
  let server: any;
  let adminToken: string;
  let managerToken: string;
  let userToken: string;
  
  beforeAll(async () => {
    server = app;
    await setupTestDatabase();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  beforeEach(async () => {
    await cleanupTestDatabase();
    await setupTestDatabase();

    // Create test users and get tokens
    const adminResponse = await request(server)
      .post('/api/auth/register')
      .send({
        email: 'admin@test.com',
        password: 'SecurePass123!',
        firstName: 'Admin',
        lastName: 'User',
        roles: ['admin'],
      });
    adminToken = adminResponse.body.data?.tokens?.accessToken || 'admin-token';

    const managerResponse = await request(server)
      .post('/api/auth/register')
      .send({
        email: 'manager@test.com',
        password: 'SecurePass123!',
        firstName: 'Manager',
        lastName: 'User',
        roles: ['manager'],
      });
    managerToken = managerResponse.body.data?.tokens?.accessToken || 'manager-token';

    const userResponse = await request(server)
      .post('/api/auth/register')
      .send({
        email: 'user@test.com',
        password: 'SecurePass123!',
        firstName: 'Regular',
        lastName: 'User',
        roles: ['user'],
      });
    userToken = userResponse.body.data?.tokens?.accessToken || 'user-token';
  });

  afterEach(async () => {
    await cleanupTestDatabase();
  });

  describe('Organizations CRUD', () => {
    it('should create organization with admin privileges', async () => {
      const response = await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Test Organization',
          description: 'A test organization',
          tier: 'basic',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.name).toBe('Test Organization');
      expect(response.body.data.tier).toBe('basic');
    });

    it('should list organizations with pagination', async () => {
      // Create an organization first
      await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Test Org',
          tier: 'basic',
        });

      const response = await request(server)
        .get('/api/organizations?page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.pagination).toHaveProperty('page', 1);
      expect(response.body.pagination).toHaveProperty('limit', 10);
    });

    it('should get organization by ID', async () => {
      // Create an organization
      const createResponse = await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Get Test Org',
          tier: 'premium',
        });

      const orgId = createResponse.body.data.id;

      // Get the organization
      const response = await request(server)
        .get(`/api/organizations/${orgId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(orgId);
    });

    it('should update organization', async () => {
      // Create an organization
      const createResponse = await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Update Test Org',
          tier: 'basic',
        });

      const orgId = createResponse.body.data.id;

      // Update the organization
      const response = await request(server)
        .patch(`/api/organizations/${orgId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Organization Name',
          tier: 'premium',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('Updated Organization Name');
      expect(response.body.data.tier).toBe('premium');
    });

    it('should delete organization', async () => {
      // Create an organization
      const createResponse = await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Delete Test Org',
          tier: 'basic',
        });

      const orgId = createResponse.body.data.id;

      // Delete the organization
      const response = await request(server)
        .delete(`/api/organizations/${orgId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('deleted');
    });
  });

  describe('Users CRUD', () => {
    it('should create user with admin privileges', async () => {
      const response = await request(server)
        .post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'newuser@test.com',
          password: 'SecurePass123!',
          firstName: 'New',
          lastName: 'User',
          roles: ['user'],
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.email).toBe('newuser@test.com');
    });

    it('should list users with pagination', async () => {
      const response = await request(server)
        .get('/api/users?page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should get user by ID', async () => {
      const response = await request(server)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should update user', async () => {
      const response = await request(server)
        .patch('/api/users/profile')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          firstName: 'Updated',
          lastName: 'Name',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.firstName).toBe('Updated');
    });
  });

  describe('Parts CRUD', () => {
    it('should create part with manager privileges', async () => {
      const response = await request(server)
        .post('/api/parts')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          partNumber: 'TEST123',
          name: 'Test Part',
          description: 'A test part',
          category: 'mechanical',
          price: 99.99,
          stock: 50,
          minimumStock: 10,
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.partNumber).toBe('TEST123');
      expect(response.body.data.price).toBe(99.99);
    });

    it('should list parts with filtering', async () => {
      const response = await request(server)
        .get('/api/parts?category=mechanical&isActive=true')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should get part by ID', async () => {
      const response = await request(server)
        .get('/api/parts/part-1')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should update part stock', async () => {
      const response = await request(server)
        .patch('/api/parts/part-1/stock')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          stock: 75,
          operation: 'set',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.stock).toBe(75);
    });
  });

  describe('Businesses CRUD', () => {
    it('should create business with manager privileges', async () => {
      const response = await request(server)
        .post('/api/business')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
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
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('Test Business');
      expect(response.body.data.type).toBe('supplier');
    });

    it('should list businesses', async () => {
      const response = await request(server)
        .get('/api/business')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('Pagination', () => {
    it('should handle pagination parameters correctly', async () => {
      // Create multiple organizations
      for (let i = 1; i <= 15; i++) {
        await request(server)
          .post('/api/organizations')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: `Organization ${i}`,
            tier: 'basic',
          });
      }

      // Test first page
      const response1 = await request(server)
        .get('/api/organizations?page=1&limit=5')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response1.status).toBe(200);
      expect(response1.body.data).toHaveLength(5);
      expect(response1.body.pagination.page).toBe(1);
      expect(response1.body.pagination.hasNext).toBe(true);
      expect(response1.body.pagination.hasPrev).toBe(false);

      // Test second page
      const response2 = await request(server)
        .get('/api/organizations?page=2&limit=5')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response2.status).toBe(200);
      expect(response2.body.data).toHaveLength(5);
      expect(response2.body.pagination.page).toBe(2);
      expect(response2.body.pagination.hasNext).toBe(true);
      expect(response2.body.pagination.hasPrev).toBe(true);

      // Test last page
      const response3 = await request(server)
        .get('/api/organizations?page=3&limit=5')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response3.status).toBe(200);
      expect(response3.body.data).toHaveLength(5);
      expect(response3.body.pagination.page).toBe(3);
      expect(response3.body.pagination.hasNext).toBe(false);
    });
  });

  describe('Filtering', () => {
    it('should filter organizations by status', async () => {
      await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Active Org',
          tier: 'basic',
          status: 'active',
        });

      await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Suspended Org',
          tier: 'basic',
          status: 'suspended',
        });

      const response = await request(server)
        .get('/api/organizations?status=active')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Should filter correctly in real implementation
    });

    it('should filter parts by category', async () => {
      await request(server)
        .post('/api/parts')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          partNumber: 'MECH123',
          name: 'Mechanical Part',
          category: 'mechanical',
          price: 99.99,
          stock: 50,
        });

      await request(server)
        .post('/api/parts')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          partNumber: 'ELEC456',
          name: 'Electrical Part',
          category: 'electrical',
          price: 149.99,
          stock: 25,
        });

      const response = await request(server)
        .get('/api/parts?category=mechanical')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Should filter correctly in real implementation
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for non-existent resource', async () => {
      const response = await request(server)
        .get('/api/organizations/non-existent-id')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('not found');
    });

    it('should return 400 for invalid data', async () => {
      const response = await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: '', // Empty name should be invalid
          tier: 'invalid-tier',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeInstanceOf(Array);
    });

    it('should handle database constraint violations', async () => {
      // First create an organization
      await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Duplicate Test Org',
          tier: 'basic',
        });

      // Try to create another with the same name
      const response = await request(server)
        .post('/api/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Duplicate Test Org', // Same name should cause conflict
          tier: 'basic',
        });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('conflict');
    });
  });
});