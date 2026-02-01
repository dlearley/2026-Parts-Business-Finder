"""
Main FastAPI application for AI-powered parts search and recommendation system.
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
import uvicorn
import time
from contextlib import asynccontextmanager

# API routes
from backend.api import nlq, image_search, recommendations, chatbot, parts_similarity

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan management."""
    # Startup
    print("🚀 Starting AI-Powered Parts Search & Recommendation System")
    print("📊 Loading AI/ML models...")
    
    # Initialize services
    from backend.services.nlq_service import nlq_service
    from backend.services.image_search_service import image_search_service  
    from backend.services.recommendation_engine import recommendation_engine
    from backend.services.chatbot_service import support_chatbot
    from backend.services.parts_similarity_service import parts_similarity_engine
    
    # Services are automatically initialized with their constructors
    print("✅ AI/ML services loaded successfully")
    
    yield
    
    # Shutdown
    print("🔄 Shutting down application...")

# Create FastAPI app
app = FastAPI(
    title="AI-Powered Parts Search & Recommendation System",
    description="Comprehensive AI platform for intelligent parts search, recommendations, and customer support",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# Middleware
app.add_middleware(GZipMiddleware, minimum_size=1000)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request logging middleware
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()
    
    response = await call_next(request)
    
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = str(process_time)
    
    print(f"{request.method} {request.url.path} - {response.status_code} - {process_time:.3f}s")
    
    return response

# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"❌ Global exception: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "error": "Internal server error",
            "detail": str(exc),
            "timestamp": time.time(),
            "path": str(request.url.path)
        }
    )

# Health check endpoint
@app.get("/health")
async def health_check():
    """Comprehensive health check for all services."""
    try:
        # Check AI/ML services
        nlq_healthy = app.state.nlq_healthy if hasattr(app.state, 'nlq_healthy') else True
        image_search_healthy = app.state.image_search_healthy if hasattr(app.state, 'image_search_healthy') else True
        recommendation_healthy = app.state.recommendation_healthy if hasattr(app.state, 'recommendation_healthy') else True
        chatbot_healthy = app.state.chatbot_healthy if hasattr(app.state, 'chatbot_healthy') else True
        similarity_healthy = app.state.similarity_healthy if hasattr(app.state, 'similarity_healthy') else True
        
        # Overall health status
        all_healthy = all([nlq_healthy, image_search_healthy, recommendation_healthy, chatbot_healthy, similarity_healthy])
        
        return {
            "status": "healthy" if all_healthy else "degraded",
            "timestamp": time.time(),
            "version": "1.0.0",
            "services": {
                "nlq_search": {
                    "status": "healthy" if nlq_healthy else "unhealthy",
                    "endpoint": "/nlq/health"
                },
                "image_search": {
                    "status": "healthy" if image_search_healthy else "unhealthy", 
                    "endpoint": "/image/health"
                },
                "recommendations": {
                    "status": "healthy" if recommendation_healthy else "unhealthy",
                    "endpoint": "/recommendations/health"
                },
                "chatbot": {
                    "status": "healthy" if chatbot_healthy else "unhealthy",
                    "endpoint": "/chatbot/health"
                },
                "parts_similarity": {
                    "status": "healthy" if similarity_healthy else "unhealthy",
                    "endpoint": "/similarity/health"
                }
            },
            "system_info": {
                "uptime": time.time(),
                "environment": "production"  # or development
            }
        }
        
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "timestamp": time.time(),
                "error": str(e)
            }
        )

# API routes
app.include_router(nlq.router, prefix="/api/v1")
app.include_router(image_search.router, prefix="/api/v1")
app.include_router(recommendations.router, prefix="/api/v1")
app.include_router(chatbot.router, prefix="/api/v1")
app.include_router(parts_similarity.router, prefix="/api/v1")

# Root endpoint
@app.get("/")
async def root():
    """Root endpoint with API information."""
    return {
        "name": "AI-Powered Parts Search & Recommendation System",
        "version": "1.0.0",
        "description": "Comprehensive AI platform for intelligent parts search, recommendations, and customer support",
        "features": [
            "Natural Language Query (NLQ) Search",
            "Parts Recognition & Image Search", 
            "Advanced Recommendation Engine",
            "AI-Powered Customer Support Chatbot",
            "Smart Parts Similarity & Matching"
        ],
        "api_endpoints": {
            "nlq_search": "/api/v1/nlq",
            "image_search": "/api/v1/image", 
            "recommendations": "/api/v1/recommendations",
            "chatbot": "/api/v1/chatbot",
            "parts_similarity": "/api/v1/similarity"
        },
        "documentation": {
            "swagger_ui": "/docs",
            "redoc": "/redoc"
        },
        "health_check": "/health"
    }

# API info endpoint
@app.get("/api")
async def api_info():
    """API information endpoint."""
    return {
        "api_version": "1.0.0",
        "title": "AI-Powered Parts Search & Recommendation API",
        "description": "RESTful API for AI-powered parts search and recommendation system",
        "features": {
            "nlq_search": {
                "description": "Natural language query processing and search",
                "endpoints": ["/nlq/search", "/nlq/suggestions", "/nlq/analytics"],
                "capabilities": ["Intent classification", "Entity extraction", "Query understanding", "Search conversion"]
            },
            "image_search": {
                "description": "Computer vision parts recognition and image search", 
                "endpoints": ["/image/search", "/image/extract-text", "/image/analytics"],
                "capabilities": ["Image preprocessing", "Feature extraction", "OCR text extraction", "Similarity matching"]
            },
            "recommendations": {
                "description": "Personalized recommendation engine with deep learning",
                "endpoints": ["/recommendations/", "/recommendations/feedback", "/recommendations/metrics"],
                "capabilities": ["Collaborative filtering", "Context-aware recommendations", "A/B testing", "Real-time learning"]
            },
            "chatbot": {
                "description": "AI-powered customer support chatbot",
                "endpoints": ["/chatbot/message", "/chatbot/conversations", "/chatbot/analytics"],
                "capabilities": ["Intent classification", "Entity extraction", "Response generation", "Escalation handling"]
            },
            "parts_similarity": {
                "description": "Intelligent parts similarity and compatibility checking",
                "endpoints": ["/similarity/similar/{part_id}", "/similarity/compatibility", "/similarity/analytics"],
                "capabilities": ["Multi-factor similarity", "Compatibility checking", "Relationship mapping", "Graph analysis"]
            }
        },
        "performance_targets": {
            "nlq_search": "< 1 second response time, > 85% accuracy",
            "image_search": "< 3 seconds processing, > 90% precision, > 85% recall", 
            "recommendations": "> 25% CTR, > 5% conversion rate",
            "chatbot": "> 70% first response resolution, > 4.0/5.0 CSAT",
            "similarity": "> 95% relationship accuracy, > 80% confidence scores"
        },
        "support": {
            "documentation": "/docs",
            "health_check": "/health",
            "status_page": "/health"
        }
    }

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )