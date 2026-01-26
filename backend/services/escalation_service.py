"""
Automated Escalation Service
Parts Business Finder Incident Management System
"""

from datetime import datetime, timedelta
from typing import List, Optional
from enum import Enum
import asyncio

from backend.models.incident_models import (
    Incident,
    IncidentSeverity,
    IncidentStatus,
    EscalationCreate,
    OnCallSchedule,
    OnCallRole,
)


class EscalationRule:
    """Represents an escalation rule"""
    def __init__(
        self,
        severity: IncidentSeverity,
        time_minutes: int,
        from_role: str,
        to_role: str,
        contact_method: str
    ):
        self.severity = severity
        self.time_minutes = time_minutes
        self.from_role = from_role
        self.to_role = to_role
        self.contact_method = contact_method


# Escalation rules configuration
ESCALATION_RULES = [
    # P0 Escalations
    EscalationRule(
        severity=IncidentSeverity.P0,
        time_minutes=0,
        from_role="on_call_primary",
        to_role="on_call_primary",
        contact_method="pagerduty"
    ),
    EscalationRule(
        severity=IncidentSeverity.P0,
        time_minutes=5,
        from_role="on_call_primary",
        to_role="on_call_secondary",
        contact_method="pagerduty"
    ),
    EscalationRule(
        severity=IncidentSeverity.P0,
        time_minutes=10,
        from_role="on_call_secondary",
        to_role="team_lead",
        contact_method="pagerduty"
    ),
    EscalationRule(
        severity=IncidentSeverity.P0,
        time_minutes=15,
        from_role="team_lead",
        to_role="engineering_lead",
        contact_method="pagerduty"
    ),
    EscalationRule(
        severity=IncidentSeverity.P0,
        time_minutes=30,
        from_role="engineering_lead",
        to_role="vp_engineering",
        contact_method="pagerduty"
    ),

    # P1 Escalations
    EscalationRule(
        severity=IncidentSeverity.P1,
        time_minutes=0,
        from_role="on_call_primary",
        to_role="on_call_primary",
        contact_method="pagerduty"
    ),
    EscalationRule(
        severity=IncidentSeverity.P1,
        time_minutes=15,
        from_role="on_call_primary",
        to_role="on_call_secondary",
        contact_method="pagerduty"
    ),
    EscalationRule(
        severity=IncidentSeverity.P1,
        time_minutes=30,
        from_role="on_call_secondary",
        to_role="team_lead",
        contact_method="pagerduty"
    ),
    EscalationRule(
        severity=IncidentSeverity.P1,
        time_minutes=60,
        from_role="team_lead",
        to_role="engineering_lead",
        contact_method="email"
    ),
    EscalationRule(
        severity=IncidentSeverity.P1,
        time_minutes=120,
        from_role="engineering_lead",
        to_role="vp_engineering",
        contact_method="email"
    ),

    # P2 Escalations
    EscalationRule(
        severity=IncidentSeverity.P2,
        time_minutes=0,
        from_role="on_call_primary",
        to_role="on_call_primary",
        contact_method="slack"
    ),
    EscalationRule(
        severity=IncidentSeverity.P2,
        time_minutes=30,
        from_role="on_call_primary",
        to_role="team_lead",
        contact_method="slack"
    ),
    EscalationRule(
        severity=IncidentSeverity.P2,
        time_minutes=60,
        from_role="team_lead",
        to_role="engineering_lead",
        contact_method="slack"
    ),

    # P3 Escalations
    EscalationRule(
        severity=IncidentSeverity.P3,
        time_minutes=0,
        from_role="on_call_primary",
        to_role="on_call_primary",
        contact_method="slack"
    ),
]


