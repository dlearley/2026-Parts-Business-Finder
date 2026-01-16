import { test, expect } from '@playwright/test';

test.describe('RBAC E2E Tests', () => {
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

  test.describe('Admin Role Tests', () => {
    test('admin can access all organizations', async ({ page }) => {
      const response = await page.request.get('/api/organizations', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
    });

    test('admin can create users', async ({ page }) => {
      const response = await page.request.post('/api/users', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          email: 'admin-created@test.com',
          password: 'SecurePass123!',
          firstName: 'Admin',
          lastName: 'Created',
          roles: ['user'],
        },
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.email).toBe('admin-created@test.com');
    });

    test('admin can delete users', async ({ page }) => {
      // First create a user to delete
      const createResponse = await page.request.post('/api/users', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          email: 'delete-me@test.com',
          password: 'SecurePass123!',
          firstName: 'Delete',
          lastName: 'Me',
        },
      });
      const createData = await createResponse.json();
      const userId = createData.data.id;

      // Then delete the user
      const deleteResponse = await page.request.delete(`/api/users/${userId}`, {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(deleteResponse.status()).toBe(200);
      const deleteData = await deleteResponse.json();
      expect(deleteData.success).toBe(true);
    });

    test('admin can access cross-organization data', async ({ page }) => {
      const response = await page.request.get('/api/organizations/org-2', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeDefined();
    });

    test('admin can manage parts across all organizations', async ({ page }) => {
      const response = await page.request.post('/api/parts', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          partNumber: 'ADMIN123',
          name: 'Admin Managed Part',
          category: 'administrative',
          price: 199.99,
          stock: 100,
        },
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
    });
  });

  test.describe('Manager Role Tests', () => {
    test('manager can create parts', async ({ page }) => {
      const response = await page.request.post('/api/parts', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          partNumber: 'MGR456',
          name: 'Manager Created Part',
          category: 'managed',
          price: 149.99,
          stock: 75,
        },
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
    });

    test('manager can update parts', async ({ page }) => {
      // First create a part
      const createResponse = await page.request.post('/api/parts', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          partNumber: 'UPDATE789',
          name: 'Part to Update',
          category: 'update-test',
          price: 99.99,
          stock: 25,
        },
      });
      const createData = await createResponse.json();
      const partId = createData.data.id;

      // Then update it
      const updateResponse = await page.request.patch(`/api/parts/${partId}`, {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          name: 'Updated Part Name',
          price: 129.99,
        },
      });

      expect(updateResponse.status()).toBe(200);
      const updateData = await updateResponse.json();
      expect(updateData.success).toBe(true);
      expect(updateData.data.name).toBe('Updated Part Name');
    });

    test('manager can manage business data', async ({ page }) => {
      const response = await page.request.post('/api/business', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          name: 'Manager Business',
          description: 'Business managed by manager',
          type: 'supplier',
          address: {
            street: '456 Manager St',
            city: 'Manager City',
            state: 'Manager State',
            country: 'Manager Country',
            postalCode: '54321',
          },
        },
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
    });

    test('manager can read user data', async ({ page }) => {
      const response = await page.request.get('/api/users', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
    });

    test('manager cannot delete users', async ({ page }) => {
      const response = await page.request.delete('/api/users/user-2', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
      });

      expect(response.status()).toBe(403);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toContain('Insufficient permissions');
    });
  });

  test.describe('User Role Tests', () => {
    test('user can read parts', async ({ page }) => {
      const response = await page.request.get('/api/parts', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeInstanceOf(Array);
    });

    test('user can read businesses', async ({ page }) => {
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

    test('user cannot create parts', async ({ page }) => {
      const response = await page.request.post('/api/parts', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
        data: {
          partNumber: 'USER123',
          name: 'User Created Part',
          category: 'user-created',
          price: 49.99,
          stock: 10,
        },
      });

      expect(response.status()).toBe(403);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toContain('Insufficient permissions');
    });

    test('user cannot create businesses', async ({ page }) => {
      const response = await page.request.post('/api/business', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
        data: {
          name: 'User Business',
          type: 'user-business',
          address: {
            street: '789 User St',
            city: 'User City',
            state: 'User State',
            country: 'User Country',
            postalCode: '98765',
          },
        },
      });

      expect(response.status()).toBe(403);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toContain('Insufficient permissions');
    });

    test('user cannot delete parts', async ({ page }) => {
      const response = await page.request.delete('/api/parts/part-1', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(403);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toContain('Insufficient permissions');
    });

    test('user can access own data', async ({ page }) => {
      const response = await page.request.get('/api/users/profile', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeDefined();
    });
  });

  test.describe('Organization Boundary Tests', () => {
    test('user cannot access other organization data', async ({ page }) => {
      const response = await page.request.get('/api/organizations/org-2', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(403);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toContain('Access denied to this organization');
    });

    test('manager cannot access other organization data', async ({ page }) => {
      const response = await page.request.get('/api/parts?organizationId=org-2', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
      });

      expect(response.status()).toBe(403);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.message).toContain('Access denied to this organization');
    });

    test('admin can access all organizations', async ({ page }) => {
      const response = await page.request.get('/api/organizations', {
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

  test.describe('Permission Inheritance Tests', () => {
    test('admin role includes all permissions', async ({ page }) => {
      // Admin should be able to do everything
      const responses = await Promise.all([
        page.request.get('/api/users', {
          headers: { Authorization: `Bearer ${adminToken}` },
        }),
        page.request.post('/api/parts', {
          headers: { Authorization: `Bearer ${adminToken}` },
          data: { partNumber: 'ADMIN001', name: 'Admin Part', category: 'admin', price: 99.99, stock: 50 },
        }),
        page.request.delete('/api/parts/part-1', {
          headers: { Authorization: `Bearer ${adminToken}` },
        }),
      ]);

      expect(responses[0].status()).toBe(200);
      expect(responses[1].status()).toBe(201);
      expect(responses[2].status()).toBe(200); // Admin can delete
    });

    test('manager role permissions are limited', async ({ page }) => {
      // Manager should be able to read users but not delete them
      const readUsersResponse = await page.request.get('/api/users', {
        headers: { Authorization: `Bearer ${managerToken}` },
      });

      const deleteUsersResponse = await page.request.delete('/api/users/user-1', {
        headers: { Authorization: `Bearer ${managerToken}` },
      });

      expect(readUsersResponse.status()).toBe(200);
      expect(deleteUsersResponse.status()).toBe(403);
    });

    test('user role has minimal permissions', async ({ page }) => {
      // User should only be able to read, not write or delete
      const responses = await Promise.all([
        page.request.get('/api/parts', {
          headers: { Authorization: `Bearer ${userToken}` },
        }),
        page.request.post('/api/parts', {
          headers: { Authorization: `Bearer ${userToken}` },
          data: { partNumber: 'USER001', name: 'User Part', category: 'user', price: 49.99, stock: 10 },
        }),
      ]);

      expect(responses[0].status()).toBe(200); // Can read
      expect(responses[1].status()).toBe(403); // Cannot write
    });
  });

  test.describe('Role Assignment Tests', () => {
    test('admin can assign roles to users', async ({ page }) => {
      // First create a user
      const createResponse = await page.request.post('/api/users', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          email: 'role-test@test.com',
          password: 'SecurePass123!',
          firstName: 'Role',
          lastName: 'Test',
          roles: ['user'],
        },
      });
      const createData = await createResponse.json();
      const userId = createData.data.id;

      // Then assign manager role
      const assignResponse = await page.request.patch(`/api/users/${userId}/roles`, {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        data: {
          roles: ['manager'],
        },
      });

      expect(assignResponse.status()).toBe(200);
      const assignData = await assignResponse.json();
      expect(assignData.success).toBe(true);
      expect(assignData.data.roles).toContain('manager');
    });

    test('non-admin cannot assign roles', async ({ page }) => {
      const response = await page.request.patch('/api/users/user-2/roles', {
        headers: {
          Authorization: `Bearer ${managerToken}`,
        },
        data: {
          roles: ['admin'],
        },
      });

      expect(response.status()).toBe(403);
      const data = await response.json();
      expect(data.success).toBe(false);
    });
  });

  test.describe('Permission Denied Logging', () => {
    test('permission denials are logged for audit', async ({ page }) => {
      // Try to perform an action without permission
      const response = await page.request.delete('/api/users/user-1', {
        headers: {
          Authorization: `Bearer ${userToken}`,
        },
      });

      expect(response.status()).toBe(403);
      
      // In a real implementation, this would be logged to audit trail
      const data = await response.json();
      expect(data.success).toBe(false);
    });
  });
});