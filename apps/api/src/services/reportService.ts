import { db } from '../db/postgres.js';
import { dashboardService } from './dashboardService.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middleware/errorHandler.js';

export interface ScheduledReport {
  id: string;
  dashboard_id: string;
  created_by_user_id: string;
  frequency: string;
  delivery_emails: string[];
  delivery_slack_channels: string[];
  widget_ids: string[];
  is_active: boolean;
  next_send_at: Date;
  last_sent_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface ScheduleReportInput {
  dashboard_id: string;
  created_by_user_id: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  delivery_emails?: string[];
  delivery_slack_channels?: string[];
  widget_ids?: string[];
}

class ReportService {
  async listScheduled(userId: string): Promise<ScheduledReport[]> {
    const query = `
      SELECT sr.*, d.name as dashboard_name
      FROM scheduled_reports sr
      JOIN dashboards d ON sr.dashboard_id = d.id
      WHERE sr.created_by_user_id = $1
      ORDER BY sr.created_at DESC
    `;

    const result = await db.query(query, [userId]);
    return result.rows;
  }

  async schedule(input: ScheduleReportInput): Promise<ScheduledReport> {
    // Verify access to dashboard
    await dashboardService.getById(input.dashboard_id, input.created_by_user_id);

    const nextSendAt = this.calculateNextSendTime(input.frequency);

    const query = `
      INSERT INTO scheduled_reports 
        (dashboard_id, created_by_user_id, frequency, delivery_emails, 
         delivery_slack_channels, widget_ids, next_send_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const result = await db.query<ScheduledReport>(query, [
      input.dashboard_id,
      input.created_by_user_id,
      input.frequency,
      input.delivery_emails || [],
      input.delivery_slack_channels || [],
      input.widget_ids || [],
      nextSendAt,
    ]);

    const report = result.rows[0];
    logger.info('Report scheduled', { 
      id: report.id, 
      dashboardId: input.dashboard_id,
      userId: input.created_by_user_id 
    });

    return report;
  }

  async updateScheduled(
    id: string, 
    userId: string, 
    updates: Partial<ScheduleReportInput>
  ): Promise<ScheduledReport> {
    // Verify ownership
    const existing = await this.getScheduledById(id, userId);

    const updateFields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.frequency !== undefined) {
      updateFields.push(`frequency = $${paramIndex++}`);
      values.push(updates.frequency);
      
      updateFields.push(`next_send_at = $${paramIndex++}`);
      values.push(this.calculateNextSendTime(updates.frequency));
    }

    if (updates.delivery_emails !== undefined) {
      updateFields.push(`delivery_emails = $${paramIndex++}`);
      values.push(updates.delivery_emails);
    }

    if (updates.delivery_slack_channels !== undefined) {
      updateFields.push(`delivery_slack_channels = $${paramIndex++}`);
      values.push(updates.delivery_slack_channels);
    }

    if (updates.widget_ids !== undefined) {
      updateFields.push(`widget_ids = $${paramIndex++}`);
      values.push(updates.widget_ids);
    }

    if (updateFields.length === 0) {
      throw new AppError('No updates provided', 400);
    }

    values.push(id, userId);

    const query = `
      UPDATE scheduled_reports
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex++} AND created_by_user_id = $${paramIndex}
      RETURNING *
    `;

    const result = await db.query<ScheduledReport>(query, values);
    const report = result.rows[0];

    logger.info('Scheduled report updated', { id, userId });

    return report;
  }

  async deleteScheduled(id: string, userId: string): Promise<void> {
    // Verify ownership
    await this.getScheduledById(id, userId);

    const query = `
      DELETE FROM scheduled_reports
      WHERE id = $1 AND created_by_user_id = $2
    `;

    await db.query(query, [id, userId]);

    logger.info('Scheduled report deleted', { id, userId });
  }

  async getScheduledById(id: string, userId: string): Promise<ScheduledReport> {
    const query = `
      SELECT * FROM scheduled_reports
      WHERE id = $1 AND created_by_user_id = $2
    `;

    const result = await db.query<ScheduledReport>(query, [id, userId]);

    if (result.rows.length === 0) {
      throw new AppError('Scheduled report not found', 404);
    }

    return result.rows[0];
  }

  async sendDueReports(): Promise<void> {
    // This would be called by a background worker
    const query = `
      SELECT * FROM scheduled_reports
      WHERE is_active = true
        AND next_send_at <= NOW()
    `;

    const result = await db.query<ScheduledReport>(query);
    const reports = result.rows;

    for (const report of reports) {
      try {
        await this.sendReport(report);
        await this.updateNextSendTime(report.id, report.frequency);
      } catch (error) {
        logger.error('Failed to send scheduled report', { error, reportId: report.id });
      }
    }
  }

  private async sendReport(report: ScheduledReport): Promise<void> {
    logger.info('Sending scheduled report', { reportId: report.id });
    
    // Implementation would:
    // 1. Export dashboard
    // 2. Send via email/Slack
    // 3. Update last_sent_at
    
    const updateQuery = `
      UPDATE scheduled_reports
      SET last_sent_at = NOW()
      WHERE id = $1
    `;
    
    await db.query(updateQuery, [report.id]);
  }

  private async updateNextSendTime(id: string, frequency: string): Promise<void> {
    const nextSendAt = this.calculateNextSendTime(frequency);

    const query = `
      UPDATE scheduled_reports
      SET next_send_at = $1
      WHERE id = $2
    `;

    await db.query(query, [nextSendAt, id]);
  }

  private calculateNextSendTime(frequency: string): Date {
    const now = new Date();
    
    switch (frequency) {
      case 'daily':
        now.setDate(now.getDate() + 1);
        now.setHours(8, 0, 0, 0); // 8 AM next day
        break;
      case 'weekly':
        now.setDate(now.getDate() + 7);
        now.setHours(8, 0, 0, 0);
        break;
      case 'monthly':
        now.setMonth(now.getMonth() + 1);
        now.setDate(1);
        now.setHours(8, 0, 0, 0);
        break;
    }

    return now;
  }
}

export const reportService = new ReportService();
