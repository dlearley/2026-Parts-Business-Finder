import { db } from '../db/postgres.js';
import { redis } from '../db/redis.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middleware/errorHandler.js';
import { auditLog } from './auditService.js';

export interface Dashboard {
  id: string;
  name: string;
  description?: string;
  dashboard_type: string;
  owner_id: string;
  config: any;
  is_template: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateDashboardInput {
  name: string;
  description?: string;
  dashboard_type: string;
  owner_id: string;
  config?: any;
  is_template?: boolean;
}

export interface UpdateDashboardInput {
  name?: string;
  description?: string;
  config?: any;
}

export interface DashboardShare {
  dashboard_id: string;
  shared_with_user_id?: string;
  shared_with_team_id?: string;
  permission: 'view' | 'edit';
}

class DashboardService {
  private cacheKeyPrefix = 'dashboard:';

  async list(userId: string): Promise<Dashboard[]> {
    const cacheKey = `${this.cacheKeyPrefix}list:${userId}`;
    
    // Try cache first
    const cached = await redis.get<Dashboard[]>(cacheKey);
    if (cached) {
      logger.debug('Dashboard list cache hit', { userId });
      return cached;
    }

    const query = `
      SELECT DISTINCT d.*
      FROM dashboards d
      LEFT JOIN dashboard_shares ds ON d.id = ds.dashboard_id
      WHERE d.owner_id = $1
         OR ds.shared_with_user_id = $1
         OR d.is_template = true
      ORDER BY d.updated_at DESC
    `;

    const result = await db.query<Dashboard>(query, [userId]);
    const dashboards = result.rows;

    // Cache for 5 minutes
    await redis.set(cacheKey, dashboards, 300);

    return dashboards;
  }

  async getById(id: string, userId: string): Promise<Dashboard> {
    const cacheKey = `${this.cacheKeyPrefix}${id}`;
    
    // Try cache first
    const cached = await redis.get<Dashboard>(cacheKey);
    if (cached) {
      logger.debug('Dashboard cache hit', { id });
      await this.checkAccess(id, userId);
      return cached;
    }

    const query = 'SELECT * FROM dashboards WHERE id = $1';
    const result = await db.query<Dashboard>(query, [id]);

    if (result.rows.length === 0) {
      throw new AppError('Dashboard not found', 404);
    }

    const dashboard = result.rows[0];
    
    // Check access
    await this.checkAccess(id, userId);

    // Cache for 5 minutes
    await redis.set(cacheKey, dashboard, 300);

    // Log access
    await auditLog('view', userId, id, 'dashboard');

    return dashboard;
  }

  async create(input: CreateDashboardInput): Promise<Dashboard> {
    const query = `
      INSERT INTO dashboards (name, description, dashboard_type, owner_id, config, is_template)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const values = [
      input.name,
      input.description || null,
      input.dashboard_type,
      input.owner_id,
      JSON.stringify(input.config || {}),
      input.is_template || false,
    ];

    const result = await db.query<Dashboard>(query, values);
    const dashboard = result.rows[0];

    // Invalidate list cache
    await redis.del(`${this.cacheKeyPrefix}list:${input.owner_id}`);

    // Log creation
    await auditLog('create', input.owner_id, dashboard.id, 'dashboard');

    logger.info('Dashboard created', { id: dashboard.id, owner: input.owner_id });

    return dashboard;
  }

  async update(id: string, userId: string, input: UpdateDashboardInput): Promise<Dashboard> {
    // Check access
    await this.checkAccess(id, userId, 'edit');

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(input.name);
    }

    if (input.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(input.description);
    }

    if (input.config !== undefined) {
      updates.push(`config = $${paramIndex++}`);
      values.push(JSON.stringify(input.config));
    }

    if (updates.length === 0) {
      throw new AppError('No updates provided', 400);
    }

    values.push(id);
    const query = `
      UPDATE dashboards
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await db.query<Dashboard>(query, values);
    const dashboard = result.rows[0];

    // Invalidate caches
    await redis.del(`${this.cacheKeyPrefix}${id}`);
    await redis.del(`${this.cacheKeyPrefix}list:${userId}`);

    // Log update
    await auditLog('edit', userId, id, 'dashboard', input);

    logger.info('Dashboard updated', { id, userId });

    return dashboard;
  }

  async delete(id: string, userId: string): Promise<void> {
    // Check access
    await this.checkAccess(id, userId, 'edit');

    const query = 'DELETE FROM dashboards WHERE id = $1';
    await db.query(query, [id]);

    // Invalidate caches
    await redis.del(`${this.cacheKeyPrefix}${id}`);
    await redis.del(`${this.cacheKeyPrefix}list:${userId}`);

    // Log deletion
    await auditLog('delete', userId, id, 'dashboard');

    logger.info('Dashboard deleted', { id, userId });
  }

  async share(dashboardId: string, userId: string, shares: DashboardShare[]): Promise<void> {
    // Check access
    await this.checkAccess(dashboardId, userId, 'edit');

    await db.transaction(async (client) => {
      // Remove existing shares
      await client.query('DELETE FROM dashboard_shares WHERE dashboard_id = $1', [dashboardId]);

      // Insert new shares
      for (const share of shares) {
        const query = `
          INSERT INTO dashboard_shares (dashboard_id, shared_with_user_id, shared_with_team_id, permission)
          VALUES ($1, $2, $3, $4)
        `;
        await client.query(query, [
          dashboardId,
          share.shared_with_user_id || null,
          share.shared_with_team_id || null,
          share.permission,
        ]);
      }
    });

    // Invalidate caches
    await redis.flushPattern(`${this.cacheKeyPrefix}list:*`);

    // Log share
    await auditLog('share', userId, dashboardId, 'dashboard', { shares });

    logger.info('Dashboard shared', { dashboardId, userId, shareCount: shares.length });
  }

  async getShares(dashboardId: string, userId: string): Promise<any[]> {
    // Check access
    await this.checkAccess(dashboardId, userId);

    const query = `
      SELECT 
        id,
        shared_with_user_id,
        shared_with_team_id,
        permission,
        created_at
      FROM dashboard_shares
      WHERE dashboard_id = $1
    `;

    const result = await db.query(query, [dashboardId]);
    return result.rows;
  }

  private async checkAccess(
    dashboardId: string,
    userId: string,
    requiredPermission: 'view' | 'edit' = 'view'
  ): Promise<void> {
    const query = `
      SELECT 
        CASE
          WHEN d.owner_id = $2 THEN 'edit'
          WHEN d.is_template = true THEN 'view'
          WHEN ds.permission IS NOT NULL THEN ds.permission
          ELSE NULL
        END as permission
      FROM dashboards d
      LEFT JOIN dashboard_shares ds ON d.id = ds.dashboard_id 
        AND ds.shared_with_user_id = $2
      WHERE d.id = $1
    `;

    const result = await db.query<{ permission: string | null }>(query, [dashboardId, userId]);

    if (result.rows.length === 0 || result.rows[0].permission === null) {
      throw new AppError('Dashboard not found or access denied', 404);
    }

    const permission = result.rows[0].permission;

    if (requiredPermission === 'edit' && permission !== 'edit') {
      throw new AppError('Insufficient permissions', 403);
    }
  }
}

export const dashboardService = new DashboardService();
