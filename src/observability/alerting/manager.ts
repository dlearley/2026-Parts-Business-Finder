import { Request, Response, NextFunction } from 'express';
import { logger } from '../logging/logger';
import { recordAlertTriggered, recordAlertResolved } from '../metrics/collector';

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved' | 'silenced';

export interface AlertRule {
  name: string;
  description: string;
  severity: AlertSeverity;
  condition: string;
  threshold: number;
  duration: number; // How long condition must be true before triggering
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  service: string;
  enabled: boolean;
}

export interface Alert {
  id: string;
  rule: AlertRule;
  status: AlertStatus;
  triggeredAt: Date;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  currentValue?: number;
  context?: Record<string, any>;
  assignedTo?: string;
  escalationLevel?: number;
  notificationsSent: string[];
  silenceUntil?: Date;
  silenceReason?: string;
}

export interface AlertNotification {
  id: string;
  alertId: string;
  channel: 'slack' | 'pagerduty' | 'email' | 'webhook';
  sentAt: Date;
  status: 'sent' | 'failed' | 'pending';
  response?: string;
  error?: string;
}

export interface SLOConfig {
  service: string;
  name: string;
  target: number; // Target percentage (e.g., 99.95 for 99.95%)
  measurement: 'availability' | 'latency' | 'error_rate';
  window: '1h' | '24h' | '7d' | '30d';
  errorBudget?: number; // Automatically calculated as 100 - target
  burnRateAlerts?: Array<{
    name: string;
    threshold: number; // How fast error budget is consumed
    window: string; // Time window for this alert
  }>;
}

export interface SLIResult {
  service: string;
  name: string;
  target: number;
  achieved: number;
  window: string;
  timestamp: Date;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  errorBudgetUsed: number;
  errorBudgetRemaining: number;
  withinSLO: boolean;
  trend: 'improving' | 'stable' | 'degrading';
}

export class AlertingManager {
  private static instance: AlertingManager;
  private activeAlerts = new Map<string, Alert>();
  private alertRules = new Map<string, AlertRule>();
  private snoozedAlerts = new Set<string>();
  private alertHistory: Alert[] = [];
  private alertCounter = 0;

  private constructor() {}

  public static getInstance(): AlertingManager {
    if (!AlertingManager.instance) {
      AlertingManager.instance = new AlertingManager();
    }
    return AlertingManager.instance;
  }

  /**
   * Add an alert rule
   */
  addAlertRule(rule: AlertRule): void {
    this.alertRules.set(rule.name, rule);
    logger.info('Alert rule added', { rule: rule.name, severity: rule.severity });
  }

  /**
   * Remove an alert rule
   */
  removeAlertRule(ruleName: string): boolean {
    const removed = this.alertRules.delete(ruleName);
    if (removed) {
      logger.info('Alert rule removed', { rule: ruleName });
    }
    return removed;
  }

  /**
   * Get all alert rules
   */
  getAlertRules(): AlertRule[] {
    return Array.from(this.alertRules.values());
  }

  /**
   * Evaluate alert conditions
   */
  async evaluateAlerts(metrics: Record<string, number>): Promise<Alert[]> {
    const triggeredAlerts: Alert[] = [];

    for (const rule of this.alertRules.values()) {
      if (!rule.enabled) continue;

      const currentValue = metrics[rule.condition];
      if (currentValue === undefined) continue;

      const shouldTrigger = this.evaluateCondition(currentValue, rule.threshold);

      if (shouldTrigger) {
        const alert = await this.triggerAlert(rule, currentValue);
        if (alert) {
          triggeredAlerts.push(alert);
        }
      } else {
        // Check if we should resolve existing alerts
        await this.resolveAlertIfConditionMet(rule.name);
      }
    }

    return triggeredAlerts;
  }

  /**
   * Evaluate a single condition
   */
  private evaluateCondition(value: number, threshold: number): boolean {
    // This is a simplified implementation
    // In reality, you'd have more sophisticated condition evaluation
    return value >= threshold;
  }

