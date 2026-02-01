"""
Database models for the AI-powered parts search system.
"""
from sqlalchemy import Column, Integer, String, Text, DateTime, Float, Boolean, ForeignKey, JSON, UniqueConstraint
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
import uuid
import enum
from typing import Optional, Dict, Any

Base = declarative_base()

class PartCategory(enum.Enum):
    ELECTRONIC_COMPONENT = "electronic_component"
    MECHANICAL_PART = "mechanical_part"
    FASTENER = "fastener"
    TOOL = "tool"
    CABLE = "cable"
    CONNECTOR = "connector"
    SENSOR = "sensor"
    POWER_COMPONENT = "power_component"
    DISPLAY = "display"
    OTHER = "other"

class UserBehaviorType(enum.Enum):
    VIEW = "view"
    CLICK = "click"
    SEARCH = "search"
    PURCHASE = "purchase"
    RATING = "rating"
    BOOKMARK = "bookmark"

class RecommendationType(enum.Enum):
    SIMILAR = "similar"
    ALTERNATIVE = "alternative"
    UPGRADE = "upgrade"
    COMPLEMENTARY = "complementary"
    TRENDING = "trending"
    PERSONALIZED = "personalized"

class Part(Base):
    __tablename__ = "parts"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(500), nullable=False, index=True)
    description = Column(Text, nullable=True)
    category = Column(String(50), nullable=False, index=True)
    subcategory = Column(String(100), nullable=True, index=True)
    
    # Specifications stored as JSON for flexibility
    specifications = Column(JSON, nullable=True)
    
    # Manufacturer and vendor info
    manufacturer = Column(String(200), nullable=True, index=True)
    part_number = Column(String(100), nullable=True, index=True)
    sku = Column(String(100), nullable=True, unique=True, index=True)
    
    # Pricing and availability
    price = Column(Float, nullable=True)
    currency = Column(String(3), default="USD")
    availability = Column(String(50), default="in_stock")
    
    # Physical attributes
    weight = Column(Float, nullable=True)
    dimensions = Column(String(100), nullable=True)
    color = Column(String(50), nullable=True)
    
    # ML/AI attributes
    image_url = Column(String(1000), nullable=True)
    embedding_vector = Column(JSON, nullable=True)  # For similarity search
    
    # Metadata
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    is_active = Column(Boolean, default=True)
    
    # Relationships
    vendors = relationship("PartVendor", back_populates="part")
    similar_parts = relationship("PartSimilarity", back_populates="part_a")
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": str(self.id),
            "name": self.name,
            "description": self.description,
            "category": self.category,
            "subcategory": self.subcategory,
            "specifications": self.specifications or {},
            "manufacturer": self.manufacturer,
            "part_number": self.part_number,
            "sku": self.sku,
            "price": self.price,
            "currency": self.currency,
            "availability": self.availability,
            "weight": self.weight,
            "dimensions": self.dimensions,
            "color": self.color,
            "image_url": self.image_url,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

class User(Base):
    __tablename__ = "users"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(320), unique=True, nullable=False, index=True)
    username = Column(String(50), unique=True, nullable=True, index=True)
    full_name = Column(String(200), nullable=True)
    
    # User preferences
    industry = Column(String(100), nullable=True, index=True)
    company_size = Column(String(50), nullable=True)
    preferred_currency = Column(String(3), default="USD")
    
    # User embedding for recommendations
    embedding_vector = Column(JSON, nullable=True)
    
    # Metadata
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    last_login = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True)
    
    # Relationships
    searches = relationship("SearchQuery", back_populates="user")
    behaviors = relationship("UserBehavior", back_populates="user")
    recommendations = relationship("Recommendation", back_populates="user")
    conversations = relationship("ChatConversation", back_populates="user")

