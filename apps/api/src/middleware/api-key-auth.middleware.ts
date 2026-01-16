import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';

import { ApiKeyService } from '../services/api-key.service';
import { SecurityAuditService } from '../services/security-audit.service';
import { RateLimitMiddleware } from './rate-limit.middleware';
import { AuthenticatedRequest } from './auth.middleware';
import { logger } from '../utils/logger';

export interface ApiKeyAuthenticatedRequest extends AuthenticatedRequest {
  apiKeyId?: string;
  apiKeyScopes?: string[];
}

export class ApiKeyAuthMiddleware {
  private static instance: ApiKeyAuthMiddleware;
  private apiKeyService: ApiKeyService;
  private auditService: SecurityAuditService;
  private rateLimitMiddleware: RateLimitMiddleware;
  private apiKeyRateLimiters: Map<string, any> = new Map();

  private constructor() {
    this.apiKeyService = ApiKeyService.getInstance();
    this.auditService = SecurityAuditService.getInstance();
    this.rateLimitMiddleware = RateLimitMiddleware.getInstance();
  }

  public static getInstance(): ApiKeyAuthMiddleware {
    if (!ApiKeyAuthMiddleware.instance) {
      ApiKeyAuthMiddleware.instance = new ApiKeyAuthMiddleware();
    }
    return ApiKeyAuthMiddleware.instance;
  }

