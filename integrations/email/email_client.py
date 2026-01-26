"""
Email Integration for Incident Management
Handles sending emails for incident notifications, customer communications, and executive briefings
"""

import os
import logging
from typing import List, Optional
from datetime import datetime
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail, Email, To, Content, Substitution

logger = logging.getLogger(__name__)


class EmailIntegration:
    """Email integration for incident management"""

    def __init__(self):
        self.sendgrid_client = SendGridAPIClient(api_key=os.getenv("SENDGRID_API_KEY"))
        self.from_email = os.getenv("FROM_EMAIL", "incidents@partsfinder.com")
        self.from_name = "Parts Business Finder Incidents"

    async def send_incident_alert(
        self,
        to_emails: List[str],
        incident_number: str,
        title: str,
        severity: str,
        description: str
    ):
        """Send initial incident alert email"""
        try:
            to_addresses = [Email(email) for email in to_emails]

            # Create email
            message = Mail(
                from_email=Email(self.from_email, self.from_name),
                to_emails=to_addresses,
                subject=f"[{severity}] Incident Alert - {incident_number} - {title}"
            )

            message.content = Content(
                "text/html",
                self._render_incident_alert_template(
                    incident_number, title, severity, description
                )
            )

            # Send email
            response = self.sendgrid_client.send(message)

            if response.status_code == 202:
                logger.info(f"Incident alert email sent to {len(to_emails)} recipients")
            else:
                logger.error(f"Failed to send email: {response.status_code}")

        except Exception as e:
            logger.error(f"Error sending incident alert email: {e}")
            raise

    async def send_customer_notification(
        self,
        to_emails: List[str],
        incident_number: str,
        incident_title: str,
        impact_description: str,
        status_page_url: str
    ):
        """Send customer notification email"""
        try:
            to_addresses = [Email(email) for email in to_emails]

            # Create email
            message = Mail(
                from_email=Email(self.from_email, "Parts Business Finder Support"),
                to_emails=to_addresses,
                subject=f"Service Update - {incident_title}"
            )

            message.content = Content(
                "text/html",
                self._render_customer_template(
                    incident_number, incident_title, impact_description, status_page_url
                )
            )

            # Send email
            response = self.sendgrid_client.send(message)

            if response.status_code == 202:
                logger.info(f"Customer notification sent to {len(to_emails)} recipients")
            else:
                logger.error(f"Failed to send customer email: {response.status_code}")

        except Exception as e:
            logger.error(f"Error sending customer notification: {e}")
            raise

    async def send_executive_briefing(
        self,
        to_emails: List[str],
        incident_number: str,
        incident_data: dict
    ):
        """Send executive briefing email"""
        try:
            to_addresses = [Email(email) for email in to_emails]

            # Create email
            message = Mail(
                from_email=Email(self.from_email, self.from_name),
                to_emails=to_addresses,
                subject=f"[EXECUTIVE BRIEFING] {incident_number} - {incident_data.get('title', '')}"
            )

            message.content = Content(
                "text/html",
                self._render_executive_briefing_template(incident_number, incident_data)
            )

            # Send email
            response = self.sendgrid_client.send(message)

            if response.status_code == 202:
                logger.info(f"Executive briefing sent to {len(to_emails)} recipients")
            else:
                logger.error(f"Failed to send executive briefing: {response.status_code}")

        except Exception as e:
            logger.error(f"Error sending executive briefing: {e}")
            raise

    async def send_resolution_notification(
        self,
        to_emails: List[str],
        incident_number: str,
        title: str,
        duration: str,
        resolution: str
    ):
        """Send resolution notification email"""
        try:
            to_addresses = [Email(email) for email in to_emails]

            # Create email
            message = Mail(
                from_email=Email(self.from_email, "Parts Business Finder Support"),
                to_emails=to_addresses,
                subject=f"Service Restored - {title}"
            )

            message.content = Content(
                "text/html",
                self._render_resolution_template(
                    incident_number, title, duration, resolution
                )
            )

            # Send email
            response = self.sendgrid_client.send(message)

            if response.status_code == 202:
                logger.info(f"Resolution notification sent to {len(to_emails)} recipients")
            else:
                logger.error(f"Failed to send resolution notification: {response.status_code}")

        except Exception as e:
            logger.error(f"Error sending resolution notification: {e}")
            raise

    def _render_incident_alert_template(
        self,
        incident_number: str,
        title: str,
        severity: str,
        description: str
    ) -> str:
        """Render incident alert email template"""
        severity_color = {
            "P0": "#dc2626",
            "P1": "#d97706",
            "P2": "#ca8a04",
            "P3": "#65a30d"
        }.get(severity, "#65a30d")

        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                .header {{ background-color: {severity_color}; color: white; padding: 20px; border-radius: 5px 5px 0 0; }}
                .content {{ background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; border-top: none; }}
                .footer {{ background-color: #333; color: white; padding: 10px; text-align: center; border-radius: 0 0 5px 5px; }}
                .severity-badge {{ display: inline-block; background-color: white; color: {severity_color}; padding: 5px 10px; border-radius: 3px; font-weight: bold; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1 style="margin: 0;">🚨 Incident Alert</h1>
                    <p style="margin: 10px 0 0 0;">Severity: <span class="severity-badge">{severity}</span></p>
                </div>
                <div class="content">
                    <h2 style="color: {severity_color};">{incident_number}</h2>
                    <h3>{title}</h3>
                    <p><strong>Description:</strong> {description}</p>
                    <hr>
                    <p><strong>Next Steps:</strong></p>
                    <ul>
                        <li>Review incident details in the incident tracking system</li>
                        <li>Join the war room Slack channel</li>
                        <li>Check the status page for updates</li>
                        <li>Follow the runbook for this incident type</li>
                    </ul>
                </div>
                <div class="footer">
                    <p style="margin: 0;">Parts Business Finder Incident Management</p>
                    <p style="margin: 5px 0 0 0;">{datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC</p>
                </div>
            </div>
        </body>
        </html>
        """

    def _render_customer_template(
        self,
        incident_number: str,
        incident_title: str,
        impact_description: str,
        status_page_url: str
    ) -> str:
        """Render customer notification email template"""
        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                .header {{ background-color: #f97316; color: white; padding: 20px; border-radius: 5px 5px 0 0; }}
                .content {{ background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; border-top: none; }}
                .footer {{ background-color: #333; color: white; padding: 10px; text-align: center; border-radius: 0 0 5px 5px; }}
                .btn {{ display: inline-block; background-color: #2563eb; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-top: 15px; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1 style="margin: 0;">⚠️ Service Update</h1>
                </div>
                <div class="content">
                    <h2>{incident_title}</h2>
                    <p>Dear Customer,</p>
                    <p>We are currently experiencing a service incident that may affect your use of Parts Business Finder.</p>
                    <h3>What's Happening:</h3>
                    <p>{impact_description}</p>
                    <h3>What We're Doing:</h3>
                    <p>Our engineering team is actively working to resolve this incident as quickly as possible. We will provide updates as they become available.</p>
                    <h3>How This Affects You:</h3>
                    <p>{impact_description}</p>
                    <a href="{status_page_url}" class="btn">Check Status Page</a>
                    <h3>What You Can Do:</h3>
                    <ul>
                        <li>Check our status page for the latest information: <a href="{status_page_url}">{status_page_url}</a></li>
                        <li>If you have an urgent issue, please contact our support team</li>
                        <li>We apologize for any inconvenience this may cause</li>
                    </ul>
                    <hr>
                    <p>Thank you for your patience and understanding.</p>
                    <p>Sincerely,<br>The Parts Business Finder Team</p>
                </div>
                <div class="footer">
                    <p style="margin: 0;">Parts Business Finder</p>
                    <p style="margin: 5px 0 0 0;">{datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC</p>
                </div>
            </div>
        </body>
        </html>
        """

    def _render_executive_briefing_template(
        self,
        incident_number: str,
        incident_data: dict
    ) -> str:
        """Render executive briefing email template"""
        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                .header {{ background-color: #dc2626; color: white; padding: 20px; border-radius: 5px 5px 0 0; }}
                .content {{ background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; border-top: none; }}
                .footer {{ background-color: #333; color: white; padding: 10px; text-align: center; border-radius: 0 0 5px 5px; }}
                .summary {{ background-color: white; padding: 15px; margin: 15px 0; border-left: 4px solid #dc2626; }}
                table {{ width: 100%; border-collapse: collapse; margin: 15px 0; }}
                td, th {{ padding: 8px; text-align: left; border-bottom: 1px solid #ddd; }}
                th {{ background-color: #f3f4f6; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1 style="margin: 0;">🔴 EXECUTIVE BRIEFING</h1>
                    <p style="margin: 10px 0 0 0;">{incident_data.get('severity', 'P0')} Incident</p>
                </div>
                <div class="content">
                    <h2>{incident_number}</h2>
                    <h3>{incident_data.get('title', '')}</h3>

                    <div class="summary">
                        <h4>Executive Summary</h4>
                        <p>{incident_data.get('executive_summary', '')}</p>
                    </div>

                    <table>
                        <tr><th>Severity</th><td>{incident_data.get('severity', '')}</td></tr>
                        <tr><th>Status</th><td>{incident_data.get('status', '')}</td></tr>
                        <tr><th>Started</th><td>{incident_data.get('detected_at', '')}</td></tr>
                        <tr><th>Duration</th><td>{incident_data.get('duration', '')}</td></tr>
                        <tr><th>Customers Affected</th><td>{incident_data.get('customers_affected', 0)}</td></tr>
                        <tr><th>Revenue Impact</th><td>${incident_data.get('revenue_impact', 0):,.2f}/hour (estimated)</td></tr>
                    </table>

                    <h3>Current Impact</h3>
                    <p>{incident_data.get('current_impact', '')}</p>

                    <h3>What We're Doing</h3>
                    <p>{incident_data.get('actions_taken', '')}</p>

                    <h3>Estimated Resolution</h3>
                    <p>{incident_data.get('eta', 'Unknown at this time')}</p>

                    <h3>What We Need</h3>
                    <p>{incident_data.get('needs', 'None at this time')}</p>

                    <h3>Next Update</h3>
                    <p>{incident_data.get('next_update', '')}</p>

                    <hr>
                    <table>
                        <tr><th>Incident Commander</th><td>{incident_data.get('commander', '')}</td></tr>
                        <tr><th>Phone</th><td>{incident_data.get('commander_phone', '')}</td></tr>
                    </table>
                </div>
                <div class="footer">
                    <p style="margin: 0;">Parts Business Finder - Executive Briefing</p>
                    <p style="margin: 5px 0 0 0;">{datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC</p>
                </div>
            </div>
        </body>
        </html>
        """

    def _render_resolution_template(
        self,
        incident_number: str,
        title: str,
        duration: str,
        resolution: str
    ) -> str:
        """Render resolution notification email template"""
        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                .header {{ background-color: #16a34a; color: white; padding: 20px; border-radius: 5px 5px 0 0; }}
                .content {{ background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; border-top: none; }}
                .footer {{ background-color: #333; color: white; padding: 10px; text-align: center; border-radius: 0 0 5px 5px; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1 style="margin: 0;">✅ Service Restored</h1>
                </div>
                <div class="content">
                    <h2>{title}</h2>
                    <p>We're pleased to inform you that the service incident has been resolved and all services are now operational.</p>

                    <h3>Incident Details</h3>
                    <table>
                        <tr><th>Incident Number</th><td>{incident_number}</td></tr>
                        <tr><th>Duration</th><td>{duration}</td></tr>
                    </table>

                    <h3>What Happened</h3>
                    <p>{resolution}</h3>

                    <h3>What We Did to Fix It</h3>
                    <p>We have identified and resolved the root cause of the incident. All systems have been verified and are operating normally.</p>

                    <h3>Preventing Future Issues</h3>
                    <p>We have documented the incident and are taking the following steps to prevent this from happening again:</p>
                    <ul>
                        <li>Conducting a thorough root cause analysis</li>
                        <li>Implementing preventive measures</li>
                        <li>Updating our monitoring and alerting</li>
                        <li>Reviewing and updating our runbooks</li>
                    </ul>

                    <hr>
                    <p>If you experienced any issues as a result of this incident or have any questions, please don't hesitate to contact our support team.</p>

                    <p>We sincerely apologize for any disruption this may have caused to your business and appreciate your patience and understanding.</p>

                    <p>Thank you for being a valued customer of Parts Business Finder.</p>

                    <p>Sincerely,<br>The Parts Business Finder Team</p>
                </div>
                <div class="footer">
                    <p style="margin: 0;">Parts Business Finder</p>
                    <p style="margin: 5px 0 0 0;">{datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC</p>
                </div>
            </div>
        </body>
        </html>
        """


# Export singleton instance
email_integration = EmailIntegration()