class SearchQuery(Base):
    __tablename__ = "search_queries"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True)
    
    # Query information
    original_query = Column(Text, nullable=False)
    processed_query = Column(Text, nullable=True)
    query_type = Column(String(50), nullable=False, index=True)  # nlq, traditional, image, etc.
    
    # Intent and entities
    intent = Column(String(100), nullable=True, index=True)
    entities = Column(JSON, nullable=True)
    confidence_score = Column(Float, nullable=True)
    
    # Results and performance
    results_count = Column(Integer, default=0)
    response_time_ms = Column(Integer, nullable=True)
    selected_result_id = Column(UUID(as_uuid=True), ForeignKey("parts.id"), nullable=True)
    
    # Session context
    session_id = Column(String(100), nullable=True, index=True)
    conversation_turn = Column(Integer, default=1)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    user = relationship("User", back_populates="searches")
    selected_result = relationship("Part")

class UserBehavior(Base):
    __tablename__ = "user_behaviors"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True)
    part_id = Column(UUID(as_uuid=True), ForeignKey("parts.id"), nullable=True, index=True)
    
    # Behavior details
    behavior_type = Column(String(50), nullable=False, index=True)
    value = Column(Float, nullable=True)  # For ratings, prices, etc.
    metadata = Column(JSON, nullable=True)
    
    # Session context
    session_id = Column(String(100), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    user = relationship("User", back_populates="behaviors")
    part = relationship("Part")

class PartVendor(Base):
    __tablename__ = "part_vendors"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    part_id = Column(UUID(as_uuid=True), ForeignKey("parts.id"), nullable=False, index=True)
    
    # Vendor information
    vendor_name = Column(String(200), nullable=False, index=True)
    vendor_part_number = Column(String(100), nullable=True)
    
    # Pricing
    price = Column(Float, nullable=False)
    currency = Column(String(3), default="USD")
    minimum_order_quantity = Column(Integer, default=1)
    
    # Availability
    stock_quantity = Column(Integer, nullable=True)
    lead_time_days = Column(Integer, nullable=True)
    availability = Column(String(50), default="in_stock")
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Relationships
    part = relationship("Part", back_populates="vendors")

class PartSimilarity(Base):
    __tablename__ = "part_similarities"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    part_a_id = Column(UUID(as_uuid=True), ForeignKey("parts.id"), nullable=False, index=True)
    part_b_id = Column(UUID(as_uuid=True), ForeignKey("parts.id"), nullable=False, index=True)
    
    # Similarity details
    similarity_type = Column(String(50), nullable=False, index=True)  # alternative, upgrade, etc.
    similarity_score = Column(Float, nullable=False)
    confidence_score = Column(Float, nullable=False)
    
    # Explanation of why parts are similar
    explanation = Column(Text, nullable=True)
    matching_attributes = Column(JSON, nullable=True)
    
    # Relationship metadata
    is_verified = Column(Boolean, default=False)
    created_by = Column(String(100), nullable=True)  # user_id, algorithm, etc.
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    part_a = relationship("Part", foreign_keys=[part_a_id], back_populates="similar_parts")
    
    # Composite unique constraint to prevent duplicate relationships
    __table_args__ = (
        UniqueConstraint('part_a_id', 'part_b_id', 'similarity_type', name='uq_part_similarity'),
    )

class Recommendation(Base):
    __tablename__ = "recommendations"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    part_id = Column(UUID(as_uuid=True), ForeignKey("parts.id"), nullable=False, index=True)
    
    # Recommendation details
    recommendation_type = Column(String(50), nullable=False, index=True)
    score = Column(Float, nullable=False)
    confidence = Column(Float, nullable=False)
    
    # Context
    context = Column(JSON, nullable=True)  # What triggered this recommendation
    explanation = Column(Text, nullable=True)
    
    # Performance tracking
    clicked = Column(Boolean, default=False)
    converted = Column(Boolean, default=False)
    clicked_at = Column(DateTime(timezone=True), nullable=True)
    converted_at = Column(DateTime(timezone=True), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    user = relationship("User", back_populates="recommendations")

class ChatConversation(Base):
    __tablename__ = "chat_conversations"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True)
    
    # Conversation details
    session_id = Column(String(100), nullable=False, index=True)
    channel = Column(String(50), nullable=False)  # web, mobile, email, etc.
    
    # Status tracking
    status = Column(String(50), default="active")  # active, resolved, escalated
    resolved_by_bot = Column(Boolean, default=False)
    escalated_to_human = Column(Boolean, default=False)
    
    # Metrics
    total_messages = Column(Integer, default=0)
    satisfaction_rating = Column(Integer, nullable=True)  # 1-5 scale
    resolution_time_seconds = Column(Integer, nullable=True)
    
    # Timestamps
    started_at = Column(DateTime(timezone=True), server_default=func.now())
    ended_at = Column(DateTime(timezone=True), nullable=True)
    last_activity = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    user = relationship("User", back_populates="conversations")
    messages = relationship("ChatMessage", back_populates="conversation", cascade="all, delete-orphan")

class ChatMessage(Base):
    __tablename__ = "chat_messages"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    conversation_id = Column(UUID(as_uuid=True), ForeignKey("chat_conversations.id"), nullable=False, index=True)
    
    # Message content
    message_type = Column(String(20), nullable=False)  # user, bot, system
    content = Column(Text, nullable=False)
    
    # Intent and entities
    intent = Column(String(100), nullable=True)
    entities = Column(JSON, nullable=True)
    confidence_score = Column(Float, nullable=True)
    
    # Response details
    response_time_ms = Column(Integer, nullable=True)
    bot_response = Column(Text, nullable=True)
    escalation_triggered = Column(Boolean, default=False)
    
    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    conversation = relationship("ChatConversation", back_populates="messages")

class ImageSearch(Base):
    __tablename__ = "image_searches"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True)
    
    # Image details
    original_filename = Column(String(500), nullable=True)
    file_size = Column(Integer, nullable=True)
    image_format = Column(String(20), nullable=True)
    
    # Processing results
    identified_part_id = Column(UUID(as_uuid=True), ForeignKey("parts.id"), nullable=True)
    confidence_score = Column(Float, nullable=True)
    alternative_matches = Column(JSON, nullable=True)
    
    # OCR results
    extracted_text = Column(Text, nullable=True)
    detected_part_numbers = Column(JSON, nullable=True)
    
    # Performance
    processing_time_ms = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)
    
    # Privacy
    auto_delete_at = Column(DateTime(timezone=True), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    user = relationship("User")
    identified_part = relationship("Part")

class ABTest(Base):
    __tablename__ = "ab_tests"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    
    # Test configuration
    test_name = Column(String(200), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    test_type = Column(String(50), nullable=False)  # recommendation, search, etc.
    
    # Test parameters
    control_config = Column(JSON, nullable=False)
    test_config = Column(JSON, nullable=False)
    traffic_split = Column(Float, default=0.5)  # 0.0 to 1.0
    
    # Test status
    status = Column(String(50), default="draft")  # draft, running, completed, paused
    start_date = Column(DateTime(timezone=True), nullable=True)
    end_date = Column(DateTime(timezone=True), nullable=True)
    
    # Results
    control_metrics = Column(JSON, nullable=True)
    test_metrics = Column(JSON, nullable=True)
    significance_score = Column(Float, nullable=True)
    winner = Column(String(20), nullable=True)  # control, test, inconclusive
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    created_by = Column(String(100), nullable=True)

class ModelPerformance(Base):
    __tablename__ = "model_performance"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    
    # Model information
    model_name = Column(String(200), nullable=False)
    model_version = Column(String(50), nullable=False)
    model_type = Column(String(50), nullable=False)  # nlq, recommendation, etc.
    
    # Performance metrics
    accuracy = Column(Float, nullable=True)
    precision = Column(Float, nullable=True)
    recall = Column(Float, nullable=True)
    f1_score = Column(Float, nullable=True)
    
    # Business metrics
    user_satisfaction = Column(Float, nullable=True)
    conversion_rate = Column(Float, nullable=True)
    response_time_ms = Column(Float, nullable=True)
    
    # Drift detection
    prediction_drift = Column(Float, nullable=True)
    data_drift = Column(Float, nullable=True)
    
    # Metadata
    evaluation_date = Column(DateTime(timezone=True), server_default=func.now())
    sample_size = Column(Integer, nullable=True)
    evaluation_method = Column(String(100), nullable=True)
    
    __table_args__ = (
        UniqueConstraint('model_name', 'model_version', 'evaluation_date', name='uq_model_performance'),
    )