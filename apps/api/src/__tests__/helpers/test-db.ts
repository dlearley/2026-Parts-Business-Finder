import { DatabaseConnection } from '@pbf/types';

// Mock database service for testing
export class TestDatabaseService implements DatabaseConnection {
  private connected = false;
  private data = new Map<string, any[]>();
  private transactions: any[] = [];

  async connect(): Promise<void> {
    this.connected = true;
    console.log('Test database connected');
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    this.data.clear();
    this.transactions = [];
    console.log('Test database disconnected');
  }

  async query(sql: string, params: any[] = []): Promise<any> {
    if (!this.connected) {
      throw new Error('Database not connected');
    }

    // Mock query handling
    if (sql.includes('SELECT') || sql.includes('select')) {
      return { rows: this.data.get(sql) || [] };
    }

    if (sql.includes('INSERT') || sql.includes('insert')) {
      const result = { rows: [{ id: `mock-${Date.now()}`, ...params[0] }] };
      const tableName = this.extractTableName(sql);
      if (tableName) {
        const table = this.data.get(tableName) || [];
        table.push(result.rows[0]);
        this.data.set(tableName, table);
      }
      return result;
    }

    if (sql.includes('UPDATE') || sql.includes('update')) {
      return { rowCount: 1, rows: [params[0]] };
    }

    if (sql.includes('DELETE') || sql.includes('delete')) {
      return { rowCount: 1 };
    }

    return { rows: [] };
  }

  async transaction<T>(callback: (client: any) => Promise<T>): Promise<T> {
    const client = {
      query: this.query.bind(this),
      release: () => {},
    };

    try {
      const result = await callback(client);
      this.transactions.push(result);
      return result;
    } catch (error) {
      console.error('Test transaction failed:', error);
      throw error;
    }
  }

  private extractTableName(sql: string): string | null {
    const match = sql.match(/(?:FROM|INTO|UPDATE)\s+([a-zA-Z_][a-zA-Z0-9_]*)/i);
    return match ? match[1] : null;
  }

  // Test-specific methods
  async clearDatabase(): Promise<void> {
    this.data.clear();
    this.transactions = [];
  }

  async seedTestData(data: { [tableName: string]: any[] }): Promise<void> {
    Object.entries(data).forEach(([tableName, rows]) => {
      this.data.set(tableName, [...rows]);
    });
  }

  async getTableData(tableName: string): Promise<any[]> {
    return this.data.get(tableName) || [];
  }

  async reset(): Promise<void> {
    await this.disconnect();
    await this.connect();
  }
}

// Global test database instance
export const testDatabase = new TestDatabaseService();

// Database setup and teardown functions
export async function setupTestDatabase(): Promise<void> {
  await testDatabase.connect();
  await seedTestData();
}

export async function cleanupTestDatabase(): Promise<void> {
  await testDatabase.clearDatabase();
  await testDatabase.disconnect();
}

export async function seedTestData(): Promise<void> {
  // Seed basic test data
  const testData = {
    users: [
      {
        id: 'user-1',
        email: 'admin@test.com',
        password_hash: '$2b$12$mocked_hash_1',
        organization_id: 'org-1',
        roles: ['admin'],
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ],
    organizations: [
      {
        id: 'org-1',
        name: 'Test Organization 1',
        tier: 'basic',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      },
    ],
    parts: [
      {
        id: 'part-1',
        organization_id: 'org-1',
        part_number: 'ABC123',
        name: 'Test Part 1',
        category: 'mechanical',
        price: 99.99,
        stock: 50,
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ],
  };

  await testDatabase.seedTestData(testData);
}

// Helper function to create test database client
export function createTestDbClient() {
  return {
    query: testDatabase.query.bind(testDatabase),
    release: () => {},
  };
}

// Mock Prisma for testing
export const mockPrisma = {
  user: {
    findMany: jest.fn().mockResolvedValue([]),
    findUnique: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({}),
    count: jest.fn().mockResolvedValue(0),
  },
  organization: {
    findMany: jest.fn().mockResolvedValue([]),
    findUnique: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({}),
    count: jest.fn().mockResolvedValue(0),
  },
  part: {
    findMany: jest.fn().mockResolvedValue([]),
    findUnique: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({}),
    count: jest.fn().mockResolvedValue(0),
  },
  $connect: jest.fn().mockResolvedValue(undefined),
  $disconnect: jest.fn().mockResolvedValue(undefined),
};