import { Organization, Organization as OrgType } from '@pbf/types';

export const testOrganizations: OrgType[] = [
  {
    id: 'org-1',
    name: 'Test Organization 1',
    description: 'A test organization for unit testing',
    tier: 'basic',
    status: 'active',
    settings: {
      theme: 'light',
      notifications: true,
      autoBackup: true,
    },
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
  },
  {
    id: 'org-2',
    name: 'Test Organization 2',
    description: 'Another test organization',
    tier: 'premium',
    status: 'active',
    settings: {
      theme: 'dark',
      notifications: false,
      autoBackup: true,
    },
    createdAt: new Date('2024-01-02T00:00:00Z'),
    updatedAt: new Date('2024-01-02T00:00:00Z'),
  },
  {
    id: 'org-3',
    name: 'Enterprise Test Org',
    description: 'Enterprise tier test organization',
    tier: 'enterprise',
    status: 'active',
    settings: {
      theme: 'system',
      notifications: true,
      autoBackup: true,
      advancedAnalytics: true,
    },
    createdAt: new Date('2024-01-03T00:00:00Z'),
    updatedAt: new Date('2024-01-03T00:00:00Z'),
  },
  {
    id: 'org-suspended',
    name: 'Suspended Organization',
    description: 'A suspended test organization',
    tier: 'basic',
    status: 'suspended',
    settings: {
      theme: 'light',
      notifications: false,
      autoBackup: false,
    },
    createdAt: new Date('2024-01-04T00:00:00Z'),
    updatedAt: new Date('2024-01-04T00:00:00Z'),
  },
];

export function getTestOrganization(overrides: Partial<Organization> = {}): Organization {
  const defaultOrg = testOrganizations[0];
  return { ...defaultOrg, ...overrides };
}

export function getTestOrganizationsByTier(tier: 'free' | 'basic' | 'premium' | 'enterprise'): Organization[] {
  return testOrganizations.filter(org => org.tier === tier);
}

export function getTestOrganizationsByStatus(status: 'active' | 'suspended' | 'inactive'): Organization[] {
  return testOrganizations.filter(org => org.status === status);
}