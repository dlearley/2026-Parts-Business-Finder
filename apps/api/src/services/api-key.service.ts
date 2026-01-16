import { customAlphabet } from 'nanoid';
import bcrypt from 'bcrypt';
import { prisma } from '@pbf/database';
import { logger } from '../utils/logger';
import { config } from '../config/app.config';

import { ApiKeyDTO, CreateApiKeyRequest } from '../types/auth.types';

const generateApiKey = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 64);

export class ApiKeyService {
  private static instance: ApiKeyService;

  // In-memory cache for API keys (prefix -> key data)
  private apiKeyCache: Map<string, {
    keyHash: string;
    organizationId: string;
    scopes: string[];
    rateLimitPerMinute: number;
    expiresAt?: Date;
    revokedAt?: Date;
    keyId: string;
  }> = new Map();

  private constructor() {}

  public static getInstance(): ApiKeyService {
    if (!ApiKeyService.instance) {
      ApiKeyService.instance = new ApiKeyService();
    }
    return ApiKeyService.instance;
  }

  /**
   * Generate a new API key
   */
  async createApiKey(
    organizationId: string,
    createdBy: string,
    request: CreateApiKeyRequest
  ): Promise<{ apiKey: string; dto: ApiKeyDTO }> {
    try {
      // Generate secure API key
      const key = `${config.security.apiKeyPrefix || 'PBF'}_${generateApiKey()}`;
      const keyPrefix = key.substring(0, 12);
      
      // Hash the key before storing
      const keyHash = await bcrypt.hash(key, config.security.bcryptCostFactor);

      // Create API key record in database
      const apiKeyRecord = await prisma.apiKey.create({
        data: {
          name: request.name,
          keyHash,
          keyPrefix,
          organizationId,
          createdBy,
          scopes: request.scopes || [],
          expiresAt: request.expiresAt,
          rateLimitPerMinute: request.rateLimitPerMinute || 1000,
        },
      });

      // Add to cache
      this.addToCache(keyPrefix, {
        keyHash,
        organizationId,
        scopes: apiKeyRecord.scopes,
        rateLimitPerMinute: apiKeyRecord.rateLimitPerMinute,
        expiresAt: apiKeyRecord.expiresAt,
        keyId: apiKeyRecord.id,
      });

      logger.info('API key created', { 
        keyId: apiKeyRecord.id, 
        organizationId,
        createdBy,
        scopes: apiKeyRecord.scopes
      });

      // Return the plain key (only shown once) and DTO
      return {
        apiKey: key,
        dto: this.mapToDTO(apiKeyRecord),
      };
    } catch (error) {
      logger.error('Failed to create API key', { error: error.message });
      throw error;
    }
  }

  /**
   * Verify API key
   */
  async verifyApiKey(apiKey: string): Promise<{ valid: boolean; error?: string; organizationId?: string; scopes?: string[]; keyId?: string }> {
    try {
      // Extract prefix
      const prefix = apiKey.substring(0, 12);
      
      // Get cached key data
      const cached = this.apiKeyCache.get(prefix);
      
      if (!cached) {
        // Try loading from database
        const apiKeyRecord = await prisma.apiKey.findFirst({
          where: {
            keyPrefix: prefix,
            revokedAt: null,
          },
        });

        if (!apiKeyRecord) {
          return { valid: false, error: 'Invalid or revoked API key' };
        }

        // Add to cache
        this.addToCache(prefix, {
          keyHash: apiKeyRecord.keyHash,
          organizationId: apiKeyRecord.organizationId,
          scopes: apiKeyRecord.scopes,
          rateLimitPerMinute: apiKeyRecord.rateLimitPerMinute,
          expiresAt: apiKeyRecord.expiresAt,
          keyId: apiKeyRecord.id,
        });

        cached = this.apiKeyCache.get(prefix);
      }

      // Verify key hash
      const isValidKey = await bcrypt.compare(apiKey, cached.keyHash);
      if (!isValidKey) {
        return { valid: false, error: 'Invalid API key' };
      }

      // Check if expired
      if (cached.expiresAt && cached.expiresAt < new Date()) {
        return { valid: false, error: 'API key has expired' };
      }

      // Validate key hasn't been revoked
      if (cached.revokedAt) {
        return { valid: false, error: 'API key has been revoked' };
      }

      return {
        valid: true,
        organizationId: cached.organizationId,
        scopes: cached.scopes,
        keyId: cached.keyId,
      };
    } catch (error) {
      logger.error('API key verification failed', { error: error.message });
      return { valid: false, error: 'Verification failed' };
    }
  }

