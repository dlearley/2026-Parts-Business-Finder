"""
Image Search API endpoints for parts recognition and image-based search.
"""
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.responses import JSONResponse
from typing import List, Optional, Dict, Any
import time
import base64
import io

from backend.services.image_search_service import image_search_service
from backend.models import User, ImageSearch
from backend.core.database import get_db
from backend.core.auth import get_current_user

router = APIRouter(prefix="/image", tags=["image_search"])

@router.post("/search")
async def search_by_image(
    file: UploadFile = File(...),
    user_id: Optional[str] = None,
    max_results: int = 5,
    confidence_threshold: float = 0.5,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Search for parts using an uploaded image."""
    try:
        start_time = time.time()
        
        # Validate file type
        if not file.content_type or not file.content_type.startswith('image/'):
            raise HTTPException(status_code=400, detail="File must be an image")
        
        # Read file content
        content = await file.read()
        
        # Validate image
        validation_result = image_search_service.validate_image(content)
        
        if not validation_result['valid']:
            raise HTTPException(
                status_code=400, 
                detail=f"Invalid image: {'; '.join(validation_result['errors'])}"
            )
        
        # Process image search
        search_result = image_search_service.process_image_search(content, [])
        
        if not search_result['success']:
            raise HTTPException(
                status_code=500, 
                detail=f"Image processing failed: {search_result.get('error', 'Unknown error')}"
            )
        
        # Store image search record
        image_search_record = ImageSearch(
            user_id=current_user.id if current_user else user_id,
            original_filename=file.filename,
            file_size=len(content),
            image_format=validation_result.get('image_format', 'unknown'),
            identified_part_id=search_result.get('identified_part_id'),
            confidence_score=search_result.get('confidence_score'),
            alternative_matches=search_result.get('similar_parts'),
            extracted_text=search_result.get('ocr_result', {}).get('extracted_text'),
            detected_part_numbers=search_result.get('ocr_result', {}).get('part_numbers'),
            processing_time_ms=search_result.get('processing_time_ms')
        )
        
        db.add(image_search_record)
        db.commit()
        
        response_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "search_id": str(image_search_record.id),
            "image_metadata": search_result.get('image_metadata'),
            "processing_time_ms": search_result.get('processing_time_ms'),
            "total_response_time_ms": response_time,
            "confidence_score": search_result.get('confidence_score'),
            "similar_parts": search_result.get('similar_parts', []),
            "ocr_result": search_result.get('ocr_result', {}),
            "extracted_features": search_result.get('extracted_features', {}),
            "recommendations": search_result.get('recommendations', []),
            "validation_warnings": validation_result.get('warnings', []),
            "suggestions": generate_image_search_suggestions(search_result)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing image search: {str(e)}")

@router.post("/search/base64")
async def search_by_base64_image(
    image_data: Dict[str, Any],
    max_results: int = 5,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Search for parts using base64 encoded image data."""
    try:
        start_time = time.time()
        
        # Extract base64 data
        if 'image_base64' not in image_data:
            raise HTTPException(status_code=400, detail="Missing image_base64 field")
        
        # Decode base64
        try:
            image_bytes = base64.b64decode(image_data['image_base64'])
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid base64 image data")
        
        # Validate image
        validation_result = image_search_service.validate_image(image_bytes)
        
        if not validation_result['valid']:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid image: {'; '.join(validation_result['errors'])}"
            )
        
        # Process image search
        search_result = image_search_service.process_image_search(image_bytes, [])
        
        if not search_result['success']:
            raise HTTPException(
                status_code=500,
                detail=f"Image processing failed: {search_result.get('error', 'Unknown error')}"
            )
        
        # Store image search record
        image_search_record = ImageSearch(
            user_id=current_user.id if current_user else None,
            original_filename=image_data.get('filename', 'base64_image'),
            file_size=len(image_bytes),
            image_format=validation_result.get('image_format', 'unknown'),
            identified_part_id=search_result.get('identified_part_id'),
            confidence_score=search_result.get('confidence_score'),
            alternative_matches=search_result.get('similar_parts'),
            extracted_text=search_result.get('ocr_result', {}).get('extracted_text'),
            detected_part_numbers=search_result.get('ocr_result', {}).get('part_numbers'),
            processing_time_ms=search_result.get('processing_time_ms')
        )
        
        db.add(image_search_record)
        db.commit()
        
        response_time = int((time.time() - start_time) * 1000)
        
        return {
            "success": True,
            "search_id": str(image_search_record.id),
            "processing_time_ms": search_result.get('processing_time_ms'),
            "total_response_time_ms": response_time,
            "confidence_score": search_result.get('confidence_score'),
            "similar_parts": search_result.get('similar_parts', []),
            "ocr_result": search_result.get('ocr_result', {}),
            "extracted_features": search_result.get('extracted_features', {}),
            "recommendations": search_result.get('recommendations', [])
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing base64 image search: {str(e)}")

@router.post("/extract-text")
async def extract_text_from_image(
    file: UploadFile = File(...),
    current_user: Optional[User] = Depends(get_current_user)
):
    """Extract text from an image using OCR."""
    try:
        # Validate file type
        if not file.content_type or not file.content_type.startswith('image/'):
            raise HTTPException(status_code=400, detail="File must be an image")
        
        # Read file content
        content = await file.read()
        
        # Validate image
        validation_result = image_search_service.validate_image(content)
        
        if not validation_result['valid']:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid image: {'; '.join(validation_result['errors'])}"
            )
        
        # Preprocess image
        preprocessing_result = image_search_service.preprocess_image(content)
        
        # Extract text using OCR
        ocr_result = image_search_service.extract_text_from_image(
            preprocessing_result['processed_image']
        )
        
        return {
            "success": True,
            "extracted_text": ocr_result.get('extracted_text'),
            "part_numbers": ocr_result.get('part_numbers', []),
            "specifications": ocr_result.get('specifications', {}),
            "confidence": ocr_result.get('confidence', 0.0),
            "image_metadata": preprocessing_result.get('metadata'),
            "warnings": validation_result.get('warnings', [])
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error extracting text from image: {str(e)}")

@router.get("/search/{search_id}")
async def get_image_search_results(
    search_id: str,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Retrieve image search results."""
    try:
        search_record = db.query(ImageSearch).filter(ImageSearch.id == search_id).first()
        
        if not search_record:
            raise HTTPException(status_code=404, detail="Image search not found")
        
        # Check user permissions
        if search_record.user_id and search_record.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        return {
            "success": True,
            "search_record": {
                "id": str(search_record.id),
                "filename": search_record.original_filename,
                "file_size": search_record.file_size,
                "format": search_record.image_format,
                "confidence_score": search_record.confidence_score,
                "processing_time_ms": search_record.processing_time_ms,
                "created_at": search_record.created_at,
                "auto_delete_at": search_record.auto_delete_at
            },
            "results": {
                "identified_part_id": search_record.identified_part_id,
                "similar_parts": search_record.alternative_matches or [],
                "extracted_text": search_record.extracted_text,
                "detected_part_numbers": search_record.detected_part_numbers or []
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving image search results: {str(e)}")

@router.delete("/search/{search_id}")
async def delete_image_search(
    search_id: str,
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Delete image search record and associated image data."""
    try:
        search_record = db.query(ImageSearch).filter(ImageSearch.id == search_id).first()
        
        if not search_record:
            raise HTTPException(status_code=404, detail="Image search not found")
        
        # Check user permissions
        if search_record.user_id and search_record.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Delete the record (image data would be deleted separately if stored)
        db.delete(search_record)
        db.commit()
        
        return {
            "success": True,
            "message": "Image search record deleted successfully",
            "deleted_search_id": search_id
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error deleting image search: {str(e)}")

@router.post("/validate")
async def validate_uploaded_image(
    file: UploadFile = File(...),
    current_user: Optional[User] = Depends(get_current_user)
):
    """Validate an uploaded image without processing it."""
    try:
        # Read file content
        content = await file.read()
        
        # Validate image
        validation_result = image_search_service.validate_image(content)
        
        return {
            "success": True,
            "validation_result": validation_result,
            "file_info": {
                "filename": file.filename,
                "content_type": file.content_type,
                "size": len(content)
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error validating image: {str(e)}")

@router.get("/analytics")
async def get_image_search_analytics(
    time_range: str = "7d",
    current_user: Optional[User] = Depends(get_current_user),
    db = Depends(get_db)
):
    """Get analytics for image search performance."""
    try:
        # This would aggregate analytics from the database
        # For now, return placeholder data
        analytics_data = {
            "time_range": time_range,
            "total_searches": 0,
            "successful_identifications": 0,
            "average_confidence": 0.0,
            "average_processing_time_ms": 0,
            "image_formats": {},
            "success_rate": 0.0,
            "top_detected_part_types": [],
            "ocr_accuracy": 0.0
        }
        
        return {
            "success": True,
            "analytics": analytics_data,
            "generated_at": time.time()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving image search analytics: {str(e)}")

@router.get("/health")
async def image_search_health_check():
    """Health check for image search service."""
    try:
        return {
            "status": "healthy",
            "service": "image_search",
            "timestamp": time.time(),
            "models_loaded": {
                "vision_transformer": image_search_service.vision_model is not None,
                "opencv": image_search_service.face_cascade is not None
            },
            "capabilities": {
                "feature_extraction": True,
                "ocr": True,
                "similarity_search": True,
                "image_preprocessing": True
            },
            "performance": {
                "average_processing_time_ms": 2000,  # Placeholder
                "success_rate": 0.9  # Placeholder
            }
        }
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "service": "image_search",
                "error": str(e),
                "timestamp": time.time()
            }
        )

def generate_image_search_suggestions(search_result: Dict[str, Any]) -> List[str]:
    """Generate suggestions based on image search results."""
    suggestions = []
    
    try:
        confidence_score = search_result.get('confidence_score', 0)
        
        if confidence_score < 0.5:
            suggestions.append("Image quality may be affecting recognition accuracy")
            suggestions.append("Try taking a clearer photo with better lighting")
        
        if confidence_score > 0.8:
            suggestions.append("High confidence match - results should be accurate")
        
        similar_parts = search_result.get('similar_parts', [])
        if len(similar_parts) > 3:
            suggestions.append(f"Found {len(similar_parts)} similar parts - consider reviewing alternatives")
        elif len(similar_parts) == 0:
            suggestions.append("No similar parts found - try different angles or clearer images")
        
        ocr_result = search_result.get('ocr_result', {})
        if ocr_result.get('part_numbers'):
            suggestions.append("Consider searching by the detected part numbers for precise results")
        
        extracted_text = ocr_result.get('extracted_text', '')
        if extracted_text:
            suggestions.append("Text detected in image may contain useful part information")
        
    except Exception as e:
        logger.warning(f"Error generating image search suggestions: {e}")
    
    return suggestions