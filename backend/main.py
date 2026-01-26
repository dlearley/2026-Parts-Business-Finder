"""
Main FastAPI Application
Parts Business Finder Incident Management System
"""

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import logging
from datetime import datetime
from typing import Optional

# Import routers
from backend.api.incidents import router as incidents_router
from backend.models.incident_models import ErrorResponse

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title="Incident Management API",
    description="API for managing incidents at Parts Business Finder",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(incidents_router, prefix="/api/v1")
app.include_router(incidents_router)  # Also include at root path


@app.get("/health", tags=["Health"])
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "version": "1.0.0",
        "dependencies": {
            "database": "healthy",  # Would check actual DB connection
            "prometheus": "healthy"
        }
    }


@app.get("/health/db", tags=["Health"])
async def database_health():
    """Database health check endpoint"""
    # Would check actual database connection
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat()
    }


@app.get("/health/prometheus", tags=["Health"])
async def prometheus_health():
    """Prometheus health check endpoint"""
    # Would check actual Prometheus connection
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat()
    }


@app.get("/metrics", tags=["Metrics"])
async def metrics():
    """
    Prometheus metrics endpoint

    Returns incident metrics for Prometheus scraping
    """
    # This would query database and return Prometheus-formatted metrics
    metrics_text = """
# HELP incidents_total Total number of incidents
# TYPE incidents_total counter
incidents_total{severity="P0"} 0
incidents_total{severity="P1"} 0
incidents_total{severity="P2"} 0
incidents_total{severity="P3"} 0

# HELP incidents_active Number of active incidents
# TYPE incidents_active gauge
incidents_active 0

# HELP incident_action_items_total Total number of action items
# TYPE incident_action_items_total counter
incident_action_items_total{status="completed"} 0
incident_action_items_total{status="open"} 0

# HELP incident_sla_breached Number of SLA breaches
# TYPE incident_sla_breached counter
incident_sla_breached 0

# HELP incident_time_to_detect_seconds Time to detect incidents
# TYPE incident_time_to_detect_seconds histogram
incident_time_to_detect_seconds_bucket{le="60"} 0
incident_time_to_detect_seconds_bucket{le="300"} 0
incident_time_to_detect_seconds_bucket{le="+Inf"} 0
incident_time_to_detect_seconds_sum 0
incident_time_to_detect_seconds_count 0

# HELP incident_time_to_respond_seconds Time to respond to incidents
# TYPE incident_time_to_respond_seconds histogram
incident_time_to_respond_seconds_bucket{le="300"} 0
incident_time_to_respond_seconds_bucket{le="900"} 0
incident_time_to_respond_seconds_bucket{le="+Inf"} 0
incident_time_to_respond_seconds_sum 0
incident_time_to_respond_seconds_count 0

# HELP incident_time_to_resolve_seconds Time to resolve incidents
# TYPE incident_time_to_resolve_seconds histogram
incident_time_to_resolve_seconds_bucket{le="3600"} 0
incident_time_to_resolve_seconds_bucket{le="14400"} 0
incident_time_to_resolve_seconds_bucket{le="+Inf"} 0
incident_time_to_resolve_seconds_sum 0
incident_time_to_resolve_seconds_count 0
"""
    return metrics_text


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Global exception handler"""
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=ErrorResponse(
            error="internal_server_error",
            message=str(exc),
            timestamp=datetime.utcnow()
        ).dict()
    )


@app.exception_handler(ValueError)
async def value_error_handler(request: Request, exc: ValueError):
    """Value error handler"""
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content=ErrorResponse(
            error="bad_request",
            message=str(exc),
            timestamp=datetime.utcnow()
        ).dict()
    )


@app.on_event("startup")
async def startup_event():
    """Run on application startup"""
    logger.info("Starting Incident Management API...")
    # Initialize database connection pool
    # Initialize escalation service
    # Start background tasks
    logger.info("Incident Management API started successfully")


@app.on_event("shutdown")
async def shutdown_event():
    """Run on application shutdown"""
    logger.info("Shutting down Incident Management API...")
    # Close database connections
    # Stop background tasks
    logger.info("Incident Management API shutdown complete")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
