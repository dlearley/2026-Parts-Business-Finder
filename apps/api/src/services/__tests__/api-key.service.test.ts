import { ApiKeyService } from '../api-key.service';
import { prisma } from '@pbf/database';
import bcrypt from 'bcrypt';

jest.mock('@pbf/database', () => ({
  prisma: {
    apiKey: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findMany: jest.fn(),
    },
    apiKeyUsage: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

describe('ApiKeyService', () => {
  let apiKeyService: ApiKeyService;

  beforeEach(() => {
    apiKeyService = ApiKeyService.getInstance();
    jest.clearAllMocks();
  });

  describe('createApiKey', () => {
    it('should create API key successfully', async () => {
      const organizationId = 'org-123';
      const createdBy = 'user-123';
      const request = {
        name: 'Test API Key',
        scopes: ['read_part', 'read_business'],
        expiresAt: new Date('2024-12-31'),
        rateLimitPerMinute: 1000,
      };

      // Mock bcrypt hash
      jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-key-123' as any);

      (prisma.apiKey.create as jest.Mock).mockResolvedValue({
        id: 'api-key-123',
        name: request.name,
        keyPrefix: 'PBF_ABC123',
        keyHash: 'hashed-key-123',
        organizationId,
        createdBy,
        scopes: request.scopes,
        expiresAt: request.expiresAt,
        rateLimitPerMinute: request.rateLimitPerMinute,
        createdAt: new Date(),
      });

      const result = await apiKeyService.createApiKey(organizationId, createdBy, request);

      expect(result).toHaveProperty('apiKey');
      expect(result.apiKey).toMatch(/^PBF_[A-Za-z0-9]+$/);
      expect(result.dto).toHaveProperty('id', 'api-key-123');
      expect(result.dto.name).toBe(request.name);
      expect(result.dto.scopes).toEqual(request.scopes);
      expect(result.dto.keyPrefix).toBe('PBF_ABC123');

      expect(prisma.apiKey.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: request.name,
          keyHash: 'hashed-key-123',
          keyPrefix: expect.any(String),
          organizationId,
          createdBy,
          scopes: request.scopes,
          expiresAt: request.expiresAt,
          rateLimitPerMinute: request.rateLimitPerMinute,
        }),
      });
    });

    it('should reject request with missing name', async () => {
      const organizationId = 'org-123';
      const createdBy = 'user-123';
      const request = {
        name: '',
        scopes: ['read_part'],
      };

      await expect(
        apiKeyService.createApiKey(organizationId, createdBy, request as any)
      ).rejects.toThrow();
    });
  });

  describe('verifyApiKey', () => {
    it('should verify valid API key', async () => {
      const apiKey = 'PBF_ABC123def456';
      const keyPrefix = 'PBF_ABC123';

      const mockApiKeyRecord = {
        id: 'api-key-123',
        keyHash: await bcrypt.hash(apiKey, 12),
        organizationId: 'org-123',
        scopes: ['read_part', 'read_business'],
        rateLimitPerMinute: 1000,
        expiresAt: null,
        revokedAt: null,
      };

      (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(mockApiKeyRecord);

      const result = await apiKeyService.verifyApiKey(apiKey);

      expect(result.valid).toBe(true);
      expect(result.organizationId).toBe('org-123');
      expect(result.scopes).toEqual(['read_part', 'read_business']);
      expect(result.keyId).toBe('api-key-123');
    });

    it('should reject invalid API key', async () => {
      const apiKey = 'PBF_INVALID_KEY_123';
      const keyPrefix = 'PBF_INVALID_';

      (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await apiKeyService.verifyApiKey(apiKey);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid');
    });

    it('should reject expired API key', async () => {
      const apiKey = 'PBF_ABC123def456';

      (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue({
        id: 'api-key-123',
        keyHash: await bcrypt.hash(apiKey, 12),
        organizationId: 'org-123',
        scopes: [],
        expiresAt: new Date(Date.now() - 86400000), // Expired yesterday
        revokedAt: null,
      });

      const result = await apiKeyService.verifyApiKey(apiKey);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('expired');
    });

    it('should reject revoked API key', async () => {
      const apiKey = 'PBF_ABC123def456';

      (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue({
        id: 'api-key-123',
        keyHash: await bcrypt.hash(apiKey, 12),
        organizationId: 'org-123',
        scopes: [],
        expiresAt: null,
        revokedAt: new Date(), // Revoked
      });

      const result = await apiKeyService.verifyApiKey(apiKey);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('revoked');
    });

    it('should reject API key with wrong hash', async () => {
      const apiKey = 'PBF_ABC123def456';

      (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue({
        id: 'api-key-123',
        keyHash: await bcrypt.hash('DifferentKey', 12), // Different key
        organizationId: 'org-123',
        scopes: [],
        expiresAt: null,
        revokedAt: null,
      });

      const result = await apiKeyService.verifyApiKey(apiKey);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid');
    });
  });

  describe('getApiKeys', () => {
    it('should get API keys for organization', async () => {
      const organizationId = 'org-123';

      const mockApiKeys = [
        {
          id: 'key-1',
          name: 'Service Key 1',
          keyPrefix: 'PBF_KEY1',
          organizationId,
          createdBy: 'user-123',
          scopes: ['read_part'],
          rateLimitPerMinute: 1000,
          lastUsedAt: new Date(),
          expiresAt: null,
          revokedAt: null,
          createdAt: new Date(),
        },
        {
          id: 'key-2',
          name: 'Service Key 2',
          keyPrefix: 'PBF_KEY2',
          organizationId,
          createdBy: 'user-456',
          scopes: ['read_business'],
          rateLimitPerMinute: 500,
          lastUsedAt: null,
          expiresAt: new Date('2024-12-31'),
          revokedAt: null,
          createdAt: new Date(),
        },
      ];

      (prisma.apiKey.findMany as jest.Mock).mockResolvedValue(mockApiKeys);

      const result = await apiKeyService.getApiKeys(organizationId);

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Service Key 1');
      expect(result[0].isActive).toBe(true);
      expect(result[1].name).toBe('Service Key 2');
      expect(result[1].expiresAt).toBeDefined();

      expect(prisma.apiKey.findMany).toHaveBeenCalledWith({
        where: {
          organizationId,
          revokedAt: null,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    });

    it('should return empty array for organization with no keys', async () => {
      const organizationId = 'org-empty';

      (prisma.apiKey.findMany as jest.Mock).mockResolvedValue([]);

      const result = await apiKeyService.getApiKeys(organizationId);

      expect(result).toHaveLength(0);
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('revokeApiKey', () => {
    it('should revoke API key successfully', async () => {
      const keyId = 'api-key-123';
      const revokedBy = 'user-123';

      (prisma.apiKey.findUnique as jest.Mock).mockResolvedValue({
        id: keyId,
        revokedAt: null,
      });

      (prisma.apiKey.update as jest.Mock).mockResolvedValue({
        id: keyId,
        revokedAt: new Date(),
        revokedBy,
      });

      const result = await apiKeyService.revokeApiKey(keyId, revokedBy);

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();

      expect(prisma.apiKey.update).toHaveBeenCalledWith({
        where: { id: keyId },
        data: {
          revokedAt: expect.any(Date),
          revokedBy,
        },
      });
    });

    it('should return error if API key not found', async () => {
      const keyId = 'nonexistent-key';
      const revokedBy = 'user-123';

      (prisma.apiKey.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await apiKeyService.revokeApiKey(keyId, revokedBy);

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });

    it('should return error if API key already revoked', async () => {
      const keyId = 'api-key-123';
      const revokedBy = 'user-123';

      (prisma.apiKey.findUnique as jest.Mock).mockResolvedValue({
        id: keyId,
        revokedAt: new Date(),
      });

      const result = await apiKeyService.revokeApiKey(keyId, revokedBy);

      expect(result.success).toBe(false);
      expect(result.error).toContain('already revoked');
    });
  });

  describe('logApiKeyUsage', () => {
    it('should log API key usage', async () => {
      const apiKeyId = 'api-key-123';
      const endpoint = '/api/v1/parts';
      const method = 'GET';
      const statusCode = 200;
      const ipAddress = '192.168.1.1';

      (prisma.apiKeyUsage.create as jest.Mock).mockResolvedValue({
        id: 'usage-123',
        apiKeyId,
        endpoint,
        method,
        statusCode,
        timestamp: new Date(),
        ipAddress,
      });

      (prisma.apiKey.update as jest.Mock).mockResolvedValue({
        id: apiKeyId,
        lastUsedAt: new Date(),
      });

      await apiKeyService.logApiKeyUsage(apiKeyId, endpoint, method, statusCode, ipAddress);

      expect(prisma.apiKeyUsage.create).toHaveBeenCalledWith({
        data: {
          apiKeyId,
          endpoint,
          method,
          statusCode,
          ipAddress,
        },
      });

      expect(prisma.apiKey.update).toHaveBeenCalledWith({
        where: { id: apiKeyId },
        data: {
          lastUsedAt: expect.any(Date),
        },
      });
    });
  });

  describe('getApiKeyUsage', () => {
    it('should get API key usage history', async () => {
      const apiKeyId = 'api-key-123';
      const mockUsage = [
        {
          id: 'usage-1',
          endpoint: '/api/v1/parts',
          method: 'GET',
          statusCode: 200,
          timestamp: new Date('2024-01-01T10:00:00Z'),
          ipAddress: '192.168.1.1',
        },
        {
          id: 'usage-2',
          endpoint: '/api/v1/businesses',
          method: 'POST',
          statusCode: 201,
          timestamp: new Date('2024-01-01T10:05:00Z'),
          ipAddress: '192.168.1.1',
        },
      ];

      (prisma.apiKeyUsage.findMany as jest.Mock).mockResolvedValue(mockUsage);
      (prisma.apiKeyUsage.count as jest.Mock).mockResolvedValue(2);

      const result = await apiKeyService.getApiKeyUsage(apiKeyId);

      expect(result.usage).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.usage[0].endpoint).toBe('/api/v1/parts');
      expect(result.usage[1].endpoint).toBe('/api/v1/businesses');
    });

    it('should filter usage by date range', async () => {
      const apiKeyId = 'api-key-123';
      const startDate = new Date('2024-01-01T00:00:00Z');
      const endDate = new Date('2024-01-31T23:59:59Z');

      (prisma.apiKeyUsage.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.apiKeyUsage.count as jest.Mock).mockResolvedValue(0);

      await apiKeyService.getApiKeyUsage(apiKeyId, {
        startDate,
        endDate,
        limit: 50,
        offset: 10,
      });

      expect(prisma.apiKeyUsage.findMany).toHaveBeenCalledWith({
        where: {
          apiKeyId,
          timestamp: {
            gte: startDate,
            lte: endDate,
          },
        },
        orderBy: {
          timestamp: 'desc',
        },
        take: 50,
        skip: 10,
        select: expect.any(Object),
      });
    });
  });

  describe('loadAllApiKeysToCache', () => {
    it('should load active API keys to cache', async () => {
      const mockApiKeys = [
        {
          id: 'key-1',
          keyPrefix: 'PBF_KEY1',
          keyHash: 'hash1',
          organizationId: 'org-123',
          scopes: ['read_part'],
          rateLimitPerMinute: 1000,
          expiresAt: null,
        },
        {
          id: 'key-2',
          keyPrefix: 'PBF_KEY2',
          keyHash: 'hash2',
          organizationId: 'org-123',
          scopes: ['read_business'],
          rateLimitPerMinute: 500,
          expiresAt: new Date('2025-12-31'),
        },
      ];

      (prisma.apiKey.findMany as jest.Mock).mockResolvedValue(mockApiKeys);

      await apiKeyService.loadAllApiKeysToCache();

      expect(prisma.apiKey.findMany).toHaveBeenCalledWith({
        where: {
          revokedAt: null,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: expect.any(Date) } },
          ],
        },
      });
    });
  });
});