  /**
   * Trigger an alert
   */
  private async triggerAlert(rule: AlertRule, currentValue: number): Promise<Alert | null> {
    const alertKey = rule.name;

    // Check if alert is already active
    if (this.activeAlerts.has(alertKey)) {
      return null;
    }

    // Check if alert is snoozed
    if (this.snoozedAlerts.has(alertKey)) {
      return null;
    }

    const alert: Alert = {
      id: `alert_${++this.alertCounter}`,
      rule,
      status: 'active',
      triggeredAt: new Date(),
      currentValue,
      notificationsSent: [],
    };

    this.activeAlerts.set(alertKey, alert);
    this.alertHistory.push(alert);

    // Record metrics
    recordAlertTriggered(rule.name, rule.severity, rule.service);

    // Send notifications
    await this.sendNotifications(alert);

    logger.warn('Alert triggered', {
      alertId: alert.id,
      rule: rule.name,
      severity: rule.severity,
      currentValue,
      threshold: rule.threshold,
      service: rule.service,
    });

    return alert;
  }

  /**
   * Resolve an alert if the condition is no longer met
   */
  private async resolveAlertIfConditionMet(ruleName: string): Promise<void> {
    const alert = this.activeAlerts.get(ruleName);
    if (alert && alert.status === 'active') {
      await this.resolveAlert(alert.id);
    }
  }

  /**
   * Send notifications for an alert
   */
  private async sendNotifications(alert: Alert): Promise<void> {
    const channels = this.getNotificationChannels(alert.rule.severity);

    for (const channel of channels) {
      try {
        const notification: AlertNotification = {
          id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          alertId: alert.id,
          channel,
          sentAt: new Date(),
          status: 'pending',
        };

        await this.sendNotification(notification, alert);
        notification.status = 'sent';
        alert.notificationsSent.push(channel);

        logger.info('Alert notification sent', {
          alertId: alert.id,
          channel,
          severity: alert.rule.severity,
        });
      } catch (error) {
        logger.error('Failed to send alert notification', {
          alertId: alert.id,
          channel,
          error: (error as Error).message,
        });
      }
    }
  }

  /**
   * Get notification channels based on severity
   */
  private getNotificationChannels(severity: AlertSeverity): Array<'slack' | 'pagerduty' | 'email' | 'webhook'> {
    switch (severity) {
      case 'critical':
        return ['slack', 'pagerduty', 'email'];
      case 'high':
        return ['slack', 'email'];
      case 'medium':
        return ['slack'];
      case 'low':
        return ['webhook'];
      default:
        return ['slack'];
    }
  }

  /**
   * Send a notification through a specific channel
   */
  private async sendNotification(notification: AlertNotification, alert: Alert): Promise<void> {
    switch (notification.channel) {
      case 'slack':
        await this.sendSlackNotification(notification, alert);
        break;
      case 'pagerduty':
        await this.sendPagerDutyNotification(notification, alert);
        break;
      case 'email':
        await this.sendEmailNotification(notification, alert);
        break;
      case 'webhook':
        await this.sendWebhookNotification(notification, alert);
        break;
    }
  }

  /**
   * Send Slack notification
   */
  private async sendSlackNotification(notification: AlertNotification, alert: Alert): Promise<void> {
    // In a real implementation, you would use Slack Web API
    logger.info('Slack notification would be sent', {
      alertId: alert.id,
      rule: alert.rule.name,
      severity: alert.rule.severity,
      message: this.formatSlackMessage(alert),
    });
  }