class EscalationService:
    """Service for managing incident escalations"""

    def __init__(self, db_client, notification_service):
        self.db = db_client
        self.notifications = notification_service

    async def check_escalations(self):
        """
        Check all open incidents for required escalations

        Called periodically by background task
        """
        # Get all open incidents
        open_incidents = await self.db.get_open_incidents()

        for incident in open_incidents:
            await self._check_incident_escalations(incident)

    async def _check_incident_escalations(self, incident: Incident):
        """
        Check if an incident needs escalation

        - Calculate time since incident was detected/acknowledged
        - Check if any escalation rule matches
        - Trigger escalation if needed
        """
        # Determine elapsed time
        elapsed = self._calculate_elapsed_time(incident)

        # Check each escalation rule
        for rule in ESCALATION_RULES:
            if rule.severity != incident.severity:
                continue

            # Check if rule should trigger
            if elapsed >= timedelta(minutes=rule.time_minutes):
                # Check if escalation already happened
                existing = await self.db.get_existing_escalation(
                    incident.id,
                    rule.from_role,
                    rule.to_role
                )

                if not existing:
                    await self._trigger_escalation(incident, rule)

    def _calculate_elapsed_time(self, incident: Incident) -> timedelta:
        """Calculate elapsed time based on incident status"""
        # Use detected_at as base
        base_time = incident.detected_at

        # If acknowledged, use acknowledged_at as base
        if incident.acknowledged_at:
            base_time = incident.acknowledged_at

        # If investigating, use investigating_at as base
        if incident.investigating_at:
            base_time = incident.investigating_at

        return datetime.utcnow() - base_time

    async def _trigger_escalation(self, incident: Incident, rule: EscalationRule):
        """
        Trigger an escalation

        - Get person to contact for the role
        - Send notification
        - Record escalation in database
        """
        # Get on-call person for the role
        on_call = await self._get_on_call_person(rule.to_role)

        # Create escalation record
        escalation = EscalationCreate(
            incident_id=incident.id,
            from_role=rule.from_role,
            to_role=rule.to_role,
            contact_method=rule.contact_method,
            contacted_person=on_call.email if on_call else None,
            reason=f"Escalation triggered after {rule.time_minutes} minutes",
            notes=f"Incident {incident.incident_number} escalated due to SLA breach"
        )

        # Save to database
        saved_escalation = await self.db.create_escalation(escalation)

        # Send notification
        await self._send_escalation_notification(incident, rule, on_call)

        # Post to war room
        await self.notifications.post_to_war_room(
            incident.war_room_channel,
            f"🔔 Escalation: {incident.incident_number} escalated to {rule.to_role} via {rule.contact_method}"
        )

        return saved_escalation

    async def _get_on_call_person(self, role: str):
        """
        Get the current on-call person for a role

        - Queries on-call schedule
        - Returns user information
        """
        # Map role to schedule
        schedule_role = self._map_role_to_schedule(role)

        # Query database for current on-call
        on_call = await self.db.get_current_on_call(schedule_role)

        return on_call

    def _map_role_to_schedule(self, role: str) -> str:
        """Map escalation role to schedule team/role"""
        role_mapping = {
            "on_call_primary": "platform",
            "on_call_secondary": "platform",
            "team_lead": "platform",
            "engineering_lead": "engineering",
            "vp_engineering": "engineering",
            "cto": "engineering",
        }
        return role_mapping.get(role, "platform")

    async def _send_escalation_notification(
        self,
        incident: Incident,
        rule: EscalationRule,
        on_call: Optional[OnCallSchedule]
    ):
        """
        Send escalation notification

        - Uses appropriate contact method
        - Includes incident details
        """
        # Prepare message
        message = self._prepare_escalation_message(incident, rule)

        # Send based on contact method
        if rule.contact_method == "pagerduty":
            await self.notifications.send_pagerduty(
                routing_key=self._get_pagerduty_key(rule.to_role),
                message=message
            )
        elif rule.contact_method == "email":
            if on_call:
                await self.notifications.send_email(
                    to=on_call.email,
                    subject=f"🚨 Incident Escalation: {incident.incident_number}",
                    body=message
                )
        elif rule.contact_method == "slack":
            await self.notifications.send_slack(
                channel=self._get_slack_channel(rule.to_role),
                message=message
            )
        elif rule.contact_method == "sms":
            if on_call:
                await self.notifications.send_sms(
                    to=on_call.phone,
                    message=message
                )

    def _prepare_escalation_message(self, incident: Incident, rule: EscalationRule) -> str:
        """Prepare escalation message"""
        return f"""
Incident Escalation Alert

Incident: {incident.incident_number}
Title: {incident.title}
Severity: {incident.severity}
Status: {incident.status}

Escalation Details:
- Escalated to: {rule.to_role}
- Time elapsed: {rule.time_minutes} minutes
- Contact method: {rule.contact_method}

Incident Details:
- Detected: {incident.detected_at}
- Customers affected: {incident.customers_affected}
- War room: {incident.war_room_channel}

Please acknowledge this escalation.
"""

    def _get_pagerduty_key(self, role: str) -> str:
        """Get PagerDuty routing key for role"""
        keys = {
            "on_call_primary": "primary_on_call",
            "on_call_secondary": "secondary_on_call",
            "team_lead": "team_lead",
            "engineering_lead": "engineering_lead",
            "vp_engineering": "vp_engineering",
            "cto": "cto",
        }
        return keys.get(role, "primary_on_call")

    def _get_slack_channel(self, role: str) -> str:
        """Get Slack channel for role"""
        channels = {
            "on_call_primary": "#on-call",
            "on_call_secondary": "#on-call-backup",
            "team_lead": "#team-leads",
            "engineering_lead": "#engineering-leads",
            "vp_engineering": "#leadership",
            "cto": "#leadership",
        }
        return channels.get(role, "#incidents")

    async def manually_escalate(
        self,
        incident_id: str,
        from_role: str,
        to_role: str,
        reason: str
    ):
        """
        Manually trigger an escalation

        - Used by incident commander when needed
        - Bypasses automatic escalation timing
        """
        # Get incident
        incident = await self.db.get_incident(incident_id)

        # Create escalation record
        escalation = EscalationCreate(
            incident_id=incident.id,
            from_role=from_role,
            to_role=to_role,
            contact_method="pagerduty",  # Default
            reason=f"Manual escalation: {reason}",
            notes=f"Incident {incident.incident_number} manually escalated"
        )

        # Save to database
        saved_escalation = await self.db.create_escalation(escalation)

        # Send notification
        rule = EscalationRule(
            severity=incident.severity,
            time_minutes=0,  # Manual = immediate
            from_role=from_role,
            to_role=to_role,
            contact_method="pagerduty"
        )
        on_call = await self._get_on_call_person(to_role)
        await self._send_escalation_notification(incident, rule, on_call)

        return saved_escalation


