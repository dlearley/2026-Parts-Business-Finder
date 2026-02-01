"""
Image Search Service for parts recognition and image-based search.
"""
from typing import Dict, List, Optional, Any, Tuple
import io
import base64
import time
from datetime import datetime, timedelta
import tempfile
import os

import numpy as np
import cv2
from PIL import Image, ImageEnhance, ImageFilter
import torch
import torchvision.transforms as transforms
from transformers import AutoImageProcessor, AutoModel
import pytesseract
from loguru import logger

class ImageSearchService:
    """Service for parts recognition using computer vision and image search."""
    
    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        logger.info(f"Using device: {self.device}")
        
        # Initialize models
        self._load_models()
        
        # Image processing settings
        self.max_image_size = (1024, 1024)
        self.supported_formats = ['JPEG', 'PNG', 'BMP', 'TIFF']
        self.confidence_threshold = 0.7
        
        # Cache for similar images
        self.image_cache = {}
        self.cache_ttl = 3600  # 1 hour

    def _load_models(self):
        """Load pre-trained models for image recognition."""
        try:
            # Load a vision transformer model for feature extraction
            self.processor = AutoImageProcessor.from_pretrained("google/vit-base-patch16-224")
            self.vision_model = AutoModel.from_pretrained("google/vit-base-patch16-224")
            self.vision_model.to(self.device)
            self.vision_model.eval()
            logger.info("Loaded vision transformer model")
            
        except Exception as e:
            logger.warning(f"Could not load vision model: {e}")
            self.processor = None
            self.vision_model = None
        
        try:
            # Initialize face detection for part identification
            self.face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
            logger.info("Loaded OpenCV cascades")
            
        except Exception as e:
            logger.warning(f"Could not load OpenCV cascades: {e}")
            self.face_cascade = None

    def preprocess_image(self, image_data: bytes) -> Dict[str, Any]:
        """Preprocess uploaded image for analysis."""
        try:
            # Load image
            image = Image.open(io.BytesIO(image_data))
            
            # Convert to RGB if necessary
            if image.mode != 'RGB':
                image = image.convert('RGB')
            
            # Get image info
            original_size = image.size
            file_size = len(image_data)
            
            # Resize if too large
            if max(image.size) > max(self.max_image_size):
                image.thumbnail(self.max_image_size, Image.Resampling.LANCZOS)
            
            # Enhance image quality
            enhanced_image = self._enhance_image(image)
            
            # Apply image processing pipeline
            processed_image = self._apply_filters(enhanced_image)
            
            return {
                'original_image': image,
                'processed_image': processed_image,
                'metadata': {
                    'original_size': original_size,
                    'processed_size': processed_image.size,
                    'file_size': file_size,
                    'format': image.format,
                    'mode': image.mode
                }
            }
            
        except Exception as e:
            logger.error(f"Error preprocessing image: {e}")
            raise

    def _enhance_image(self, image: Image.Image) -> Image.Image:
        """Enhance image quality for better recognition."""
        try:
            # Increase contrast slightly
            enhancer = ImageEnhance.Contrast(image)
            image = enhancer.enhance(1.1)
            
            # Adjust brightness if needed
            enhancer = ImageEnhance.Brightness(image)
            image = enhancer.enhance(1.05)
            
            # Sharpen image
            enhancer = ImageEnhance.Sharpness(image)
            image = enhancer.enhance(1.1)
            
            return image
            
        except Exception as e:
            logger.warning(f"Could not enhance image: {e}")
            return image

    def _apply_filters(self, image: Image.Image) -> Image.Image:
        """Apply additional filters for better edge detection."""
        try:
            # Convert to OpenCV format
            cv_image = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            
            # Apply Gaussian blur to reduce noise
            blurred = cv2.GaussianBlur(cv_image, (3, 3), 0)
            
            # Convert back to PIL
            filtered_image = Image.fromarray(cv2.cvtColor(blurred, cv2.COLOR_BGR2RGB))
            
            return filtered_image
            
        except Exception as e:
            logger.warning(f"Could not apply filters: {e}")
            return image

    def extract_features(self, image: Image.Image) -> Dict[str, Any]:
        """Extract features from image using computer vision."""
        features = {}
        
        try:
            # Convert to numpy array
            cv_image = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            
            # Extract color histogram
            features['color_histogram'] = self._extract_color_histogram(cv_image)
            
            # Extract edges
            features['edges'] = self._extract_edges(cv_image)
            
            # Extract keypoints
            features['keypoints'] = self._extract_keypoints(cv_image)
            
            # Extract shape descriptors
            features['shapes'] = self._extract_shape_descriptors(cv_image)
            
            # Get vision transformer features
            if self.vision_model and self.processor:
                features['vision_features'] = self._extract_vision_features(image)
            
            # Extract texture features
            features['texture'] = self._extract_texture_features(cv_image)
            
            return features
            
        except Exception as e:
            logger.error(f"Error extracting features: {e}")
            return {}

    def _extract_color_histogram(self, image: np.ndarray) -> Dict[str, Any]:
        """Extract color histogram features."""
        try:
            # Calculate histogram for each channel
            hist_b = cv2.calcHist([image], [0], None, [256], [0, 256])
            hist_g = cv2.calcHist([image], [1], None, [256], [0, 256])
            hist_r = cv2.calcHist([image], [2], None, [256], [0, 256])
            
            return {
                'blue': hist_b.flatten().tolist(),
                'green': hist_g.flatten().tolist(),
                'red': hist_r.flatten().tolist()
            }
            
        except Exception as e:
            logger.warning(f"Could not extract color histogram: {e}")
            return {}

    def _extract_edges(self, image: np.ndarray) -> Dict[str, Any]:
        """Extract edge features using Canny edge detection."""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Apply Canny edge detection
            edges = cv2.Canny(gray, 50, 150)
            
            # Count edge pixels
            edge_count = np.sum(edges > 0)
            edge_density = edge_count / (edges.shape[0] * edges.shape[1])
            
            return {
                'edge_image': edges.tolist(),
                'edge_count': int(edge_count),
                'edge_density': float(edge_density)
            }
            
        except Exception as e:
            logger.warning(f"Could not extract edges: {e}")
            return {}

    def _extract_keypoints(self, image: np.ndarray) -> Dict[str, Any]:
        """Extract keypoints using SIFT or ORB."""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Try SIFT first, fallback to ORB
            try:
                sift = cv2.SIFT_create()
                keypoints, descriptors = sift.detectAndCompute(gray, None)
            except:
                orb = cv2.ORB_create()
                keypoints, descriptors = orb.detectAndCompute(gray, None)
            
            # Convert keypoints to serializable format
            keypoints_data = []
            for kp in keypoints:
                keypoints_data.append({
                    'x': float(kp.pt[0]),
                    'y': float(kp.pt[1]),
                    'size': float(kp.size),
                    'angle': float(kp.angle)
                })
            
            return {
                'keypoints': keypoints_data,
                'descriptors': descriptors.tolist() if descriptors is not None else None,
                'keypoint_count': len(keypoints)
            }
            
        except Exception as e:
            logger.warning(f"Could not extract keypoints: {e}")
            return {}

    def _extract_shape_descriptors(self, image: np.ndarray) -> Dict[str, Any]:
        """Extract shape and contour features."""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Apply threshold
            _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
            
            # Find contours
            contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            
            # Analyze contours
            shape_features = []
            for contour in contours[:10]:  # Limit to top 10 contours
                area = cv2.contourArea(contour)
                if area > 100:  # Filter small contours
                    # Calculate shape descriptors
                    perimeter = cv2.arcLength(contour, True)
                    if perimeter > 0:
                        circularity = 4 * np.pi * area / (perimeter * perimeter)
                        
                        # Get bounding rectangle
                        x, y, w, h = cv2.boundingRect(contour)
                        aspect_ratio = w / h if h > 0 else 0
                        
                        shape_features.append({
                            'area': float(area),
                            'perimeter': float(perimeter),
                            'circularity': float(circularity),
                            'aspect_ratio': float(aspect_ratio),
                            'bounding_box': {'x': int(x), 'y': int(y), 'width': int(w), 'height': int(h)}
                        })
            
            return {
                'shapes': shape_features,
                'shape_count': len(shape_features)
            }
            
        except Exception as e:
            logger.warning(f"Could not extract shape descriptors: {e}")
            return {}

    def _extract_vision_features(self, image: Image.Image) -> Optional[np.ndarray]:
        """Extract features using vision transformer model."""
        try:
            if not self.processor or not self.vision_model:
                return None
            
            # Process image for model
            inputs = self.processor(images=image, return_tensors="pt")
            inputs = {k: v.to(self.device) for k, v in inputs.items()}
            
            # Extract features
            with torch.no_grad():
                outputs = self.vision_model(**inputs)
                features = outputs.last_hidden_state[:, 0]  # CLS token
            
            return features.cpu().numpy()
            
        except Exception as e:
            logger.warning(f"Could not extract vision features: {e}")
            return None

    def _extract_texture_features(self, image: np.ndarray) -> Dict[str, Any]:
        """Extract texture features using Local Binary Pattern."""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Calculate texture statistics
            mean_intensity = np.mean(gray)
            std_intensity = np.std(gray)
            
            # Calculate gradient
            grad_x = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
            grad_y = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
            gradient_magnitude = np.sqrt(grad_x**2 + grad_y**2)
            
            return {
                'mean_intensity': float(mean_intensity),
                'std_intensity': float(std_intensity),
                'mean_gradient': float(np.mean(gradient_magnitude)),
                'std_gradient': float(np.std(gradient_magnitude))
            }
            
        except Exception as e:
            logger.warning(f"Could not extract texture features: {e}")
            return {}

    def find_similar_parts(self, query_features: Dict[str, Any], 
                          database_parts: List[Dict], 
                          top_k: int = 5) -> List[Dict[str, Any]]:
        """Find similar parts based on extracted features."""
        try:
            similarities = []
            
            for part in database_parts:
                similarity_score = self._calculate_similarity(query_features, part.get('features', {}))
                
                if similarity_score > 0.1:  # Threshold for similarity
                    similarities.append({
                        'part': part,
                        'similarity_score': similarity_score,
                        'match_reasons': self._explain_match(query_features, part.get('features', {}))
                    })
            
            # Sort by similarity score
            similarities.sort(key=lambda x: x['similarity_score'], reverse=True)
            
            return similarities[:top_k]
            
        except Exception as e:
            logger.error(f"Error finding similar parts: {e}")
            return []

    def _calculate_similarity(self, query_features: Dict[str, Any], 
                            part_features: Dict[str, Any]) -> float:
        """Calculate similarity between query and part features."""
        try:
            similarity_scores = []
            
            # Color similarity
            if 'color_histogram' in query_features and 'color_histogram' in part_features:
                color_sim = self._compare_histograms(
                    query_features['color_histogram'], 
                    part_features['color_histogram']
                )
                similarity_scores.append(color_sim * 0.3)
            
            # Shape similarity
            if 'shapes' in query_features and 'shapes' in part_features:
                shape_sim = self._compare_shapes(
                    query_features['shapes'], 
                    part_features['shapes']
                )
                similarity_scores.append(shape_sim * 0.3)
            
            # Keypoint similarity
            if 'keypoints' in query_features and 'keypoints' in part_features:
                keypoint_sim = self._compare_keypoints(
                    query_features['keypoints'], 
                    part_features['keypoints']
                )
                similarity_scores.append(keypoint_sim * 0.2)
            
            # Texture similarity
            if 'texture' in query_features and 'texture' in part_features:
                texture_sim = self._compare_textures(
                    query_features['texture'], 
                    part_features['texture']
                )
                similarity_scores.append(texture_sim * 0.2)
            
            # Vision features similarity
            if 'vision_features' in query_features and 'vision_features' in part_features:
                vision_sim = self._compare_vision_features(
                    query_features['vision_features'], 
                    part_features['vision_features']
                )
                if vision_sim is not None:
                    similarity_scores.append(vision_sim * 0.4)
            
            # Return weighted average
            if similarity_scores:
                return sum(similarity_scores) / len(similarity_scores)
            else:
                return 0.0
                
        except Exception as e:
            logger.warning(f"Error calculating similarity: {e}")
            return 0.0

    def _compare_histograms(self, hist1: Dict[str, List], hist2: Dict[str, List]) -> float:
        """Compare color histograms using correlation."""
        try:
            similarities = []
            
            for channel in ['blue', 'green', 'red']:
                if channel in hist1 and channel in hist2:
                    # Calculate correlation coefficient
                    h1 = np.array(hist1[channel])
                    h2 = np.array(hist2[channel])
                    
                    if len(h1) > 0 and len(h2) > 0 and len(h1) == len(h2):
                        correlation = np.corrcoef(h1, h2)[0, 1]
                        if not np.isnan(correlation):
                            similarities.append(abs(correlation))
            
            return np.mean(similarities) if similarities else 0.0
            
        except Exception as e:
            logger.warning(f"Error comparing histograms: {e}")
            return 0.0

    def _compare_shapes(self, shapes1: List[Dict], shapes2: List[Dict]) -> float:
        """Compare shape descriptors."""
        try:
            if not shapes1 or not shapes2:
                return 0.0
            
            # Compare based on area, aspect ratio, and circularity
            similarities = []
            
            for shape1 in shapes1[:5]:  # Compare top 5 shapes
                for shape2 in shapes2[:5]:
                    # Area similarity
                    area_diff = abs(shape1['area'] - shape2['area'])
                    area_sim = max(0, 1 - area_diff / max(shape1['area'], shape2['area'], 1))
                    
                    # Aspect ratio similarity
                    ar_diff = abs(shape1['aspect_ratio'] - shape2['aspect_ratio'])
                    ar_sim = max(0, 1 - ar_diff / max(shape1['aspect_ratio'], shape2['aspect_ratio'], 1))
                    
                    # Circularity similarity
                    circ_diff = abs(shape1['circularity'] - shape2['circularity'])
                    circ_sim = max(0, 1 - circ_diff / max(shape1['circularity'], shape2['circularity'], 1))
                    
                    combined_sim = (area_sim + ar_sim + circ_sim) / 3
                    similarities.append(combined_sim)
            
            return max(similarities) if similarities else 0.0
            
        except Exception as e:
            logger.warning(f"Error comparing shapes: {e}")
            return 0.0

    def _compare_keypoints(self, kp1: List[Dict], kp2: List[Dict]) -> float:
        """Compare keypoint features."""
        try:
            if not kp1 or not kp2:
                return 0.0
            
            # Simple comparison based on keypoint count and spatial distribution
            count_sim = min(len(kp1), len(kp2)) / max(len(kp1), len(kp2), 1)
            
            return count_sim * 0.5  # Simplified similarity
            
        except Exception as e:
            logger.warning(f"Error comparing keypoints: {e}")
            return 0.0

    def _compare_textures(self, tex1: Dict[str, float], tex2: Dict[str, float]) -> float:
        """Compare texture features."""
        try:
            similarities = []
            
            for key in ['mean_intensity', 'std_intensity', 'mean_gradient', 'std_gradient']:
                if key in tex1 and key in tex2:
                    diff = abs(tex1[key] - tex2[key])
                    max_val = max(abs(tex1[key]), abs(tex2[key]), 1)
                    sim = max(0, 1 - diff / max_val)
                    similarities.append(sim)
            
            return np.mean(similarities) if similarities else 0.0
            
        except Exception as e:
            logger.warning(f"Error comparing textures: {e}")
            return 0.0

    def _compare_vision_features(self, feat1: np.ndarray, feat2: np.ndarray) -> Optional[float]:
        """Compare vision transformer features using cosine similarity."""
        try:
            if feat1 is None or feat2 is None:
                return None
            
            # Flatten features
            f1 = feat1.flatten()
            f2 = feat2.flatten()
            
            if len(f1) != len(f2):
                return None
            
            # Calculate cosine similarity
            dot_product = np.dot(f1, f2)
            norm_f1 = np.linalg.norm(f1)
            norm_f2 = np.linalg.norm(f2)
            
            if norm_f1 == 0 or norm_f2 == 0:
                return 0.0
            
            cosine_similarity = dot_product / (norm_f1 * norm_f2)
            return float(cosine_similarity)
            
        except Exception as e:
            logger.warning(f"Error comparing vision features: {e}")
            return None

    def _explain_match(self, query_features: Dict[str, Any], 
                      part_features: Dict[str, Any]) -> List[str]:
        """Generate explanations for why parts match."""
        reasons = []
        
        try:
            # Color similarity explanation
            if 'color_histogram' in query_features and 'color_histogram' in part_features:
                color_sim = self._compare_histograms(
                    query_features['color_histogram'], 
                    part_features['color_histogram']
                )
                if color_sim > 0.7:
                    reasons.append("Similar color appearance")
            
            # Shape similarity explanation
            if 'shapes' in query_features and 'shapes' in part_features:
                shape_sim = self._compare_shapes(
                    query_features['shapes'], 
                    part_features['shapes']
                )
                if shape_sim > 0.7:
                    reasons.append("Similar physical dimensions")
            
            # Size similarity explanation
            if 'keypoints' in query_features and 'keypoints' in part_features:
                kp1_count = len(query_features['keypoints'])
                kp2_count = len(part_features['keypoints'])
                if abs(kp1_count - kp2_count) < max(kp1_count, kp2_count) * 0.2:
                    reasons.append("Similar size and complexity")
            
            # Texture similarity explanation
            if 'texture' in query_features and 'texture' in part_features:
                texture_sim = self._compare_textures(
                    query_features['texture'], 
                    part_features['texture']
                )
                if texture_sim > 0.8:
                    reasons.append("Similar surface texture")
            
        except Exception as e:
            logger.warning(f"Error generating match explanations: {e}")
        
        return reasons

    def extract_text_from_image(self, image: Image.Image) -> Dict[str, Any]:
        """Extract text from image using OCR."""
        try:
            # Convert PIL image to OpenCV format
            cv_image = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            
            # Preprocess for OCR
            gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)
            
            # Apply threshold for better OCR
            _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
            
            # Extract text using pytesseract
            text = pytesseract.image_to_string(thresh, config='--psm 8')
            
            # Extract part numbers using regex
            part_numbers = self._extract_part_numbers(text)
            
            # Extract specifications
            specifications = self._extract_specifications(text)
            
            return {
                'extracted_text': text.strip(),
                'part_numbers': part_numbers,
                'specifications': specifications,
                'confidence': self._estimate_ocr_confidence(thresh)
            }
            
        except Exception as e:
            logger.error(f"Error extracting text from image: {e}")
            return {
                'extracted_text': '',
                'part_numbers': [],
                'specifications': {},
                'confidence': 0.0
            }

    def _extract_part_numbers(self, text: str) -> List[str]:
        """Extract part numbers from text using regex patterns."""
        part_numbers = []
        
        try:
            # Common part number patterns
            patterns = [
                r'\b[A-Z]{2,}\d{2,}[A-Z0-9]*\b',  # e.g., AB123, IC4567
                r'\b\d{4,}[A-Z]*\b',              # e.g., 1234, 5678A
                r'\b[A-Z]*\d+[A-Z0-9]*\b',       # e.g., A123, BC456D
                r'\b[A-Z]{1,2}\d{1,2}[A-Z0-9]*\b'  # e.g., A1, BC23
            ]
            
            for pattern in patterns:
                matches = re.findall(pattern, text.upper())
                part_numbers.extend(matches)
            
            # Remove duplicates and filter short patterns
            part_numbers = list(set(part_numbers))
            part_numbers = [pn for pn in part_numbers if len(pn) >= 3]
            
            return part_numbers
            
        except Exception as e:
            logger.warning(f"Error extracting part numbers: {e}")
            return []

    def _extract_specifications(self, text: str) -> Dict[str, Any]:
        """Extract specifications from text."""
        specifications = {}
        
        try:
            # Voltage patterns
            voltage_patterns = [
                r'(\d+(?:\.\d+)?)\s*v(?:olt)?s?\b',
                r'\b(\d+(?:\.\d+)?)\s*v\b'
            ]
            for pattern in voltage_patterns:
                matches = re.findall(pattern, text, re.IGNORECASE)
                if matches:
                    specifications['voltage'] = [float(m) for m in matches[:3]]
                    break
            
            # Current patterns
            current_patterns = [
                r'(\d+(?:\.\d+)?)\s*a(?:mp(?:ere)?s?)?\b',
                r'\b(\d+(?:\.\d+)?)\s*a\b'
            ]
            for pattern in current_patterns:
                matches = re.findall(pattern, text, re.IGNORECASE)
                if matches:
                    specifications['current'] = [float(m) for m in matches[:3]]
                    break
            
            # Power patterns
            power_patterns = [
                r'(\d+(?:\.\d+)?)\s*w(?:att)?s?\b',
                r'\b(\d+(?:\.\d+)?)\s*w\b'
            ]
            for pattern in power_patterns:
                matches = re.findall(pattern, text, re.IGNORECASE)
                if matches:
                    specifications['power'] = [float(m) for m in matches[:3]]
                    break
            
            # Frequency patterns
            freq_patterns = [
                r'(\d+(?:\.\d+)?)\s*hz\b',
                r'(\d+(?:\.\d+)?)\s*khz\b',
                r'(\d+(?:\.\d+)?)\s*mhz\b',
                r'(\d+(?:\.\d+)?)\s*ghz\b'
            ]
            for pattern in freq_patterns:
                matches = re.findall(pattern, text, re.IGNORECASE)
                if matches:
                    specifications['frequency'] = [float(m) for m in matches[:3]]
                    break
            
        except Exception as e:
            logger.warning(f"Error extracting specifications: {e}")
        
        return specifications

    def _estimate_ocr_confidence(self, image: np.ndarray) -> float:
        """Estimate OCR confidence based on image quality."""
        try:
            # Calculate image quality metrics
            mean_intensity = np.mean(image)
            std_intensity = np.std(image)
            
            # Higher contrast and appropriate brightness = better OCR
            contrast_score = min(std_intensity / 64, 1.0)  # Normalize to 0-1
            brightness_score = 1.0 - abs(mean_intensity - 128) / 128  # Optimal around 128
            
            # Combined confidence
            confidence = (contrast_score + brightness_score) / 2
            
            return float(confidence)
            
        except Exception as e:
            logger.warning(f"Error estimating OCR confidence: {e}")
            return 0.5

    def process_image_search(self, image_data: bytes, 
                           database_parts: List[Dict]) -> Dict[str, Any]:
        """Complete image search processing pipeline."""
        start_time = time.time()
        
        try:
            # Preprocess image
            preprocessing_result = self.preprocess_image(image_data)
            
            # Extract features
            features = self.extract_features(preprocessing_result['processed_image'])
            
            # Extract text
            ocr_result = self.extract_text_from_image(preprocessing_result['processed_image'])
            
            # Find similar parts
            similar_parts = self.find_similar_parts(features, database_parts)
            
            # Calculate processing time
            processing_time = int((time.time() - start_time) * 1000)
            
            return {
                'success': True,
                'processing_time_ms': processing_time,
                'image_metadata': preprocessing_result['metadata'],
                'extracted_features': features,
                'ocr_result': ocr_result,
                'similar_parts': similar_parts,
                'confidence_score': self._calculate_overall_confidence(features, ocr_result, similar_parts),
                'recommendations': self._generate_recommendations(similar_parts, ocr_result)
            }
            
        except Exception as e:
            logger.error(f"Error processing image search: {e}")
            return {
                'success': False,
                'error': str(e),
                'processing_time_ms': int((time.time() - start_time) * 1000)
            }

    def _calculate_overall_confidence(self, features: Dict[str, Any], 
                                   ocr_result: Dict[str, Any], 
                                   similar_parts: List[Dict]) -> float:
        """Calculate overall confidence score for the image search."""
        try:
            confidence_factors = []
            
            # OCR confidence
            if ocr_result.get('confidence', 0) > 0:
                confidence_factors.append(ocr_result['confidence'])
            
            # Feature extraction confidence
            feature_count = len([k for k in features.keys() if features[k]])
            if feature_count > 0:
                feature_confidence = min(feature_count / 5, 1.0)  # Max confidence with 5+ feature types
                confidence_factors.append(feature_confidence)
            
            # Similar parts confidence
            if similar_parts:
                avg_similarity = np.mean([sp['similarity_score'] for sp in similar_parts])
                confidence_factors.append(avg_similarity * 0.8)  # Weight similarity slightly lower
            
            # Part number extraction bonus
            if ocr_result.get('part_numbers'):
                confidence_factors.append(0.3)
            
            if confidence_factors:
                return float(np.mean(confidence_factors))
            else:
                return 0.0
                
        except Exception as e:
            logger.warning(f"Error calculating overall confidence: {e}")
            return 0.0

    def _generate_recommendations(self, similar_parts: List[Dict], 
                                ocr_result: Dict[str, Any]) -> List[str]:
        """Generate recommendations based on search results."""
        recommendations = []
        
        try:
            # High-confidence matches
            high_confidence_parts = [sp for sp in similar_parts if sp['similarity_score'] > 0.8]
            if high_confidence_parts:
                recommendations.append(f"Found {len(high_confidence_parts)} highly similar parts")
            
            # OCR-based recommendations
            if ocr_result.get('part_numbers'):
                recommendations.append("Consider searching by extracted part numbers for more precise results")
            
            # Multiple category recommendations
            if len(similar_parts) > 3:
                categories = set()
                for sp in similar_parts:
                    if 'category' in sp['part']:
                        categories.add(sp['part']['category'])
                if len(categories) > 1:
                    recommendations.append(f"Parts found in {len(categories)} different categories")
            
            # Feature-based recommendations
            if len(similar_parts) < 3:
                recommendations.append("Try improving image quality or angle for better results")
            
        except Exception as e:
            logger.warning(f"Error generating recommendations: {e}")
        
        return recommendations

    def validate_image(self, image_data: bytes) -> Dict[str, Any]:
        """Validate uploaded image for processing."""
        try:
            # Load and check image
            image = Image.open(io.BytesIO(image_data))
            
            validation_result = {
                'valid': True,
                'errors': [],
                'warnings': [],
                'recommendations': []
            }
            
            # Check format
            if image.format not in self.supported_formats:
                validation_result['valid'] = False
                validation_result['errors'].append(f"Unsupported format: {image.format}")
            
            # Check size
            file_size = len(image_data)
            if file_size > 10 * 1024 * 1024:  # 10MB limit
                validation_result['valid'] = False
                validation_result['errors'].append("Image file too large (max 10MB)")
            elif file_size > 2 * 1024 * 1024:  # 2MB warning
                validation_result['warnings'].append("Large image file, processing may be slow")
            
            # Check dimensions
            if min(image.size) < 100:
                validation_result['warnings'].append("Small image, recognition may be less accurate")
            elif max(image.size) > 2000:
                validation_result['recommendations'].append("Large image will be automatically resized")
            
            # Check image quality
            gray = image.convert('L')
            std_dev = np.std(np.array(gray))
            if std_dev < 20:
                validation_result['warnings'].append("Low contrast image, recognition may be difficult")
            
            return validation_result
            
        except Exception as e:
            return {
                'valid': False,
                'errors': [f"Could not validate image: {str(e)}"],
                'warnings': [],
                'recommendations': []
            }

# Global instance
image_search_service = ImageSearchService()