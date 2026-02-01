"""
Configuration settings for the AI-powered parts search system.
"""
import os
from typing import List, Optional
from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    """Application settings."""
    
    # Application
    APP_NAME: str = "AI-Powered Parts Search System"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = os.getenv("DEBUG", "False").lower() == "true"
    
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "postgresql://user:password@localhost/parts_ai"
    )
    DATABASE_POOL_SIZE: int = int(os.getenv("DATABASE_POOL_SIZE", "10"))
    DATABASE_MAX_OVERFLOW: int = int(os.getenv("DATABASE_MAX_OVERFLOW", "20"))
    
    # Redis (for caching)
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    REDIS_PASSWORD: Optional[str] = os.getenv("REDIS_PASSWORD")
    
    # AI/ML Services Configuration
    
    # Natural Language Query (NLQ) Service
    NLQ_MODEL_NAME: str = os.getenv("NLQ_MODEL_NAME", "all-MiniLM-L6-v2")
    NLQ_CACHE_TTL: int = int(os.getenv("NLQ_CACHE_TTL", "3600"))  # 1 hour
    NLQ_MAX_QUERY_LENGTH: int = int(os.getenv("NLQ_MAX_QUERY_LENGTH", "500"))
    NLQ_CONFIDENCE_THRESHOLD: float = float(os.getenv("NLQ_CONFIDENCE_THRESHOLD", "0.7"))
    
    # Image Search Service
    IMAGE_SEARCH_MODEL_NAME: str = os.getenv("IMAGE_SEARCH_MODEL_NAME", "google/vit-base-patch16-224")
    IMAGE_MAX_SIZE: int = int(os.getenv("IMAGE_MAX_SIZE", "1048576"))  # 1MB
    IMAGE_SUPPORTED_FORMATS: List[str] = ["JPEG", "PNG", "BMP", "TIFF"]
    IMAGE_PROCESSING_TIMEOUT: int = int(os.getenv("IMAGE_PROCESSING_TIMEOUT", "30"))  # seconds
    
    # Recommendation Engine
    RECOMMENDATION_MODEL_PATH: Optional[str] = os.getenv("RECOMMENDATION_MODEL_PATH")
    RECOMMENDATION_BATCH_SIZE: int = int(os.getenv("RECOMMENDATION_BATCH_SIZE", "512"))
    RECOMMENDATION_TOP_K: int = int(os.getenv("RECOMMENDATION_TOP_K", "10"))
    RECOMMENDATION_DIVERSITY_FACTOR: float = float(os.getenv("RECOMMENDATION_DIVERSITY_FACTOR", "0.3"))
    
    # Chatbot Service
    CHATBOT_MODEL_NAME: str = os.getenv("CHATBOT_MODEL_NAME", "microsoft/DialoGPT-medium")
    CHATBOT_MAX_CONVERSATION_LENGTH: int = int(os.getenv("CHATBOT_MAX_CONVERSATION_LENGTH", "20"))
    CHATBOT_ESCALATION_THRESHOLD: float = float(os.getenv("CHATBOT_ESCALATION_THRESHOLD", "0.7"))
    CHATBOT_RESPONSE_TIMEOUT: int = int(os.getenv("CHATBOT_RESPONSE_TIMEOUT", "5"))  # seconds
    
    # Parts Similarity Service
    SIMILARITY_THRESHOLD: float = float(os.getenv("SIMILARITY_THRESHOLD", "0.6"))
    SIMILARITY_MAX_PARTNERS: int = int(os.getenv("SIMILARITY_MAX_PARTNERS", "10"))
    SIMILARITY_GRAPH_BATCH_SIZE: int = int(os.getenv("SIMILARITY_GRAPH_BATCH_SIZE", "100"))
    
    # Performance Targets
    NLQ_LATENCY_TARGET_MS: int = int(os.getenv("NLQ_LATENCY_TARGET_MS", "1000"))  # < 1 second
    IMAGE_SEARCH_LATENCY_TARGET_MS: int = int(os.getenv("IMAGE_SEARCH_LATENCY_TARGET_MS", "3000"))  # < 3 seconds
    RECOMMENDATION_LATENCY_TARGET_MS: int = int(os.getenv("RECOMMENDATION_LATENCY_TARGET_MS", "200"))  # < 200ms
    CHATBOT_LATENCY_TARGET_MS: int = int(os.getenv("CHATBOT_LATENCY_TARGET_MS", "2000"))  # < 2 seconds
    
    # Quality Targets
    NLQ_ACCURACY_TARGET: float = float(os.getenv("NLQ_ACCURACY_TARGET", "0.85"))  # > 85%
    IMAGE_SEARCH_PRECISION_TARGET: float = float(os.getenv("IMAGE_SEARCH_PRECISION_TARGET", "0.90"))  # > 90%
    IMAGE_SEARCH_RECALL_TARGET: float = float(os.getenv("IMAGE_SEARCH_RECALL_TARGET", "0.85"))  # > 85%
    RECOMMENDATION_CTR_TARGET: float = float(os.getenv("RECOMMENDATION_CTR_TARGET", "0.25"))  # > 25%
    RECOMMENDATION_CONVERSION_TARGET: float = float(os.getenv("RECOMMENDATION_CONVERSION_TARGET", "0.05"))  # > 5%
    CHATBOT_RESOLUTION_TARGET: float = float(os.getenv("CHATBOT_RESOLUTION_TARGET", "0.70"))  # > 70%
    CHATBOT_SATISFACTION_TARGET: float = float(os.getenv("CHATBOT_SATISFACTION_TARGET", "4.0"))  # > 4.0/5.0
    
    # External API Keys (if using cloud services)
    OPENAI_API_KEY: Optional[str] = os.getenv("OPENAI_API_KEY")
    HUGGINGFACE_API_KEY: Optional[str] = os.getenv("HUGGINGFACE_API_KEY")
    AZURE_OPENAI_KEY: Optional[str] = os.getenv("AZURE_OPENAI_KEY")
    AZURE_OPENAI_ENDPOINT: Optional[str] = os.getenv("AZURE_OPENAI_ENDPOINT")
    
    # Logging
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")
    LOG_FORMAT: str = os.getenv("LOG_FORMAT", "json")
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "your-super-secret-key-change-in-production")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
    ALGORITHM: str = "HS256"
    
    # CORS
    CORS_ORIGINS: List[str] = os.getenv("CORS_ORIGINS", "*").split(",")
    
    # File Upload
    MAX_FILE_SIZE: int = int(os.getenv("MAX_FILE_SIZE", "10485760"))  # 10MB
    UPLOAD_DIRECTORY: str = os.getenv("UPLOAD_DIRECTORY", "./uploads")
    
    # Elasticsearch (for search functionality)
    ELASTICSEARCH_URL: str = os.getenv("ELASTICSEARCH_URL", "http://localhost:9200")
    ELASTICSEARCH_INDEX_PREFIX: str = os.getenv("ELASTICSEARCH_INDEX_PREFIX", "parts_ai")
    
    # Monitoring and Analytics
    MONITORING_ENABLED: bool = os.getenv("MONITORING_ENABLED", "true").lower() == "true"
    ANALYTICS_RETENTION_DAYS: int = int(os.getenv("ANALYTICS_RETENTION_DAYS", "90"))
    
    # Model Training
    MODEL_RETRAINING_SCHEDULE: str = os.getenv("MODEL_RETRAINING_SCHEDULE", "weekly")
    MODEL_BACKUP_ENABLED: bool = os.getenv("MODEL_BACKUP_ENABLED", "true").lower() == "true"
    MODEL_VERSIONING_ENABLED: bool = os.getenv("MODEL_VERSIONING_ENABLED", "true").lower() == "true"
    
    # A/B Testing
    AB_TESTING_ENABLED: bool = os.getenv("AB_TESTING_ENABLED", "true").lower() == "true"
    AB_TEST_DEFAULT_SPLIT: float = float(os.getenv("AB_TEST_DEFAULT_SPLIT", "0.5"))  # 50/50 split
    
    # Feature Flags
    FEATURE_IMAGE_SEARCH: bool = os.getenv("FEATURE_IMAGE_SEARCH", "true").lower() == "true"
    FEATURE_CHATBOT: bool = os.getenv("FEATURE_CHATBOT", "true").lower() == "true"
    FEATURE_RECOMMENDATIONS: bool = os.getenv("FEATURE_RECOMMENDATIONS", "true").lower() == "true"
    FEATURE_SIMILARITY: bool = os.getenv("FEATURE_SIMILARITY", "true").lower() == "true"
    
    # Data Privacy
    IMAGE_AUTO_DELETE_HOURS: int = int(os.getenv("IMAGE_AUTO_DELETE_HOURS", "24"))  # Auto-delete after 24 hours
    USER_DATA_RETENTION_DAYS: int = int(os.getenv("USER_DATA_RETENTION_DAYS", "365"))  # 1 year
    GDPR_COMPLIANCE: bool = os.getenv("GDPR_COMPLIANCE", "false").lower() == "true"
    
    # Rate Limiting
    RATE_LIMIT_ENABLED: bool = os.getenv("RATE_LIMIT_ENABLED", "true").lower() == "true"
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = int(os.getenv("RATE_LIMIT_REQUESTS_PER_MINUTE", "60"))
    RATE_LIMIT_BURST_SIZE: int = int(os.getenv("RATE_LIMIT_BURST_SIZE", "10"))
    
    class Config:
        env_file = ".env"
        case_sensitive = True

@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()

# Global settings instance
settings = get_settings()

# Validation for critical settings
def validate_settings():
    """Validate critical settings on startup."""
    errors = []
    
    # Check required secrets
    if settings.SECRET_KEY == "your-super-secret-key-change-in-production":
        errors.append("SECRET_KEY should be changed from default value")
    
    # Check performance targets
    if settings.NLQ_LATENCY_TARGET_MS > 1000:
        errors.append("NLQ latency target should be under 1000ms")
    
    if settings.IMAGE_SEARCH_LATENCY_TARGET_MS > 3000:
        errors.append("Image search latency target should be under 3000ms")
    
    # Check quality targets
    if not 0 <= settings.NLQ_ACCURACY_TARGET <= 1:
        errors.append("NLQ accuracy target should be between 0 and 1")
    
    if not 0 <= settings.RECOMMENDATION_CTR_TARGET <= 1:
        errors.append("Recommendation CTR target should be between 0 and 1")
    
    if errors:
        print("⚠️  Settings validation warnings:")
        for error in errors:
            print(f"   - {error}")
        print()

    return errors