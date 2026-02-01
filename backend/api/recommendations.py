"""
Recommendation Engine API endpoints for personalized recommendations.
"""
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import JSONResponse
from typing import List, Optional, Dict, Any
import time

from backend.services.recommendation_engine import recommendation_engine, RecommendationContext
from backend.models import User, Recommendation
from backend.core.database import get_db
from backend.core.auth import get_current_user

router = APIRouter(prefix="/recommendations", tags=["recommendations"])

@router.get("/")
async def get_recommendations(
    user_id: Optional[str] = None,
    current_part_id: Optional[str] = None,
    session_id: Optional[str] = None,
    num_recommendations: int = 10,
    recommendation_type: Optional[str] = None,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Get personalized recommendations."""
    try:
        start_time = time.time()
        
        # Determine user context
        user_context_id = user_id or (current_user.id if current_user else None)
        
        # Create recommendation context
        context = RecommendationContext(
            user_id=user_context_id,
            current_part_id=current_part_id,
            session_id=session_id,
            time_context=time.time(),
            user_industry=current_user.industry if current_user else None
        )
        
        # Get recommendations from engine
        recommendation_result = recommendation_engine.get_recommendations(context, num_recommendations)
        
        # Store recommendations in database
        for rec in recommendation_result.recommendations:
            recommendation_record = Recommendation(
                user_id=user_context_id,
                part_id=rec['part_id'],
                recommendation_type=recommendation_result.recommendation_type,
                score=rec['score'],
                confidence=rec['confidence'],
                context={
                    'session_id': session_id,
                    'current_part_id': current_part_id,
                    'recommendation_type': recommendation_result.recommendation_type
                },
                explanation=rec.get('explanation', '')
            )
            db.add(recommendation_record)
        
        db.commit()
        
        generation_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "recommendations": [
                {
                    "part_id": rec['part_id'],
                    "score": rec['score'],
                    "confidence": rec['confidence'],
                    "recommendation_type": rec.get('recommendation_type', ''),
                    "explanation": rec.get('explanation', ''),
                    "item_profile": rec.get('item_profile', {}),
                    "reasons": rec.get('reasons', [])
                }
                for rec in recommendation_result.recommendations
            ],
            "context": {
                "user_id": user_context_id,
                "current_part_id": current_part_id,
                "session_id": session_id,
                "generation_time_ms": recommendation_result.generation_time_ms
            },
            "performance": {
                "generation_time_ms": generation_time,
                "confidence": recommendation_result.confidence,
                "recommendation_count": len(recommendation_result.recommendations)
            },
            "metadata": {
                "recommendation_type": recommendation_result.recommendation_type,
                "algorithm": "collaborative_filtering",
                "generated_at": time.time()
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting recommendations: {str(e)}")

@router.post("/feedback")
async def submit_recommendation_feedback(
    feedback_data: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user)
):
    """Submit feedback on recommendations to improve the model."""
    try:
        user_id = feedback_data.get('user_id') or (current_user.id if current_user else None)
        part_id = feedback_data.get('part_id')
        rating = feedback_data.get('rating')
        clicked = feedback_data.get('clicked', False)
        converted = feedback_data.get('converted', False)
        
        if not user_id or not part_id:
            raise HTTPException(status_code=400, detail="user_id and part_id are required")
        
        # Update model with feedback
        recommendation_engine.update_model_with_feedback(user_id, part_id, feedback_data)
        
        # Update recommendation records in database
        recommendations = db.query(Recommendation).filter(
            Recommendation.user_id == user_id,
            Recommendation.part_id == part_id
        ).all()
        
        for rec in recommendations:
            if clicked:
                rec.clicked = True
                rec.clicked_at = time.time()
            if converted:
                rec.converted = True
                rec.converted_at = time.time()
            if rating:
                # Store rating in context
                if not rec.context:
                    rec.context = {}
                rec.context['user_rating'] = rating
        
        db.commit()
        
        return {
            "success": True,
            "message": "Feedback received and model updated",
            "feedback_processed": {
                "user_id": user_id,
                "part_id": part_id,
                "rating": rating,
                "clicked": clicked,
                "converted": converted
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error submitting feedback: {str(e)}")

@router.get("/similar/{part_id}")
async def get_similar_items(
    part_id: str,
    similarity_type: Optional[str] = None,
    limit: int = 10,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get items similar to a specific part."""
    try:
        # Get similar items from the recommendation engine
        similar_items = recommendation_engine._get_similar_items(part_id, limit)
        
        return {
            "success": True,
            "target_part_id": part_id,
            "similar_items": [
                {
                    "part_id": item['part_id'],
                    "similarity_score": item['score'],
                    "confidence": item['confidence'],
                    "recommendation_type": item.get('recommendation_type', 'item_similarity'),
                    "explanation": item.get('explanation', ''),
                    "item_profile": item.get('item_profile', {})
                }
                for item in similar_items
            ],
            "metadata": {
                "algorithm": "item_similarity",
                "limit": limit,
                "similarity_type": similarity_type
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting similar items: {str(e)}")

@router.get("/trending")
async def get_trending_recommendations(
    category: Optional[str] = None,
    limit: int = 10,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get trending and popular recommendations."""
    try:
        trending_items = recommendation_engine._get_trending_recommendations(limit)
        
        # Filter by category if specified
        if category:
            trending_items = [
                item for item in trending_items 
                if item.get('item_profile', {}).get('category') == category
            ]
        
        return {
            "success": True,
            "trending_recommendations": [
                {
                    "part_id": item['part_id'],
                    "score": item['score'],
                    "confidence": item['confidence'],
                    "recommendation_type": item.get('recommendation_type', 'trending'),
                    "explanation": item.get('explanation', ''),
                    "item_profile": item.get('item_profile', {})
                }
                for item in trending_items
            ],
            "context": {
                "category": category,
                "limit": limit,
                "type": "trending"
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting trending recommendations: {str(e)}")

@router.get("/user/{user_id}/history")
async def get_user_recommendation_history(
    user_id: str,
    limit: int = 20,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get recommendation history for a user."""
    try:
        # Check permissions
        if current_user.id != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Get recommendation history from database
        recommendations = db.query(Recommendation).filter(
            Recommendation.user_id == user_id
        ).order_by(Recommendation.created_at.desc()).limit(limit).all()
        
        return {
            "success": True,
            "user_id": user_id,
            "recommendation_history": [
                {
                    "part_id": rec.part_id,
                    "recommendation_type": rec.recommendation_type,
                    "score": rec.score,
                    "confidence": rec.confidence,
                    "clicked": rec.clicked,
                    "converted": rec.converted,
                    "created_at": rec.created_at,
                    "explanation": rec.explanation
                }
                for rec in recommendations
            ],
            "metadata": {
                "total_recommendations": len(recommendations),
                "clicked_count": sum(1 for rec in recommendations if rec.clicked),
                "converted_count": sum(1 for rec in recommendations if rec.converted)
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting recommendation history: {str(e)}")

@router.post("/train")
async def train_recommendation_model(
    training_data: Dict[str, Any] = None,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Trigger model training with new data."""
    try:
        # This would typically require admin privileges
        # For now, allow any authenticated user
        
        training_stats = recommendation_engine.train_model()
        
        return {
            "success": True,
            "message": "Model training completed",
            "training_stats": training_stats,
            "trained_at": time.time()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error training model: {str(e)}")

@router.get("/metrics")
async def get_recommendation_metrics(
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get recommendation engine performance metrics."""
    try:
        metrics = recommendation_engine.get_recommendation_metrics()
        
        return {
            "success": True,
            "metrics": metrics,
            "generated_at": time.time()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting recommendation metrics: {str(e)}")

@router.post("/batch")
async def get_batch_recommendations(
    request_data: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get recommendations for multiple users/parts in a batch."""
    try:
        contexts = request_data.get('contexts', [])
        batch_size = request_data.get('batch_size', 10)
        
        if len(contexts) > batch_size:
            raise HTTPException(status_code=400, detail=f"Batch size cannot exceed {batch_size}")
        
        batch_results = []
        
        for context_data in contexts:
            context = RecommendationContext(
                user_id=context_data.get('user_id'),
                current_part_id=context_data.get('current_part_id'),
                session_id=context_data.get('session_id'),
                user_industry=context_data.get('user_industry')
            )
            
            result = recommendation_engine.get_recommendations(
                context, 
                context_data.get('num_recommendations', 10)
            )
            
            batch_results.append({
                "context": context_data,
                "recommendations": result.recommendations,
                "generation_time_ms": result.generation_time_ms,
                "confidence": result.confidence
            })
        
        return {
            "success": True,
            "batch_results": batch_results,
            "total_contexts": len(contexts),
            "total_recommendations": sum(len(result['recommendations']) for result in batch_results)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error in batch recommendations: {str(e)}")

@router.get("/health")
async def recommendation_engine_health_check():
    """Health check for recommendation engine."""
    try:
        metrics = recommendation_engine.get_recommendation_metrics()
        
        return {
            "status": "healthy",
            "service": "recommendation_engine",
            "timestamp": time.time(),
            "model_trained": recommendation_engine.is_trained,
            "device": str(recommendation_engine.device),
            "metrics": metrics,
            "capabilities": {
                "collaborative_filtering": True,
                "context_aware": True,
                "batch_processing": True,
                "real_time_training": True
            }
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "service": "recommendation_engine", 
                "error": str(e),
                "timestamp": time.time()
            }
        )