import { db } from '../database/connection';
import { Logger } from '../utils/logger';
import cron from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import {
  Report,
  ReportHistory,
  CreateReportRequest,
  ReportQueryConfig,
  ScheduleConfig,
  DeliveryMethod,
} from '../types/analytics.types';
import { metricsService } from './metrics.service';
import { metricsService as analyticsMetricsService } from './metrics.service';

export class ReportService {
  private reportJobs: Map<string, any> = new Map();

  /**
   * Create a new report
   */
  async createReport(userId: string, reportData: CreateReportRequest): Promise<Report> {
    const report: Report = {
      report_id: uuidv4(),
      name: reportData.name,
      description: reportData.description,
      query_config: reportData.query_config,
      schedule_config: reportData.schedule_config,
      delivery_method: reportData.delivery_method,
      delivery_config: reportData.delivery_config,
      created_by: userId,
      last_run_at: null,
      next_run_at: null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    };

    // Calculate next run time
    if (report.schedule_config.frequency !== 'once') {
      report.next_run_at = this.calculateNextRunTime(report.schedule_config);
    }

    const result = await db.query(
      `INSERT INTO reports (
        report_id, name, description, query_config, schedule_config,
        delivery_method, delivery_config, created_by, next_run_at, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        report.report_id,
        report.name,
        report.description,
        JSON.stringify(report.query_config),
        JSON.stringify(report.schedule_config),
        report.delivery_method,
        JSON.stringify(report.delivery_config),
        report.created_by,
        report.next_run_at,
        report.is_active,
      ]
    );

    // Start scheduling if active and not a one-time report
    if (report.is_active && report.schedule_config.frequency !== 'once') {
      this.scheduleReport(report.report_id);
    }

    Logger.info('Report created', { reportId: report.report_id, userId });
    return result.rows[0];
  }

  /**
   * Get report by ID
   */
  async getReport(reportId: string): Promise<Report | null> {
    const result = await db.query<Report>(
      'SELECT * FROM reports WHERE report_id = $1',
      [reportId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * List reports
   */
  async listReports(
    userId?: string,
    isActive?: boolean,
    page: number = 1,
    limit: number = 20
  ): Promise<{ reports: Report[]; total: number }> {
    const offset = (page - 1) * limit;

    let sql = 'SELECT * FROM reports WHERE 1=1';
    const params: any[] = [];

    if (userId) {
      sql += ' AND created_by = $1';
      params.push(userId);
    }

    if (isActive !== undefined) {
      sql += ` AND is_active = $${params.length + 1}`;
      params.push(isActive);
    }

    sql += ' ORDER BY created_at DESC';

    const reportsResult = await db.query<Report>(sql, params);

    let countSql = 'SELECT COUNT(*) as count FROM reports WHERE 1=1';
    const countParams = params.slice();

    if (userId) {
      countSql += ' AND created_by = $1';
    }

    if (isActive !== undefined) {
      const idx = userId ? 2 : 1;
      countSql += ` AND is_active = $${idx}`;
    }

    const countResult = await db.query<{ count: number }>(countSql, countParams);

    return {
      reports: reportsResult.rows,
      total: parseInt(countResult.rows[0].count),
    };
  }

  /**
   * Update report
   */
  async updateReport(
    reportId: string,
    updates: Partial<{
      name: string;
      description: string;
      query_config: ReportQueryConfig;
      schedule_config: ScheduleConfig;
      delivery_method: DeliveryMethod;
      delivery_config: any;
      is_active: boolean;
    }>
  ): Promise<Report> {
    const report = await this.getReport(reportId);
    if (!report) {
      throw new Error('Report not found');
    }

    const updatesArray: string[] = [];
    const params: any[] = [];
    let paramIndex = 2;

    if (updates.name) {
      updatesArray.push(`name = $${paramIndex}`);
      params.push(updates.name);
      paramIndex++;
    }
    if (updates.description !== undefined) {
      updatesArray.push(`description = $${paramIndex}`);
      params.push(updates.description);
      paramIndex++;
    }
    if (updates.query_config) {
      updatesArray.push(`query_config = $${paramIndex}`);
      params.push(JSON.stringify(updates.query_config));
      paramIndex++;
    }
    if (updates.schedule_config) {
      updatesArray.push(`schedule_config = $${paramIndex}`);
      params.push(JSON.stringify(updates.schedule_config));
      paramIndex++;
      
      // Recalculate next run time
      if (updates.schedule_config.frequency !== 'once') {
        updatesArray.push(`next_run_at = $${paramIndex}`);
        params.push(this.calculateNextRunTime(updates.schedule_config));
        paramIndex++;
      }
    }
    if (updates.delivery_method) {
      updatesArray.push(`delivery_method = $${paramIndex}`);
      params.push(updates.delivery_method);
      paramIndex++;
    }
    if (updates.delivery_config) {
      updatesArray.push(`delivery_config = $${paramIndex}`);
      params.push(JSON.stringify(updates.delivery_config));
      paramIndex++;
    }
    if (updates.is_active !== undefined) {
      updatesArray.push(`is_active = $${paramIndex}`);
      params.push(updates.is_active);
      paramIndex++;
    }

    updatesArray.push(`updated_at = NOW()`);

    const sql = `
      UPDATE reports
      SET ${updatesArray.join(', ')}
      WHERE report_id = $1
      RETURNING *
    `;

    params.unshift(reportId);

    const result = await db.query<Report>(sql, params);
    const updatedReport = result.rows[0];

    // Update scheduling
    if (updates.is_active !== undefined || updates.schedule_config) {
      this.stopReportSchedule(reportId);
      if (updatedReport.is_active && updatedReport.schedule_config.frequency !== 'once') {
        this.scheduleReport(reportId);
      }
    }

    Logger.info('Report updated', { reportId });
    return updatedReport;
  }

  /**
   * Delete report
   */
  async deleteReport(reportId: string): Promise<void> {
    this.stopReportSchedule(reportId);

    await db.query('DELETE FROM reports WHERE report_id = $1', [reportId]);
    await db.query('DELETE FROM report_history WHERE report_id = $1', [reportId]);

    Logger.info('Report deleted', { reportId });
  }

  /**
   * Run report manually
   */
  async runReport(reportId: string): Promise<ReportHistory> {
    const report = await this.getReport(reportId);
    if (!report) {
      throw new Error('Report not found');
    }

    const startTime = Date.now();

    // Create history record
    const historyRecord = await db.query(
      `INSERT INTO report_history (history_id, report_id, status, started_at)
       VALUES ($1, $2, 'running', NOW())
       RETURNING *`,
      [uuidv4(), reportId]
    );

    const history = historyRecord.rows[0];

    try {
      // Generate report data
      const reportData = await this.generateReportData(report.query_config);

      // Export report
      const resultUrl = await this.exportReport(report, reportData);

      const duration = Math.round((Date.now() - startTime) / 1000);

      // Update history
      await db.query(
        `UPDATE report_history
         SET status = 'success', result_url = $1, record_count = $2, duration_seconds = $3, completed_at = NOW()
         WHERE history_id = $4`,
        [resultUrl, reportData.length, duration, history.history_id]
      );

      // Deliver report
      if (report.delivery_method !== 'manual') {
        await this.deliverReport(report, resultUrl);
      }

      // Update last run and next run
      await db.query(
        `UPDATE reports
         SET last_run_at = NOW(), next_run_at = $1
         WHERE report_id = $2`,
        [
          report.schedule_config.frequency !== 'once' ? this.calculateNextRunTime(report.schedule_config) : null,
          reportId,
        ]
      );

      Logger.info('Report run successfully', { reportId, duration });
      return (await db.query<ReportHistory>('SELECT * FROM report_history WHERE history_id = $1', [history.history_id])).rows[0];
    } catch (error) {
      const duration = Math.round((Date.now() - startTime) / 1000);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';

      await db.query(
        `UPDATE report_history
         SET status = 'failed', error_message = $1, duration_seconds = $2, completed_at = NOW()
         WHERE history_id = $3`,
        [errorMsg, duration, history.history_id]
      );

      Logger.error('Report run failed', { reportId, error });
      throw error;
    }
  }

  /**
   * Get report history
   */
  async getReportHistory(
    reportId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ history: ReportHistory[]; total: number }> {
    const offset = (page - 1) * limit;

    const result = await db.query<ReportHistory>(
      `SELECT * FROM report_history
       WHERE report_id = $1
       ORDER BY started_at DESC
       LIMIT $2 OFFSET $3`,
      [reportId, limit, offset]
    );

    const countResult = await db.query<{ count: number }>(
      'SELECT COUNT(*) as count FROM report_history WHERE report_id = $1',
      [reportId]
    );

    return {
      history: result.rows,
      total: parseInt(countResult.rows[0].count),
    };
  }

  /**
   * Generate report data based on query config
   */
  private async generateReportData(queryConfig: ReportQueryConfig): Promise<any[]> {
    const { metrics, time_range, dimensions, filters, group_by, aggregations } = queryConfig;

    const startDate = time_range?.from ? new Date(time_range.from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = time_range?.to ? new Date(time_range.to) : new Date();

    // Fetch data for each metric
    const results: any[] = [];

    for (const metricKey of metrics) {
      const data = await analyticsMetricsService.queryMetrics({
        metric_key: metricKey,
        time_range: { start: startDate, end: endDate },
        dimensions,
        filters,
        aggregation_type: aggregations?.[metricKey] || 'sum',
        time_bucket: 'day',
      });

      results.push(...data.map(d => ({
        metric: metricKey,
        ...d,
      })));
    }

    return results;
  }

  /**
   * Export report to file
   */
  private async exportReport(report: Report, data: any[]): Promise<string> {
    const format = report.delivery_config.format || 'csv';
    const fileName = `${report.report_id}_${Date.now()}.${format}`;
    const filePath = `/tmp/reports/${fileName}`;

    // Create directory if it doesn't exist
    const fs = require('fs');
    const path = require('path');
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (format === 'csv') {
      const csv = this.convertToCSV(data);
      fs.writeFileSync(filePath, csv);
    } else if (format === 'json') {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    } else if (format === 'pdf') {
      // PDF generation would require a library like pdfkit
      throw new Error('PDF export not implemented yet');
    }

    return filePath;
  }

  /**
   * Convert data to CSV
   */
  private convertToCSV(data: any[]): string {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const csvRows = [headers.join(',')];

    for (const row of data) {
      const values = headers.map(header => {
        const value = row[header];
        return typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value;
      });
      csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
  }

  /**
   * Deliver report
   */
  private async deliverReport(report: Report, resultUrl: string): Promise<void> {
    switch (report.delivery_method) {
      case 'email':
        await this.deliverReportByEmail(report, resultUrl);
        break;
      case 'webhook':
        await this.deliverReportByWebhook(report, resultUrl);
        break;
      case 'manual':
        // Manual delivery - no action needed
        break;
    }
  }

  /**
   * Deliver report by email
   */
  private async deliverReportByEmail(report: Report, resultUrl: string): Promise<void> {
    const recipients = report.delivery_config.recipients || [];

    if (recipients.length === 0) {
      throw new Error('No email recipients configured');
    }

    const fs = require('fs');
    const attachmentExists = fs.existsSync(resultUrl);

    // Integration with email service would go here
    Logger.info('Report delivered by email', { reportId: report.report_id, recipients, attachmentExists });
  }

  /**
   * Deliver report by webhook
   */
  private async deliverReportByWebhook(report: Report, resultUrl: string): Promise<void> {
    const webhookUrl = report.delivery_config.webhook_url;

    if (!webhookUrl) {
      throw new Error('Webhook URL not configured');
    }

    const axios = require('axios');
    const fs = require('fs');

    // Read the file
    const fileData = fs.readFileSync(resultUrl);
    const base64Data = fileData.toString('base64');

    await axios.post(webhookUrl, {
      report_id: report.report_id,
      report_name: report.name,
      file_name: resultUrl.split('/').pop(),
      file_data: base64Data,
      generated_at: new Date().toISOString(),
    }, {
      headers: {
        'Content-Type': 'application/json',
        ...(report.delivery_config.webhook_headers || {}),
      },
      timeout: 30000,
    });

    Logger.info('Report delivered by webhook', { reportId: report.report_id, webhookUrl });
  }

  /**
   * Calculate next run time based on schedule
   */
  private calculateNextRunTime(schedule: ScheduleConfig): Date | null {
    if (schedule.frequency === 'once') {
      return null;
    }

    const now = new Date();
    let nextRun: Date;

    switch (schedule.frequency) {
      case 'daily':
        nextRun = new Date(now);
        nextRun.setDate(nextRun.getDate() + 1);
        nextRun.setHours(0, 0, 0, 0);
        break;

      case 'weekly':
        nextRun = new Date(now);
        nextRun.setDate(nextRun.getDate() + 7);
        nextRun.setHours(0, 0, 0, 0);
        break;

      case 'monthly':
        nextRun = new Date(now);
        nextRun.setMonth(nextRun.getMonth() + 1);
        nextRun.setDate(1);
        nextRun.setHours(0, 0, 0, 0);
        break;

      case 'quarterly':
        nextRun = new Date(now);
        nextRun.setMonth(nextRun.getMonth() + 3);
        nextRun.setDate(1);
        nextRun.setHours(0, 0, 0, 0);
        break;

      default:
        if (schedule.cron_expression) {
          // Parse cron expression (simplified - would use cron-parser library in production)
          nextRun = new Date(now.getTime() + 60 * 60 * 1000); // Default to 1 hour
        } else {
          return null;
        }
    }

    return nextRun;
  }

  /**
   * Schedule report execution
   */
  private scheduleReport(reportId: string): void {
    if (this.reportJobs.has(reportId)) {
      return;
    }

    // Check every minute for reports that need to run
    const job = cron.schedule('* * * * *', async () => {
      try {
        const report = await this.getReport(reportId);
        if (!report || !report.is_active || !report.next_run_at) {
          return;
        }

        const now = new Date();
        if (now >= report.next_run_at) {
          await this.runReport(reportId);
        }
      } catch (error) {
        Logger.error('Error in report schedule job', { reportId, error });
      }
    });

    this.reportJobs.set(reportId, job);

    Logger.info('Report scheduled', { reportId });
  }

  /**
   * Stop report schedule
   */
  private stopReportSchedule(reportId: string): void {
    const job = this.reportJobs.get(reportId);
    if (job) {
      job.stop();
      this.reportJobs.delete(reportId);
      Logger.info('Report schedule stopped', { reportId });
    }
  }

  /**
   * Start all active reports on startup
   */
  async startAllActiveReports(): Promise<void> {
    const result = await db.query<Report>("SELECT * FROM reports WHERE is_active = true AND schedule_config->>'frequency' != 'once'");
    const activeReports = result.rows;

    for (const report of activeReports) {
      this.scheduleReport(report.report_id);
    }

    Logger.info('Started all active report schedules', { count: activeReports.length });
  }
}

export const reportService = new ReportService();
