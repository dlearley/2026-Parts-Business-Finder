"""
Natural Language Query (NLQ) Service for intelligent search understanding.
"""
from typing import Dict, List, Optional, Any, Tuple
import re
import json
import time
from datetime import datetime
from dataclasses import dataclass
from enum import Enum

import numpy as np
from transformers import AutoTokenizer, AutoModel
from sentence_transformers import SentenceTransformer
import torch
from loguru import logger

@dataclass
class QueryEntity:
    """Represents an extracted entity from a natural language query."""
    text: str
    entity_type: str
    value: Any
    confidence: float
    start_pos: int
    end_pos: int

@dataclass
class QueryIntent:
    """Represents the intent classification of a query."""
    intent: str
    confidence: float
    sub_intent: Optional[str] = None

@dataclass
class ParsedQuery:
    """Represents a fully parsed natural language query."""
    original: str
    intent: QueryIntent
    entities: List[QueryEntity]
    structured_filters: Dict[str, Any]
    confidence_score: float
    processing_time_ms: int
    suggestions: List[str] = None

class NLQService:
    """Service for processing natural language queries and converting them to structured searches."""
    
    def __init__(self):
        # Load models
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        logger.info(f"Using device: {self.device}")
        
        # Load sentence transformer for semantic similarity
        try:
            self.sentence_model = SentenceTransformer('all-MiniLM-L6-v2')
            logger.info("Loaded sentence transformer model")
        except Exception as e:
            logger.warning(f"Could not load sentence transformer: {e}")
            self.sentence_model = None
        
        # Intent classification patterns
        self.intent_patterns = {
            'search': [
                r'\b(find|search|look|get|show|need|want|looking for)\b',
                r'\b(part|component|item|product|hardware)\b',
                r'\b(relay|switch|sensor|connector|resistor|capacitor)\b'
            ],
            'filter': [
                r'\b(filter|refine|narrow|with|under|over|from|to|by)\b',
                r'\b(price|cost|voltage|amperage|wattage|frequency)\b',
                r'\b(small|large|miniature|standard|large)\b'
            ],
            'compare': [
                r'\b(compare|vs|versus|difference|better|worse)\b',
                r'\b(alternative|substitute|similar)\b',
                r'\b(option|choice|model|brand)\b'
            ],
            'identify': [
                r'\b(identify|what is|which is|tell me about)\b',
                r'\b(description|specification|spec|details)\b',
                r'\b(this|that|these|those)\b'
            ],
            'recommend': [
                r'\b(recommend|suggest|advise|best|top)\b',
                r'\b(good|better|best|high quality|reliable)\b',
                r'\b(popular|trending|common)\b'
            ]
        }
        
        # Entity extraction patterns
        self.entity_patterns = {
            'voltage': [
                r'\b(\d+(?:\.\d+)?)\s*v(?:olt)?s?\b',
                r'\b(\d+(?:\.\d+)?)\s*v\b',
                r'\b(\d+(?:\.\d+)?)\s*volt\b'
            ],
            'current': [
                r'\b(\d+(?:\.\d+)?)\s*a(?:mp(?:ere)?s?)?\b',
                r'\b(\d+(?:\.\d+)?)\s*a\b'
            ],
            'power': [
                r'\b(\d+(?:\.\d+)?)\s*w(?:att)?s?\b',
                r'\b(\d+(?:\.\d+)?)\s*w\b'
            ],
            'resistance': [
                r'\b(\d+(?:\.\d+)?)\s*(?:ohm|ohms|Ω)\b',
                r'\b(\d+(?:\.\d+)?)\s*k(?:ohm|ohms)?\b',
                r'\b(\d+(?:\.\d+)?)\s*m(?:ohm|ohms)?\b'
            ],
            'frequency': [
                r'\b(\d+(?:\.\d+)?)\s*hz\b',
                r'\b(\d+(?:\.\d+)?)\s*khz\b',
                r'\b(\d+(?:\.\d+)?)\s*mhz\b',
                r'\b(\d+(?:\.\d+)?)\s*ghz\b'
            ],
            'temperature': [
                r'\b(\d+(?:\.\d+)?)\s*(?:deg|degree|°)?c\b',
                r'\b(\d+(?:\.\d+)?)\s*(?:deg|degree|°)?f\b'
            ],
            'size': [
                r'\b(\d+(?:\.\d+)?)\s*(?:mm|cm|m|in|inch|inches)\b',
                r'\b(\d+(?:\.\d+)?)\s*mm\b',
                r'\b\d+x\d+(?:\.\d+)?\b'  # e.g., 10x15mm
            ],
            'weight': [
                r'\b(\d+(?:\.\d+)?)\s*(?:g|gram|grams|kg|kilogram)\b',
                r'\b(\d+(?:\.\d+)?)\s*(?:oz|ounce|ounces|lb|pound|pounds)\b'
            ],
            'manufacturer': [
                r'\b(?:by|from)\s+(\w+(?:\s+\w+)*?)\b',
                r'\b(\w+(?:\s+\w+)*?)\s+(?:brand|manufacturer|make)\b'
            ],
            'price_range': [
                r'\b(?:under|below|less than|<\s*)(\d+(?:\.\d+)?)\b',
                r'\b(?:over|above|more than|>\s*)(\d+(?:\.\d+)?)\b',
                r'\b(?:between|range|from)\s+(\d+(?:\.\d+)?)\s*(?:to|-|and)\s+(\d+(?:\.\d+)?)\b'
            ]
        }
        
        # Synonym mapping
        self.synonyms = {
            'relay': ['switch', 'contactor', 'relay switch'],
            'resistor': ['resistance', 'resistive'],
            'capacitor': ['cap', 'condenser'],
            'connector': ['plug', 'socket', 'jack'],
            'sensor': ['detector', 'transducer'],
            'led': ['light emitting diode', 'indicator'],
            'diode': ['rectifier', 'valve'],
            'transistor': ['amplifier', 'switching device'],
            'voltage': ['v', 'volt', 'volts'],
            'current': ['a', 'amp', 'amps', 'amperage'],
            'power': ['w', 'watt', 'watts'],
            'frequency': ['hz', 'frequency'],
            'resistance': ['ohm', 'ohms', 'resistivity']
        }
        
        # Part type keywords for better classification
        self.part_types = {
            'electronic_component': [
                'resistor', 'capacitor', 'inductor', 'diode', 'transistor',
                'ic', 'integrated circuit', 'led', 'sensor', 'connector'
            ],
            'mechanical_part': [
                'screw', 'bolt', 'nut', 'washer', 'bracket', 'mount', 'gear'
            ],
            'tool': [
                'wrench', 'screwdriver', 'pliers', 'meter', 'multimeter'
            ],
            'cable': [
                'wire', 'cable', 'cord', 'harness', 'bus'
            ],
            'power_component': [
                'power supply', 'battery', 'transformer', 'converter'
            ]
        }

    def process_query(self, query: str, user_context: Optional[Dict] = None) -> ParsedQuery:
        """Process a natural language query and return structured search filters."""
        start_time = time.time()
        
        try:
            # Clean and normalize query
            cleaned_query = self._clean_query(query)
            
            # Classify intent
            intent = self._classify_intent(cleaned_query)
            
            # Extract entities
            entities = self._extract_entities(cleaned_query)
            
            # Expand synonyms
            expanded_query = self._expand_synonyms(cleaned_query, entities)
            
            # Build structured filters
            structured_filters = self._build_structured_filters(entities, expanded_query)
            
            # Calculate confidence score
            confidence_score = self._calculate_confidence(intent, entities, structured_filters)
            
            # Generate suggestions
            suggestions = self._generate_suggestions(cleaned_query, intent, entities)
            
            processing_time_ms = int((time.time() - start_time) * 1000)
            
            return ParsedQuery(
                original=query,
                intent=intent,
                entities=entities,
                structured_filters=structured_filters,
                confidence_score=confidence_score,
                processing_time_ms=processing_time_ms,
                suggestions=suggestions
            )
            
        except Exception as e:
            logger.error(f"Error processing query '{query}': {e}")
            processing_time_ms = int((time.time() - start_time) * 1000)
            
            return ParsedQuery(
                original=query,
                intent=QueryIntent("unknown", 0.0),
                entities=[],
                structured_filters={},
                confidence_score=0.0,
                processing_time_ms=processing_time_ms,
                suggestions=["Try using more specific terms like 'relay 5V' or 'resistor 10k ohm'"]
            )

    def _clean_query(self, query: str) -> str:
        """Clean and normalize the query text."""
        # Remove extra whitespace
        cleaned = re.sub(r'\s+', ' ', query.strip())
        
        # Convert to lowercase for processing
        cleaned = cleaned.lower()
        
        # Remove special characters but keep numbers and common symbols
        cleaned = re.sub(r'[^\w\s\-\+\.\,\:]', '', cleaned)
        
        return cleaned

    def _classify_intent(self, query: str) -> QueryIntent:
        """Classify the intent of the query using pattern matching."""
        scores = {}
        
        for intent, patterns in self.intent_patterns.items():
            score = 0
            for pattern in patterns:
                matches = re.findall(pattern, query)
                score += len(matches)
            scores[intent] = score
        
        if not scores or max(scores.values()) == 0:
            # Default to search intent if no clear pattern
            return QueryIntent("search", 0.5)
        
        # Find the intent with highest score
        best_intent = max(scores, key=scores.get)
        confidence = min(scores[best_intent] / max(1, len(query.split())), 1.0)
        
        # Determine sub-intent based on specific patterns
        sub_intent = None
        if best_intent == "search":
            if any(word in query for word in ["similar", "alternative", "like"]):
                sub_intent = "similarity_search"
            elif any(word in query for word in ["part number", "sku", "code"]):
                sub_intent = "part_lookup"
            elif any(word in query for word in ["cheapest", "lowest price", "expensive"]):
                sub_intent = "price_search"
            else:
                sub_intent = "general_search"
        
        return QueryIntent(best_intent, confidence, sub_intent)

    def _extract_entities(self, query: str) -> List[QueryEntity]:
        """Extract entities from the query using regex patterns."""
        entities = []
        
        for entity_type, patterns in self.entity_patterns.items():
            for pattern in patterns:
                matches = re.finditer(pattern, query, re.IGNORECASE)
                for match in matches:
                    try:
                        # Parse the value based on entity type
                        value = self._parse_entity_value(entity_type, match.group())
                        
                        entities.append(QueryEntity(
                            text=match.group(),
                            entity_type=entity_type,
                            value=value,
                            confidence=0.8,  # Base confidence for regex match
                            start_pos=match.start(),
                            end_pos=match.end()
                        ))
                    except Exception as e:
                        logger.warning(f"Could not parse entity value: {e}")
                        continue
        
        # Extract part types
        part_types_found = []
        for part_type, keywords in self.part_types.items():
            for keyword in keywords:
                if keyword in query:
                    part_types_found.append(part_type)
                    entities.append(QueryEntity(
                        text=keyword,
                        entity_type="part_type",
                        value=part_type,
                        confidence=0.9,
                        start_pos=query.find(keyword),
                        end_pos=query.find(keyword) + len(keyword)
                    ))
        
        return entities

    def _parse_entity_value(self, entity_type: str, text: str) -> Any:
        """Parse entity text into appropriate value type."""
        # Remove the unit/keyword part to get just the number
        number_part = re.sub(r'[a-zA-Z°\s]+', '', text)
        
        try:
            if entity_type in ['voltage', 'current', 'power', 'resistance', 'frequency', 'temperature', 'size', 'weight']:
                return float(number_part)
            elif entity_type == 'price_range':
                # Extract numbers from price range
                numbers = re.findall(r'\d+(?:\.\d+)?', text)
                if len(numbers) == 1:
                    return float(numbers[0])
                elif len(numbers) == 2:
                    return {'min': float(numbers[0]), 'max': float(numbers[1])}
            else:
                return text.lower().strip()
        except ValueError:
            return text.strip()
        
        return text

    def _expand_synonyms(self, query: str, entities: List[QueryEntity]) -> str:
        """Expand synonyms in the query."""
        expanded_query = query
        
        for entity in entities:
            if entity.entity_type == "part_type" and entity.text in self.synonyms:
                synonyms = self.synonyms[entity.text]
                expanded_query += " " + " ".join(synonyms[:2])  # Add first 2 synonyms
        
        return expanded_query

    def _build_structured_filters(self, entities: List[QueryEntity], query: str) -> Dict[str, Any]:
        """Build structured filters from extracted entities."""
        filters = {
            'text_search': [],
            'part_types': [],
            'specifications': {},
            'manufacturer': None,
            'price_range': None,
            'size': None,
            'weight': None
        }
        
        for entity in entities:
            if entity.entity_type == "part_type":
                filters['part_types'].append(entity.value)
                filters['text_search'].append(entity.text)
            
            elif entity.entity_type in ['voltage', 'current', 'power', 'resistance', 'frequency', 'temperature']:
                filters['specifications'][entity.entity_type] = entity.value
            
            elif entity.entity_type == "manufacturer":
                filters['manufacturer'] = entity.value
            
            elif entity.entity_type == "price_range":
                filters['price_range'] = entity.value
            
            elif entity.entity_type == "size":
                filters['size'] = entity.value
            
            elif entity.entity_type == "weight":
                filters['weight'] = entity.value
        
        # Add remaining text as general search terms
        if filters['text_search']:
            remaining_text = query
            for entity in entities:
                remaining_text = remaining_text.replace(entity.text, '', 1)
            remaining_text = re.sub(r'\s+', ' ', remaining_text).strip()
            if remaining_text:
                filters['text_search'].append(remaining_text)
        
        return filters

    def _calculate_confidence(self, intent: QueryIntent, entities: List[QueryEntity], 
                            filters: Dict[str, Any]) -> float:
        """Calculate overall confidence score for the parsing."""
        confidence_factors = []
        
        # Intent confidence
        confidence_factors.append(intent.confidence)
        
        # Entity extraction confidence
        if entities:
            avg_entity_confidence = sum(e.confidence for e in entities) / len(entities)
            confidence_factors.append(avg_entity_confidence)
        
        # Query structure confidence
        structure_bonus = 0
        if filters.get('part_types'):
            structure_bonus += 0.1
        if filters.get('specifications'):
            structure_bonus += 0.1
        if filters.get('manufacturer'):
            structure_bonus += 0.05
        
        confidence_factors.append(structure_bonus)
        
        # Calculate weighted average
        return min(sum(confidence_factors) / len(confidence_factors), 1.0)

    def _generate_suggestions(self, query: str, intent: QueryIntent, entities: List[QueryEntity]) -> List[str]:
        """Generate suggestions for query refinement."""
        suggestions = []
        
        # Based on intent
        if intent.intent == "search" and intent.confidence < 0.7:
            suggestions.append("Try being more specific about the part type (e.g., 'relay', 'resistor', 'connector')")
        
        # Based on missing specifications
        entity_types = {e.entity_type for e in entities}
        if 'voltage' not in entity_types and any(word in query for word in ['electronic', 'electrical', 'circuit']):
            suggestions.append("Consider specifying voltage requirements (e.g., '5V', '12V', '24V')")
        
        if 'size' not in entity_types and any(word in query for word in ['mechanical', 'hardware']):
            suggestions.append("You might want to specify size requirements (e.g., '10mm', 'standard size')")
        
        # General suggestions
        if len(entities) < 2:
            suggestions.append("Add more details like manufacturer, specifications, or price range")
        
        # Part-specific suggestions
        part_types = {e.value for e in entities if e.entity_type == "part_type"}
        if 'relay' in part_types:
            suggestions.append("For relays, specify: voltage (5V, 12V), current rating, and number of contacts")
        
        return suggestions[:3]  # Limit to 3 suggestions

    def semantic_search(self, query: str, candidate_parts: List[Dict]) -> List[Dict]:
        """Perform semantic similarity search using embeddings."""
        if not self.sentence_model:
            return []
        
        try:
            # Get query embedding
            query_embedding = self.sentence_model.encode([query])
            
            # Get part embeddings
            part_texts = []
            for part in candidate_parts:
                # Combine relevant text fields for embedding
                text = f"{part.get('name', '')} {part.get('description', '')}"
                part_texts.append(text)
            
            if not part_texts:
                return []
            
            part_embeddings = self.sentence_model.encode(part_texts)
            
            # Calculate cosine similarities
            similarities = np.dot(part_embeddings, query_embedding.T).flatten()
            
            # Rank parts by similarity
            ranked_parts = []
            for i, (part, similarity) in enumerate(zip(candidate_parts, similarities)):
                part['similarity_score'] = float(similarity)
                ranked_parts.append(part)
            
            # Sort by similarity score
            ranked_parts.sort(key=lambda x: x.get('similarity_score', 0), reverse=True)
            
            return ranked_parts
            
        except Exception as e:
            logger.error(f"Error in semantic search: {e}")
            return []

    def convert_to_elasticsearch_query(self, parsed_query: ParsedQuery) -> Dict[str, Any]:
        """Convert parsed query to Elasticsearch DSL."""
        es_query = {
            "query": {
                "bool": {
                    "must": [],
                    "filter": [],
                    "should": []
                }
            },
            "highlight": {
                "fields": {
                    "name": {},
                    "description": {}
                }
            }
        }
        
        # Add text search
        text_search_terms = parsed_query.structured_filters.get('text_search', [])
        if text_search_terms:
            should_clauses = []
            for term in text_search_terms:
                if term.strip():
                    should_clauses.append({
                        "multi_match": {
                            "query": term,
                            "fields": ["name^2", "description", "manufacturer"],
                            "type": "best_fields",
                            "fuzziness": "AUTO"
                        }
                    })
            
            if should_clauses:
                es_query["query"]["bool"]["should"] = should_clauses
                es_query["query"]["bool"]["minimum_should_match"] = 1
        
        # Add part type filter
        part_types = parsed_query.structured_filters.get('part_types', [])
        if part_types:
            es_query["query"]["bool"]["filter"].append({
                "terms": {"category": part_types}
            })
        
        # Add specifications filters
        specifications = parsed_query.structured_filters.get('specifications', {})
        for spec_name, spec_value in specifications.items():
            if isinstance(spec_value, (int, float)):
                es_query["query"]["bool"]["filter"].append({
                    "range": {f"specifications.{spec_name}": {"gte": spec_value * 0.9, "lte": spec_value * 1.1}}
                })
        
        # Add manufacturer filter
        manufacturer = parsed_query.structured_filters.get('manufacturer')
        if manufacturer:
            es_query["query"]["bool"]["filter"].append({
                "term": {"manufacturer.keyword": manufacturer}
            })
        
        # Add price range filter
        price_range = parsed_query.structured_filters.get('price_range')
        if price_range:
            if isinstance(price_range, dict):
                es_query["query"]["bool"]["filter"].append({
                    "range": {"price": {"gte": price_range.get('min'), "lte": price_range.get('max')}}
                })
            elif isinstance(price_range, (int, float)):
                es_query["query"]["bool"]["filter"].append({
                    "range": {"price": {"lte": price_range}}
                })
        
        # Add size and weight filters
        size = parsed_query.structured_filters.get('size')
        if size:
            es_query["query"]["bool"]["filter"].append({
                "range": {"dimensions": {"gte": size * 0.8, "lte": size * 1.2}}
            })
        
        weight = parsed_query.structured_filters.get('weight')
        if weight:
            es_query["query"]["bool"]["filter"].append({
                "range": {"weight": {"gte": weight * 0.8, "lte": weight * 1.2}}
            })
        
        # Set size and sort
        es_query["size"] = 20
        es_query["sort"] = [{"_score": {"order": "desc"}}, {"_id": {"order": "asc"}}]
        
        return es_query

    def evaluate_query_performance(self, query_id: str, feedback_data: Dict[str, Any]) -> Dict[str, float]:
        """Evaluate and store query performance metrics."""
        metrics = {}
        
        # User satisfaction
        if 'user_rating' in feedback_data:
            metrics['user_satisfaction'] = feedback_data['user_rating']
        
        # Result relevance
        if 'relevant_results' in feedback_data and 'total_results' in feedback_data:
            metrics['precision'] = feedback_data['relevant_results'] / feedback_data['total_results']
        
        # Click-through rate
        if 'clicked' in feedback_data and 'shown' in feedback_data:
            metrics['click_through_rate'] = feedback_data['clicked'] / feedback_data['shown']
        
        # Conversion rate
        if 'converted' in feedback_data and 'clicked' in feedback_data:
            metrics['conversion_rate'] = feedback_data['converted'] / feedback_data['clicked']
        
        return metrics

# Global instance
nlq_service = NLQService()