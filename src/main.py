from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from src.api.change_api import router as change_router
from src.database.db import database, init_db


app = FastAPI(
    title="Parts Business Finder - Change Management System",
    description="Enterprise-grade Change Management API for all change types",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json"
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(change_router)


@app.on_event("startup")
async def startup():
    """Initialize database connection on startup"""
    await init_db()
    print("✅ Database connection established")
    print("✅ Change Management API ready")


@app.on_event("shutdown")
async def shutdown():
    """Close database connection on shutdown"""
    await database.disconnect()
    print("🔌 Database connection closed")


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "message": "Parts Business Finder - Change Management System",
        "version": "1.0.0",
        "docs": "/api/docs",
        "health": "OK"
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "database": "connected"
    }


if __name__ == "__main__":
    uvicorn.run(
        "src.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        workers=4
    )
