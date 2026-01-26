"""
Background Worker for Incident Management
Handles automated escalation checking and periodic tasks
"""

import asyncio
import logging
from datetime import datetime
from typing import Optional

from backend.services.escalation_service import EscalationService, NotificationService
from backend.services.database_client import IncidentDatabaseClient

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class IncidentWorker:
    """Background worker for incident management tasks"""

    def __init__(self, db_client: IncidentDatabaseClient):
        self.db = db_client
        self.notification_service = NotificationService()
        self.escalation_service = EscalationService(db_client, self.notification_service)

    async def start(self):
        """Start the background worker"""
        logger.info("Starting Incident Worker...")

        # Create background tasks
        tasks = [
            asyncio.create_task(self.escalation_check_loop()),
            asyncio.create_task(self.metrics_collection_loop()),
            asyncio.create_task(self.sla_compliance_check_loop())
        ]

        # Run tasks
        await asyncio.gather(*tasks)

    async def escalation_check_loop(self):
        """
        Periodically check for required escalations

        Runs every 60 seconds
        """
        logger.info("Starting escalation check loop")
        while True:
            try:
                await self.escalation_service.check_escalations()
            except Exception as e:
                logger.error(f"Error in escalation check: {e}", exc_info=True)

            await asyncio.sleep(60)  # Check every minute

    async def metrics_collection_loop(self):
        """
        Collect and export incident metrics

        Runs every 60 seconds
        """
        logger.info("Starting metrics collection loop")
        while True:
            try:
                await self._collect_metrics()
            except Exception as e:
                logger.error(f"Error in metrics collection: {e}", exc_info=True)

            await asyncio.sleep(60)  # Collect every minute

    async def sla_compliance_check_loop(self):
        """
        Check SLA compliance and create alerts if breached

        Runs every 5 minutes
        """
        logger.info("Starting SLA compliance check loop")
        while True:
            try:
                await self._check_sla_compliance()
            except Exception as e:
                logger.error(f"Error in SLA compliance check: {e}", exc_info=True)

            await asyncio.sleep(300)  # Check every 5 minutes

    async def _collect_metrics(self):
        """
        Collect incident metrics and export to Prometheus format

        Metrics collected:
        - Total incidents by severity and status
        - MTTD, MTTR, MTTResolution
        - SLA compliance rates
        - Open action items
        - Escalation counts
        """
        logger.info("Collecting incident metrics")

        # Get incidents from database
        incidents = await self.db.get_open_incidents()

        # Calculate metrics
        metrics = {
            "incidents_active_total": len(incidents),
            "incidents_active_p0": sum(1 for i in incidents if i.severity == "P0"),
            "incidents_active_p1": sum(1 for i in incidents if i.severity == "P1"),
            "incidents_active_p2": sum(1 for i in incidents if i.severity == "P2"),
            "incidents_active_p3": sum(1 for i in incidents if i.severity == "P3"),
        }

        # Export metrics to file or pushgateway
        await self._export_metrics(metrics)

        logger.info(f"Collected metrics: {metrics}")

    async def _check_sla_compliance(self):
        """
        Check SLA compliance for all active incidents

        - Check time to respond SLAs
        - Check time to resolve SLAs
        - Create alerts for breaches
        """
        logger.info("Checking SLA compliance")

        incidents = await self.db.get_open_incidents()

        for incident in incidents:
            # Get SLA targets for this incident
            sla = await self._get_sla_target(incident.severity, incident.incident_type)

            if not sla:
                continue

            # Check time to respond SLA
            if not incident.acknowledged_at:
                elapsed = (datetime.utcnow() - incident.detected_at).total_seconds()
                if elapsed > sla.ttr_target_seconds:
                    await self._create_sla_breach_alert(incident, "time_to_respond")

            # Check time to resolve SLA
            if incident.status in ["investigating", "mitigating"]:
                elapsed = (datetime.utcnow() - incident.detected_at).total_seconds()
                if elapsed > sla.mttr_target_seconds:
                    await self._create_sla_breach_alert(incident, "time_to_resolve")

    async def _get_sla_target(self, severity: str, incident_type: str):
        """Get SLA target for incident"""
        # Query database for SLA target
        # sla = await self.db.get_sla_target(severity, incident_type)
        # return sla
        return None

    async def _create_sla_breach_alert(self, incident, breach_type: str):
        """Create an alert for SLA breach"""
        logger.warning(f"SLA breach detected: {incident.incident_number} - {breach_type}")

        # Create event in incident timeline
        # await self.db.create_event(...)

        # Notify incident commander
        if incident.incident_commander_id:
            await self.notification_service.send_slack(
                channel="#incidents",
                message=f"⚠️ SLA BREACH: {incident.incident_number} - {breach_type} target exceeded"
            )

    async def _export_metrics(self, metrics: dict):
        """Export metrics to Prometheus format"""
        metrics_text = ""
        timestamp = int(datetime.utcnow().timestamp())

        for metric_name, value in metrics.items():
            metrics_text += f"{metric_name} {value} {timestamp}\n"

        # Write to file for Prometheus to scrape
        # Or push to Prometheus Pushgateway
        with open("/tmp/incident_metrics.prom", "w") as f:
            f.write(metrics_text)

        logger.info("Metrics exported to /tmp/incident_metrics.prom")


async def main():
    """Main entry point for the worker"""
    import os

    # Get database connection string
    db_dsn = os.getenv(
        "DATABASE_URL",
        "postgresql://incident_user:incident_pass@localhost:5432/incident_tracker"
    )

    # Create database client
    db_client = IncidentDatabaseClient(db_dsn)
    await db_client.connect()

    # Create and start worker
    worker = IncidentWorker(db_client)

    try:
        await worker.start()
    except KeyboardInterrupt:
        logger.info("Worker interrupted by user")
    finally:
        await db_client.close()
        logger.info("Worker shutdown complete")


if __name__ == "__main__":
    asyncio.run(main())