class NotificationService:
    """Service for sending notifications"""

    async def send_pagerduty(self, routing_key: str, message: str):
        """Send PagerDuty notification"""
        # PagerDuty v2 API integration
        import requests

        payload = {
            "routing_key": routing_key,
            "event_action": "trigger",
            "payload": {
                "summary": message,
                "severity": "critical",
                "source": "incident-management"
            }
        }

        response = requests.post(
            "https://events.pagerduty.com/v2/enqueue",
            json=payload,
            timeout=10
        )

        response.raise_for_status()

    async def send_slack(self, channel: str, message: str):
        """Send Slack message"""
        # Slack API integration
        import requests

        payload = {
            "channel": channel,
            "text": message
        }

        response = requests.post(
            "https://slack.com/api/chat.postMessage",
            json=payload,
            headers={"Authorization": f"Bearer {self._get_slack_token()}"},
            timeout=10
        )

        response.raise_for_status()

    async def send_email(self, to: str, subject: str, body: str):
        """Send email notification"""
        # Email service integration (e.g., SendGrid, AWS SES)
        # Implementation depends on email provider
        pass

    async def send_sms(self, to: str, message: str):
        """Send SMS notification"""
        # SMS service integration (e.g., Twilio)
        # Implementation depends on SMS provider
        pass

    async def post_to_war_room(self, channel: str, message: str):
        """Post message to war room channel"""
        await self.send_slack(channel, message)

    def _get_slack_token(self) -> str:
        """Get Slack API token from environment"""
        import os
        return os.getenv("SLACK_BOT_TOKEN", "")
