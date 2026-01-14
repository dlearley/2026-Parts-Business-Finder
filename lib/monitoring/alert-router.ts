import { logger } from '@/lib/logger/logger.service';

import type { AlertRule, AlertSeverity } from './alerts';

export type Alert = {
  ruleId: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  context?: Record<string, unknown>;
  timestamp: string;
};

export type AlertChannel = 'email' | 'slack' | 'pagerduty' | 'sms' | 'in_app';

export type AlertRouting = {
  channels: AlertChannel[];
  team?: string;
  escalateAfterMinutes?: number;
};

const defaultRouting: Record<AlertSeverity, AlertRouting> = {
  low: { channels: ['slack'] },
  medium: { channels: ['slack'] },
  high: { channels: ['slack', 'email'] },
  critical: { channels: ['pagerduty', 'slack', 'email', 'sms'], escalateAfterMinutes: 5 }
};

export function routeAlert(alert: Alert, rule?: AlertRule) {
  const routing = defaultRouting[alert.severity];

  logger.warn('Alert triggered', {
    alert,
    rule: rule ? { id: rule.id, name: rule.name } : undefined,
    routing
  });

  // Integrations are intentionally thin; production implementations should
  // call out to vendor APIs (Slack webhooks, PagerDuty Events API, etc.).
}
