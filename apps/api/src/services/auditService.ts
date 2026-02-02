import { db } from '../db/postgres.js';
import { logger } from '../utils/logger.js';

export async function auditLog(
  action: string,
  userId: string,
  dashboardId: string,
  resourceType: string = 'dashboard',
  details?: any,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  try {
    const query = `
      INSERT INTO dashboard_audit_log 
        (user_id, dashboard_id, action, action_details, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6)
    `;

    await db.query(query, [
      userId,
      dashboardId,
      action,
      details ? JSON.stringify(details) : null,
      ipAddress || null,
      userAgent || null,
    ]);

    logger.debug('Audit log created', { action, userId, dashboardId });
  } catch (error) {
    // Don't throw - audit logging should not break functionality
    logger.error('Failed to create audit log', { error, action, userId, dashboardId });
  }
}

export async function getAuditLogs(
  dashboardId: string,
  limit: number = 100,
  offset: number = 0
): Promise<any[]> {
  const query = `
    SELECT 
      id, user_id, dashboard_id, action, action_details,
      ip_address, user_agent, accessed_at
    FROM dashboard_audit_log
    WHERE dashboard_id = $1
    ORDER BY accessed_at DESC
    LIMIT $2 OFFSET $3
  `;

  const result = await db.query(query, [dashboardId, limit, offset]);
  return result.rows;
}
