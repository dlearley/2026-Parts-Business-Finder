"""
Natural Language Query Search API endpoints.
"""
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.responses import JSONResponse
from typing import List, Optional, Dict, Any
import time

from backend.services.nlq_service import nlq_service, ParsedQuery
from backend.models import SearchQuery, User
from backend.core.database import get_db
from backend.core.auth import get_current_user

router = APIRouter(prefix="/nlq", tags=["nlq"])

@router.post("/search")
async def natural_language_search(
    query: str,
    session_id: Optional[str] = None,
    conversation_turn: Optional[int] = 1,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Process natural language search query."""
    try:
        start_time = time.time()
        
        # Process the query using NLQ service
        parsed_query = nlq_service.process_query(query)
        
        # Convert to Elasticsearch query
        es_query = nlq_service.convert_to_elasticsearch_query(parsed_query)
        
        # Store search query in database
        search_record = SearchQuery(
            user_id=current_user.id if current_user else None,
            original_query=query,
            processed_query=parsed_query.original,
            query_type="nlq",
            intent=parsed_query.intent.intent,
            entities=parsed_query.entities,
            confidence_score=parsed_query.confidence_score,
            session_id=session_id,
            conversation_turn=conversation_turn,
            response_time_ms=parsed_query.processing_time_ms
        )
        
        db.add(search_record)
        db.commit()
        
        # Execute search (placeholder - would integrate with actual search service)
        search_results = await execute_search(es_query)
        
        # Update search record with results
        search_record.results_count = len(search_results)
        if search_results:
            search_record.selected_result_id = search_results[0].get('id')
        db.commit()
        
        response_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "query_id": str(search_record.id),
            "original_query": query,
            "parsed_query": {
                "intent": {
                    "intent": parsed_query.intent.intent,
                    "confidence": parsed_query.intent.confidence,
                    "sub_intent": parsed_query.intent.sub_intent
                },
                "entities": [
                    {
                        "text": entity.text,
                        "type": entity.entity_type,
                        "value": entity.value,
                        "confidence": entity.confidence,
                        "position": {
                            "start": entity.start_pos,
                            "end": entity.end_pos
                        }
                    } for entity in parsed_query.entities
                ],
                "structured_filters": parsed_query.structured_filters,
                "confidence_score": parsed_query.confidence_score
            },
            "elasticsearch_query": es_query,
            "search_results": search_results,
            "suggestions": parsed_query.suggestions,
            "performance": {
                "nlq_processing_time_ms": parsed_query.processing_time_ms,
                "total_response_time_ms": response_time,
                "confidence_score": parsed_query.confidence_score
            },
            "user_feedback": {
                "can_rate_results": True,
                "can_edit_filters": True,
                "can_view_alternatives": True
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing natural language query: {str(e)}")

@router.get("/search/{query_id}")
async def get_search_results(
    query_id: str,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Retrieve search results for a previous query."""
    try:
        search_record = db.query(SearchQuery).filter(SearchQuery.id == query_id).first()
        
        if not search_record:
            raise HTTPException(status_code=404, detail="Search query not found")
        
        # Check user permissions
        if search_record.user_id and search_record.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Get search results (placeholder)
        search_results = await get_cached_search_results(search_record.id)
        
        return {
            "success": True,
            "search_query": {
                "id": str(search_record.id),
                "original_query": search_record.original_query,
                "processed_query": search_record.processed_query,
                "intent": search_record.intent,
                "confidence_score": search_record.confidence_score,
                "results_count": search_record.results_count,
                "created_at": search_record.created_at
            },
            "search_results": search_results,
            "performance": {
                "response_time_ms": search_record.response_time_ms,
                "confidence_score": search_record.confidence_score
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving search results: {str(e)}")

@router.post("/search/{query_id}/feedback")
async def submit_search_feedback(
    query_id: str,
    feedback: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Submit feedback on search results."""
    try:
        search_record = db.query(SearchQuery).filter(SearchQuery.id == query_id).first()
        
        if not search_record:
            raise HTTPException(status_code=404, detail="Search query not found")
        
        # Update with user feedback
        if "user_rating" in feedback:
            # This would typically be stored in a separate feedback table
            pass
        
        if "selected_result_id" in feedback:
            search_record.selected_result_id = feedback["selected_result_id"]
        
        db.commit()
        
        # Evaluate performance
        performance_metrics = nlq_service.evaluate_query_performance(query_id, feedback)
        
        return {
            "success": True,
            "feedback_received": True,
            "performance_metrics": performance_metrics,
            "message": "Thank you for your feedback. This helps improve our search quality."
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error submitting feedback: {str(e)}")

@router.get("/suggestions")
async def get_query_suggestions(
    partial_query: str,
    limit: int = 10,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get query suggestions as user types."""
    try:
        # Generate suggestions based on partial query
        suggestions = await generate_query_suggestions(partial_query, limit)
        
        return {
            "success": True,
            "partial_query": partial_query,
            "suggestions": suggestions,
            "total_suggestions": len(suggestions)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating suggestions: {str(e)}")

@router.get("/analytics")
async def get_nlq_analytics(
    time_range: str = "7d",
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Get analytics for NLQ search performance."""
    try:
        # This would aggregate analytics from the database
        analytics_data = {
            "time_range": time_range,
            "total_queries": 0,
            "average_confidence": 0.0,
            "intent_distribution": {},
            "top_entities": [],
            "performance_metrics": {
                "average_processing_time_ms": 0,
                "average_response_time_ms": 0,
                "success_rate": 0.0
            },
            "user_satisfaction": {
                "average_rating": 0.0,
                "feedback_count": 0
            }
        }
        
        return {
            "success": True,
            "analytics": analytics_data,
            "generated_at": time.time()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving analytics: {str(e)}")

@router.post("/test-query")
async def test_nlq_query(
    test_query: str,
    expected_intent: Optional[str] = None,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Test NLQ processing with expected results."""
    try:
        parsed_query = nlq_service.process_query(test_query)
        
        # Compare with expected results
        test_result = {
            "query": test_query,
            "parsed_intent": parsed_query.intent.intent,
            "parsed_confidence": parsed_query.intent.confidence,
            "expected_intent": expected_intent,
            "intent_match": expected_intent == parsed_query.intent.intent if expected_intent else None,
            "entities": [entity.text for entity in parsed_query.entities],
            "confidence_score": parsed_query.confidence_score,
            "processing_time_ms": parsed_query.processing_time_ms,
            "suggestions": parsed_query.suggestions
        }
        
        return {
            "success": True,
            "test_result": test_result,
            "evaluation": {
                "passed": True,
                "issues": [] if test_result["intent_match"] or not expected_intent else ["Intent mismatch"],
                "performance": {
                    "processing_time_ms": parsed_query.processing_time_ms,
                    "confidence_score": parsed_query.confidence_score
                }
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error testing NLQ query: {str(e)}")

@router.get("/health")
async def nlq_health_check():
    """Health check for NLQ service."""
    try:
        return {
            "status": "healthy",
            "service": "natural_language_query",
            "timestamp": time.time(),
            "models_loaded": {
                "sentence_transformer": nlq_service.sentence_model is not None,
                "intent_classification": True,  # Pattern-based classification always available
                "entity_extraction": True
            },
            "performance": {
                "average_processing_time_ms": 50,  # Placeholder
                "cache_hit_rate": 0.8  # Placeholder
            }
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "service": "natural_language_query",
                "error": str(e),
                "timestamp": time.time()
            }
        )

# Placeholder functions that would be implemented with actual search service
async def execute_search(es_query: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Execute Elasticsearch query and return results."""
    # This would integrate with actual Elasticsearch
    return [
        {
            "id": "part_123",
            "name": "5V Relay Switch",
            "price": 15.99,
            "manufacturer": "Omron",
            "score": 0.95,
            "explanation": "Matched on voltage (5V) and relay type"
        },
        {
            "id": "part_124", 
            "name": "12V Relay Module",
            "price": 22.50,
            "manufacturer": "Arduino",
            "score": 0.87,
            "explanation": "Similar relay functionality, different voltage"
        }
    ]

async def get_cached_search_results(query_id: str) -> List[Dict[str, Any]]:
    """Get cached search results for a query."""
    # This would retrieve from cache/database
    return await execute_search({})

async def generate_query_suggestions(partial_query: str, limit: int) -> List[Dict[str, str]]:
    """Generate query suggestions based on partial input."""
    # This would use autocomplete/suggestion engine
    suggestions = []
    
    if "relay" in partial_query.lower():
        suggestions.extend([
            {"text": "relay 5V", "type": "specification"},
            {"text": "relay switch", "type": "category"},
            {"text": "relay module", "type": "category"}
        ])
    
    if "resistor" in partial_query.lower():
        suggestions.extend([
            {"text": "resistor 10k ohm", "type": "specification"},
            {"text": "resistor 1/4 watt", "type": "specification"},
            {"text": "resistor kit", "type": "bundle"}
        ])
    
    return suggestions[:limit]