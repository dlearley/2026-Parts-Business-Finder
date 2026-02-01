"""
Smart Parts Similarity & Matching Service for intelligent part relationships and recommendations.
"""
from typing import Dict, List, Optional, Any, Tuple
import time
import numpy as np
import torch
from datetime import datetime, timedelta
from dataclasses import dataclass
from enum import Enum
import json

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sentence_transformers import SentenceTransformer
import networkx as nx
from loguru import logger

class SimilarityType(Enum):
    """Types of part similarity relationships."""
    ALTERNATIVE = "alternative"
    UPGRADE = "upgrade"
    DOWNGRADE = "downgrade"
    COMPLEMENTARY = "complementary"
    COMPATIBLE = "compatible"
    SIMILAR = "similar"
    REPLACES = "replaces"
    REPLACED_BY = "replaced_by"
    SAME_FUNCTION = "same_function"
    DIFFERENT_FUNCTION = "different_function"

@dataclass
class SimilarityRelationship:
    """Represents a similarity relationship between two parts."""
    part_a_id: str
    part_b_id: str
    similarity_type: SimilarityType
    similarity_score: float
    confidence_score: float
    explanation: str
    matching_attributes: Dict[str, Any]
    created_at: datetime
    verified: bool = False

@dataclass
class CompatibilityResult:
    """Result of compatibility checking."""
    compatible: bool
    confidence: float
    compatibility_factors: List[str]
    incompatibilities: List[str]
    explanations: List[str]

