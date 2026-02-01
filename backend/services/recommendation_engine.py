"""
Advanced Recommendation Engine Service using deep learning collaborative filtering.
"""
from typing import Dict, List, Optional, Any, Tuple
import time
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from dataclasses import dataclass
import pickle
import json

import torch
import torch.nn as nn
import torch.optim as optim
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics.pairwise import cosine_similarity
from loguru import logger

@dataclass
class RecommendationContext:
    """Context information for generating recommendations."""
    user_id: Optional[str] = None
    current_part_id: Optional[str] = None
    session_id: Optional[str] = None
    time_context: Optional[datetime] = None
    user_industry: Optional[str] = None
    browsing_history: Optional[List[str]] = None

@dataclass
class RecommendationResult:
    """Result of recommendation generation."""
    recommendations: List[Dict[str, Any]]
    recommendation_type: str
    confidence: float
    explanation: str
    generation_time_ms: int

class CollaborativeFilteringModel(nn.Module):
    """Deep neural network for collaborative filtering."""
    
    def __init__(self, num_users: int, num_parts: int, embedding_dim: int = 50, 
                 hidden_dims: List[int] = None):
        super(CollaborativeFilteringModel, self).__init__()
        
        self.num_users = num_users
        self.num_parts = num_parts
        self.embedding_dim = embedding_dim
        
        if hidden_dims is None:
            hidden_dims = [128, 64, 32]
        
        # User and item embeddings
        self.user_embedding = nn.Embedding(num_users, embedding_dim)
        self.item_embedding = nn.Embedding(num_parts, embedding_dim)
        
        # Bias terms
        self.user_bias = nn.Embedding(num_users, 1)
        self.item_bias = nn.Embedding(num_parts, 1)
        self.global_bias = nn.Parameter(torch.zeros(1))
        
        # Neural network layers
        layers = []
        input_dim = embedding_dim * 2  # Concatenated user and item embeddings
        
        for hidden_dim in hidden_dims:
            layers.extend([
                nn.Linear(input_dim, hidden_dim),
                nn.ReLU(),
                nn.Dropout(0.2)
            ])
            input_dim = hidden_dim
        
        layers.append(nn.Linear(input_dim, 1))
        self.layers = nn.Sequential(*layers)
        
        # Initialize weights
        self._init_weights()
    
    def _init_weights(self):
        """Initialize neural network weights."""
        for module in self.modules():
            if isinstance(module, nn.Linear):
                nn.init.xavier_uniform_(module.weight)
                nn.init.zeros_(module.bias)
            elif isinstance(module, nn.Embedding):
                nn.init.normal_(module.weight, std=0.1)
    
    def forward(self, user_ids: torch.Tensor, item_ids: torch.Tensor) -> torch.Tensor:
        """Forward pass through the network."""
        # Get embeddings
        user_emb = self.user_embedding(user_ids)
        item_emb = self.item_embedding(item_ids)
        
        # Concatenate embeddings
        x = torch.cat([user_emb, item_emb], dim=1)
        
        # Pass through network
        x = self.layers(x)
        
        # Add bias terms
        user_bias = self.user_bias(user_ids).squeeze()
        item_bias = self.item_bias(item_ids).squeeze()
        
        x = x + user_bias + item_bias + self.global_bias
        
        return x

