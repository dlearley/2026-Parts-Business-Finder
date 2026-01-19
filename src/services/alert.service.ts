import { db } from '../database/connection';
import { redis } from '../cache/redis';
import { Logger } from '../utils/logger';
import {
  AlertRule,
  AlertNotification,
  CreateAlertRequest,
  AlertConditionConfig,
  NotificationChannel,
  AlertRuleType,
  AlertSeverity,
} from '../types/analytics.types';
import { v4 as uuidv4 } from 'uuid';
import axios from 'axios';
import { metricsService } from './metrics.service';

export class AlertService {
  private alertJobs: Map<string, any> = new Map();

  /**
   * Create a new alert rule
   */
  async createAlertRule(userId: string, alertData: CreateAlertRequest): Promise<AlertRule> {
    const alert: AlertRule = {
      alert_id: uuidv4(),
      name: alertData.name,
      description: alertData.description,
      metric_key: alertData.metric_key,
      rule_type: alertData.rule_type,
      condition_config: alertData.condition_config,
      severity: alertData.severity,
      notification_channels: alertData.notification_channels,
      created_by: userId,
      is_active: true,
      last_triggered_at: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    await db.query(
      `INSERT INTO alert_rules (
        alert_id, name, description, metric_key, rule_type,
        condition_config, severity, notification_channels, created_by, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        alert.alert_id,
        alert.name,
        alert.description,
        alert.metric_key,
        alert.rule_type,
        JSON.stringify(alert.condition_config),
        alert.severity,
        JSON.stringify(alert.notification_channels),
        alert.created_by,
        alert.is_active,
      ]
    );

    Logger.info('Alert rule created', { alertId: alert.alert_id, userId });

    // Start monitoring
    if (alert.is_active) {
      this.startAlertMonitoring(alert.alert_id);
    }

    return alert;
  }

  /**
   * Get alert rule by ID
   */
  async getAlertRule(alertId: string): Promise<AlertRule | null> {
    const result = await db.query<AlertRule>(
      'SELECT * FROM alert_rules WHERE alert_id = $1',
      [alertId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * List alert rules
   */
  async listAlertRules(
    userId?: string,
    isActive?: boolean,
    severity?: AlertSeverity,
    page: number = 1,
    limit: number = 20
  ): Promise<{ alerts: AlertRule[]; total: number }> {
    const offset = (page - 1) * limit;

    let sql = 'SELECT * FROM alert_rules WHERE 1=1';
    const params: any[] = [];

    if (userId) {
      sql += ' AND created_by = $1';
      params.push(userId);
    }

    if (isActive !== undefined) {
      sql += ` AND is_active = $${params.length + 1}`;
      params.push(isActive);
    }

    if (severity) {
      sql += ` AND severity = $${params.length + 1}`;
      params.push(severity);
    }

    sql += ' ORDER BY created_at DESC';

    const alertsResult = await db.query<AlertRule>(sql, params);

    let countSql = 'SELECT COUNT(*) as count FROM alert_rules WHERE 1=1';
    const countParams = params.slice();

    if (userId) {
      countSql += ' AND created_by = $1';
    }

    if (isActive !== undefined) {
      const idx = userId ? 2 : 1;
      countSql += ` AND is_active = $${idx}`;
    }

    if (severity) {
      const idx = userId ? (isActive !== undefined ? 3 : 2) : (isActive !== undefined ? 2 : 1);
      countSql += ` AND severity = $${idx}`;
    }

    const countResult = await db.query<{ count: number }>(countSql, countParams);

    return {
      alerts: alertsResult.rows,
      total: parseInt(countResult.rows[0].count),
    };
  }

  /**
   * Update alert rule
   */
  async updateAlertRule(
    alertId: string,
    updates: Partial<{
      name: string;
      description: string;
      condition_config: AlertConditionConfig;
      severity: AlertSeverity;
      notification_channels: NotificationChannel[];
      is_active: boolean;
    }>
  ): Promise<AlertRule> {
    const alert = await this.getAlertRule(alertId);
    if (!alert) {
      throw new Error('Alert rule not found');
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
    if (updates.condition_config) {
      updatesArray.push(`condition_config = $${paramIndex}`);
      params.push(JSON.stringify(updates.condition_config));
      paramIndex++;
    }
    if (updates.severity) {
      updatesArray.push(`severity = $${paramIndex}`);
      params.push(updates.severity);
      paramIndex++;
    }
    if (updates.notification_channels) {
      updatesArray.push(`notification_channels = $${paramIndex}`);
      params.push(JSON.stringify(updates.notification_channels));
      paramIndex++;
    }
    if (updates.is_active !== undefined) {
      updatesArray.push(`is_active = $${paramIndex}`);
      params.push(updates.is_active);
      paramIndex++;
    }

    updatesArray.push(`updated_at = NOW()`, `last_triggered_at = NULL`);

    const sql = `
      UPDATE alert_rules
      SET ${updatesArray.join(', ')}
      WHERE alert_id = $1
      RETURNING *
    `;

    params.unshift(alertId);

    const result = await db.query<AlertRule>(sql, params);
    const updatedAlert = result.rows[0];

    // Restart monitoring if needed
    if (updates.is_active !== undefined) {
      if (updates.is_active && !this.alertJobs.has(alertId)) {
        this.startAlertMonitoring(alertId);
      } else if (!updates.is_active && this.alertJobs.has(alertId)) {
        this.stopAlertMonitoring(alertId);
      }
    }

    Logger.info('Alert rule updated', { alertId });
    return updatedAlert;
  }

  /**
   * Delete alert rule
   */
  async deleteAlertRule(alertId: string): Promise<void> {
    this.stopAlertMonitoring(alertId);

    await db.query('DELETE FROM alert_rules WHERE alert_id = $1', [alertId]);
    await db.query('DELETE FROM alert_notifications WHERE alert_id = $1', [alertId]);

    Logger.info('Alert rule deleted', { alertId });
  }

  /**
   * Get alert notifications
   */
  async getAlertNotifications(
    alertId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{ notifications: AlertNotification[]; total: number }> {
    const offset = (page - 1) * limit;

    const result = await db.query<AlertNotification>(
      `SELECT * FROM alert_notifications
       WHERE alert_id = $1
       ORDER BY sent_at DESC
       LIMIT $2 OFFSET $3`,
      [alertId, limit, offset]
    );

    const countResult = await db.query<{ count: number }>(
      'SELECT COUNT(*) as count FROM alert_notifications WHERE alert_id = $1',
      [alertId]
    );

    return {
      notifications: result.rows,
      total: parseInt(countResult.rows[0].count),
    };
  }

  /**
   * Check alert condition
   */
  async checkAlertCondition(alertId: string): Promise<boolean> {
    const alert = await this.getAlertRule(alertId);
    if (!alert || !alert.is_active) {
      return false;
    }

    try {
      const currentValue = await metricsService.getCurrentMetricValue(alert.metric_key);

      if (currentValue === null) {
        return false;
      }

      const condition = alert.condition_config as AlertConditionConfig;
      const { operator, threshold } = condition;

      let triggered = false;

      switch (operator) {
        case 'gt':
          triggered = currentValue > threshold;
          break;
        case 'lt':
          triggered = currentValue < threshold;
          break;
        case 'gte':
          triggered = currentValue >= threshold;
          break;
        case 'lte':
          triggered = currentValue <= threshold;
          break;
        case 'eq':
          triggered = Math.abs(currentValue - threshold) < 0.0001;
          break;
        case 'neq':
          triggered = Math.abs(currentValue - threshold) >= 0.0001;
          break;
      }

      if (triggered) {
        await this.triggerAlert(alert, currentValue, threshold);
      }

      return triggered;
    } catch (error) {
      Logger.error('Error checking alert condition', { alertId, error });
      return false;
    }
  }

  /**
   * Trigger alert
   */
  private async triggerAlert(
    alert: AlertRule,
    metricValue: number,
    thresholdValue: number
  ): Promise<void> {
    const message = `Alert "${alert.name}" triggered: ${alert.metric_key} (${metricValue}) ${alert.condition_config?.operator} ${thresholdValue}`;

    // Create notification records
    for (const channel of alert.notification_channels) {
      try {
        const notification: AlertNotification = {
          notification_id: uuidv4(),
          alert_id: alert.alert_id,
          metric_value: metricValue,
          threshold_value: thresholdValue,
          message,
          status: 'sent',
          sent_at: new Date(),
          error_message: null,
        };

        await this.sendNotification(channel, alert, metricValue, thresholdValue);

        await db.query(
          `INSERT INTO alert_notifications (
            notification_id, alert_id, metric_value, threshold_value,
            message, status, sent_at, error_message
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            notification.notification_id,
            notification.alert_id,
            notification.metric_value,
            notification.threshold_value,
            notification.message,
            notification.status,
            notification.sent_at,
            notification.error_message,
          ]
        );
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';

        await db.query(
          `INSERT INTO alert_notifications (
            notification_id, alert_id, metric_value, threshold_value,
            message, status, sent_at, error_message
          ) VALUES ($1, $2, $3, $4, $5, 'failed', NOW(), $6)`,
          [uuidv4(), alert.alert_id, metricValue, thresholdValue, message, errorMsg]
        );

        Logger.error('Failed to send alert notification', { alertId: alert.alert_id, channel, error });
      }
    }

