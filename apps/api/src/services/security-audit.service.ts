import { prisma } from '@pbf/database';
import { logger } from '../utils/logger';

export interface AuditLogEvent {
  event: string;
  action: string;
  status: 'success' | 'failed' | 'denied';
  userId?: string;
  resourceType?: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  reason?: string;
  metadata?: Record<string, any>;
}

export class SecurityAuditService {
  private static instance: SecurityAuditService;

  private constructor() {}

  public static getInstance(): SecurityAuditService {
    if (!SecurityAuditService.instance) {
      SecurityAuditService.instance = new SecurityAuditService();
    }
    return SecurityAuditService.instance;
  }

  /**
   * Log authentication event
   */
  async logAuthentication(
    event: 'login' | 'logout' | 'failed_login' | 'account_locked',
    userId: string | null,
    email: string | null,
    status: 'success' | 'failed',
    ipAddress?: string,
    userAgent?: string,
    reason?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      await prisma.securityAuditLog.create({
        data: {
          event,
          action: 'authenticate',
          status,
          userId,
          ipAddress,
          userAgent,
          reason,
          metadata: this.sanitizeMetadata({
            email,
            ...(metadata || {}),
          }),
        },
      });

      logger.debug('Authentication event logged', {
        event,
        userId,
        email,
        status,
        ipAddress,
      });
    } catch (error) {
      logger.error('Failed to log authentication event', {
        event,
        userId,
        email,
        status,
        error: error.message,
      });
    }
  }

  /**
   * Log authorization event
   */
  async logAuthorization(
    userId: string,
    resourceType: string,
    resourceId?: string,
    status: 'granted' | 'denied' = 'granted',
    permission?: string,
    ipAddress?: string,
    userAgent?: string,
    reason?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      await prisma.securityAuditLog.create({
        data: {
          event: 'authorization',
          action: 'authorize',
          status: status === 'granted' ? 'success' : 'denied',
          userId,
          resourceType,
          resourceId,
          ipAddress,
          userAgent,
          reason,
          metadata: this.sanitizeMetadata({
            permission,
            ...(metadata || {}),
          }),
        },
      });

      if (status === 'denied') {
        logger.warn('Authorization denied', {
          userId,
          resourceType,
          resourceId,
          permission,
          reason,
        });
      } else {
        logger.debug('Authorization granted', {
          userId,
          resourceType,
          resourceId,
          permission,
        });
      }
    } catch (error) {
      logger.error('Failed to log authorization event', {
        userId,
        resourceType,
        error: error.message,
      });
    }
  }

  /**
   * Log password change event
   */
  async logPasswordChange(
    userId: string,
    status: 'success' | 'failed',
    ipAddress?: string,
    userAgent?: string,
    reason?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      await prisma.securityAuditLog.create({
        data: {
          event: 'password_change',
          action: 'update',
          status,
          userId,
          resourceType: 'user',
          resourceId: userId,
          ipAddress,
          userAgent,
          reason,
          metadata: this.sanitizeMetadata(metadata),
        },
      });

      logger.info('Password change logged', { userId, status });
    } catch (error) {
      logger.error('Failed to log password change', { userId, status, error: error.message });
    }
  }

  /**
   * Log password reset event
   */
  async logPasswordReset(
    userId: string,
    status: 'success' | 'failed',
    ipAddress?: string,
    userAgent?: string,
    reason?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      await prisma.securityAuditLog.create({
        data: {
          event: 'password_reset',
          action: 'update',
          status,
          userId,
          resourceType: 'user',
          resourceId: userId,
          ipAddress,
          userAgent,
          reason,
          metadata: this.sanitizeMetadata(metadata),
        },
      });

      logger.info('Password reset logged', { userId, status });
    } catch (error) {
      logger.error('Failed to log password reset', { userId, status, error: error.message });
    }
  }

  /**
   * Log API key event
   */
  async logApiKeyEvent(
    event: 'api_key_created' | 'api_key_revoked' | 'api_key_accessed',
    userId: string,
    apiKeyId: string,
    status: 'success' | 'failed',
    ipAddress?: string,
    userAgent?: string,
    reason?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      await prisma.securityAuditLog.create({
        data: {
          event,
          action: event.includes('created') ? 'create' : event.includes('revoked') ? 'delete' : 'read',
          status,
          userId,
          resourceType: 'api_key',
          resourceId: apiKeyId,
          ipAddress,
          userAgent,
          reason,
          metadata: this.sanitizeMetadata(metadata),
        },
      });

      logger.debug('API key event logged', { event, userId, apiKeyId, status });
    } catch (error) {
      logger.error('Failed to log API key event', { event, userId, apiKeyId, status, error: error.message });
    }
  }

  /**
   * Log user management event
   */
  async logUserManagement(
    action: 'create' | 'update' | 'delete',
    userId: string,
    targetUserId: string,
    status: 'success' | 'failed',
    ipAddress?: string,
    userAgent?: string,
    reason?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      await prisma.securityAuditLog.create({
        data: {
          event: 'user_management',
          action,
          status,
          userId,
          resourceType: 'user',
          resourceId: targetUserId,
          ipAddress,
          userAgent,
          reason,
          metadata: this.sanitizeMetadata(metadata),
        },
      });

      logger.debug('User management logged', { action, userId, targetUserId, status });
    } catch (error) {
      logger.error('Failed to log user management', {
        action,
        userId,
        targetUserId,
        status,
        error: error.message,
      });
    }
  }

  /**
   * Log general security event
   */
  async logEvent(data: AuditLogEvent): Promise<void> {
    try {
      await prisma.securityAuditLog.create({
        data: {
          event: data.event,
          action: data.action,
          status: data.status,
          userId: data.userId,
          resourceType: data.resourceType,
          resourceId: data.resourceId,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
          reason: data.reason,
          metadata: this.sanitizeMetadata(data.metadata),
        },
      });

      logger.debug('Security event logged', {
        event: data.event,
        userId: data.userId,
        status: data.status,
      });
    } catch (error) {
      logger.error('Failed to log security event', {
        event: data.event,
        userId: data.userId,
        status: data.status,
        error: error.message,
      });
    }
  }

  /**
   * Get audit logs with filters
   */
  async getAuditLogs(options: {
    event?: string;
    userId?: string;
    resourceType?: string;
    resourceId?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }): Promise<{
    logs: Array<{
      id: string;
      event: string;
      action: string;
      status: string;
      resourceType?: string;
      resourceId?: string;
      user?: {
        id: string;
        email: string;
        firstName?: string;
        lastName?: string;
      };
      ipAddress?: string;
      userAgent?: string;
      reason?: string;
      metadata?: any;
      timestamp: Date;
    }>;
    total: number;
  }> {
    try {
      const limit = options.limit || 100;
      const offset = options.offset || 0;

      // Build where clause
      const where: any = {};

      if (options.event) {
        where.event = options.event;
      }
      if (options.userId) {
        where.userId = options.userId;
      }
      if (options.resourceType) {
        where.resourceType = options.resourceType;
      }
      if (options.resourceId) {
        where.resourceId = options.resourceId;
      }
      if (options.startDate || options.endDate) {
        where.timestamp = {};
        if (options.startDate) {
          where.timestamp.gte = options.startDate;
        }
        if (options.endDate) {
          where.timestamp.lte = options.endDate;
        }
      }

      const [logs, total] = await Promise.all([
        prisma.securityAuditLog.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: {
            timestamp: 'desc',
          },
          take: limit,
          skip: offset,
        }),
        prisma.securityAuditLog.count({
          where,
        }),
      ]);

      return {
        logs: logs.map(log => ({
          id: log.id,
          event: log.event,
          action: log.action,
          status: log.status,
          resourceType: log.resourceType || undefined,
          resourceId: log.resourceId || undefined,
          user: log.user || undefined,
          ipAddress: log.ipAddress || undefined,
          userAgent: log.userAgent || undefined,
          reason: log.reason || undefined,
          metadata: log.metadata || undefined,
          timestamp: log.timestamp,
        })),
        total,
      };
    } catch (error) {
      logger.error('Failed to fetch audit logs', { error: error.message });
      return { logs: [], total: 0 };
    }
  }

  /**
   * Get security summary for dashboard
   */
  async getSecuritySummary(days: number = 30): Promise<{
    totalLogins: number;
    failedLogins: number;
    passwordChanges: number;
    apiKeyEvents: number;
    authorizationDenials: number;
  }> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const [
      loginEvents,
      failedLogins,
      passwordChanges,
      apiKeyEvents,
      authorizationDenials,
    ] = await Promise.all([
      prisma.securityAuditLog.count({
        where: {
          event: 'login',
          timestamp: {
            gte: startDate,
          },
        },
      }),
      prisma.securityAuditLog.count({
        where: {
          event: { in: ['failed_login', 'login'] },
          status: 'failed',
          timestamp: {
            gte: startDate,
          },
        },
      }),
      prisma.securityAuditLog.count({
        where: {
          event: 'password_change',
          timestamp: {
            gte: startDate,
          },
        },
      }),
      prisma.securityAuditLog.count({
        where: {
          event: { in: ['api_key_created', 'api_key_revoked', 'api_key_accessed'] },
          timestamp: {
            gte: startDate,
          },
        },
      }),
      prisma.securityAuditLog.count({
        where: {
          event: 'authorization',
          status: 'denied',
          timestamp: {
            gte: startDate,
          },
        },
      }),
    ]);

    return {
      totalLogins: loginEvents,
      failedLogins,
      passwordChanges,
      apiKeyEvents,
      authorizationDenials,
    };
  }

  /**
   * Sanitize metadata to ensure JSON safety
   */
  private sanitizeMetadata(metadata?: Record<string, any>): any {
    if (!metadata) {
      return undefined;
    }

    // Remove sensitive fields
    const safeCopy = { ...metadata };
    
    const sensitiveFields = [
      'password',
      'currentPassword',
      'newPassword',
      'confirmPassword',
      'token',
      'apiKey',
      'authorizationHeader',
    ];

    for (const field of sensitiveFields) {
      if (safeCopy[field]) {
        delete safeCopy[field];
      }
    }

    // Check for circular references
    try {
      JSON.stringify(safeCopy);
      return safeCopy;
    } catch (error) {
      // If JSON serialization fails, return empty object
      return {};
    }
  }
}
