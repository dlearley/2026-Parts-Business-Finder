"""
AI-Powered Customer Support Chatbot API endpoints.
"""
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import JSONResponse
from typing import List, Optional, Dict, Any
import time
import uuid

from backend.services.chatbot_service import support_chatbot, ChatResponse
from backend.models import User, ChatConversation, ChatMessage
from backend.core.database import get_db
from backend.core.auth import get_current_user

router = APIRouter(prefix="/chatbot", tags=["chatbot"])

@router.post("/message")
async def send_chat_message(
    message_data: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Send a message to the chatbot."""
    try:
        start_time = time.time()
        
        message = message_data.get('message')
        conversation_id = message_data.get('conversation_id', str(uuid.uuid4()))
        
        if not message:
            raise HTTPException(status_code=400, detail="Message is required")
        
        # Handle conversation context
        context_info = await support_chatbot.handle_conversation_context(
            conversation_id=conversation_id,
            message=message,
            user_id=current_user.id if current_user else None
        )
        
        # Process message with chatbot
        chat_response = await support_chatbot.process_message(
            message=message,
            user_id=current_user.id if current_user else None,
            conversation_id=conversation_id
        )
        
        # Store conversation in database
        await store_conversation_message(
            conversation_id=conversation_id,
            user_id=current_user.id if current_user else None,
            message=message,
            response=chat_response.response_text,
            intent=chat_response.intent,
            entities=chat_response.entities,
            confidence=chat_response.confidence,
            escalation_needed=chat_response.escalation_needed,
            db=db
        )
        
        response_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "conversation_id": conversation_id,
            "response": {
                "text": chat_response.response_text,
                "intent": chat_response.intent,
                "confidence": chat_response.confidence,
                "entities": chat_response.entities,
                "suggestions": chat_response.suggestions,
                "escalation_needed": chat_response.escalation_needed,
                "confidence_score": chat_response.confidence_score
            },
            "performance": {
                "response_time_ms": response_time,
                "confidence": chat_response.confidence,
                "escalation_triggers": chat_response.escalation_needed
            },
            "metadata": {
                "timestamp": time.time(),
                "message_id": str(uuid.uuid4()),
                "conversation_context": context_info
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing chat message: {str(e)}")

@router.get("/conversation/{conversation_id}")
async def get_conversation_history(
    conversation_id: str,
    limit: int = 50,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Get conversation history."""
    try:
        # Get conversation messages from database
        messages = db.query(ChatMessage).filter(
            ChatMessage.conversation_id == conversation_id
        ).order_by(ChatMessage.created_at.asc()).limit(limit).all()
        
        # Get conversation summary
        summary = await support_chatbot.get_conversation_summary(conversation_id)
        
        return {
            "success": True,
            "conversation_id": conversation_id,
            "messages": [
                {
                    "message_id": str(msg.id),
                    "content": msg.content,
                    "message_type": msg.message_type,
                    "intent": msg.intent,
                    "entities": msg.entities,
                    "confidence": msg.confidence,
                    "response": msg.bot_response,
                    "escalation_triggered": msg.escalation_triggered,
                    "timestamp": msg.created_at,
                    "response_time_ms": msg.response_time_ms
                }
                for msg in messages
            ],
            "summary": summary,
            "metadata": {
                "total_messages": len(messages),
                "limit": limit,
                "has_more": len(messages) == limit
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving conversation: {str(e)}")

@router.post("/conversation/{conversation_id}/end")
async def end_conversation(
    conversation_id: str,
    satisfaction_rating: Optional[int] = None,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """End a conversation."""
    try:
        # End conversation in chatbot service
        support_chatbot.end_conversation(conversation_id, satisfaction_rating)
        
        # Update conversation record in database
        conversation = db.query(ChatConversation).filter(
            ChatConversation.session_id == conversation_id
        ).first()
        
        if conversation:
            conversation.status = "resolved"
            conversation.ended_at = time.time()
            if satisfaction_rating:
                conversation.satisfaction_rating = satisfaction_rating
            db.commit()
        
        return {
            "success": True,
            "conversation_id": conversation_id,
            "ended_at": time.time(),
            "satisfaction_rating": satisfaction_rating,
            "message": "Conversation ended successfully"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error ending conversation: {str(e)}")

@router.post("/escalate")
async def escalate_to_human(
    escalation_data: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Escalate conversation to human support."""
    try:
        conversation_id = escalation_data.get('conversation_id')
        reason = escalation_data.get('reason', 'User requested escalation')
        
        if not conversation_id:
            raise HTTPException(status_code=400, detail="conversation_id is required")
        
        # Update conversation status
        conversation = db.query(ChatConversation).filter(
            ChatConversation.session_id == conversation_id
        ).first()
        
        if conversation:
            conversation.status = "escalated"
            conversation.escalated_to_human = True
            db.commit()
        
        # Add system message about escalation
        system_message = ChatMessage(
            conversation_id=conversation_id,
            message_type='system',
            content=f"Conversation escalated to human support. Reason: {reason}",
            bot_response="Escalated to human support",
            created_at=time.time()
        )
        db.add(system_message)
        db.commit()
        
        return {
            "success": True,
            "conversation_id": conversation_id,
            "escalated_at": time.time(),
            "reason": reason,
            "message": "Conversation escalated to human support team"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error escalating conversation: {str(e)}")

@router.get("/conversations")
async def list_conversations(
    user_id: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = 20,
    offset: int = 0,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """List conversations."""
    try:
        query = db.query(ChatConversation)
        
        # Apply filters
        if user_id:
            query = query.filter(ChatConversation.user_id == user_id)
        elif current_user:
            query = query.filter(ChatConversation.user_id == current_user.id)
        
        if status:
            query = query.filter(ChatConversation.status == status)
        
        # Order by most recent
        query = query.order_by(ChatConversation.last_activity.desc())
        
        # Apply pagination
        conversations = query.offset(offset).limit(limit).all()
        
        return {
            "success": True,
            "conversations": [
                {
                    "conversation_id": conv.session_id,
                    "user_id": conv.user_id,
                    "status": conv.status,
                    "total_messages": conv.total_messages,
                    "satisfaction_rating": conv.satisfaction_rating,
                    "started_at": conv.started_at,
                    "last_activity": conv.last_activity,
                    "ended_at": conv.ended_at
                }
                for conv in conversations
            ],
            "pagination": {
                "total": len(conversations),
                "limit": limit,
                "offset": offset,
                "has_more": len(conversations) == limit
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error listing conversations: {str(e)}")

@router.get("/analytics")
async def get_chatbot_analytics(
    time_range: str = "7d",
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Get chatbot analytics and performance metrics."""
    try:
        # Get metrics from chatbot service
        service_metrics = support_chatbot.get_chatbot_metrics()
        
        # This would typically include database aggregations
        # For now, return service metrics
        analytics_data = {
            "time_range": time_range,
            "total_conversations": service_metrics.get('total_conversations', 0),
            "total_messages": service_metrics.get('total_messages', 0),
            "escalation_rate": service_metrics.get('escalation_rate', 0.0),
            "average_response_time_ms": service_metrics.get('average_response_time_ms', 0),
            "user_satisfaction": service_metrics.get('user_satisfaction', 0.0),
            "model_performance": {
                "intent_classification_accuracy": 0.85,  # Placeholder
                "response_generation_quality": 0.88,  # Placeholder
                "response_relevance": 0.82  # Placeholder
            },
            "conversation_metrics": {
                "average_conversation_length": 0,  # Would calculate from DB
                "resolution_rate": 0.0,  # Would calculate from DB
                "common_intents": {},  # Would aggregate from DB
                "common_entities": {}  # Would aggregate from DB
            }
        }
        
        return {
            "success": True,
            "analytics": analytics_data,
            "generated_at": time.time()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving chatbot analytics: {str(e)}")

@router.get("/health")
async def chatbot_health_check():
    """Health check for chatbot service."""
    try:
        metrics = support_chatbot.get_chatbot_metrics()
        
        return {
            "status": "healthy",
            "service": "ai_chatbot",
            "timestamp": time.time(),
            "metrics": metrics,
            "models_loaded": metrics.get('model_loaded', {}),
            "capabilities": {
                "intent_classification": True,
                "entity_extraction": True,
                "response_generation": True,
                "conversation_context": True,
                "escalation_handling": True
            },
            "performance": {
                "average_response_time_ms": 1500,  # Placeholder
                "availability": 0.995  # Placeholder
            }
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "service": "ai_chatbot",
                "error": str(e),
                "timestamp": time.time()
            }
        )

@router.post("/test")
async def test_chatbot_response(
    test_data: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user)
):
    """Test chatbot response for quality assurance."""
    try:
        test_message = test_data.get('message')
        expected_intent = test_data.get('expected_intent')
        
        if not test_message:
            raise HTTPException(status_code=400, detail="Test message is required")
        
        # Process test message
        chat_response = await support_chatbot.process_message(test_message)
        
        # Evaluate response quality
        evaluation = {
            "test_message": test_message,
            "response": chat_response.response_text,
            "detected_intent": chat_response.intent,
            "intent_confidence": chat_response.confidence,
            "expected_intent": expected_intent,
            "intent_match": expected_intent == chat_response.intent if expected_intent else None,
            "entities_detected": chat_response.entities,
            "response_quality": {
                "length_appropriate": 50 <= len(chat_response.response_text) <= 500,
                "relevant_response": chat_response.confidence > 0.3,
                "professional_tone": True,  # Would evaluate with NLP
                "helpful_suggestions": len(chat_response.suggestions) > 0
            },
            "performance": {
                "response_time_ms": 0,  # Would measure actual time
                "confidence_score": chat_response.confidence_score
            }
        }
        
        # Calculate overall score
        quality_score = 0
        if evaluation["response_quality"]["length_appropriate"]:
            quality_score += 25
        if evaluation["response_quality"]["relevant_response"]:
            quality_score += 25
        if evaluation["response_quality"]["professional_tone"]:
            quality_score += 25
        if evaluation["response_quality"]["helpful_suggestions"]:
            quality_score += 25
        
        evaluation["overall_quality_score"] = quality_score
        evaluation["passed"] = quality_score >= 75 and chat_response.confidence > 0.3
        
        return {
            "success": True,
            "evaluation": evaluation,
            "recommendations": generate_test_recommendations(evaluation)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error testing chatbot: {str(e)}")

async def store_conversation_message(
    conversation_id: str,
    user_id: Optional[str],
    message: str,
    response: str,
    intent: str,
    entities: Optional[Dict],
    confidence: float,
    escalation_needed: bool,
    db
):
    """Store conversation message in database."""
    try:
        # Store user message
        user_message = ChatMessage(
            conversation_id=conversation_id,
            message_type='user',
            content=message,
            intent=intent,
            entities=entities,
            confidence=confidence,
            created_at=time.time()
        )
        db.add(user_message)
        
        # Store bot response
        bot_message = ChatMessage(
            conversation_id=conversation_id,
            message_type='bot',
            content=response,
            bot_response=response,
            intent=intent,
            entities=entities,
            confidence=confidence,
            escalation_triggered=escalation_needed,
            created_at=time.time()
        )
        db.add(bot_message)
        
        # Update conversation
        conversation = db.query(ChatConversation).filter(
            ChatConversation.session_id == conversation_id
        ).first()
        
        if not conversation:
            # Create new conversation
            conversation = ChatConversation(
                session_id=conversation_id,
                user_id=user_id,
                channel='api',
                status='active',
                total_messages=2,
                started_at=time.time(),
                last_activity=time.time()
            )
            db.add(conversation)
        else:
            conversation.total_messages += 2
            conversation.last_activity = time.time()
        
        db.commit()
        
    except Exception as e:
        logger.error(f"Error storing conversation message: {e}")
        db.rollback()

def generate_test_recommendations(evaluation: Dict[str, Any]) -> List[str]:
    """Generate recommendations based on test evaluation."""
    recommendations = []
    
    try:
        if not evaluation["response_quality"]["length_appropriate"]:
            recommendations.append("Response length should be between 50-500 characters")
        
        if not evaluation["response_quality"]["relevant_response"]:
            recommendations.append("Response confidence too low - improve intent classification")
        
        if not evaluation["response_quality"]["helpful_suggestions"]:
            recommendations.append("Add more helpful suggestions to improve user experience")
        
        if evaluation["intent_match"] is False:
            recommendations.append("Intent classification accuracy needs improvement")
        
        if evaluation["overall_quality_score"] < 75:
            recommendations.append("Overall response quality below threshold - review training data")
        
    except Exception as e:
        logger.warning(f"Error generating test recommendations: {e}")
    
    return recommendations