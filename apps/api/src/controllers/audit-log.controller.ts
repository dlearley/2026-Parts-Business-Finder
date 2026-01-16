import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';

import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { SecurityAuditService } from '../services/security-audit.service';
import { RbacService } from '../services/rbac.service';
import { Permission } from '../types/auth.types';
import { logger } from '../utils/logger';

export class AuditLogController {
  private auditService: SecurityAuditService;
  private rbacService: RbacService;

  constructor() {
    this.auditService = SecurityAuditService.getInstance();
    this.rbacService = RbacService.getInstance();
  }

  /**
   * Get audit logs with filters
   */
  getAuditLogs = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const {
        event,
        resourceType,
        resourceId,
        startDate,
        endDate,
        limit = 100,
        offset = 0,
      } = req.query;

      // Check if user has permission to view audit logs
      const hasPermission = await this.rbacService.hasPermission(
        req.user.id,
        Permission.VIEW_AUDIT_LOGS,
        req.user.organizationId
      );

      if (!hasPermission) {
        // Regular users can only see their own audit logs
        const logs = await this.auditService.getAuditLogs({
          userId: req.user.id,
          event: event as string,
          resourceType: resourceType as string,
          resourceId: resourceId as string,
          startDate: startDate ? new Date(startDate as string) : undefined,
          endDate: endDate ? new Date(endDate as string) : undefined,
          limit: parseInt(limit as string, 10) || 100,
          offset: parseInt(offset as string, 10) || 0,
        });

        res.status(StatusCodes.OK).json({
          logs: logs.logs,
          total: logs.total,
          limit: parseInt(limit as string, 10) || 100,
          offset: parseInt(offset as string, 10) || 0,
        });
        return;
      }

      // Admin users can see all audit logs for their organization
      const logs = await this.auditService.getAuditLogs({
        event: event as string,
        userId: req.query.userId as string,
        resourceType: resourceType as string,
        resourceId: resourceId as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        limit: parseInt(limit as string, 10) || 100,
        offset: parseInt(offset as string, 10) || 0,
      });

      res.status(StatusCodes.OK).json({
        logs: logs.logs,
        total: logs.total,
        limit: parseInt(limit as string, 10) || 100,
        offset: parseInt(offset as string, 10) || 0,
      });
    } catch (error) {
      logger.error('Failed to get audit logs', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to get audit logs',
        message: 'Unable to retrieve audit logs',
      });
    }
  };

  /**
   * Get audit log by ID
   */
  getAuditLogById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const { id } = req.params;

      const log = await this.auditService.getAuditLogs({
        resourceId: id,
        limit: 1,
      });

      if (!log.logs || log.logs.length === 0) {
        res.status(StatusCodes.NOT_FOUND).json({
          error: 'Audit log not found',
          message: 'The requested audit log does not exist',
        });
        return;
      }

      // Check if user has permission to view this log
      const auditLog = log.logs[0];
      const hasPermission = await this.rbacService.hasPermission(
        req.user.id,
        Permission.VIEW_AUDIT_LOGS,
        req.user.organizationId
      );

      if (!hasPermission && auditLog.user?.id !== req.user.id) {
        res.status(StatusCodes.FORBIDDEN).json({
          error: 'Access denied',
          message: 'You do not have permission to view this audit log',
        });
        return;
      }

      res.status(StatusCodes.OK).json({
        log: auditLog,
      });
    } catch (error) {
      logger.error('Failed to get audit log', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to get audit log',
        message: 'Unable to retrieve audit log',
      });
    }
  };

  /**
   * Get security summary
   */
  getSecuritySummary = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(StatusCodes.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: 'Not authenticated',
        });
        return;
      }

      const { days = 30 } = req.query;

      const summary = await this.auditService.getSecuritySummary(parseInt(days as string, 10) || 30);

      res.status(StatusCodes.OK).json(summary);
    } catch (error) {
      logger.error('Failed to get security summary', { error: error.message });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Failed to get security summary',
        message: 'Unable to retrieve security summary',
      });
    }
  };
}

// Export singleton instance
export const auditLogController = new AuditLogController();