  /**
   * Verify API key from X-API-Key header
   */
  verifyApiKey = async (req: ApiKeyAuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Skip if already authenticated with JWT
      if (req.user) {
        next();
        return;
      }

      const apiKey = req.headers['x-api-key'] as string;

      if (!apiKey) {
        // No API key provided, continue to JWT auth
        next();
        return;
      }

      // Verify the API key
      const verification = await this.apiKeyService.verifyApiKey(apiKey);

      if (!verification.valid) {
        logger.warn('Invalid API key attempt', {
          ip: req.ip,
          path: req.path,
        });

        await this.auditService.logApiKeyEvent(
          'api_key_accessed',
          null,
          'unknown',
          'failed',
          req.ip,
          req.get('user-agent'),
          verification.error || 'Invalid API key'
        );

        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Invalid API key',
          message: verification.error || 'The provided API key is invalid',
        });
        return;
      }

      // API key is valid - extract key ID
      const keyInfo = await this.getApiKeyInfo(apiKey);
      if (!keyInfo) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'API key not found',
          message: 'The provided API key could not be found',
        });
        return;
      }

      req.apiKeyId = keyInfo.id;
      req.apiKeyScopes = verification.scopes || [];

      // Set organization context from API key
      req.user = {
        id: `api-key-${keyInfo.id}`,
        email: `api-key-${keyInfo.name}@pbf.app`,
        organizationId: verification.organizationId!,
        roles: ['api_key'], // Special role for API key access
      };

      // Apply rate limiting for this API key
      const rateLimiter = await this.getApiKeyRateLimiter(keyInfo.id, keyInfo.rateLimitPerMinute);
      
      rateLimiter(req, res, () => {
        logger.debug('API key authenticated', {
          apiKeyId: keyInfo.id,
          organizationId: verification.organizationId,
          scopes: verification.scopes,
        });
        next();
      });
    } catch (error) {
      logger.error('API key verification failed', { error: error.message });
      
      await this.auditService.logApiKeyEvent(
        'api_key_accessed',
        null,
        'unknown',
        'failed',
        req.ip,
        req.get('user-agent'),
        'Verification failed'
      );

      res.status(StatusCodes.UNAUTHORIZED).json({
        error: 'Authentication failed',
        message: 'Unable to verify API key',
      });
    }
  };

  /**
   * Optional API key authentication (doesn't fail if no key)
   */
  optionalApiKey = async (req: ApiKeyAuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const apiKey = req.headers['x-api-key'] as string;

      if (apiKey) {
        // Try to authenticate with API key
        await this.verifyApiKey(req, res, next);
      } else {
        // No API key, continue without authentication
        next();
      }
    } catch (error) {
      // Continue without authentication if API key verification fails
      next();
    }
  };

  /**
   * Require specific scope for API key
   */
  requireApiKeyScope(scope: string) {
    return async (req: ApiKeyAuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        // Check if authenticated via API key
        if (!req.apiKeyId) {
          // If authenticated via JWT, check JWT permissions
          next();
          return;
        }

        const hasScope = req.apiKeyScopes?.includes(scope);

        if (!hasScope) {
          logger.warn('API key scope denied', {
            apiKeyId: req.apiKeyId,
            requiredScope: scope,
            availableScopes: req.apiKeyScopes,
          });

          await this.auditService.logApiKeyEvent(
            'api_key_accessed',
            null,
            req.apiKeyId,
            'failed',
            req.ip,
            req.get('user-agent'),
            `Missing required scope: ${scope}`
          );

          res.status(StatusCodes.FORBIDDEN).json({
            error: 'Insufficient scope',
            message: `API key does not have required scope: ${scope}`,
            availableScopes: req.apiKeyScopes,
            requiredScope: scope,
          });
          return;
        }

        logger.debug('API key scope granted', {
          apiKeyId: req.apiKeyId,
          scope,
        });

        next();
      } catch (error) {
        logger.error('API key scope check failed', { error: error.message });
        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
          error: 'Scope check failed',
          message: 'Unable to verify API key scope',
        });
      }
    };
  }

  /**
   * Log API key usage after request completes
   */
  logApiKeyUsage = async (req: ApiKeyAuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.apiKeyId) {
      next();
      return;
    }

    // Capture the original end function
    const originalEnd = res.end;
    const originalWrite = res.write;
    let responseSize = 0;

    res.write = function(chunk: any, ...args: any[]) {
      if (chunk) {
        responseSize += chunk.length;
      }
      return originalWrite.call(this, chunk, ...args);
    };

    res.end = (chunk: any, ...args: any[]): any => {
      if (chunk) {
        responseSize += chunk.length;
      }

      // Log usage after response is sent
      res.once('finish', async () => {
        try {
          await this.apiKeyService.logApiKeyUsage(
            req.apiKeyId!,
            req.path,
            req.method,
            res.statusCode,
            req.ip
          );

          logger.debug('API key usage logged', {
            apiKeyId: req.apiKeyId,
            endpoint: req.path,
            method: req.method,
            statusCode: res.statusCode,
            responseSize,
          });
        } catch (error) {
          logger.error('Failed to log API key usage', {
            apiKeyId: req.apiKeyId,
            error: error.message,
          });
        }
      });

      return originalEnd.call(this, chunk, ...args);
    };

    next();
  };

  /**
   * Get or create rate limiter for API key
   */
  private async getApiKeyRateLimiter(apiKeyId: string, rateLimitPerMinute: number) {
    if (!this.apiKeyRateLimiters.has(apiKeyId)) {
      const rateLimiter = this.rateLimitMiddleware.createApiKeyRateLimiter(
        apiKeyId,
        rateLimitPerMinute
      );
      this.apiKeyRateLimiters.set(apiKeyId, rateLimiter);
    }

    return this.apiKeyRateLimiters.get(apiKeyId);
  }

  /**
   * Get API key info from database
   */
  private async getApiKeyInfo(apiKey: string): Promise<{ id: string; name: string; rateLimitPerMinute: number } | null> {
    try {
      const keyPrefix = apiKey.substring(0, 12);
      const { prisma } = require('@pbf/database');
      const apiKeyRecord = await prisma.apiKey.findFirst({
        where: {
          keyPrefix,
          revokedAt: null,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: new Date() } },
          ],
        },
        select: {
          id: true,
          name: true,
          rateLimitPerMinute: true,
        },
      });

      return apiKeyRecord;
    } catch (error) {
      logger.error('Failed to get API key info', { error: error.message });
      return null;
    }
  }
}

// Export singleton instance
export const apiKeyAuthMiddleware = ApiKeyAuthMiddleware.getInstance();
