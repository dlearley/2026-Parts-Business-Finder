"""
Slack Integration for Incident Management
Handles notifications, war room channel creation, and status updates
"""

import os
import logging
from typing import List, Optional, Dict
from slack_sdk import WebClient
from slack_sdk.errors import SlackApiError

logger = logging.getLogger(__name__)


class SlackIntegration:
    """Slack integration for incident management"""

    def __init__(self):
        self.client = WebClient(token=os.getenv("SLACK_BOT_TOKEN"))
        self.incidents_channel = os.getenv("SLACK_INCIDENTS_CHANNEL", "#incidents")

    async def create_war_room(self, incident_number: str, title: str, severity: str) -> str:
        """
        Create a dedicated war room channel for the incident

        Returns channel name
        """
        try:
            channel_name = f"incident-{incident_number.lower().replace('-', '')}"

            # Create channel
            response = self.client.conversations_create(
                name=channel_name,
                is_private=True  # Private channel
            )

            channel_id = response["channel"]["id"]

            # Invite relevant users
            await self._invite_on_call_team(channel_id)

            # Post initial message
            await self.post_to_war_room(channel_name, self._get_war_room_header(incident_number, title, severity))

            logger.info(f"Created war room channel: {channel_name}")
            return channel_id

        except SlackApiError as e:
            logger.error(f"Failed to create war room: {e.response['error']}")
            raise

    async def post_to_war_room(self, channel: str, message: str, blocks: Optional[List[Dict]] = None):
        """Post a message to a war room channel"""
        try:
            response = self.client.chat_postMessage(
                channel=channel,
                text=message,
                blocks=blocks
            )
            return response["message"]["ts"]

        except SlackApiError as e:
            logger.error(f"Failed to post to war room: {e.response['error']}")
            raise

    async def notify_incident_channel(self, incident_data: Dict):
        """Post initial incident notification to #incidents channel"""
        try:
            blocks = self._build_incident_alert_blocks(incident_data)

            self.client.chat_postMessage(
                channel=self.incidents_channel,
                blocks=blocks
            )

            logger.info(f"Posted incident alert to {self.incidents_channel}")

        except SlackApiError as e:
            logger.error(f"Failed to post incident alert: {e.response['error']}")
            raise

    async def update_status(self, channel: str, status: str, message: str):
        """Post status update to war room channel"""
        try:
            blocks = self._build_status_update_blocks(status, message)

            self.client.chat_postMessage(
                channel=channel,
                blocks=blocks
            )

            logger.info(f"Posted status update to {channel}")

        except SlackApiError as e:
            logger.error(f"Failed to post status update: {e.response['error']}")
            raise

    async def notify_resolution(self, channel: str, resolution_data: Dict):
        """Post resolution notification to war room channel"""
        try:
            blocks = self._build_resolution_blocks(resolution_data)

            self.client.chat_postMessage(
                channel=channel,
                blocks=blocks
            )

            logger.info(f"Posted resolution notification to {channel}")

        except SlackApiError as e:
            logger.error(f"Failed to post resolution: {e.response['error']}")
            raise

    async def page_user(self, user_id: str, message: str):
        """Send a direct message to a user (paging)"""
        try:
            # Open DM channel
            dm_channel = self.client.conversations_open(users=[user_id])
            channel_id = dm_channel["channel"]["id"]

            # Send message
            self.client.chat_postMessage(
                channel=channel_id,
                text=f"🔔 PAGE: {message}"
            )

            logger.info(f"Paged user {user_id}")

        except SlackApiError as e:
            logger.error(f"Failed to page user: {e.response['error']}")
            raise

    async def _invite_on_call_team(self, channel_id: str):
        """Invite on-call team members to war room channel"""
        # Get on-call user IDs from database
        on_call_users = []  # Would query DB

        for user_id in on_call_users:
            try:
                self.client.conversations_invite(
                    channel=channel_id,
                    users=[user_id]
                )
            except SlackApiError:
                # User might already be in channel
                pass

    def _get_war_room_header(self, incident_number: str, title: str, severity: str) -> str:
        """Generate war room header message"""
        return f"""
🚨 INCIDENT WAR ROOM - {incident_number}

Title: {title}
Severity: {severity}

This channel is dedicated to coordinating the response to this incident.

**Commander:** TBD
**Technical Lead:** TBD
**Communications Lead:** TBD

**Next Update:** TBD
"""

    def _build_incident_alert_blocks(self, incident_data: Dict) -> List[Dict]:
        """Build Slack blocks for incident alert"""
        severity_emoji = {
            "P0": "🔴",
            "P1": "🟠",
            "P2": "🟡",
            "P3": "🟢"
        }.get(incident_data.get("severity", "P3"), "🟢")

        blocks = [
            {
                "type": "header",
                "text": {
                    "type": "plain_text",
                    "text": f"{severity_emoji} INCIDENT ALERT - P{incident_data.get('severity', 'P3')}"
                }
            },
            {
                "type": "section",
                "fields": [
                    {
                        "type": "mrkdwn",
                        "text": f"*Incident:*\n{incident_data.get('incident_number', '')}"
                    },
                    {
                        "type": "mrkdwn",
                        "text": f"*Severity:*\nP{incident_data.get('severity', 'P3')}"
                    },
                    {
                        "type": "mrkdwn",
                        "text": f"*Title:*\n{incident_data.get('title', '')}"
                    },
                    {
                        "type": "mrkdwn",
                        "text": f"*Started:*\n{incident_data.get('detected_at', '')}"
                    }
                ]
            },
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": f"*Impact:*\n{incident_data.get('impact', 'Unknown')}"
                }
            },
            {
                "type": "actions",
                "elements": [
                    {
                        "type": "button",
                        "text": {
                            "type": "plain_text",
                            "text": "Go to War Room"
                        },
                        "url": f"https://slack.com/archives/{incident_data.get('war_room_channel', '')}",
                        "style": "primary"
                    },
                    {
                        "type": "button",
                        "text": {
                            "type": "plain_text",
                            "text": "View Incident"
                        },
                        "url": incident_data.get("incident_tracker_url", ""),
                        "style": "default"
                    }
                ]
            },
            {
                "type": "context",
                "elements": [
                    {
                        "type": "mrkdwn",
                        "text": f"Commander: <@{incident_data.get('commander_slack_id', '')}>"
                    }
                ]
            }
        ]

        return blocks

    def _build_status_update_blocks(self, status: str, message: str) -> List[Dict]:
        """Build Slack blocks for status update"""
        status_emoji = {
            "Investigating": "🔍",
            "Mitigating": "🔧",
            "Resolved": "✅",
            "Closed": "🏁"
        }.get(status, "📋")

        blocks = [
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": f"{status_emoji} **Status Update - {status}**"
                }
            },
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": message
                }
            }
        ]

        return blocks

    def _build_resolution_blocks(self, resolution_data: Dict) -> List[Dict]:
        """Build Slack blocks for resolution notification"""
        blocks = [
            {
                "type": "header",
                "text": {
                    "type": "plain_text",
                    "text": "✅ INCIDENT RESOLVED"
                }
            },
            {
                "type": "section",
                "fields": [
                    {
                        "type": "mrkdwn",
                        "text": f"*Incident:*\n{resolution_data.get('incident_number', '')}"
                    },
                    {
                        "type": "mrkdwn",
                        "text": f"*Duration:*\n{resolution_data.get('duration', '')}"
                    }
                ]
            },
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": f"*Resolution:*\n{resolution_data.get('resolution', '')}"
                }
            },
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": f"*Follow-up:*\n{resolution_data.get('follow_up', '')}"
                }
            },
            {
                "type": "actions",
                "elements": [
                    {
                        "type": "button",
                        "text": {
                            "type": "plain_text",
                            "text": "View RCA"
                        },
                        "url": resolution_data.get("rca_url", ""),
                        "style": "primary"
                    }
                ]
            }
        ]

        return blocks


# Export singleton instance
slack_integration = SlackIntegration()