  /**
   * Send PagerDuty notification
   */
  private async sendPagerDutyNotification(notification: AlertNotification, alert: Alert): Promise<void> {
    // In a real implementation, you would use PagerDuty API
    logger.info('PagerDuty notification would be sent', {
      alertId: alert.id,
      rule: alert.rule.name,
      severity: alert.rule.severity,
    });
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(notification: AlertNotification, alert: Alert): Promise<void> {
    // In a real implementation, you would use email service
    logger.info('Email notification would be sent', {
      alertId: alert.id,
      rule: alert.rule.name,
      severity: alert.rule.severity,
      subject: this.formatEmailSubject(alert),
    });
  }

  /**
   * Send webhook notification
   */
  private async sendWebhookNotification(notification: AlertNotification, alert: Alert): Promise<void> {
    // In a real implementation, you would make HTTP request to webhook
    logger.info('Webhook notification would be sent', {
      alertId: alert.id,
      rule: alert.rule.name,
      severity: alert.rule.severity,
      payload: this.formatWebhookPayload(alert),
    });
  }

  /**
   * Format Slack message
   */
  private formatSlackMessage(alert: Alert): string {
    const emoji = this.getSeverityEmoji(alert.rule.severity);
    return `${emoji} *${alert.rule.severity.toUpperCase()} Alert*\n` +
           `*Rule:* ${alert.rule.name}\n` +
           `*Service:* ${alert.rule.service}\n` +
           `*Description:* ${alert.rule.description}\n` +
           `*Current Value:* ${alert.currentValue}\n` +
           `*Threshold:* ${alert.rule.threshold}\n` +
           `*Time:* ${alert.triggeredAt.toISOString()}`;
  }

  /**
   * Format email subject
   */
  private formatEmailSubject(alert: Alert): string {
    return `[${alert.rule.severity.toUpperCase()}] ${alert.rule.service} - ${alert.rule.name}`;
  }

  /**
   * Format webhook payload
   */
  private formatWebhookPayload(alert: Alert): Record<string, any> {
    return {
      alert_id: alert.id,
      rule_name: alert.rule.name,
      severity: alert.rule.severity,
      service: alert.rule.service,
      description: alert.rule.description,
      current_value: alert.currentValue,
      threshold: alert.rule.threshold,
      triggered_at: alert.triggeredAt.toISOString(),
      labels: alert.rule.labels || {},
      annotations: alert.rule.annotations || {},
    };
  }

  /**
   * Get emoji for severity
   */
  private getSeverityEmoji(severity: AlertSeverity): string {
    switch (severity) {
      case 'critical': return '🚨';
      case 'high': return '⚠️';
      case 'medium': return '⚡';
      case 'low': return 'ℹ️';
      default: return '📊';
    }
  }

  /**
   * Acknowledge an alert
   */
  acknowledgeAlert(alertId: string, acknowledgedBy: string): boolean {
    const alert = this.getActiveAlert(alertId);
    if (alert && alert.status === 'active') {
      alert.status = 'acknowledged';
      alert.assignedTo = acknowledgedBy;
      alert.acknowledgedAt = new Date();

      logger.info('Alert acknowledged', {
        alertId,
        acknowledgedBy,
      });

      return true;
    }
    return false;
  }

  /**
   * Resolve an alert
   */
  async resolveAlert(alertId: string, resolvedBy?: string): Promise<boolean> {
    const alert = this.getActiveAlert(alertId);
    if (alert) {
      alert.status = 'resolved';
      alert.resolvedAt = new Date();

      // Record metrics
      recordAlertResolved(alert.rule.name, alert.rule.severity, alert.rule.service);

      // Remove from active alerts
      this.activeAlerts.delete(alert.rule.name);

      logger.info('Alert resolved', {
        alertId,
        resolvedBy,
        duration: alert.resolvedAt.getTime() - alert.triggeredAt.getTime(),
      });

      return true;
    }
    return false;
  }

  /**
   * Silence an alert for a specific duration
   */
  silenceAlert(alertId: string, duration: number, reason: string): boolean {
    const alert = this.getActiveAlert(alertId);
    if (alert) {
      alert.status = 'silenced';
      alert.silenceUntil = new Date(Date.now() + duration);
      alert.silenceReason = reason;

      this.snoozedAlerts.add(alert.rule.name);

      logger.info('Alert silenced', {
        alertId,
        duration,
        reason,
        silenceUntil: alert.silenceUntil,
      });

      return true;
    }
    return false;
  }

  /**
   * Get active alerts
   */
  getActiveAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values());
  }

  /**
   * Get alert by ID
   */
  private getActiveAlert(alertId: string): Alert | undefined {
    return this.activeAlerts.values().find(alert => alert.id === alertId);
  }

  /**
   * Get alert history
   */
  getAlertHistory(limit: number = 100): Alert[] {
    return this.alertHistory.slice(-limit);
  }

  /**
   * Get alerting statistics
   */
  getAlertingStats(): {
    totalRules: number;
    activeAlerts: number;
    acknowledgedAlerts: number;
    resolvedAlerts: number;
    alertsBySeverity: Record<AlertSeverity, number>;
    alertsByService: Record<string, number>;
  } {
    const alerts = this.getAlertHistory(1000); // Last 1000 alerts
    const activeAlerts = this.getActiveAlerts();

    const stats = {
      totalRules: this.alertRules.size,
      activeAlerts: activeAlerts.length,
      acknowledgedAlerts: alerts.filter(a => a.status === 'acknowledged').length,
      resolvedAlerts: alerts.filter(a => a.status === 'resolved').length,
      alertsBySeverity: { critical: 0, high: 0, medium: 0, low: 0 } as Record<AlertSeverity, number>,
      alertsByService: {} as Record<string, number>,
    };

    for (const alert of alerts) {
      stats.alertsBySeverity[alert.rule.severity]++;
      stats.alertsByService[alert.rule.service] = (stats.alertsByService[alert.rule.service] || 0) + 1;
    }

    return stats;
  }
}

