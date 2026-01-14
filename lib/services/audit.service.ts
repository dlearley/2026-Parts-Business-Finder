import { v4 as uuidv4 } from 'uuid';
import { AuditLogEntry, AuditEventType } from '@/types/auth/permissions.types';

export class AuditService {
  private static logs: AuditLogEntry[] = [];
  private static MAX_LOGS = 10000;

  static async logAuditEvent(eventData: {
    eventType: AuditEventType;
    userId?: string;
    userEmail?: string;
    userRole?: any;
    ipAddress?: string;
    userAgent?: string;
    resource?: string;
    resourceId?: string;
    action?: string;
    details?: Record<string, any>;
    success: boolean;
    errorMessage?: string;
  }): Promise<AuditLogEntry> {
    const logEntry: AuditLogEntry = {
      id: uuidv4(),
      eventType: eventData.eventType,
      userId: eventData.userId,
      userEmail: eventData.userEmail,
      userRole: eventData.userRole,
      ipAddress: eventData.ipAddress,
      userAgent: eventData.userAgent,
      resource: eventData.resource,
      resourceId: eventData.resourceId,
      action: eventData.action,
      details: eventData.details,
      success: eventData.success,
      errorMessage: eventData.errorMessage,
      timestamp: new Date(),
    };

    AuditService.logs.push(logEntry);

    if (AuditService.logs.length > AuditService.MAX_LOGS) {
      AuditService.logs = AuditService.logs.slice(-AuditService.MAX_LOGS);
    }

    return logEntry;
  }

  static getLogsByEventType(eventType: AuditEventType): AuditLogEntry[] {
    return AuditService.logs.filter((log) => log.eventType === eventType);
  }

  static getLogsByUserId(userId: string): AuditLogEntry[] {
    return AuditService.logs.filter((log) => log.userId === userId);
  }

  static getLogsByEmail(email: string): AuditLogEntry[] {
    return AuditService.logs.filter((log) => log.userEmail === email);
  }

  static getLogsByTimeRange(startDate: Date, endDate: Date): AuditLogEntry[] {
    return AuditService.logs.filter((log) => log.timestamp >= startDate && log.timestamp <= endDate);
  }

  static getFailedAttempts(userId?: string): AuditLogEntry[] {
    return AuditService.logs.filter(
      (log) => !log.success && (userId === undefined || log.userId === userId),
    );
  }

  static getRecentFailedAttempts(userId: string, minutes: number = 5): number {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    return AuditService.logs.filter(
      (log) => !log.success && log.userId === userId && log.timestamp >= cutoff,
    ).length;
  }

  static getRecentFailedAttemptsByIp(ipAddress: string, minutes: number = 5): number {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    return AuditService.logs.filter(
      (log) => !log.success && log.ipAddress === ipAddress && log.timestamp >= cutoff,
    ).length;
  }

  static getAllLogs(limit?: number): AuditLogEntry[] {
    const sortedLogs = [...AuditService.logs].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    return limit ? sortedLogs.slice(0, limit) : sortedLogs;
  }

  static getSecurityEvents(): AuditLogEntry[] {
    const securityEventTypes = [
      AuditEventType.USER_LOGIN,
      AuditEventType.USER_LOGOUT,
      AuditEventType.API_ACCESS_DENIED,
      AuditEventType.SUSPICIOUS_ACTIVITY,
      AuditEventType.PASSWORD_RESET_REQUESTED,
      AuditEventType.PASSWORD_RESET_COMPLETED,
    ];

    return AuditService.logs.filter((log) => securityEventTypes.includes(log.eventType));
  }

  static getAdminActions(): AuditLogEntry[] {
    return AuditService.logs.filter((log) => log.eventType === AuditEventType.ADMIN_ACTION);
  }

  static cleanupOldLogs(retentionDays: number = 90): void {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    AuditService.logs = AuditService.logs.filter((log) => log.timestamp >= cutoff);
  }

  static async logAuthEvent(
    eventType: AuditEventType,
    userId?: string,
    userEmail?: string,
    userRole?: any,
    ipAddress?: string,
    userAgent?: string,
    success: boolean = true,
    errorMessage?: string,
  ): Promise<AuditLogEntry> {
    return AuditService.logAuditEvent({
      eventType,
      userId,
      userEmail,
      userRole,
      ipAddress,
      userAgent,
      success,
      errorMessage,
    });
  }

  static async logApiAccess(
    userId: string,
    userEmail: string,
    userRole: any,
    endpoint: string,
    method: string,
    ipAddress: string,
    userAgent: string,
    success: boolean,
    statusCode?: number,
    errorMessage?: string,
  ): Promise<AuditLogEntry> {
    return AuditService.logAuditEvent({
      eventType: success ? AuditEventType.USER_LOGIN : AuditEventType.API_ACCESS_DENIED,
      userId,
      userEmail,
      userRole,
      ipAddress,
      userAgent,
      resource: endpoint,
      action: method,
      success,
      details: { statusCode },
      errorMessage,
    });
  }

  static async logPermissionDenied(
    userId: string,
    userEmail: string,
    userRole: any,
    resource: string,
    action: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuditLogEntry> {
    return AuditService.logAuditEvent({
      eventType: AuditEventType.API_ACCESS_DENIED,
      userId,
      userEmail,
      userRole,
      ipAddress,
      userAgent,
      resource,
      action,
      success: false,
      errorMessage: 'Permission denied',
    });
  }

  static getLogCount(): number {
    return AuditService.logs.length;
  }

  static exportLogs(startDate?: Date, endDate?: Date): AuditLogEntry[] {
    let logs = [...AuditService.logs];

    if (startDate) {
      logs = logs.filter((log) => log.timestamp >= startDate);
    }

    if (endDate) {
      logs = logs.filter((log) => log.timestamp <= endDate);
    }

    return logs.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  static getLogsExportAsJson(startDate?: Date, endDate?: Date): string {
    const logs = AuditService.exportLogs(startDate, endDate);
    return JSON.stringify(logs, null, 2);
  }

  static clearLogs(): void {
    AuditService.logs = [];
  }
}

export default AuditService;
