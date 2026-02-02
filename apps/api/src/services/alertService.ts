import { db } from '../db/postgres.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middleware/errorHandler.js';

export interface Alert {
  id: string;
  created_by_user_id: string;
  metric_key: string;
  condition: string;
  threshold: number;
  notify_via: string[];
  is_active: boolean;
  last_triggered_at?: Date;
  trigger_count: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreateAlertInput {
  created_by_user_id: string;
  metric_key: string;
  condition: string;
  threshold: number;
  notify_via: string[];
}

class AlertService {
  async list(userId: string): Promise<Alert[]> {
    const query = `
      SELECT * FROM kpi_alerts
      WHERE created_by_user_id = $1
      ORDER BY created_at DESC
    `;

    const result = await db.query<Alert>(query, [userId]);
    return result.rows;
  }

  async getById(id: string, userId: string): Promise<Alert> {
    const query = `
      SELECT * FROM kpi_alerts
      WHERE id = $1 AND created_by_user_id = $2
    `;

    const result = await db.query<Alert>(query, [id, userId]);

    if (result.rows.length === 0) {
      throw new AppError('Alert not found', 404);
    }

    return result.rows[0];
  }

  async create(input: CreateAlertInput): Promise<Alert> {
    const query = `
      INSERT INTO kpi_alerts 
        (created_by_user_id, metric_key, condition, threshold, notify_via)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const result = await db.query<Alert>(query, [
      input.created_by_user_id,
      input.metric_key,
      input.condition,
      input.threshold,
      input.notify_via,
    ]);

    const alert = result.rows[0];
    logger.info('Alert created', { id: alert.id, userId: input.created_by_user_id });

    return alert;
  }

  async update(id: string, userId: string, updates: Partial<CreateAlertInput>): Promise<Alert> {
    // Verify ownership
    await this.getById(id, userId);

    const updateFields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.metric_key !== undefined) {
      updateFields.push(`metric_key = $${paramIndex++}`);
      values.push(updates.metric_key);
    }

    if (updates.condition !== undefined) {
      updateFields.push(`condition = $${paramIndex++}`);
      values.push(updates.condition);
    }

    if (updates.threshold !== undefined) {
      updateFields.push(`threshold = $${paramIndex++}`);
      values.push(updates.threshold);
    }

    if (updates.notify_via !== undefined) {
      updateFields.push(`notify_via = $${paramIndex++}`);
      values.push(updates.notify_via);
    }

    if (updateFields.length === 0) {
      throw new AppError('No updates provided', 400);
    }

    values.push(id, userId);

    const query = `
      UPDATE kpi_alerts
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex++} AND created_by_user_id = $${paramIndex}
      RETURNING *
    `;

    const result = await db.query<Alert>(query, values);
    const alert = result.rows[0];

    logger.info('Alert updated', { id, userId });

    return alert;
  }

  async delete(id: string, userId: string): Promise<void> {
    // Verify ownership
    await this.getById(id, userId);

    const query = `
      DELETE FROM kpi_alerts
      WHERE id = $1 AND created_by_user_id = $2
    `;

    await db.query(query, [id, userId]);

    logger.info('Alert deleted', { id, userId });
  }

  async toggleActive(id: string, userId: string): Promise<Alert> {
    // Verify ownership
    const alert = await this.getById(id, userId);

    const query = `
      UPDATE kpi_alerts
      SET is_active = NOT is_active
      WHERE id = $1 AND created_by_user_id = $2
      RETURNING *
    `;

    const result = await db.query<Alert>(query, [id, userId]);
    const updated = result.rows[0];

    logger.info('Alert toggled', { id, userId, isActive: updated.is_active });

    return updated;
  }

  async checkAlerts(): Promise<void> {
    // This would be called by a background worker
    const query = `
      SELECT * FROM kpi_alerts
      WHERE is_active = true
    `;

    const result = await db.query<Alert>(query);
    const alerts = result.rows;

    for (const alert of alerts) {
      try {
        await this.evaluateAlert(alert);
      } catch (error) {
        logger.error('Failed to evaluate alert', { error, alertId: alert.id });
      }
    }
  }

  private async evaluateAlert(alert: Alert): Promise<void> {
    // Get current metric value
    // Compare with threshold using condition
    // If triggered, send notifications
    // Update last_triggered_at and trigger_count
    
    logger.debug('Evaluating alert', { alertId: alert.id, metric: alert.metric_key });
    
    // Implementation would fetch actual metric and compare
    // This is a placeholder
  }
}

export const alertService = new AlertService();