class RecommendationEngine:
    """Advanced recommendation engine with deep learning and context awareness."""
    
    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        logger.info(f"Recommendation engine using device: {self.device}")
        
        # Model components
        self.model = None
        self.user_scaler = StandardScaler()
        self.item_scaler = StandardScaler()
        self.is_trained = False
        
        # Data storage
        self.user_to_id = {}
        self.part_to_id = {}
        self.id_to_user = {}
        self.id_to_part = {}
        
        # Context and behavioral data
        self.user_profiles = {}
        self.item_profiles = {}
        self.behavior_matrix = None
        
        # Recommendation parameters
        self.embedding_dim = 50
        self.hidden_dims = [128, 64, 32]
        self.batch_size = 512
        self.learning_rate = 0.001
        self.num_epochs = 100
        
        # Cold start handling
        self.popularity_scores = {}
        self.recent_items = []
        self.trending_items = {}
        
        # Context awareness
        self.temporal_patterns = {}
        self.industry_patterns = {}
        
    def initialize_data(self, users: List[Dict], parts: List[Dict], 
                       behaviors: List[Dict]) -> None:
        """Initialize recommendation engine with data."""
        try:
            logger.info("Initializing recommendation engine data...")
            
            # Create mappings
            self.user_to_id = {user['id']: i for i, user in enumerate(users)}
            self.part_to_id = {part['id']: i for i, part in enumerate(parts)}
            self.id_to_user = {i: user['id'] for user, i in zip(users, self.user_to_id.values())}
            self.id_to_part = {i: part['id'] for part, i in zip(parts, self.part_to_id.values())}
            
            # Build user profiles
            self._build_user_profiles(users, behaviors)
            
            # Build item profiles
            self._build_item_profiles(parts, behaviors)
            
            # Build behavior matrix
            self._build_behavior_matrix(behaviors)
            
            # Calculate popularity and trending scores
            self._calculate_popularity_scores(behaviors)
            
            # Extract temporal patterns
            self._extract_temporal_patterns(behaviors)
            
            logger.info(f"Initialized with {len(users)} users and {len(parts)} parts")
            
        except Exception as e:
            logger.error(f"Error initializing recommendation engine: {e}")
            raise
    
    def _build_user_profiles(self, users: List[Dict], behaviors: List[Dict]) -> None:
        """Build comprehensive user profiles."""
        try:
            for user in users:
                user_id = user['id']
                
                # Basic profile
                profile = {
                    'id': user_id,
                    'industry': user.get('industry'),
                    'company_size': user.get('company_size'),
                    'embedding_vector': user.get('embedding_vector'),
                    'behavior_counts': {'view': 0, 'click': 0, 'purchase': 0, 'rating': 0},
                    'preferred_categories': {},
                    'price_range': {'min': float('inf'), 'max': 0},
                    'preferred_manufacturers': {},
                    'recent_interactions': []
                }
                
                # Add behavior patterns
                user_behaviors = [b for b in behaviors if b.get('user_id') == user_id]
                
                for behavior in user_behaviors:
                    behavior_type = behavior.get('behavior_type')
                    if behavior_type in profile['behavior_counts']:
                        profile['behavior_counts'][behavior_type] += 1
                    
                    # Track preferences
                    if behavior_type in ['click', 'purchase'] and behavior.get('part_id'):
                        part_id = behavior['part_id']
                        profile['recent_interactions'].append({
                            'part_id': part_id,
                            'behavior_type': behavior_type,
                            'timestamp': behavior.get('created_at'),
                            'value': behavior.get('value')
                        })
                
                # Calculate preferences
                self._calculate_user_preferences(profile)
                
                self.user_profiles[user_id] = profile
                
        except Exception as e:
            logger.error(f"Error building user profiles: {e}")
    
    def _build_item_profiles(self, parts: List[Dict], behaviors: List[Dict]) -> None:
        """Build comprehensive item profiles."""
        try:
            for part in parts:
                part_id = part['id']
                
                # Basic profile
                profile = {
                    'id': part_id,
                    'category': part.get('category'),
                    'subcategory': part.get('subcategory'),
                    'manufacturer': part.get('manufacturer'),
                    'price': part.get('price'),
                    'specifications': part.get('specifications', {}),
                    'embedding_vector': part.get('embedding_vector'),
                    'interaction_count': 0,
                    'conversion_rate': 0.0,
                    'average_rating': 0.0,
                    'view_to_purchase_ratio': 0.0,
                    'co_occurrence': {},
                    'seasonal_score': {},
                    'trending_score': 0.0
                }
                
                # Add interaction statistics
                part_behaviors = [b for b in behaviors if b.get('part_id') == part_id]
                
                views = sum(1 for b in part_behaviors if b.get('behavior_type') == 'view')
                purchases = sum(1 for b in part_behaviors if b.get('behavior_type') == 'purchase')
                ratings = [b.get('value') for b in part_behaviors if b.get('behavior_type') == 'rating' and b.get('value')]
                
                profile['interaction_count'] = len(part_behaviors)
                profile['view_to_purchase_ratio'] = purchases / max(views, 1)
                profile['average_rating'] = np.mean(ratings) if ratings else 0.0
                
                # Calculate conversion rate
                profile['conversion_rate'] = purchases / max(views + purchases, 1)
                
                self.item_profiles[part_id] = profile
                
        except Exception as e:
            logger.error(f"Error building item profiles: {e}")
    
    def _build_behavior_matrix(self, behaviors: List[Dict]) -> None:
        """Build user-item behavior matrix for collaborative filtering."""
        try:
            logger.info("Building behavior matrix...")
            
            # Create behavior matrix
            matrix_data = []
            for behavior in behaviors:
                user_id = behavior.get('user_id')
                part_id = behavior.get('part_id')
                behavior_type = behavior.get('behavior_type')
                
                if user_id in self.user_to_id and part_id in self.part_to_id:
                    user_idx = self.user_to_id[user_id]
                    part_idx = self.part_to_id[part_id]
                    
                    # Convert behavior to rating score
                    score = self._behavior_to_score(behavior_type, behavior.get('value'))
                    
                    matrix_data.append((user_idx, part_idx, score))
            
            # Create sparse matrix representation
            if matrix_data:
                user_indices, item_indices, scores = zip(*matrix_data)
                self.behavior_matrix = {
                    'user_indices': np.array(user_indices),
                    'item_indices': np.array(item_indices),
                    'scores': np.array(scores)
                }
                logger.info(f"Built behavior matrix with {len(matrix_data)} interactions")
            else:
                logger.warning("No behavior data found for matrix")
                
        except Exception as e:
            logger.error(f"Error building behavior matrix: {e}")
    
    def _behavior_to_score(self, behavior_type: str, value: Optional[float]) -> float:
        """Convert user behavior to rating score."""
        behavior_scores = {
            'view': 1.0,
            'click': 2.0,
            'bookmark': 3.0,
            'rating': 4.0,
            'purchase': 5.0
        }
        
        base_score = behavior_scores.get(behavior_type, 1.0)
        
        # Adjust for explicit ratings
        if behavior_type == 'rating' and value is not None:
            base_score = max(1.0, min(5.0, value))
        
        return base_score
    
    def _calculate_user_preferences(self, profile: Dict[str, Any]) -> None:
        """Calculate user preferences from behavior data."""
        try:
            interactions = profile.get('recent_interactions', [])
            
            # Category preferences
            category_counts = {}
            manufacturer_counts = {}
            price_range = {'min': float('inf'), 'max': 0}
            
            for interaction in interactions:
                # This would need part details to calculate properly
                # For now, just track the count
                pass
            
            profile['preferred_categories'] = category_counts
            profile['preferred_manufacturers'] = manufacturer_counts
            profile['price_range'] = price_range
            
        except Exception as e:
            logger.warning(f"Error calculating user preferences: {e}")
    
    def _calculate_popularity_scores(self, behaviors: List[Dict]) -> None:
        """Calculate item popularity scores."""
        try:
            part_interactions = {}
            
            # Count interactions per part
            for behavior in behaviors:
                part_id = behavior.get('part_id')
                if part_id:
                    if part_id not in part_interactions:
                        part_interactions[part_id] = {'views': 0, 'purchases': 0}
                    
                    behavior_type = behavior.get('behavior_type')
                    if behavior_type == 'view':
                        part_interactions[part_id]['views'] += 1
                    elif behavior_type == 'purchase':
                        part_interactions[part_id]['purchases'] += 1
            
            # Calculate popularity score (purchases weighted more than views)
            for part_id, counts in part_interactions.items():
                popularity = counts['purchases'] * 2 + counts['views']
                self.popularity_scores[part_id] = popularity
            
            logger.info(f"Calculated popularity scores for {len(part_interactions)} parts")
            
        except Exception as e:
            logger.error(f"Error calculating popularity scores: {e}")
    
    def _extract_temporal_patterns(self, behaviors: List[Dict]) -> None:
        """Extract temporal patterns for time-aware recommendations."""
        try:
            hourly_patterns = {}
            daily_patterns = {}
            monthly_patterns = {}
            
            for behavior in behaviors:
                timestamp = behavior.get('created_at')
                if timestamp:
                    # Assuming timestamp is datetime object
                    hour = timestamp.hour
                    day = timestamp.weekday()
                    month = timestamp.month
                    
                    part_id = behavior.get('part_id')
                    if part_id:
                        # Track which parts are popular at different times
                        if hour not in hourly_patterns:
                            hourly_patterns[hour] = {}
                        if part_id not in hourly_patterns[hour]:
                            hourly_patterns[hour][part_id] = 0
                        hourly_patterns[hour][part_id] += 1
                        
                        # Similar for daily and monthly
                        # ... (similar pattern for daily_patterns and monthly_patterns)
            
            self.temporal_patterns = {
                'hourly': hourly_patterns,
                'daily': daily_patterns,
                'monthly': monthly_patterns
            }
            
        except Exception as e:
            logger.warning(f"Error extracting temporal patterns: {e}")
    
    def train_model(self) -> Dict[str, float]:
        """Train the collaborative filtering model."""
        try:
            if not self.behavior_matrix:
                logger.error("No behavior matrix available for training")
                return {}
            
            logger.info("Starting model training...")
            
            # Prepare training data
            user_indices = self.behavior_matrix['user_indices']
            item_indices = self.behavior_matrix['item_indices']
            scores = self.behavior_matrix['scores']
            
            # Normalize scores
            scores = self.user_scaler.fit_transform(scores.reshape(-1, 1)).flatten()
            
            # Create model
            num_users = len(self.user_to_id)
            num_parts = len(self.part_to_id)
            
            self.model = CollaborativeFilteringModel(
                num_users=num_users,
                num_parts=num_parts,
                embedding_dim=self.embedding_dim,
                hidden_dims=self.hidden_dims
            ).to(self.device)
            
            # Prepare data
            dataset = torch.utils.data.TensorDataset(
                torch.LongTensor(user_indices),
                torch.LongTensor(item_indices),
                torch.FloatTensor(scores)
            )
            
            train_loader = torch.utils.data.DataLoader(
                dataset, batch_size=self.batch_size, shuffle=True
            )
            
            # Setup optimizer and loss
            optimizer = optim.Adam(self.model.parameters(), lr=self.learning_rate)
            criterion = nn.MSELoss()
            
            # Training loop
            self.model.train()
            total_loss = 0
            num_batches = 0
            
            for epoch in range(self.num_epochs):
                epoch_loss = 0
                num_batches_in_epoch = 0
                
                for batch_user, batch_item, batch_score in train_loader:
                    batch_user = batch_user.to(self.device)
                    batch_item = batch_item.to(self.device)
                    batch_score = batch_score.to(self.device)
                    
                    # Forward pass
                    optimizer.zero_grad()
                    predictions = self.model(batch_user, batch_item).squeeze()
                    loss = criterion(predictions, batch_score)
                    
                    # Backward pass
                    loss.backward()
                    optimizer.step()
                    
                    epoch_loss += loss.item()
                    num_batches_in_epoch += 1
                
                avg_epoch_loss = epoch_loss / max(num_batches_in_epoch, 1)
                total_loss += avg_epoch_loss
                num_batches += 1
                
                if (epoch + 1) % 20 == 0:
                    logger.info(f"Epoch {epoch + 1}/{self.num_epochs}, Loss: {avg_epoch_loss:.4f}")
            
            avg_loss = total_loss / max(num_batches, 1)
            self.is_trained = True
            
            logger.info(f"Model training completed. Average loss: {avg_loss:.4f}")
            
            return {
                'training_loss': avg_loss,
                'epochs_completed': self.num_epochs,
                'num_users': num_users,
                'num_parts': num_parts,
                'num_interactions': len(user_indices)
            }
            
        except Exception as e:
            logger.error(f"Error training model: {e}")
            raise
    
    def get_recommendations(self, context: RecommendationContext, 
                          num_recommendations: int = 10) -> RecommendationResult:
        """Generate personalized recommendations."""
        start_time = time.time()
        
        try:
            recommendations = []
            explanation = ""
            confidence = 0.0
            
            # Handle different recommendation scenarios
            if context.user_id and context.current_part_id:
                # Item-to-item recommendations
                recommendations = self._get_similar_items(
                    context.current_part_id, num_recommendations
                )
                explanation = f"Items similar to your current selection"
                confidence = 0.8
                
            elif context.user_id:
                # User-based recommendations
                recommendations = self._get_user_recommendations(
                    context.user_id, num_recommendations
                )
                explanation = "Personalized recommendations based on your preferences"
                confidence = 0.9
                
            elif context.browsing_history:
                # Session-based recommendations
                recommendations = self._get_session_recommendations(
                    context.browsing_history, num_recommendations
                )
                explanation = "Based on your current browsing session"
                confidence = 0.7
            else:
                # Cold start: trending/popular items
                recommendations = self._get_trending_recommendations(num_recommendations)
                explanation = "Trending and popular items"
                confidence = 0.5
            
            # Apply diversity and context filtering
            recommendations = self._apply_diversity_filter(recommendations, num_recommendations)
            recommendations = self._apply_context_filter(recommendations, context)
            
            # Sort by score and confidence
            recommendations.sort(key=lambda x: x.get('score', 0) * x.get('confidence', 1), reverse=True)
            
            generation_time = int((time.time() - start_time) * 1000)
            
            return RecommendationResult(
                recommendations=recommendations[:num_recommendations],
                recommendation_type="collaborative_filtering",
                confidence=confidence,
                explanation=explanation,
                generation_time_ms=generation_time
            )
            
        except Exception as e:
            logger.error(f"Error generating recommendations: {e}")
            generation_time = int((time.time() - start_time) * 1000)
            
            # Fallback to popular items
            fallback_recs = self._get_trending_recommendations(num_recommendations)
            
            return RecommendationResult(
                recommendations=fallback_recs,
                recommendation_type="fallback_popular",
                confidence=0.3,
                explanation="Popular items (fallback recommendation)",
                generation_time_ms=generation_time
            )
    
    def _get_user_recommendations(self, user_id: str, num_recommendations: int) -> List[Dict[str, Any]]:
        """Get recommendations for a specific user."""
        try:
            if not self.is_trained or user_id not in self.user_to_id:
                return self._get_fallback_recommendations(user_id, num_recommendations)
            
            user_idx = self.user_to_id[user_id]
            
            # Get all parts
            part_indices = list(range(len(self.part_to_id)))
            user_indices = [user_idx] * len(part_indices)
            
            # Predict scores
            with torch.no_grad():
                user_tensor = torch.LongTensor(user_indices).to(self.device)
                item_tensor = torch.LongTensor(part_indices).to(self.device)
                predicted_scores = self.model(user_tensor, item_tensor).squeeze().cpu().numpy()
            
            # Create recommendation objects
            recommendations = []
            for part_idx, score in enumerate(part_indices):
                part_id = self.id_to_part[part_idx]
                
                # Get item profile
                item_profile = self.item_profiles.get(part_id, {})
                
                recommendation = {
                    'part_id': part_id,
                    'score': float(score),
                    'confidence': self._calculate_recommendation_confidence(user_id, part_id),
                    'recommendation_type': 'user_based',
                    'explanation': self._generate_user_explanation(user_id, part_id),
                    'item_profile': item_profile
                }
                
                recommendations.append(recommendation)
            
            # Filter out already interacted items
            user_profile = self.user_profiles.get(user_id, {})
            interacted_parts = {
                interaction['part_id'] for interaction in user_profile.get('recent_interactions', [])
            }
            
            recommendations = [r for r in recommendations if r['part_id'] not in interacted_parts]
            
            return recommendations
            
        except Exception as e:
            logger.warning(f"Error getting user recommendations: {e}")
            return self._get_fallback_recommendations(user_id, num_recommendations)
    
    def _get_similar_items(self, current_part_id: str, num_recommendations: int) -> List[Dict[str, Any]]:
        """Get items similar to the current item."""
        try:
            recommendations = []
            
            # Get item profile
            current_item_profile = self.item_profiles.get(current_part_id, {})
            
            # Find similar items based on specifications and co-occurrence
            for part_id, item_profile in self.item_profiles.items():
                if part_id == current_part_id:
                    continue
                
                # Calculate similarity score
                similarity_score = self._calculate_item_similarity(
                    current_item_profile, item_profile
                )
                
                if similarity_score > 0.1:  # Threshold for similarity
                    recommendation = {
                        'part_id': part_id,
                        'score': similarity_score,
                        'confidence': min(similarity_score, 0.95),
                        'recommendation_type': 'item_similarity',
                        'explanation': self._generate_similarity_explanation(
                            current_item_profile, item_profile
                        ),
                        'item_profile': item_profile
                    }
                    
                    recommendations.append(recommendation)
            
            # Sort by similarity score
            recommendations.sort(key=lambda x: x['score'], reverse=True)
            
            return recommendations
            
        except Exception as e:
            logger.warning(f"Error getting similar items: {e}")
            return []
    
    def _get_session_recommendations(self, browsing_history: List[str], 
                                   num_recommendations: int) -> List[Dict[str, Any]]:
        """Get recommendations based on session browsing history."""
        try:
            recommendations = {}
            
            # Analyze browsing patterns
            for part_id in browsing_history:
                if part_id in self.item_profiles:
                    item_profile = self.item_profiles[part_id]
                    
                    # Find related items
                    similar_items = self._get_similar_items(part_id, 5)
                    
                    for rec in similar_items:
                        rec_part_id = rec['part_id']
                        if rec_part_id not in browsing_history:
                            if rec_part_id not in recommendations:
                                recommendations[rec_part_id] = {
                                    'part_id': rec_part_id,
                                    'score': 0,
                                    'confidence': 0,
                                    'recommendation_type': 'session_based',
                                    'explanation': "Based on your current browsing",
                                    'item_profile': rec['item_profile'],
                                    'reasons': []
                                }
                            
                            # Aggregate scores
                            recommendations[rec_part_id]['score'] += rec['score']
                            recommendations[rec_part_id]['confidence'] += rec['confidence']
                            recommendations[rec_part_id]['reasons'].append(f"Similar to {part_id}")
            
            # Convert to list and normalize scores
            rec_list = list(recommendations.values())
            if rec_list:
                max_score = max(r['score'] for r in rec_list)
                for rec in rec_list:
                    rec['score'] /= max_score
                    rec['confidence'] /= len(rec['reasons'])  # Average confidence
            
            return rec_list
            
        except Exception as e:
            logger.warning(f"Error getting session recommendations: {e}")
            return []
    
    def _get_trending_recommendations(self, num_recommendations: int) -> List[Dict[str, Any]]:
        """Get trending and popular recommendations."""
        try:
            # Sort parts by popularity
            sorted_parts = sorted(
                self.popularity_scores.items(),
                key=lambda x: x[1],
                reverse=True
            )
            
            recommendations = []
            for part_id, popularity_score in sorted_parts[:num_recommendations]:
                item_profile = self.item_profiles.get(part_id, {})
                
                recommendation = {
                    'part_id': part_id,
                    'score': popularity_score,
                    'confidence': 0.6,
                    'recommendation_type': 'trending',
                    'explanation': "Popular and trending item",
                    'item_profile': item_profile
                }
                
                recommendations.append(recommendation)
            
            return recommendations
            
        except Exception as e:
            logger.warning(f"Error getting trending recommendations: {e}")
            return []
    
    def _get_fallback_recommendations(self, user_id: str, num_recommendations: int) -> List[Dict[str, Any]]:
        """Fallback recommendations for cold start users."""
        try:
            # Get most popular items
            popular_parts = sorted(
                self.popularity_scores.items(),
                key=lambda x: x[1],
                reverse=True
            )[:num_recommendations]
            
            recommendations = []
            for part_id, popularity in popular_parts:
                item_profile = self.item_profiles.get(part_id, {})
                
                recommendation = {
                    'part_id': part_id,
                    'score': popularity,
                    'confidence': 0.4,
                    'recommendation_type': 'fallback_popular',
                    'explanation': "Popular item",
                    'item_profile': item_profile
                }
                
                recommendations.append(recommendation)
            
            return recommendations
            
        except Exception as e:
            logger.warning(f"Error getting fallback recommendations: {e}")
            return []
    
    def _calculate_item_similarity(self, profile1: Dict, profile2: Dict) -> float:
        """Calculate similarity between two item profiles."""
        try:
            similarity_score = 0.0
            factors = 0
            
            # Category similarity
            if profile1.get('category') and profile2.get('category'):
                if profile1['category'] == profile2['category']:
                    similarity_score += 0.3
                factors += 1
            
            # Manufacturer similarity
            if profile1.get('manufacturer') and profile2.get('manufacturer'):
                if profile1['manufacturer'] == profile2['manufacturer']:
                    similarity_score += 0.2
                factors += 1
            
            # Price similarity
            if profile1.get('price') and profile2.get('price'):
                price_diff = abs(profile1['price'] - profile2['price'])
                price_sim = max(0, 1 - price_diff / max(profile1['price'], profile2['price'], 1))
                similarity_score += price_sim * 0.2
                factors += 1
            
            # Specification similarity (if available)
            specs1 = profile1.get('specifications', {})
            specs2 = profile2.get('specifications', {})
            if specs1 and specs2:
                spec_sim = self._calculate_specification_similarity(specs1, specs2)
                similarity_score += spec_sim * 0.3
                factors += 1
            
            return similarity_score / max(factors, 1) if factors > 0 else 0.0
            
        except Exception as e:
            logger.warning(f"Error calculating item similarity: {e}")
            return 0.0
    
    def _calculate_specification_similarity(self, specs1: Dict, specs2: Dict) -> float:
        """Calculate similarity between specifications."""
        try:
            matching_specs = 0
            total_specs = 0
            
            # Compare common specification keys
            common_keys = set(specs1.keys()) & set(specs2.keys())
            
            for key in common_keys:
                total_specs += 1
                val1, val2 = specs1[key], specs2[key]
                
                # Handle different specification types
                if isinstance(val1, (int, float)) and isinstance(val2, (int, float)):
                    diff = abs(val1 - val2)
                    max_val = max(abs(val1), abs(val2), 1)
                    if diff / max_val < 0.2:  # Within 20% difference
                        matching_specs += 1
                elif str(val1).lower() == str(val2).lower():
                    matching_specs += 1
            
            return matching_specs / max(total_specs, 1)
            
        except Exception as e:
            logger.warning(f"Error calculating specification similarity: {e}")
            return 0.0
    
    def _calculate_recommendation_confidence(self, user_id: str, part_id: str) -> float:
        """Calculate confidence score for a recommendation."""
        try:
            confidence_factors = []
            
            # User interaction history
            user_profile = self.user_profiles.get(user_id, {})
            interactions = user_profile.get('recent_interactions', [])
            
            if interactions:
                # Recent activity increases confidence
                recent_count = len(interactions[-5:])  # Last 5 interactions
                confidence_factors.append(min(recent_count * 0.1, 0.3))
            
            # Item popularity
            if part_id in self.popularity_scores:
                popularity = self.popularity_scores[part_id]
                confidence_factors.append(min(popularity * 0.01, 0.2))
            
            # Model prediction confidence
            if self.is_trained:
                confidence_factors.append(0.5)  # Base model confidence
            
            return min(sum(confidence_factors), 0.95)
            
        except Exception as e:
            logger.warning(f"Error calculating recommendation confidence: {e}")
            return 0.5
    
    def _generate_user_explanation(self, user_id: str, part_id: str) -> str:
        """Generate explanation for user-based recommendations."""
        try:
            user_profile = self.user_profiles.get(user_id, {})
            item_profile = self.item_profiles.get(part_id, {})
            
            explanations = []
            
            # Category match
            if user_profile.get('preferred_categories'):
                # This would need to compare with item category
                pass
            
            # Price range match
            price = item_profile.get('price')
            if price and user_profile.get('price_range'):
                price_range = user_profile['price_range']
                if price_range['min'] <= price <= price_range['max']:
                    explanations.append("within your typical price range")
            
            # Manufacturer preference
            manufacturer = item_profile.get('manufacturer')
            if manufacturer and user_profile.get('preferred_manufacturers'):
                if manufacturer in user_profile['preferred_manufacturers']:
                    explanations.append(f"from {manufacturer}, one of your preferred brands")
            
            if not explanations:
                explanations.append("based on similar users' preferences")
            
            return "Recommended: " + " and ".join(explanations)
            
        except Exception as e:
            logger.warning(f"Error generating user explanation: {e}")
            return "Recommended based on your preferences"
    
    def _generate_similarity_explanation(self, profile1: Dict, profile2: Dict) -> str:
        """Generate explanation for item similarity recommendations."""
        try:
            reasons = []
            
            if profile1.get('category') == profile2.get('category'):
                reasons.append(f"same category ({profile1.get('category')})")
            
            if profile1.get('manufacturer') == profile2.get('manufacturer'):
                reasons.append(f"same manufacturer ({profile1.get('manufacturer')})")
            
            # Price similarity
            price1 = profile1.get('price')
            price2 = profile2.get('price')
            if price1 and price2:
                price_diff = abs(price1 - price2) / max(price1, price2)
                if price_diff < 0.2:
                    reasons.append("similar price")
            
            # Specification similarity
            if reasons:
                return "Similar to your selection: " + " and ".join(reasons)
            else:
                return "Similar to your current selection"
            
        except Exception as e:
            logger.warning(f"Error generating similarity explanation: {e}")
            return "Similar to your current selection"
    
    def _apply_diversity_filter(self, recommendations: List[Dict], target_count: int) -> List[Dict]:
        """Apply diversity to avoid recommending too similar items."""
        try:
            if len(recommendations) <= target_count:
                return recommendations
            
            # Select diverse recommendations
            selected = []
            remaining = recommendations.copy()
            
            while len(selected) < target_count and remaining:
                # Pick the highest scoring item
                best_idx = 0
                best_score = -1
                
                for i, rec in enumerate(remaining):
                    # Calculate diversity-adjusted score
                    diversity_bonus = 0
                    
                    # Check similarity to already selected items
                    for selected_rec in selected:
                        if 'item_profile' in rec and 'item_profile' in selected_rec:
                            sim = self._calculate_item_similarity(
                                rec['item_profile'],
                                selected_rec['item_profile']
                            )
                            diversity_bonus += (1 - sim) * 0.1  # Bonus for diversity
                    
                    adjusted_score = rec.get('score', 0) + diversity_bonus
                    
                    if adjusted_score > best_score:
                        best_score = adjusted_score
                        best_idx = i
                
                # Add the best item
                selected.append(remaining.pop(best_idx))
            
            return selected
            
        except Exception as e:
            logger.warning(f"Error applying diversity filter: {e}")
            return recommendations[:target_count]
    
    def _apply_context_filter(self, recommendations: List[Dict], 
                           context: RecommendationContext) -> List[Dict]:
        """Apply context-specific filtering."""
        try:
            filtered = []
            
            for rec in recommendations:
                part_id = rec['part_id']
                item_profile = rec.get('item_profile', {})
                
                # Industry filtering
                if context.user_industry and item_profile.get('category'):
                    # This would need mapping between industries and categories
                    pass
                
                # Temporal filtering
                if context.time_context:
                    current_hour = context.time_context.hour
                    # Apply temporal preferences if available
                    # For now, just pass through
                    pass
                
                filtered.append(rec)
            
            return filtered
            
        except Exception as e:
            logger.warning(f"Error applying context filter: {e}")
            return recommendations
    
    def update_model_with_feedback(self, user_id: str, part_id: str, 
                                feedback: Dict[str, Any]) -> None:
        """Update model with user feedback."""
        try:
            # Store feedback for future retraining
            feedback_entry = {
                'user_id': user_id,
                'part_id': part_id,
                'feedback': feedback,
                'timestamp': datetime.now()
            }
            
            # This would typically be stored in a database
            # For now, just log it
            logger.info(f"Feedback received: {feedback}")
            
            # Update user profile
            if user_id in self.user_profiles:
                user_profile = self.user_profiles[user_id]
                user_profile['recent_interactions'].append({
                    'part_id': part_id,
                    'behavior_type': 'feedback',
                    'value': feedback.get('rating'),
                    'timestamp': datetime.now()
                })
                
                # Keep only recent interactions (e.g., last 100)
                if len(user_profile['recent_interactions']) > 100:
                    user_profile['recent_interactions'] = user_profile['recent_interactions'][-100:]
            
            # Update item profile
            if part_id in self.item_profiles:
                item_profile = self.item_profiles[part_id]
                rating = feedback.get('rating')
                if rating:
                    # Update average rating (simplified)
                    current_rating = item_profile.get('average_rating', 0)
                    interaction_count = item_profile.get('interaction_count', 0)
                    new_rating = (current_rating * interaction_count + rating) / (interaction_count + 1)
                    item_profile['average_rating'] = new_rating
                    item_profile['interaction_count'] += 1
            
        except Exception as e:
            logger.error(f"Error updating model with feedback: {e}")
    
    def get_recommendation_metrics(self) -> Dict[str, Any]:
        """Get current recommendation engine metrics."""
        try:
            metrics = {
                'model_trained': self.is_trained,
                'num_users': len(self.user_to_id),
                'num_parts': len(self.part_to_id),
                'num_interactions': len(self.behavior_matrix['scores']) if self.behavior_matrix else 0,
                'embedding_dim': self.embedding_dim,
                'device': str(self.device),
                'popular_items_count': len(self.popularity_scores),
                'user_profiles_count': len(self.user_profiles),
                'item_profiles_count': len(self.item_profiles)
            }
            
            # Add performance metrics if model is trained
            if self.is_trained:
                metrics['model_parameters'] = sum(p.numel() for p in self.model.parameters())
            
            return metrics
            
        except Exception as e:
            logger.error(f"Error getting recommendation metrics: {e}")
            return {}

# Global instance
recommendation_engine = RecommendationEngine()