class PartsSimilarityEngine:
    """Advanced parts similarity and matching engine."""
    
    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        logger.info(f"Parts similarity engine using device: {self.device}")
        
        # Initialize models
        self._load_models()
        
        # Similarity calculation components
        self.similarity_cache = {}
        self.relationship_graph = nx.Graph()
        self.compatibility_rules = {}
        
        # Feature extractors
        self.specification_weights = {
            'voltage': 0.3,
            'current': 0.25,
            'power': 0.2,
            'frequency': 0.15,
            'temperature': 0.1,
            'resistance': 0.2,
            'capacitance': 0.2,
            'inductance': 0.2
        }
        
        # Similarity thresholds
        self.thresholds = {
            'high_similarity': 0.8,
            'medium_similarity': 0.6,
            'low_similarity': 0.4,
            'compatibility_threshold': 0.7
        }

    def _load_models(self):
        """Load models for semantic similarity."""
        try:
            # Load sentence transformer for semantic similarity
            self.sentence_model = SentenceTransformer('all-MiniLM-L6-v2')
            logger.info("Loaded sentence transformer for semantic similarity")
            
            # Initialize TF-IDF vectorizer for text similarity
            self.tfidf_vectorizer = TfidfVectorizer(
                max_features=1000,
                stop_words='english',
                ngram_range=(1, 2)
            )
            
        except Exception as e:
            logger.error(f"Error loading similarity models: {e}")
            self.sentence_model = None
            self.tfidf_vectorizer = None

    def calculate_part_similarity(self, part_a: Dict[str, Any], 
                                part_b: Dict[str, Any]) -> SimilarityRelationship:
        """Calculate comprehensive similarity between two parts."""
        try:
            start_time = time.time()
            
            # Get basic information
            part_a_id = part_a.get('id')
            part_b_id = part_b.get('id')
            
            # Calculate different types of similarity
            similarities = {}
            
            # 1. Category similarity
            category_sim = self._calculate_category_similarity(part_a, part_b)
            similarities['category'] = category_sim
            
            # 2. Specification similarity
            spec_sim = self._calculate_specification_similarity(part_a, part_b)
            similarities['specifications'] = spec_sim
            
            # 3. Functional similarity
            functional_sim = self._calculate_functional_similarity(part_a, part_b)
            similarities['functional'] = functional_sim
            
            # 4. Manufacturer similarity
            manufacturer_sim = self._calculate_manufacturer_similarity(part_a, part_b)
            similarities['manufacturer'] = manufacturer_sim
            
            # 5. Price similarity
            price_sim = self._calculate_price_similarity(part_a, part_b)
            similarities['price'] = price_sim
            
            # 6. Text/semantic similarity
            text_sim = self._calculate_text_similarity(part_a, part_b)
            similarities['text'] = text_sim
            
            # 7. Physical similarity
            physical_sim = self._calculate_physical_similarity(part_a, part_b)
            similarities['physical'] = physical_sim
            
            # Determine overall similarity type
            similarity_type = self._determine_similarity_type(similarities, part_a, part_b)
            
            # Calculate overall similarity score
            overall_similarity = self._calculate_overall_similarity(similarities, similarity_type)
            
            # Calculate confidence score
            confidence_score = self._calculate_similarity_confidence(similarities, part_a, part_b)
            
            # Generate explanation
            explanation = self._generate_similarity_explanation(similarities, similarity_type, part_a, part_b)
            
            # Get matching attributes
            matching_attributes = self._extract_matching_attributes(part_a, part_b, similarities)
            
            processing_time = time.time() - start_time
            logger.debug(f"Calculated similarity between {part_a_id} and {part_b_id} in {processing_time:.3f}s")
            
            return SimilarityRelationship(
                part_a_id=part_a_id,
                part_b_id=part_b_id,
                similarity_type=similarity_type,
                similarity_score=overall_similarity,
                confidence_score=confidence_score,
                explanation=explanation,
                matching_attributes=matching_attributes,
                created_at=datetime.now()
            )
            
        except Exception as e:
            logger.error(f"Error calculating part similarity: {e}")
            raise

    def _calculate_category_similarity(self, part_a: Dict, part_b: Dict) -> float:
        """Calculate similarity based on part categories."""
        try:
            category_a = part_a.get('category', '')
            category_b = part_b.get('category', '')
            
            if not category_a or not category_b:
                return 0.0
            
            if category_a == category_b:
                return 1.0
            
            # Define category hierarchy and relationships
            category_relationships = {
                'electronic_component': [
                    'power_component', 'sensor', 'display', 'connector', 'cable'
                ],
                'mechanical_part': [
                    'fastener', 'tool', 'bracket', 'mount'
                ],
                'power_component': [
                    'electronic_component', 'sensor'
                ]
            }
            
            # Check if categories are related
            related_categories = category_relationships.get(category_a, [])
            if category_b in related_categories:
                return 0.7
            
            return 0.0
            
        except Exception as e:
            logger.warning(f"Error calculating category similarity: {e}")
            return 0.0

    def _calculate_specification_similarity(self, part_a: Dict, part_b: Dict) -> float:
        """Calculate similarity based on technical specifications."""
        try:
            specs_a = part_a.get('specifications', {})
            specs_b = part_b.get('specifications', {})
            
            if not specs_a or not specs_b:
                return 0.0
            
            total_similarity = 0.0
            total_weight = 0.0
            
            # Compare common specifications
            common_specs = set(specs_a.keys()) & set(specs_b.keys())
            
            for spec_name in common_specs:
                if spec_name in self.specification_weights:
                    weight = self.specification_weights[spec_name]
                    spec_a_val = specs_a[spec_name]
                    spec_b_val = specs_b[spec_name]
                    
                    # Calculate specification similarity
                    spec_sim = self._compare_specification_values(spec_name, spec_a_val, spec_b_val)
                    
                    total_similarity += spec_sim * weight
                    total_weight += weight
            
            return total_similarity / max(total_weight, 1.0)
            
        except Exception as e:
            logger.warning(f"Error calculating specification similarity: {e}")
            return 0.0

    def _compare_specification_values(self, spec_name: str, val_a: Any, val_b: Any) -> float:
        """Compare two specification values and return similarity score."""
        try:
            # Handle numeric values
            if isinstance(val_a, (int, float)) and isinstance(val_b, (int, float)):
                diff = abs(val_a - val_b)
                max_val = max(abs(val_a), abs(val_b), 1)
                
                if max_val == 0:
                    return 1.0 if val_a == val_b else 0.0
                
                # Similarity decreases with relative difference
                similarity = max(0, 1 - (diff / max_val))
                
                # Special handling for certain specifications
                if spec_name == 'voltage':
                    # For voltage, very close matches are important
                    if diff / max_val < 0.1:  # Within 10%
                        return 1.0
                    elif diff / max_val < 0.2:  # Within 20%
                        return 0.8
                elif spec_name == 'frequency':
                    # For frequency, exact matches preferred
                    if diff / max_val < 0.05:  # Within 5%
                        return 1.0
                
                return similarity
            
            # Handle string values
            elif isinstance(val_a, str) and isinstance(val_b, str):
                return 1.0 if val_a.lower() == val_b.lower() else 0.0
            
            # Handle boolean values
            elif isinstance(val_a, bool) and isinstance(val_b, bool):
                return 1.0 if val_a == val_b else 0.0
            
            return 0.0
            
        except Exception as e:
            logger.warning(f"Error comparing specification values: {e}")
            return 0.0

    def _calculate_functional_similarity(self, part_a: Dict, part_b: Dict) -> float:
        """Calculate similarity based on functional characteristics."""
        try:
            # Get functional keywords from names and descriptions
            name_a = part_a.get('name', '').lower()
            name_b = part_b.get('name', '').lower()
            desc_a = part_a.get('description', '').lower()
            desc_b = part_b.get('description', '').lower()
            
            text_a = f"{name_a} {desc_a}"
            text_b = f"{name_b} {desc_b}"
            
            # Functional keywords that indicate similar use cases
            functional_keywords = {
                'relay_switch': ['relay', 'switch', 'contactor'],
                'sensor_detector': ['sensor', 'detector', 'transducer'],
                'connector_interface': ['connector', 'plug', 'socket', 'interface'],
                'resistor_passive': ['resistor', 'resistance'],
                'capacitor_passive': ['capacitor', 'condenser'],
                'diode_rectifier': ['diode', 'rectifier'],
                'amplifier': ['amplifier', 'amplify'],
                'filter': ['filter', 'filtering'],
                'regulator': ['regulator', 'voltage regulator'],
                'converter': ['converter', 'dc-dc', 'ac-dc']
            }
            
            # Find functional categories for each part
            func_a = self._classify_functional_category(text_a, functional_keywords)
            func_b = self._classify_functional_category(text_b, functional_keywords)
            
            # Calculate functional similarity
            if func_a == func_b and func_a:
                return 1.0
            elif self._are_functionally_related(func_a, func_b):
                return 0.7
            else:
                return 0.0
                
        except Exception as e:
            logger.warning(f"Error calculating functional similarity: {e}")
            return 0.0

    def _classify_functional_category(self, text: str, functional_keywords: Dict[str, List[str]]) -> Optional[str]:
        """Classify text into functional categories."""
        for category, keywords in functional_keywords.items():
            if any(keyword in text for keyword in keywords):
                return category
        return None

    def _are_functionally_related(self, func_a: str, func_b: str) -> bool:
        """Check if two functional categories are related."""
        functional_relationships = {
            'relay_switch': ['amplifier'],
            'sensor_detector': ['amplifier', 'filter'],
            'amplifier': ['relay_switch', 'sensor_detector', 'filter'],
            'filter': ['sensor_detector', 'amplifier']
        }
        
        related_functions = functional_relationships.get(func_a, [])
        return func_b in related_functions

    def _calculate_manufacturer_similarity(self, part_a: Dict, part_b: Dict) -> float:
        """Calculate similarity based on manufacturer."""
        try:
            manufacturer_a = part_a.get('manufacturer', '').lower()
            manufacturer_b = part_b.get('manufacturer', '').lower()
            
            if not manufacturer_a or not manufacturer_b:
                return 0.0
            
            if manufacturer_a == manufacturer_b:
                return 1.0
            
            # Check for manufacturer family relationships
            manufacturer_families = {
                'texas_instruments': ['ti', 'texas instruments'],
                'analog_devices': ['adi', 'analog devices'],
                'st_microelectronics': ['st', 'stmicroelectronics', 'st micro'],
                'infineon': ['infineon technologies'],
                'microchip': ['microchip technology'],
                'on_semiconductor': ['onsemi', 'on semiconductor'],
                'vishay': ['vishay intertechnology'],
                'murata': ['murata manufacturing'],
                'yageo': ['yageo corporation'],
                'panasonic': ['panasonic corporation']
            }
            
            # Check if manufacturers belong to same family
            for family, aliases in manufacturer_families.items():
                if any(alias in manufacturer_a for alias in aliases):
                    if any(alias in manufacturer_b for alias in aliases):
                        return 0.8
            
            return 0.0
            
        except Exception as e:
            logger.warning(f"Error calculating manufacturer similarity: {e}")
            return 0.0

    def _calculate_price_similarity(self, part_a: Dict, part_b: Dict) -> float:
        """Calculate similarity based on price."""
        try:
            price_a = part_a.get('price')
            price_b = part_b.get('price')
            
            if price_a is None or price_b is None:
                return 0.5  # Neutral if one or both prices unknown
            
            if price_a == 0 or price_b == 0:
                return 0.5
            
            # Calculate relative price difference
            price_diff = abs(price_a - price_b)
            avg_price = (price_a + price_b) / 2
            
            relative_diff = price_diff / avg_price
            
            # Convert to similarity (closer prices = higher similarity)
            if relative_diff < 0.1:  # Within 10%
                return 1.0
            elif relative_diff < 0.25:  # Within 25%
                return 0.8
            elif relative_diff < 0.5:  # Within 50%
                return 0.6
            else:
                return 0.3
                
        except Exception as e:
            logger.warning(f"Error calculating price similarity: {e}")
            return 0.5

    def _calculate_text_similarity(self, part_a: Dict, part_b: Dict) -> float:
        """Calculate semantic similarity using text embeddings."""
        try:
            if not self.sentence_model:
                return 0.0
            
            # Prepare text for comparison
            text_a = self._prepare_text_for_similarity(part_a)
            text_b = self._prepare_text_for_similarity(part_b)
            
            # Calculate semantic similarity
            similarity = self.sentence_model.similarity([text_a], [text_b])[0][0]
            
            return float(similarity)
            
        except Exception as e:
            logger.warning(f"Error calculating text similarity: {e}")
            return 0.0

    def _prepare_text_for_similarity(self, part: Dict) -> str:
        """Prepare part text for similarity calculation."""
        text_parts = []
        
        # Add name
        if part.get('name'):
            text_parts.append(part['name'])
        
        # Add description
        if part.get('description'):
            text_parts.append(part['description'])
        
        # Add category and subcategory
        if part.get('category'):
            text_parts.append(part['category'])
        if part.get('subcategory'):
            text_parts.append(part['subcategory'])
        
        # Add manufacturer
        if part.get('manufacturer'):
            text_parts.append(part['manufacturer'])
        
        # Add specifications
        specs = part.get('specifications', {})
        for key, value in specs.items():
            text_parts.append(f"{key} {value}")
        
        return " ".join(text_parts)

    def _calculate_physical_similarity(self, part_a: Dict, part_b: Dict) -> float:
        """Calculate similarity based on physical attributes."""
        try:
            similarities = []
            
            # Weight similarity
            weight_a = part_a.get('weight')
            weight_b = part_b.get('weight')
            
            if weight_a is not None and weight_b is not None:
                weight_diff = abs(weight_a - weight_b)
                avg_weight = (weight_a + weight_b) / 2
                if avg_weight > 0:
                    weight_sim = max(0, 1 - (weight_diff / avg_weight))
                    similarities.append(weight_sim)
            
            # Dimensions similarity
            dimensions_a = part_a.get('dimensions')
            dimensions_b = part_b.get('dimensions')
            
            if dimensions_a and dimensions_b:
                dim_sim = self._calculate_dimensions_similarity(dimensions_a, dimensions_b)
                similarities.append(dim_sim)
            
            # Color similarity
            color_a = part_a.get('color', '').lower()
            color_b = part_b.get('color', '').lower()
            
            if color_a and color_b:
                color_sim = 1.0 if color_a == color_b else 0.5
                similarities.append(color_sim)
            
            return np.mean(similarities) if similarities else 0.0
            
        except Exception as e:
            logger.warning(f"Error calculating physical similarity: {e}")
            return 0.0

    def _calculate_dimensions_similarity(self, dim_a: str, dim_b: str) -> float:
        """Calculate similarity between dimension strings."""
        try:
            # Extract numeric values from dimension strings
            import re
            
            nums_a = [float(x) for x in re.findall(r'\d+(?:\.\d+)?', dim_a)]
            nums_b = [float(x) for x in re.findall(r'\d+(?:\.\d+)?', dim_b)]
            
            if not nums_a or not nums_b:
                return 0.0
            
            # Compare dimension counts
            if len(nums_a) != len(nums_b):
                return 0.3
            
            # Compare corresponding dimensions
            similarities = []
            for a_val, b_val in zip(nums_a, nums_b):
                diff = abs(a_val - b_val)
                avg_val = (a_val + b_val) / 2
                if avg_val > 0:
                    dim_sim = max(0, 1 - (diff / avg_val))
                    similarities.append(dim_sim)
            
            return np.mean(similarities)
            
        except Exception as e:
            logger.warning(f"Error calculating dimensions similarity: {e}")
            return 0.0

    def _determine_similarity_type(self, similarities: Dict[str, float], 
                                 part_a: Dict, part_b: Dict) -> SimilarityType:
        """Determine the type of similarity between parts."""
        try:
            overall_similarity = np.mean(list(similarities.values()))
            
            price_a = part_a.get('price', 0)
            price_b = part_b.get('price', 0)
            
            # Price relationship
            if price_a > 0 and price_b > 0:
                price_ratio = max(price_a, price_b) / min(price_a, price_b)
                
                if price_ratio > 1.5:  # Significant price difference
                    if price_a > price_b:
                        return SimilarityType.UPGRADE  # A is more expensive
                    else:
                        return SimilarityType.DOWNGRADE  # B is more expensive
            
            # Category and functional similarity
            category_sim = similarities.get('category', 0)
            functional_sim = similarities.get('functional', 0)
            spec_sim = similarities.get('specifications', 0)
            
            if overall_similarity > 0.8:
                if category_sim > 0.8 and functional_sim > 0.8:
                    return SimilarityType.SAME_FUNCTION
                else:
                    return SimilarityType.SIMILAR
            
            elif overall_similarity > 0.6:
                if spec_sim > 0.7:
                    return SimilarityType.ALTERNATIVE
                else:
                    return SimilarityType.COMPATIBLE
            
            else:
                return SimilarityType.DIFFERENT_FUNCTION
                
        except Exception as e:
            logger.warning(f"Error determining similarity type: {e}")
            return SimilarityType.SIMILAR

    def _calculate_overall_similarity(self, similarities: Dict[str, float], 
                                    similarity_type: SimilarityType) -> float:
        """Calculate overall similarity score."""
        try:
            # Weight different similarity components
            weights = {
                'category': 0.15,
                'specifications': 0.25,
                'functional': 0.25,
                'manufacturer': 0.1,
                'price': 0.1,
                'text': 0.1,
                'physical': 0.05
            }
            
            weighted_sum = 0.0
            total_weight = 0.0
            
            for sim_type, weight in weights.items():
                if sim_type in similarities:
                    weighted_sum += similarities[sim_type] * weight
                    total_weight += weight
            
            # Adjust score based on similarity type
            base_score = weighted_sum / max(total_weight, 1.0)
            
            if similarity_type in [SimilarityType.SAME_FUNCTION, SimilarityType.SIMILAR]:
                return base_score
            elif similarity_type == SimilarityType.ALTERNATIVE:
                return base_score * 0.9
            elif similarity_type == SimilarityType.COMPATIBLE:
                return base_score * 0.8
            else:
                return base_score * 0.7
                
        except Exception as e:
            logger.warning(f"Error calculating overall similarity: {e}")
            return 0.0

    def _calculate_similarity_confidence(self, similarities: Dict[str, float], 
                                       part_a: Dict, part_b: Dict) -> float:
        """Calculate confidence score for similarity calculation."""
        try:
            confidence_factors = []
            
            # Number of similarity components available
            available_components = len([s for s in similarities.values() if s > 0])
            confidence_factors.append(min(available_components / 7, 1.0))  # 7 max components
            
            # Data completeness
            completeness_score = 0.0
            total_fields = 0
            
            important_fields = ['category', 'manufacturer', 'specifications', 'price', 'name']
            for field in important_fields:
                total_fields += 1
                if part_a.get(field) and part_b.get(field):
                    completeness_score += 1
            
            confidence_factors.append(completeness_score / total_fields)
            
            # High individual similarities
            high_sims = len([s for s in similarities.values() if s > 0.7])
            confidence_factors.append(min(high_sims / 3, 1.0))  # Need 3 high similarities
            
            return np.mean(confidence_factors)
            
        except Exception as e:
            logger.warning(f"Error calculating similarity confidence: {e}")
            return 0.5

    def _generate_similarity_explanation(self, similarities: Dict[str, float], 
                                       similarity_type: SimilarityType,
                                       part_a: Dict, part_b: Dict) -> str:
        """Generate explanation for why parts are similar."""
        try:
            explanations = []
            
            # High similarity factors
            if similarities.get('category', 0) > 0.8:
                explanations.append("same category")
            
            if similarities.get('functional', 0) > 0.8:
                explanations.append("similar function")
            
            if similarities.get('specifications', 0) > 0.7:
                explanations.append("compatible specifications")
            
            if similarities.get('manufacturer', 0) > 0.8:
                explanations.append("same manufacturer")
            
            if similarities.get('price', 0) > 0.7:
                explanations.append("similar price range")
            
            # Add similarity type explanation
            type_explanations = {
                SimilarityType.ALTERNATIVE: "alternative part",
                SimilarityType.UPGRADE: "higher specification version",
                SimilarityType.DOWNGRADE: "lower cost alternative",
                SimilarityType.SAME_FUNCTION: "performs same function",
                SimilarityType.COMPATIBLE: "compatible part",
                SimilarityType.SIMILAR: "similar characteristics"
            }
            
            type_explanation = type_explanations.get(similarity_type, "similar part")
            
            if explanations:
                return f"Recommended as {type_explanation} based on: {', '.join(explanations)}"
            else:
                return f"Recommended as {type_explanation}"
                
        except Exception as e:
            logger.warning(f"Error generating similarity explanation: {e}")
            return "Similar based on multiple characteristics"

    def _extract_matching_attributes(self, part_a: Dict, part_b: Dict, 
                                  similarities: Dict[str, float]) -> Dict[str, Any]:
        """Extract specific attributes that match between parts."""
        try:
            matching_attributes = {}
            
            # Matching specifications
            specs_a = part_a.get('specifications', {})
            specs_b = part_b.get('specifications', {})
            
            common_specs = set(specs_a.keys()) & set(specs_b.keys())
            matching_specs = {}
            
            for spec in common_specs:
                val_a, val_b = specs_a[spec], specs_b[spec]
                if isinstance(val_a, (int, float)) and isinstance(val_b, (int, float)):
                    if abs(val_a - val_b) / max(abs(val_a), abs(val_b), 1) < 0.1:  # Within 10%
                        matching_specs[spec] = {'a': val_a, 'b': val_b}
                elif str(val_a).lower() == str(val_b).lower():
                    matching_specs[spec] = {'a': val_a, 'b': val_b}
            
            matching_attributes['specifications'] = matching_specs
            
            # Matching categories
            if part_a.get('category') == part_b.get('category'):
                matching_attributes['category'] = part_a['category']
            
            # Matching manufacturers
            if part_a.get('manufacturer') == part_b.get('manufacturer'):
                matching_attributes['manufacturer'] = part_a['manufacturer']
            
            # Similar price ranges
            price_a = part_a.get('price')
            price_b = part_b.get('price')
            if price_a and price_b:
                price_diff = abs(price_a - price_b)
                avg_price = (price_a + price_b) / 2
                if price_diff / avg_price < 0.25:  # Within 25%
                    matching_attributes['price_similarity'] = {'a': price_a, 'b': price_b}
            
            return matching_attributes
            
        except Exception as e:
            logger.warning(f"Error extracting matching attributes: {e}")
            return {}

    def find_similar_parts(self, target_part_id: str, parts_database: List[Dict], 
                          similarity_threshold: float = 0.6,
                          max_results: int = 10) -> List[SimilarityRelationship]:
        """Find similar parts to a target part."""
        try:
            # Find target part
            target_part = None
            for part in parts_database:
                if part.get('id') == target_part_id:
                    target_part = part
                    break
            
            if not target_part:
                logger.warning(f"Target part {target_part_id} not found")
                return []
            
            similarities = []
            
            # Calculate similarity with all other parts
            for part in parts_database:
                if part.get('id') == target_part_id:
                    continue  # Skip self
                
                try:
                    similarity = self.calculate_part_similarity(target_part, part)
                    
                    if similarity.similarity_score >= similarity_threshold:
                        similarities.append(similarity)
                        
                except Exception as e:
                    logger.warning(f"Error calculating similarity with part {part.get('id')}: {e}")
                    continue
            
            # Sort by similarity score
            similarities.sort(key=lambda x: x.similarity_score, reverse=True)
            
            return similarities[:max_results]
            
        except Exception as e:
            logger.error(f"Error finding similar parts: {e}")
            return []

    def check_compatibility(self, part_a_id: str, part_b_id: str, 
                          parts_database: List[Dict]) -> CompatibilityResult:
        """Check if two parts are compatible."""
        try:
            # Find parts in database
            part_a = None
            part_b = None
            
            for part in parts_database:
                if part.get('id') == part_a_id:
                    part_a = part
                elif part.get('id') == part_b_id:
                    part_b = part
            
            if not part_a or not part_b:
                return CompatibilityResult(
                    compatible=False,
                    confidence=0.0,
                    compatibility_factors=[],
                    incompatibilities=["Parts not found in database"],
                    explanations=["Cannot determine compatibility without part data"]
                )
            
            # Check compatibility rules
            compatibility_factors = []
            incompatibilities = []
            explanations = []
            
            # 1. Electrical compatibility
            electrical_compat = self._check_electrical_compatibility(part_a, part_b)
            compatibility_factors.extend(electrical_compat['compatible'])
            incompatibilities.extend(electrical_compat['incompatible'])
            explanations.extend(electrical_compat['explanations'])
            
            # 2. Physical compatibility
            physical_compat = self._check_physical_compatibility(part_a, part_b)
            compatibility_factors.extend(physical_compat['compatible'])
            incompatibilities.extend(physical_compat['incompatible'])
            explanations.extend(physical_compat['explanations'])
            
            # 3. Functional compatibility
            functional_compat = self._check_functional_compatibility(part_a, part_b)
            compatibility_factors.extend(functional_compat['compatible'])
            incompatibilities.extend(functional_compat['incompatible'])
            explanations.extend(functional_compat['explanations'])
            
            # Calculate overall compatibility
            is_compatible = len(incompatibilities) == 0 and len(compatibility_factors) > 0
            confidence = self._calculate_compatibility_confidence(
                compatibility_factors, incompatibilities
            )
            
            return CompatibilityResult(
                compatible=is_compatible,
                confidence=confidence,
                compatibility_factors=compatibility_factors,
                incompatibilities=incompatibilities,
                explanations=explanations
            )
            
        except Exception as e:
            logger.error(f"Error checking compatibility: {e}")
            return CompatibilityResult(
                compatible=False,
                confidence=0.0,
                compatibility_factors=[],
                incompatibilities=["Error checking compatibility"],
                explanations=[str(e)]
            )

    def _check_electrical_compatibility(self, part_a: Dict, part_b: Dict) -> Dict[str, List[str]]:
        """Check electrical compatibility between parts."""
        compatible = []
        incompatible = []
        explanations = []
        
        try:
            specs_a = part_a.get('specifications', {})
            specs_b = part_b.get('specifications', {})
            
            # Voltage compatibility
            voltage_a = specs_a.get('voltage')
            voltage_b = specs_b.get('voltage')
            
            if voltage_a and voltage_b:
                # Check if voltages are compatible
                voltage_diff = abs(voltage_a - voltage_b)
                max_voltage = max(voltage_a, voltage_b)
                
                if max_voltage > 0 and voltage_diff / max_voltage < 0.1:  # Within 10%
                    compatible.append("compatible voltage levels")
                    explanations.append(f"Both parts operate at similar voltage levels ({voltage_a}V vs {voltage_b}V)")
                elif voltage_a >= voltage_b * 1.2:  # A requires higher voltage
                    compatible.append("voltage range compatibility")
                    explanations.append(f"Part A can operate at Part B's voltage level")
                elif voltage_b >= voltage_a * 1.2:  # B requires higher voltage
                    compatible.append("voltage range compatibility")
                    explanations.append(f"Part B can operate at Part A's voltage level")
                else:
                    incompatible.append("voltage mismatch")
                    explanations.append(f"Voltage levels may be incompatible ({voltage_a}V vs {voltage_b}V)")
            
            # Current compatibility
            current_a = specs_a.get('current')
            current_b = specs_b.get('current')
            
            if current_a and current_b:
                # Check current handling capability
                if current_a <= current_b:
                    compatible.append("current capacity compatibility")
                    explanations.append(f"Part A's current requirement within Part B's capacity")
                else:
                    compatible.append("current rating compatibility")
                    explanations.append(f"Part B can handle Part A's current requirements")
            
            # Frequency compatibility
            freq_a = specs_a.get('frequency')
            freq_b = specs_b.get('frequency')
            
            if freq_a and freq_b:
                freq_diff = abs(freq_a - freq_b)
                max_freq = max(freq_a, freq_b)
                
                if max_freq > 0 and freq_diff / max_freq < 0.05:  # Within 5%
                    compatible.append("frequency compatibility")
                    explanations.append(f"Similar operating frequencies")
                else:
                    incompatible.append("frequency mismatch")
                    explanations.append(f"Operating frequencies may be incompatible")
            
        except Exception as e:
            logger.warning(f"Error checking electrical compatibility: {e}")
            incompatible.append("electrical compatibility check failed")
            explanations.append(f"Could not fully assess electrical compatibility: {e}")
        
        return {
            'compatible': compatible,
            'incompatible': incompatible,
            'explanations': explanations
        }

    def _check_physical_compatibility(self, part_a: Dict, part_b: Dict) -> Dict[str, List[str]]:
        """Check physical compatibility between parts."""
        compatible = []
        incompatible = []
        explanations = []
        
        try:
            # Connector compatibility
            name_a = part_a.get('name', '').lower()
            name_b = part_b.get('name', '').lower()
            
            # Check for connector mating
            connector_types = [
                ('usb', 'usb'),
                ('hdmi', 'hdmi'),
                ('ethernet', 'ethernet'),
                ('power', 'power'),
                ('audio', 'audio'),
                ('video', 'video')
            ]
            
            for conn_a, conn_b in connector_types:
                if conn_a in name_a and conn_b in name_b:
                    compatible.append(f"{conn_a} connector compatibility")
                    explanations.append(f"Both parts have {conn_a} connectors")
                elif conn_a in name_a and conn_a in name_b:
                    compatible.append(f"{conn_a} connector compatibility")
                    explanations.append(f"Both parts support {conn_a} connections")
            
            # Mounting compatibility
            mounting_keywords = ['mount', 'bracket', 'holder', 'socket', 'slot']
            if any(keyword in name_a for keyword in mounting_keywords):
                if any(keyword in name_b for keyword in mounting_keywords):
                    compatible.append("mounting compatibility")
                    explanations.append("Both parts have mounting features")
            
            # Size compatibility
            size_a = part_a.get('dimensions')
            size_b = part_b.get('dimensions')
            
            if size_a and size_b:
                size_compat = self._check_size_compatibility(size_a, size_b)
                compatible.extend(size_compat['compatible'])
                incompatible.extend(size_compat['incompatible'])
                explanations.extend(size_compat['explanations'])
            
        except Exception as e:
            logger.warning(f"Error checking physical compatibility: {e}")
            incompatible.append("physical compatibility check failed")
            explanations.append(f"Could not fully assess physical compatibility: {e}")
        
        return {
            'compatible': compatible,
            'incompatible': incompatible,
            'explanations': explanations
        }

    def _check_size_compatibility(self, size_a: str, size_b: str) -> Dict[str, List[str]]:
        """Check size compatibility between parts."""
        try:
            import re
            
            # Extract dimensions
            dims_a = [float(x) for x in re.findall(r'\d+(?:\.\d+)?', size_a)]
            dims_b = [float(x) for x in re.findall(r'\d+(?:\.\d+)?', size_b)]
            
            if not dims_a or not dims_b:
                return {
                    'compatible': [],
                    'incompatible': ["size information incomplete"],
                    'explanations': ["Cannot determine size compatibility without complete dimension data"]
                }
            
            # Check if dimensions are compatible (one fits in the other)
            compatible = []
            explanations = []
            
            if len(dims_a) == len(dims_b) == 3:  # 3D dimensions
                # Check if part A fits in part B
                fits_ab = all(a <= b * 1.1 for a, b in zip(dims_a, dims_b))  # 10% tolerance
                fits_ba = all(b <= a * 1.1 for a, b in zip(dims_a, dims_b))
                
                if fits_ab:
                    compatible.append("size compatibility")
                    explanations.append("Part A can physically fit with Part B")
                elif fits_ba:
                    compatible.append("size compatibility")
                    explanations.append("Part B can physically fit with Part A")
                else:
                    incompatible.append("size incompatibility")
                    explanations.append("Parts may not fit together physically")
            
            return {
                'compatible': compatible,
                'incompatible': [],
                'explanations': explanations
            }
            
        except Exception as e:
            return {
                'compatible': [],
                'incompatible': ["size compatibility check failed"],
                'explanations': [f"Error checking size compatibility: {e}"]
            }

    def _check_functional_compatibility(self, part_a: Dict, part_b: Dict) -> Dict[str, List[str]]:
        """Check functional compatibility between parts."""
        compatible = []
        incompatible = []
        explanations = []
        
        try:
            # Get functional categories
            text_a = f"{part_a.get('name', '')} {part_a.get('description', '')}"
            text_b = f"{part_b.get('name', '')} {part_b.get('description', '')}"
            
            # Complementary functions
            complementary_pairs = [
                ('sensor', 'amplifier'),
                ('amplifier', 'filter'),
                ('power supply', 'regulator'),
                ('controller', 'driver'),
                ('transmitter', 'receiver')
            ]
            
            for func_a, func_b in complementary_pairs:
                if func_a in text_a.lower() and func_b in text_b.lower():
                    compatible.append("complementary functions")
                    explanations.append(f"{func_a} and {func_b} work well together")
                elif func_b in text_a.lower() and func_a in text_b.lower():
                    compatible.append("complementary functions")
                    explanations.append(f"{func_b} and {func_a} work well together")
            
            # Input/output compatibility
            io_keywords = ['input', 'output', 'signal', 'interface']
            if any(keyword in text_a.lower() for keyword in io_keywords):
                if any(keyword in text_b.lower() for keyword in io_keywords):
                    compatible.append("interface compatibility")
                    explanations.append("Both parts have compatible interface specifications")
            
            # Protocol compatibility
            protocol_keywords = ['spi', 'i2c', 'uart', 'can', 'ethernet', 'usb', 'hdmi']
            for protocol in protocol_keywords:
                if protocol in text_a.lower() and protocol in text_b.lower():
                    compatible.append(f"{protocol.upper()} protocol compatibility")
                    explanations.append(f"Both parts support {protocol.upper()} communication")
            
        except Exception as e:
            logger.warning(f"Error checking functional compatibility: {e}")
            incompatible.append("functional compatibility check failed")
            explanations.append(f"Could not fully assess functional compatibility: {e}")
        
        return {
            'compatible': compatible,
            'incompatible': incompatible,
            'explanations': explanations
        }

    def _calculate_compatibility_confidence(self, compatible_factors: List[str], 
                                         incompatible_factors: List[str]) -> float:
        """Calculate confidence score for compatibility assessment."""
        try:
            confidence_factors = []
            
            # Base confidence
            confidence_factors.append(0.5)
            
            # Number of compatibility factors
            if compatible_factors:
                compat_bonus = min(len(compatible_factors) * 0.1, 0.3)
                confidence_factors.append(0.7 + compat_bonus)
            
            # Incompatibility penalty
            if incompatible_factors:
                incompatibility_penalty = min(len(incompatible_factors) * 0.2, 0.4)
                confidence_factors.append(0.8 - incompatibility_penalty)
            
            return min(np.mean(confidence_factors), 1.0)
            
        except Exception as e:
            logger.warning(f"Error calculating compatibility confidence: {e}")
            return 0.5

    def build_relationship_graph(self, parts_database: List[Dict], 
                               similarity_threshold: float = 0.6) -> nx.Graph:
        """Build a relationship graph of parts."""
        try:
            logger.info("Building parts relationship graph...")
            
            # Clear existing graph
            self.relationship_graph.clear()
            
            # Add all parts as nodes
            for part in parts_database:
                self.relationship_graph.add_node(
                    part['id'],
                    name=part.get('name', ''),
                    category=part.get('category', ''),
                    manufacturer=part.get('manufacturer', '')
                )
            
            # Calculate similarities and add edges
            total_parts = len(parts_database)
            processed_pairs = 0
            
            for i, part_a in enumerate(parts_database):
                for j, part_b in enumerate(parts_database[i+1:], i+1):
                    try:
                        similarity = self.calculate_part_similarity(part_a, part_b)
                        
                        if similarity.similarity_score >= similarity_threshold:
                            # Add edge with similarity data
                            self.relationship_graph.add_edge(
                                part_a['id'],
                                part_b['id'],
                                similarity_score=similarity.similarity_score,
                                similarity_type=similarity.similarity_type.value,
                                confidence=similarity.confidence_score,
                                explanation=similarity.explanation
                            )
                        
                        processed_pairs += 1
                        
                        # Log progress
                        if processed_pairs % 1000 == 0:
                            logger.info(f"Processed {processed_pairs}/{total_parts*(total_parts-1)//2} part pairs")
                    
                    except Exception as e:
                        logger.warning(f"Error processing pair {i}-{j}: {e}")
                        continue
            
            logger.info(f"Built relationship graph with {self.relationship_graph.number_of_nodes()} nodes "
                       f"and {self.relationship_graph.number_of_edges()} edges")
            
            return self.relationship_graph
            
        except Exception as e:
            logger.error(f"Error building relationship graph: {e}")
            raise

    def get_part_neighbors(self, part_id: str, relationship_type: Optional[SimilarityType] = None,
                         max_neighbors: int = 10) -> List[Dict[str, Any]]:
        """Get neighboring parts in the relationship graph."""
        try:
            if part_id not in self.relationship_graph:
                return []
            
            neighbors = []
            
            for neighbor_id in self.relationship_graph.neighbors(part_id):
                edge_data = self.relationship_graph[part_id][neighbor_id]
                
                # Filter by relationship type if specified
                if relationship_type and edge_data.get('similarity_type') != relationship_type.value:
                    continue
                
                neighbor_info = {
                    'part_id': neighbor_id,
                    'similarity_score': edge_data.get('similarity_score', 0.0),
                    'similarity_type': edge_data.get('similarity_type', ''),
                    'confidence': edge_data.get('confidence', 0.0),
                    'explanation': edge_data.get('explanation', '')
                }
                
                neighbors.append(neighbor_info)
            
            # Sort by similarity score
            neighbors.sort(key=lambda x: x['similarity_score'], reverse=True)
            
            return neighbors[:max_neighbors]
            
        except Exception as e:
            logger.error(f"Error getting part neighbors: {e}")
            return []

    def get_compatibility_network(self, part_id: str, max_depth: int = 2) -> List[Dict[str, Any]]:
        """Get compatibility network for a part."""
        try:
            if part_id not in self.relationship_graph:
                return []
            
            compatible_parts = []
            
            # Use BFS to find compatible parts within max_depth
            visited = set()
            queue = [(part_id, 0)]
            
            while queue:
                current_part, depth = queue.pop(0)
                
                if current_part in visited or depth > max_depth:
                    continue
                
                visited.add(current_part)
                
                # Check neighbors for compatibility
                for neighbor_id in self.relationship_graph.neighbors(current_part):
                    edge_data = self.relationship_graph[current_part][neighbor_id]
                    
                    if edge_data.get('similarity_type') in ['compatible', 'same_function']:
                        compatible_parts.append({
                            'part_id': neighbor_id,
                            'similarity_score': edge_data.get('similarity_score', 0.0),
                            'distance': depth + 1,
                            'explanation': edge_data.get('explanation', '')
                        })
                        
                        if neighbor_id not in visited:
                            queue.append((neighbor_id, depth + 1))
            
            # Remove duplicates and sort
            unique_parts = {}
            for part in compatible_parts:
                part_id = part['part_id']
                if part_id not in unique_parts or part['distance'] < unique_parts[part_id]['distance']:
                    unique_parts[part_id] = part
            
            return sorted(unique_parts.values(), key=lambda x: x['similarity_score'], reverse=True)
            
        except Exception as e:
            logger.error(f"Error getting compatibility network: {e}")
            return []

    def get_similarity_metrics(self) -> Dict[str, Any]:
        """Get current similarity engine metrics."""
        try:
            return {
                'total_parts': self.relationship_graph.number_of_nodes(),
                'total_relationships': self.relationship_graph.number_of_edges(),
                'graph_density': nx.density(self.relationship_graph),
                'connected_components': nx.number_connected_components(self.relationship_graph),
                'similarity_types': self._get_similarity_type_distribution(),
                'average_similarity_score': self._calculate_average_similarity_score(),
                'high_confidence_relationships': self._count_high_confidence_relationships()
            }
            
        except Exception as e:
            logger.error(f"Error getting similarity metrics: {e}")
            return {}

    def _get_similarity_type_distribution(self) -> Dict[str, int]:
        """Get distribution of similarity types."""
        try:
            distribution = {}
            
            for edge_data in self.relationship_graph.edges(data=True):
                similarity_type = edge_data[2].get('similarity_type', 'unknown')
                distribution[similarity_type] = distribution.get(similarity_type, 0) + 1
            
            return distribution
            
        except Exception as e:
            logger.warning(f"Error getting similarity type distribution: {e}")
            return {}

    def _calculate_average_similarity_score(self) -> float:
        """Calculate average similarity score across all relationships."""
        try:
            if not self.relationship_graph.edges():
                return 0.0
            
            scores = []
            for edge_data in self.relationship_graph.edges(data=True):
                score = edge_data[2].get('similarity_score', 0.0)
                if score > 0:
                    scores.append(score)
            
            return np.mean(scores) if scores else 0.0
            
        except Exception as e:
            logger.warning(f"Error calculating average similarity score: {e}")
            return 0.0

    def _count_high_confidence_relationships(self) -> int:
        """Count relationships with high confidence scores."""
        try:
            high_confidence_count = 0
            
            for edge_data in self.relationship_graph.edges(data=True):
                confidence = edge_data[2].get('confidence', 0.0)
                if confidence >= 0.8:
                    high_confidence_count += 1
            
            return high_confidence_count
            
        except Exception as e:
            logger.warning(f"Error counting high confidence relationships: {e}")
            return 0

# Global instance
parts_similarity_engine = PartsSimilarityEngine()