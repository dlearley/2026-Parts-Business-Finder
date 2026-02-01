"""
Parts Similarity & Matching API endpoints.
"""
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import JSONResponse
from typing import List, Optional, Dict, Any
import time

from backend.services.parts_similarity_service import parts_similarity_engine, SimilarityType
from backend.models import User, PartSimilarity
from backend.core.database import get_db
from backend.core.auth import get_current_user

router = APIRouter(prefix="/similarity", tags=["parts_similarity"])

@router.get("/similar/{part_id}")
async def get_similar_parts(
    part_id: str,
    similarity_type: Optional[str] = None,
    limit: int = 10,
    min_confidence: float = 0.5,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get parts similar to a specified part."""
    try:
        start_time = time.time()
        
        # Convert string to enum if provided
        relationship_type = None
        if similarity_type:
            try:
                relationship_type = SimilarityType(similarity_type)
            except ValueError:
                raise HTTPException(status_code=400, detail=f"Invalid similarity type: {similarity_type}")
        
        # Get similar parts from the engine
        similar_parts = parts_similarity_engine.get_part_neighbors(
            part_id=part_id,
            relationship_type=relationship_type,
            max_neighbors=limit
        )
        
        # Filter by confidence
        filtered_parts = [
            part for part in similar_parts 
            if part['confidence'] >= min_confidence
        ]
        
        processing_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "target_part_id": part_id,
            "similar_parts": filtered_parts,
            "filters": {
                "similarity_type": similarity_type,
                "limit": limit,
                "min_confidence": min_confidence
            },
            "performance": {
                "processing_time_ms": processing_time,
                "total_found": len(similar_parts),
                "after_filtering": len(filtered_parts)
            },
            "metadata": {
                "algorithm": "multi_factor_similarity",
                "confidence_threshold": min_confidence
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error finding similar parts: {str(e)}")

@router.post("/compare")
async def compare_parts(
    part_data: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user)
):
    """Compare two parts and analyze their similarity."""
    try:
        part_a_data = part_data.get('part_a')
        part_b_data = part_data.get('part_b')
        
        if not part_a_data or not part_b_data:
            raise HTTPException(status_code=400, detail="Both part_a and part_b data are required")
        
        start_time = time.time()
        
        # Calculate similarity between the parts
        similarity = parts_similarity_engine.calculate_part_similarity(part_a_data, part_b_data)
        
        processing_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "comparison": {
                "part_a_id": similarity.part_a_id,
                "part_b_id": similarity.part_b_id,
                "similarity_type": similarity.similarity_type.value,
                "similarity_score": similarity.similarity_score,
                "confidence_score": similarity.confidence_score,
                "explanation": similarity.explanation,
                "matching_attributes": similarity.matching_attributes,
                "created_at": similarity.created_at
            },
            "performance": {
                "processing_time_ms": processing_time
            },
            "metadata": {
                "algorithm": "comprehensive_similarity_analysis"
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error comparing parts: {str(e)}")

@router.post("/compatibility")
async def check_compatibility(
    compatibility_data: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user)
):
    """Check compatibility between two parts."""
    try:
        part_a_id = compatibility_data.get('part_a_id')
        part_b_id = compatibility_data.get('part_b_id')
        parts_database = compatibility_data.get('parts_database', [])
        
        if not part_a_id or not part_b_id:
            raise HTTPException(status_code=400, detail="part_a_id and part_b_id are required")
        
        start_time = time.time()
        
        # Check compatibility
        compatibility_result = parts_similarity_engine.check_compatibility(
            part_a_id=part_a_id,
            part_b_id=part_b_id,
            parts_database=parts_database
        )
        
        processing_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "compatibility_result": {
                "compatible": compatibility_result.compatible,
                "confidence": compatibility_result.confidence,
                "compatibility_factors": compatibility_result.compatibility_factors,
                "incompatibilities": compatibility_result.incompatibilities,
                "explanations": compatibility_result.explanations
            },
            "analysis": {
                "part_a_id": part_a_id,
                "part_b_id": part_b_id,
                "analysis_types": ["electrical", "physical", "functional"]
            },
            "performance": {
                "processing_time_ms": processing_time
            },
            "metadata": {
                "algorithm": "multi_domain_compatibility_check"
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error checking compatibility: {str(e)}")

@router.get("/compatibility-network/{part_id}")
async def get_compatibility_network(
    part_id: str,
    max_depth: int = 2,
    limit: int = 20,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get compatibility network for a part."""
    try:
        start_time = time.time()
        
        # Get compatibility network
        network_parts = parts_similarity_engine.get_compatibility_network(
            part_id=part_id,
            max_depth=max_depth
        )
        
        # Apply limit
        limited_parts = network_parts[:limit]
        
        processing_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "target_part_id": part_id,
            "compatibility_network": limited_parts,
            "network_stats": {
                "total_compatible_parts": len(network_parts),
                "max_depth": max_depth,
                "limited_to": limit
            },
            "performance": {
                "processing_time_ms": processing_time
            },
            "metadata": {
                "algorithm": "breadth_first_network_traversal",
                "search_depth": max_depth
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting compatibility network: {str(e)}")

@router.get("/relationship-types")
async def get_relationship_types():
    """Get available relationship types for parts similarity."""
    try:
        return {
            "success": True,
            "relationship_types": [
                {
                    "type": rel_type.value,
                    "description": get_relationship_description(rel_type),
                    "typical_use_case": get_relationship_use_case(rel_type)
                }
                for rel_type in SimilarityType
            ]
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting relationship types: {str(e)}")

@router.post("/build-graph")
async def build_relationship_graph(
    graph_data: Dict[str, Any],
    similarity_threshold: float = 0.6,
    current_user: Optional[User] = Depends(get_current_user)
):
    """Build parts relationship graph."""
    try:
        parts_database = graph_data.get('parts_database', [])
        
        if not parts_database:
            raise HTTPException(status_code=400, detail="parts_database is required")
        
        start_time = time.time()
        
        # Build relationship graph
        graph = parts_similarity_engine.build_relationship_graph(
            parts_database=parts_database,
            similarity_threshold=similarity_threshold
        )
        
        processing_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "graph_built": True,
            "graph_stats": {
                "total_nodes": graph.number_of_nodes(),
                "total_edges": graph.number_of_edges(),
                "density": nx.density(graph),
                "connected_components": nx.number_connected_components(graph)
            },
            "parameters": {
                "similarity_threshold": similarity_threshold,
                "total_parts": len(parts_database)
            },
            "performance": {
                "processing_time_ms": processing_time
            },
            "metadata": {
                "algorithm": "comprehensive_similarity_graph_construction"
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error building relationship graph: {str(e)}")

@router.post("/relationship")
async def create_relationship(
    relationship_data: Dict[str, Any],
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Create a new part relationship."""
    try:
        part_a_id = relationship_data.get('part_a_id')
        part_b_id = relationship_data.get('part_b_id')
        similarity_type = relationship_data.get('similarity_type')
        similarity_score = relationship_data.get('similarity_score', 0.0)
        confidence_score = relationship_data.get('confidence_score', 0.0)
        explanation = relationship_data.get('explanation', '')
        
        if not all([part_a_id, part_b_id, similarity_type]):
            raise HTTPException(status_code=400, detail="part_a_id, part_b_id, and similarity_type are required")
        
        # Convert string to enum
        try:
            rel_type = SimilarityType(similarity_type)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid similarity type: {similarity_type}")
        
        # Create relationship record
        relationship = PartSimilarity(
            part_a_id=part_a_id,
            part_b_id=part_b_id,
            similarity_type=rel_type.value,
            similarity_score=similarity_score,
            confidence_score=confidence_score,
            explanation=explanation,
            is_verified=relationship_data.get('is_verified', False),
            created_by=current_user.id if current_user else 'system'
        )
        
        db.add(relationship)
        db.commit()
        
        return {
            "success": True,
            "relationship": {
                "id": str(relationship.id),
                "part_a_id": relationship.part_a_id,
                "part_b_id": relationship.part_b_id,
                "similarity_type": relationship.similarity_type,
                "similarity_score": relationship.similarity_score,
                "confidence_score": relationship.confidence_score,
                "explanation": relationship.explanation,
                "created_at": relationship.created_at,
                "is_verified": relationship.is_verified
            },
            "message": "Relationship created successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error creating relationship: {str(e)}")

@router.get("/relationships/{part_id}")
async def get_part_relationships(
    part_id: str,
    relationship_type: Optional[str] = None,
    limit: int = 20,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Get relationships for a specific part."""
    try:
        query = db.query(PartSimilarity).filter(
            (PartSimilarity.part_a_id == part_id) | (PartSimilarity.part_b_id == part_id)
        )
        
        if relationship_type:
            query = query.filter(PartSimilarity.similarity_type == relationship_type)
        
        relationships = query.order_by(PartSimilarity.similarity_score.desc()).limit(limit).all()
        
        return {
            "success": True,
            "part_id": part_id,
            "relationships": [
                {
                    "id": str(rel.id),
                    "related_part_id": rel.part_b_id if rel.part_a_id == part_id else rel.part_a_id,
                    "similarity_type": rel.similarity_type,
                    "similarity_score": rel.similarity_score,
                    "confidence_score": rel.confidence_score,
                    "explanation": rel.explanation,
                    "is_verified": rel.is_verified,
                    "created_at": rel.created_at,
                    "created_by": rel.created_by
                }
                for rel in relationships
            ],
            "filters": {
                "relationship_type": relationship_type,
                "limit": limit
            },
            "metadata": {
                "total_relationships": len(relationships)
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting part relationships: {str(e)}")

@router.get("/analytics")
async def get_similarity_analytics(
    time_range: str = "30d",
    current_user: Optional[User] = Depends(get_current_user)
):
    """Get similarity engine analytics."""
    try:
        # Get metrics from similarity engine
        metrics = parts_similarity_engine.get_similarity_metrics()
        
        return {
            "success": True,
            "analytics": metrics,
            "time_range": time_range,
            "generated_at": time.time(),
            "metadata": {
                "data_source": "similarity_engine",
                "metrics_included": [
                    "total_parts", "total_relationships", "graph_density",
                    "connected_components", "similarity_types", "average_similarity_score"
                ]
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting similarity analytics: {str(e)}")

@router.get("/health")
async def similarity_engine_health_check():
    """Health check for similarity engine."""
    try:
        metrics = parts_similarity_engine.get_similarity_metrics()
        
        return {
            "status": "healthy",
            "service": "parts_similarity",
            "timestamp": time.time(),
            "metrics": metrics,
            "models_loaded": {
                "sentence_transformer": parts_similarity_engine.sentence_model is not None,
                "tfidf_vectorizer": parts_similarity_engine.tfidf_vectorizer is not None
            },
            "capabilities": {
                "multi_factor_similarity": True,
                "compatibility_checking": True,
                "relationship_graph": True,
                "semantic_similarity": True
            },
            "performance": {
                "average_similarity_time_ms": 150,  # Placeholder
                "graph_build_time_s": 30  # Placeholder
            }
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "service": "parts_similarity",
                "error": str(e),
                "timestamp": time.time()
            }
        )

def get_relationship_description(rel_type: SimilarityType) -> str:
    """Get description for relationship type."""
    descriptions = {
        SimilarityType.ALTERNATIVE: "Alternative parts that can replace each other",
        SimilarityType.UPGRADE: "Higher specification or better performance version",
        SimilarityType.DOWNGRADE: "Lower cost or simpler alternative",
        SimilarityType.COMPLEMENTARY: "Parts that work well together",
        SimilarityType.COMPATIBLE: "Parts that can work together",
        SimilarityType.SIMILAR: "Parts with similar characteristics",
        SimilarityType.REPLACES: "This part replaces the other part",
        SimilarityType.REPLACED_BY: "This part is replaced by the other part",
        SimilarityType.SAME_FUNCTION: "Parts that perform the same function",
        SimilarityType.DIFFERENT_FUNCTION: "Parts with different primary functions"
    }
    return descriptions.get(rel_type, "Unknown relationship type")

def get_relationship_use_case(rel_type: SimilarityType) -> str:
    """Get typical use case for relationship type."""
    use_cases = {
        SimilarityType.ALTERNATIVE: "When looking for substitutes or backup options",
        SimilarityType.UPGRADE: "When seeking better performance or features",
        SimilarityType.DOWNGRADE: "When cost is the primary concern",
        SimilarityType.COMPLEMENTARY: "For complete solutions or system building",
        SimilarityType.COMPATIBLE: "For integration and system design",
        SimilarityType.SIMILAR: "When exploring similar options",
        SimilarityType.REPLACES: "For product lifecycle management",
        SimilarityType.REPLACED_BY: "For obsolete product tracking",
        SimilarityType.SAME_FUNCTION: "For function-based searching",
        SimilarityType.DIFFERENT_FUNCTION: "For cross-category discovery"
    }
    return use_cases.get(rel_type, "General similarity matching")