  /**
   * Get API keys for organization
   */
  async getApiKeys(organizationId: string): Promise<ApiKeyDTO[]> {
    try {
      const apiKeys = await prisma.apiKey.findMany({
        where: {
          organizationId,
          revokedAt: null,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      return apiKeys.map(this.mapToDTO);
    } catch (error) {
      logger.error('Failed to fetch API keys', { organizationId, error: error.message });
      throw error;
    }
  }

  /**
   * Revoke API key
   */
  async revokeApiKey(
    keyId: string,
    revokedBy: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const apiKey = await prisma.apiKey.findUnique({
        where: { id: keyId },
      });

      if (!apiKey) {
        return { success: false, error: 'API key not found' };
      }

      if (apiKey.revokedAt) {
        return { success: false, error: 'API key already revoked' };
      }

      // Revoke the key
      const revokedKey = await prisma.apiKey.update({
        where: { id: keyId },
        data: {
          revokedAt: new Date(),
          revokedBy,
        },
      });

      // Remove from cache
      this.apiKeyCache.delete(apiKey.keyPrefix);

      logger.info('API key revoked', { keyId, revokedBy });

      return { success: true };
    } catch (error) {
      logger.error('Failed to revoke API key', { keyId, error: error.message });
      return { success: false, error: 'Failed to revoke API key' };
    }
  }

  /**
   * Log API key usage
   */
  async logApiKeyUsage(
    apiKeyId: string,
    endpoint: string,
    method: string,
    statusCode: number,
    ipAddress?: string
  ): Promise<void> {
    try {
      await prisma.apiKeyUsage.create({
        data: {
          apiKeyId,
          endpoint,
          method,
          statusCode,
          ipAddress,
        },
      });

      // Update last used at
      await prisma.apiKey.update({
        where: { id: apiKeyId },
        data: {
          lastUsedAt: new Date(),
        },
      });
    } catch (error) {
      logger.error('Failed to log API key usage', { apiKeyId, endpoint, error: error.message });
      throw error;
    }
  }

  /**
   * Get API key usage history
   */
  async getApiKeyUsage(
    apiKeyId: string,
    options?: {
      startDate?: Date;
      endDate?: Date;
      limit?: number;
      offset?: number;
    }
  ): Promise<{
    usage: Array<{
      id: string;
      endpoint: string;
      method: string;
      statusCode: number;
      timestamp: Date;
      ipAddress?: string;
    }>;
    total: number;
  }> {
    try {
      const limit = options?.limit || 100;
      const offset = options?.offset || 0;

      const where: any = {
        apiKeyId,
      };

      if (options?.startDate || options?.endDate) {
        where.timestamp = {};
        if (options.startDate) {
          where.timestamp.gte = options.startDate;
        }
        if (options.endDate) {
          where.timestamp.lte = options.endDate;
        }
      }

      const [usage, total] = await Promise.all([
        prisma.apiKeyUsage.findMany({
          where,
          orderBy: {
            timestamp: 'desc',
          },
          take: limit,
          skip: offset,
          select: {
            id: true,
            endpoint: true,
            method: true,
            statusCode: true,
            timestamp: true,
            ipAddress: true,
          },
        }),
        prisma.apiKeyUsage.count({
          where,
        }),
      ]);

      return { usage, total };
    } catch (error) {
      logger.error('Failed to fetch API key usage', { apiKeyId, error: error.message });
      throw error;
    }
  }

  /**
   * Map API key record to DTO
   */
  private mapToDTO(apiKey: any): ApiKeyDTO {
    return {
      id: apiKey.id,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      organizationId: apiKey.organizationId,
      createdBy: apiKey.createdBy,
      scopes: apiKey.scopes || [],
      lastUsedAt: apiKey.lastUsedAt || undefined,
      expiresAt: apiKey.expiresAt || undefined,
      isActive: !apiKey.revokedAt && (!apiKey.expiresAt || apiKey.expiresAt > new Date()),
      createdAt: apiKey.createdAt,
    };
  }

  /**
   * Add API key to cache
   */
  private addToCache(prefix: string, data: any): void {
    this.apiKeyCache.set(prefix, data);
  }

  /**
   * Load all active API keys from database to cache
   */
  async loadAllApiKeysToCache(): Promise<void> {
    try {
      const activeKeys = await prisma.apiKey.findMany({
        where: {
          revokedAt: null,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: new Date() } },
          ],
        },
      });

      for (const key of activeKeys) {
        this.addToCache(key.keyPrefix, {
          keyHash: key.keyHash,
          organizationId: key.organizationId,
          scopes: key.scopes,
          rateLimitPerMinute: key.rateLimitPerMinute,
          expiresAt: key.expiresAt,
          keyId: key.id,
        });
      }

      logger.info('Loaded API keys to cache', { count: activeKeys.length });
    } catch (error) {
      logger.error('Failed to load API keys to cache', { error: error.message });
      throw error;
    }
  }
}