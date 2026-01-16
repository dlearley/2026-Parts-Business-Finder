import { Part } from '@pbf/types';

export const testParts: Part[] = [
  {
    id: 'part-1',
    organizationId: 'org-1',
    partNumber: 'ABC123',
    name: 'Test Part 1',
    description: 'A test part for unit testing',
    category: 'mechanical',
    price: 99.99,
    stock: 50,
    minimumStock: 10,
    supplier: 'Test Supplier Co',
    specifications: {
      material: 'steel',
      dimensions: '10x5x2cm',
      weight: '0.5kg',
    },
    isActive: true,
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
  },
  {
    id: 'part-2',
    organizationId: 'org-1',
    partNumber: 'XYZ789',
    name: 'Test Part 2',
    description: 'Another test part',
    category: 'electrical',
    price: 149.99,
    stock: 25,
    minimumStock: 5,
    supplier: 'Electronics Inc',
    specifications: {
      voltage: '12V',
      current: '2A',
      power: '24W',
    },
    isActive: true,
    createdAt: new Date('2024-01-02T00:00:00Z'),
    updatedAt: new Date('2024-01-02T00:00:00Z'),
  },
  {
    id: 'part-3',
    organizationId: 'org-1',
    partNumber: 'DEF456',
    name: 'Inactive Part',
    description: 'A part that is not active',
    category: 'mechanical',
    price: 79.99,
    stock: 0,
    minimumStock: 5,
    supplier: 'Test Supplier Co',
    specifications: {
      material: 'aluminum',
      dimensions: '5x3x1cm',
    },
    isActive: false,
    createdAt: new Date('2024-01-03T00:00:00Z'),
    updatedAt: new Date('2024-01-03T00:00:00Z'),
  },
  {
    id: 'part-4',
    organizationId: 'org-2',
    partNumber: 'GHI789',
    name: 'Org 2 Part',
    description: 'Part belonging to organization 2',
    category: 'hydraulic',
    price: 299.99,
    stock: 15,
    minimumStock: 3,
    supplier: 'Hydraulic Solutions',
    specifications: {
      pressure: '3000 PSI',
      flow: '10 GPM',
    },
    isActive: true,
    createdAt: new Date('2024-01-04T00:00:00Z'),
    updatedAt: new Date('2024-01-04T00:00:00Z'),
  },
];

export function getTestPart(overrides: Partial<Part> = {}): Part {
  const defaultPart = testParts[0];
  return { ...defaultPart, ...overrides };
}

export function getTestPartsByCategory(category: string): Part[] {
  return testParts.filter(part => part.category === category);
}

export function getTestPartsByOrg(organizationId: string): Part[] {
  return testParts.filter(part => part.organizationId === organizationId);
}

export function getActiveTestParts(): Part[] {
  return testParts.filter(part => part.isActive);
}

export function getLowStockParts(threshold: number = 10): Part[] {
  return testParts.filter(part => part.stock <= threshold);
}