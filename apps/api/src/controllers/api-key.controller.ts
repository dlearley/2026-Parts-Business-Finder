import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';

import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { ApiKeyService } from '../services/api-key.service';
import { SecurityAuditService } from '../services/security-audit.service';
import { RbacService } from '../services/rbac.service';
import { CreateApiKeyRequest, Permission } from '../types/auth.types';
import { logger } from '../utils/logger';

export class ApiKeyController {
  private apiKeyService: ApiKeyService;
  private auditService: SecurityAuditService;
  private rbacService: RbacService;

  constructor() {
    this.apiKeyService = ApiKeyService.getInstance();
    this.auditService = SecurityAuditService.getInstance();
    this.rbacService = RbacService.getInstance();
  }

  /**
   * Create a new API key
   */
  createApiKey = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const { name, scopes, expiresAt, rateLimitPerMinute }: CreateApiKeyRequest = req.body;

      // Validate input
      if (!name) {
        res.status(StatusCodes.BAD_REQUEST).json({
          error: 'Invalid input',
          message: 'API key name is required',
        });
        return;
      }

      // Create API key
      const result = await this.apiKeyService.createApiKey(
        req.user.organizationId,
        req.user.id,
        {
          name,
          scopes,
          expiresAt,
          rateLimitPerMinute,
        }
      );

      // Log API key creation
      await this.auditService.logApiKeyEvent(
        'api_key_created',
        req.user.id,
        result.dto.id,
        'success',
        req.ip,
        req.get('user-agent'),
        undefined,
        {
          name: result.dto.name,
          scopes: result.dto.scopes,
        }
      );

      res.status(StatusCodes.CREATED).json({
        message: 'API key created successfully',
        apiKey: result.apiKey, // Only shown once
        id: result.dto.id,
        name: result.dto.name,
        keyPrefix: result.dto.keyPrefix,
        scopes: result.dto.scopes,
        expiresAt: result.dto.expiresAt,
        createdAt: result.dto.createdAt,
      });
    } catch (error) {
      logger.error('Failed to create API key', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to create API key',
        message: 'Unable to create API key',
      });
    }
  };

  /**
   * List API keys for organization
   */
  listApiKeys = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const apiKeys = await this.apiKeyService.getApiKeys(req.user.organizationId);

      res.status(StatusCodes.OK).json({
        apiKeys,
        total: apiKeys.length,
      });
    } catch (error) {
      logger.error('Failed to list API keys', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to list API keys',
        message: 'Unable to list API keys',
      });
    }
  };

  /**
   * Get API key usage
   */
  getApiKeyUsage = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const { id } = req.params;
      const { startDate, endDate, limit, offset } = req.query;

      // Check if user can access this API key
      const apiKeys = await this.apiKeyService.getApiKeys(req.user.organizationId);
      const apiKeyExists = apiKeys.some(key => key.id === id);

      if (!apiKeyExists) {
        res.status(StatusCodes.NOT_FOUND).json({
          error: 'API key not found',
          message: 'API key does not exist or access denied',
        });
        return;
      }

      const usage = await this.apiKeyService.getApiKeyUsage(id, {
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        limit: limit ? parseInt(limit as string, 10) : 100,
        offset: offset ? parseInt(offset as string, 10) : 0,
      });

      res.status(StatusCodes.OK).json({
        usage: usage.usage,
        total: usage.total,
        limit: limit ? parseInt(limit as string, 10) : 100,
        offset: offset ? parseInt(offset as string, 10) : 0,
      });
    } catch (error) {
      logger.error('Failed to get API key usage', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to get API key usage',
        message: 'Unable to get API key usage',
      });
    }
  };

  /**
   * Revoke API key
   */
  revokeApiKey = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const { id } = req.params;

      // Check if user has permission to revoke API keys
      const hasPermission = await this.rbacService.hasPermission(
        req.user.id,
        Permission.REVOKE_API_KEY,
        req.user.organizationId
      );

      if (!hasPermission) {
        res.status(StatusCodes.FORBIDDEN).json({
          error: 'Permission denied',
          message: 'You do not have permission to revoke API keys',
        });
        return;
      }

      const result = await this.apiKeyService.revokeApiKey(id, req.user.id);

      if (!result.success) {
        res.status(StatusCodes.NOT_FOUND).json({
          error: 'Failed to revoke API key',
          message: result.error || 'API key not found',
        });
        return;
      }

      // Log API key revocation
      await this.auditService.logApiKeyEvent(
        'api_key_revoked',
        req.user.id,
        id,
        'success',
        req.ip,
        req.get('user-agent')
      );

      res.status(StatusCodes.NO_CONTENT).send();
    } catch (error) {
      logger.error('Failed to revoke API key', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to revoke API key',
        message: 'Unable to revoke API key',
      });
    }
  };
}

// Export singleton instance
export const apiKeyController = new ApiKeyController();