    // Update last triggered timestamp
    await db.query(
      'UPDATE alert_rules SET last_triggered_at = NOW() WHERE alert_id = $1',
      [alert.alert_id]
    );

    Logger.warn('Alert triggered', { alertId: alert.alert_id, metricValue, thresholdValue });
  }

  /**
   * Send notification through channel
   */
  private async sendNotification(
    channel: NotificationChannel,
    alert: AlertRule,
    metricValue: number,
    thresholdValue: number
  ): Promise<void> {
    const message = `Alert: ${alert.name}\nMetric: ${alert.metric_key}\nCurrent: ${metricValue}\nThreshold: ${thresholdValue}\nSeverity: ${alert.severity}`;

    switch (channel.type) {
      case 'email':
        await this.sendEmailNotification(channel, alert, message);
        break;
      case 'webhook':
        await this.sendWebhookNotification(channel, alert, metricValue, thresholdValue);
        break;
      case 'slack':
        await this.sendSlackNotification(channel, alert, message);
        break;
      case 'sms':
        await this.sendSMSNotification(channel, message);
        break;
      case 'in_app':
        await this.sendInAppNotification(channel, alert, message);
        break;
    }
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(
    channel: NotificationChannel,
    alert: AlertRule,
    message: string
  ): Promise<void> {
    const recipients = channel.config.recipients || [];

    if (recipients.length === 0) {
      throw new Error('No email recipients configured');
    }

    // Integration with email service would go here
    Logger.info('Email notification sent', { recipients, alertId: alert.alert_id });
  }

  /**
   * Send webhook notification
   */
  private async sendWebhookNotification(
    channel: NotificationChannel,
    alert: AlertRule,
    metricValue: number,
    thresholdValue: number
  ): Promise<void> {
    const url = channel.config.url;
    if (!url) {
      throw new Error('Webhook URL not configured');
    }

    const payload = {
      alert_id: alert.alert_id,
      alert_name: alert.name,
      metric_key: alert.metric_key,
      metric_value: metricValue,
      threshold_value: thresholdValue,
      severity: alert.severity,
      timestamp: new Date().toISOString(),
    };

    await axios.post(url, payload, {
      headers: {
        'Content-Type': 'application/json',
        ...(channel.config.headers || {}),
      },
      timeout: 10000,
    });

    Logger.info('Webhook notification sent', { url, alertId: alert.alert_id });
  }

  /**
   * Send Slack notification
   */
  private async sendSlackNotification(
    channel: NotificationChannel,
    alert: AlertRule,
    message: string
  ): Promise<void> {
    const webhookUrl = channel.config.webhook_url;
    if (!webhookUrl) {
      throw new Error('Slack webhook URL not configured');
    }

    const color = alert.severity === 'critical' ? '#ff0000' : alert.severity === 'warning' ? '#ffaa00' : '#00ff00';

    await axios.post(webhookUrl, {
      text: message,
      attachments: [
        {
          color,
          fields: [
            {
              title: 'Alert Name',
              value: alert.name,
              short: true,
            },
            {
              title: 'Severity',
              value: alert.severity,
              short: true,
            },
            {
              title: 'Metric',
              value: alert.metric_key,
              short: true,
            },
          ],
        },
      ],
    });

    Logger.info('Slack notification sent', { alertId: alert.alert_id });
  }

  /**
   * Send SMS notification
   */
  private async sendSMSNotification(channel: NotificationChannel, message: string): Promise<void> {
    const phoneNumber = channel.config.phone_number;
    if (!phoneNumber) {
      throw new Error('Phone number not configured');
    }

    // Integration with SMS service would go here
    Logger.info('SMS notification sent', { phoneNumber });
  }

  /**
   * Send in-app notification
   */
  private async sendInAppNotification(
    channel: NotificationChannel,
    alert: AlertRule,
    message: string
  ): Promise<void> {
    const userIds = channel.config.user_ids || [];

    for (const userId of userIds) {
      await db.query(
        `INSERT INTO in_app_notifications (notification_id, user_id, message, type, metadata, created_at)
         VALUES ($1, $2, $3, 'alert', $4, NOW())`,
        [
          uuidv4(),
          userId,
          message,
          JSON.stringify({ alert_id: alert.alert_id, severity: alert.severity }),
        ]
      );
    }

    Logger.info('In-app notification sent', { userIds, alertId: alert.alert_id });
  }

  /**
   * Start monitoring for alert
   */
  private startAlertMonitoring(alertId: string): void {
    if (this.alertJobs.has(alertId)) {
      return;
    }

    // Check every minute
    const job = setInterval(async () => {
      try {
        await this.checkAlertCondition(alertId);
      } catch (error) {
        Logger.error('Error in alert monitoring job', { alertId, error });
      }
    }, 60000);

    this.alertJobs.set(alertId, job);

    Logger.info('Alert monitoring started', { alertId });
  }

  /**
   * Stop monitoring for alert
   */
  private stopAlertMonitoring(alertId: string): void {
    const job = this.alertJobs.get(alertId);
    if (job) {
      clearInterval(job);
      this.alertJobs.delete(alertId);
      Logger.info('Alert monitoring stopped', { alertId });
    }
  }

  /**
   * Start all active alerts on startup
   */
  async startAllActiveAlerts(): Promise<void> {
    const result = await db.query<AlertRule>("SELECT * FROM alert_rules WHERE is_active = true");
    const activeAlerts = result.rows;

    for (const alert of activeAlerts) {
      this.startAlertMonitoring(alert.alert_id);
    }

    Logger.info('Started monitoring for all active alerts', { count: activeAlerts.length });
  }
}

export const alertService = new AlertService();