// SLO Manager
export class SLOManager {
  private static instance: SLOManager;
  private sloConfigs = new Map<string, SLOConfig>();
  private sliResults = new Map<string, SLIResult[]>();

  private constructor() {}

  public static getInstance(): SLOManager {
    if (!SLOManager.instance) {
      SLOManager.instance = new SLOManager();
    }
    return SLOManager.instance;
  }

  /**
   * Add SLO configuration
   */
  addSLOConfig(config: SLOConfig): void {
    this.sloConfigs.set(`${config.service}.${config.name}`, config);
    
    // Calculate error budget
    config.errorBudget = 100 - config.target;
    
    logger.info('SLO configuration added', {
      service: config.service,
      name: config.name,
      target: config.target,
      errorBudget: config.errorBudget,
    });
  }

  /**
   * Get SLO configuration
   */
  getSLOConfig(service: string, name: string): SLOConfig | undefined {
    return this.sloConfigs.get(`${service}.${name}`);
  }

  /**
   * Get all SLO configurations
   */
  getAllSLOConfigs(): SLOConfig[] {
    return Array.from(this.sloConfigs.values());
  }

  /**
   * Record SLI measurement
   */
  recordSLI(result: Omit<SLIResult, 'timestamp'>): void {
    const sliResult: SLIResult = {
      ...result,
      timestamp: new Date(),
    };

    const key = `${result.service}.${result.name}`;
    if (!this.sliResults.has(key)) {
      this.sliResults.set(key, []);
    }

    this.sliResults.get(key)!.push(sliResult);

    logger.debug('SLI measurement recorded', {
      service: result.service,
      name: result.name,
      achieved: result.achieved,
      target: result.target,
      withinSLO: result.withinSLO,
    });
  }

  /**
   * Get SLO status
   */
  getSLOStatus(service: string, name: string, window: string = '24h'): SLIResult | null {
    const key = `${service}.${name}`;
    const results = this.sliResults.get(key);
    
    if (!results || results.length === 0) {
      return null;
    }

    // Get most recent result for the specified window
    // This is simplified - in reality, you'd filter by time window
    return results[results.length - 1];
  }

  /**
   * Get error budget status
   */
  getErrorBudgetStatus(service: string, name: string): {
    used: number;
    remaining: number;
    percentage: number;
    withinBudget: boolean;
  } | null {
    const status = this.getSLOStatus(service, name);
    if (!status) return null;

    return {
      used: status.errorBudgetUsed,
      remaining: status.errorBudgetRemaining,
      percentage: (status.errorBudgetUsed / (status.errorBudgetUsed + status.errorBudgetRemaining)) * 100,
      withinBudget: status.errorBudgetUsed < status.target,
    };
  }

  /**
   * Check if SLO is being burned too quickly
   */
  checkBurnRateAlerts(service: string, name: string): boolean {
    const config = this.getSLOConfig(service, name);
    if (!config || !config.burnRateAlerts) return false;

    const status = this.getSLOStatus(service, name);
    if (!status) return false;

    // Check burn rate alerts
    for (const burnAlert of config.burnRateAlerts) {
      const burnRate = status.errorBudgetUsed / status.totalRequests;
      const alertThreshold = burnAlert.threshold / 100; // Convert percentage to decimal

      if (burnRate > alertThreshold) {
        logger.warn('SLO burn rate alert triggered', {
          service,
          name,
          burnRate,
          threshold: alertThreshold,
          window: burnAlert.window,
        });
        return true;
      }
    }

    return false;
  }
}

// Export singleton instances
export const alertingManager = AlertingManager.getInstance();
export const sloManager = SLOManager.getInstance();

// Express middleware for alerting
export function alertingMiddleware() {
  return async (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();

    // Override res.end to check for alerts after response
    const originalEnd = res.end;
    res.end = async (chunk?: any, encoding?: any) => {
      const duration = Date.now() - startTime;
      
      // Check for latency alerts
      const metrics = {
        'api_latency_p95': duration,
        'api_error_rate': res.statusCode >= 400 ? 1 : 0,
        'api_availability': res.statusCode < 500 ? 1 : 0,
      };

      await alertingManager.evaluateAlerts(metrics);

      // Call original end method
      originalEnd.call(res, chunk, encoding);
    };

    next();
  };
}