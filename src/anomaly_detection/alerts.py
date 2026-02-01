"""Alert management for anomaly detection and data quality."""

from typing import Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime
from enum import Enum
import json

from src.utils.logging import get_logger
from src.utils.config import Config

logger = get_logger(__name__)


class AlertSeverity(Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INFO = "info"


class AlertChannel(Enum):
    SLACK = "slack"
    EMAIL = "email"
    WEBHOOK = "webhook"
    DASHBOARD = "dashboard"


@dataclass
class Alert:
    """Alert notification."""
    id: str
    title: str
    message: str
    severity: AlertSeverity
    source: str
    timestamp: datetime
    acknowledged: bool = False
    acknowledged_by: Optional[str] = None
    acknowledged_at: Optional[datetime] = None
    metadata: Optional[Dict] = None
    channels: List[AlertChannel] = None
    
    def acknowledge(self, user: str):
        """Mark alert as acknowledged."""
        self.acknowledged = True
        self.acknowledged_by = user
        self.acknowledged_at = datetime.utcnow()


class AlertManager:
    """Manages alert creation, routing, and lifecycle."""
    
    def __init__(self):
        self.config = Config()
        self.alerts: List[Alert] = []
        self.alert_rules: List[Dict] = []
        self._setup_default_rules()
    
    def _setup_default_rules(self):
        """Set up default alert rules."""
        self.alert_rules = [
            {
                'name': 'critical_data_quality',
                'condition': lambda check: not check.passed and check.pass_rate < 0.8,
                'severity': AlertSeverity.CRITICAL,
                'channels': [AlertChannel.SLACK, AlertChannel.EMAIL]
            },
            {
                'name': 'high_anomaly_score',
                'condition': lambda anomaly: anomaly.anomaly_score > 90,
                'severity': AlertSeverity.CRITICAL,
                'channels': [AlertChannel.SLACK, AlertChannel.DASHBOARD]
            },
            {
                'name': 'medium_anomaly_score',
                'condition': lambda anomaly: anomaly.anomaly_score > 70,
                'severity': AlertSeverity.HIGH,
                'channels': [AlertChannel.DASHBOARD]
            },
            {
                'name': 'vendor_churn_risk',
                'condition': lambda prediction: prediction.probability > 0.8,
                'severity': AlertSeverity.HIGH,
                'channels': [AlertChannel.EMAIL, AlertChannel.DASHBOARD]
            },
            {
                'name': 'stockout_risk',
                'condition': lambda rec: rec.stockout_risk > 0.7,
                'severity': AlertSeverity.HIGH,
                'channels': [AlertChannel.SLACK, AlertChannel.DASHBOARD]
            }
        ]
    
    def create_alert(
        self,
        title: str,
        message: str,
        severity: AlertSeverity,
        source: str,
        metadata: Optional[Dict] = None,
        channels: Optional[List[AlertChannel]] = None
    ) -> Alert:
        """Create a new alert."""
        alert_id = f"ALT-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}-{len(self.alerts)}"
        
        if channels is None:
            channels = [AlertChannel.DASHBOARD]
        
        alert = Alert(
            id=alert_id,
            title=title,
            message=message,
            severity=severity,
            source=source,
            timestamp=datetime.utcnow(),
            metadata=metadata,
            channels=channels
        )
        
        self.alerts.append(alert)
        
        # Send to configured channels
        self._send_alert(alert)
        
        logger.info(f"Alert created: {alert_id} - {title}")
        
        return alert
    
    def create_data_quality_alert(self, check_result) -> Optional[Alert]:
        """Create alert from data quality check result."""
        if check_result.passed:
            return None
        
        # Find matching rule
        for rule in self.alert_rules:
            if rule['name'] == 'critical_data_quality':
                try:
                    if rule['condition'](check_result):
                        return self.create_alert(
                            title=f"Data Quality Alert: {check_result.check_name}",
                            message=f"Data quality check failed with pass rate {check_result.pass_rate:.1%}",
                            severity=rule['severity'],
                            source='data_quality_monitor',
                            metadata={
                                'check_name': check_result.check_name,
                                'check_type': check_result.check_type,
                                'pass_rate': check_result.pass_rate,
                                'failed_records': check_result.failed_records
                            },
                            channels=rule['channels']
                        )
                except:
                    pass
        
        # Default alert for non-critical failures
        return self.create_alert(
            title=f"Data Quality Warning: {check_result.check_name}",
            message=f"Data quality check below threshold: {check_result.pass_rate:.1%}",
            severity=AlertSeverity.MEDIUM,
            source='data_quality_monitor',
            metadata={'check_result': check_result.__dict__}
        )
    
    def create_anomaly_alert(self, anomaly) -> Optional[Alert]:
        """Create alert from anomaly detection result."""
        # Find matching rule
        for rule in self.alert_rules:
            if 'anomaly' in rule['name']:
                try:
                    if rule['condition'](anomaly):
                        return self.create_alert(
                            title=f"Anomaly Detected: {anomaly.anomaly_type}",
                            message=f"Anomaly detected in record {anomaly.record_id}. "
                                   f"Score: {anomaly.anomaly_score:.1f}. {anomaly.description}",
                            severity=rule['severity'],
                            source=anomaly.detected_by,
                            metadata={
                                'record_id': anomaly.record_id,
                                'anomaly_type': anomaly.anomaly_type,
                                'anomaly_score': anomaly.anomaly_score,
                                'affected_fields': anomaly.affected_fields
                            },
                            channels=rule['channels']
                        )
                except:
                    pass
        
        return None
    
    def _send_alert(self, alert: Alert):
        """Send alert to configured channels."""
        for channel in alert.channels:
            try:
                if channel == AlertChannel.SLACK:
                    self._send_slack(alert)
                elif channel == AlertChannel.EMAIL:
                    self._send_email(alert)
                elif channel == AlertChannel.WEBHOOK:
                    self._send_webhook(alert)
                elif channel == AlertChannel.DASHBOARD:
                    self._add_to_dashboard(alert)
            except Exception as e:
                logger.error(f"Failed to send alert to {channel.value}: {e}")
    
    def _send_slack(self, alert: Alert):
        """Send alert to Slack."""
        webhook_url = self.config.get('monitoring.alerts.slack_webhook')
        
        if not webhook_url:
            logger.debug("No Slack webhook configured")
            return
        
        # Color based on severity
        colors = {
            AlertSeverity.CRITICAL: '#FF0000',
            AlertSeverity.HIGH: '#FF8C00',
            AlertSeverity.MEDIUM: '#FFD700',
            AlertSeverity.LOW: '#1E90FF',
            AlertSeverity.INFO: '#808080'
        }
        
        payload = {
            'attachments': [{
                'color': colors.get(alert.severity, '#808080'),
                'title': alert.title,
                'text': alert.message,
                'fields': [
                    {'title': 'Severity', 'value': alert.severity.value, 'short': True},
                    {'title': 'Source', 'value': alert.source, 'short': True},
                    {'title': 'Alert ID', 'value': alert.id, 'short': True},
                    {'title': 'Time', 'value': alert.timestamp.isoformat(), 'short': True}
                ],
                'footer': 'AI/ML Analytics Platform',
                'ts': int(alert.timestamp.timestamp())
            }]
        }
        
        try:
            import requests
            response = requests.post(
                webhook_url,
                json=payload,
                headers={'Content-Type': 'application/json'},
                timeout=10
            )
            response.raise_for_status()
            logger.debug(f"Slack alert sent: {alert.id}")
        except Exception as e:
            logger.error(f"Failed to send Slack alert: {e}")
    
    def _send_email(self, alert: Alert):
        """Send alert via email."""
        recipients = self.config.get('monitoring.alerts.email_recipients', [])
        
        if not recipients:
            logger.debug("No email recipients configured")
            return
        
        # In production, use proper email library
        logger.info(f"Would send email alert to {recipients}: {alert.title}")
    
    def _send_webhook(self, alert: Alert):
        """Send alert to custom webhook."""
        # Implementation depends on webhook specification
        logger.debug(f"Webhook alert: {alert.id}")
    
    def _add_to_dashboard(self, alert: Alert):
        """Add alert to dashboard queue."""
        # Dashboard alerts are already in self.alerts
        pass
    
    def get_active_alerts(
        self,
        severity: Optional[AlertSeverity] = None,
        source: Optional[str] = None
    ) -> List[Alert]:
        """Get active (unacknowledged) alerts."""
        alerts = [a for a in self.alerts if not a.acknowledged]
        
        if severity:
            alerts = [a for a in alerts if a.severity == severity]
        
        if source:
            alerts = [a for a in alerts if a.source == source]
        
        # Sort by severity and timestamp
        severity_order = {
            AlertSeverity.CRITICAL: 0,
            AlertSeverity.HIGH: 1,
            AlertSeverity.MEDIUM: 2,
            AlertSeverity.LOW: 3,
            AlertSeverity.INFO: 4
        }
        
        alerts.sort(key=lambda a: (severity_order.get(a.severity, 5), a.timestamp), reverse=True)
        
        return alerts
    
    def get_alert_stats(self) -> Dict:
        """Get alert statistics."""
        total = len(self.alerts)
        active = len([a for a in self.alerts if not a.acknowledged])
        
        by_severity = {}
        for sev in AlertSeverity:
            by_severity[sev.value] = len([a for a in self.alerts if a.severity == sev])
        
        by_source = {}
        for alert in self.alerts:
            by_source[alert.source] = by_source.get(alert.source, 0) + 1
        
        return {
            'total_alerts': total,
            'active_alerts': active,
            'acknowledged_alerts': total - active,
            'by_severity': by_severity,
            'by_source': by_source
        }
    
    def acknowledge_alert(self, alert_id: str, user: str) -> bool:
        """Acknowledge an alert."""
        for alert in self.alerts:
            if alert.id == alert_id:
                alert.acknowledge(user)
                logger.info(f"Alert {alert_id} acknowledged by {user}")
                return True
        
        return False
    
    def clear_old_alerts(self, days: int = 30):
        """Clear alerts older than specified days."""
        cutoff = datetime.utcnow() - __import__('datetime').timedelta(days=days)
        
        original_count = len(self.alerts)
        self.alerts = [a for a in self.alerts if a.timestamp >= cutoff]
        
        cleared = original_count - len(self.alerts)
        logger.info(f"Cleared {cleared} old alerts")
        
        return cleared
