import { User, Organization, TestUser, TestOrganization } from '@pbf/types';

export const testUsers: TestUser[] = [
  {
    id: 'user-1',
    email: 'admin@test.com',
    password: 'TestPassword123!',
    organizationId: 'org-1',
    roles: ['admin'],
    permissions: ['user.read', 'user.write', 'user.delete', 'organization.read', 'organization.write', 'parts.read', 'parts.write', 'business.read', 'business.write'],
  },
  {
    id: 'user-2',
    email: 'manager@test.com',
    password: 'TestPassword123!',
    organizationId: 'org-1',
    roles: ['manager'],
    permissions: ['user.read', 'user.write', 'parts.read', 'parts.write', 'business.read', 'business.write'],
  },
  {
    id: 'user-3',
    email: 'user@test.com',
    password: 'TestPassword123!',
    organizationId: 'org-1',
    roles: ['user'],
    permissions: ['user.read', 'parts.read', 'business.read'],
  },
  {
    id: 'user-4',
    email: 'other-org@test.com',
    password: 'TestPassword123!',
    organizationId: 'org-2',
    roles: ['admin'],
    permissions: ['user.read', 'user.write', 'user.delete', 'organization.read', 'organization.write', 'parts.read', 'parts.write', 'business.read', 'business.write'],
  },
];

export const testOrganizations: TestOrganization[] = [
  {
    id: 'org-1',
    name: 'Test Organization 1',
    tier: 'basic',
  },
  {
    id: 'org-2',
    name: 'Test Organization 2',
    tier: 'premium',
  },
];

export function getTestUser(overrides: Partial<TestUser> = {}): TestUser {
  const defaultUser = testUsers[0];
  return { ...defaultUser, ...overrides };
}

export function getTestUsersByRole(role: string): TestUser[] {
  return testUsers.filter(user => user.roles.includes(role));
}

export function getTestUsersByOrg(organizationId: string): TestUser[] {
  return testUsers.filter(user => user.organizationId === organizationId);
}

export function createTestUserFromFixture(fixture: TestUser, overrides: Partial<User> = {}): User {
  return {
    id: fixture.id,
    email: fixture.email,
    firstName: 'Test',
    lastName: 'User',
    organizationId: fixture.organizationId,
    roles: fixture.roles,
    permissions: fixture.permissions,
    isActive: true,
    lastLoginAt: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}