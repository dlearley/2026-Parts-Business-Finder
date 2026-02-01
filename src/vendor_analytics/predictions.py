"""Vendor churn and success prediction models."""

from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
from datetime import datetime, timedelta
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
import joblib
from pathlib import Path

from src.utils.logging import get_logger
from src.utils.database import get_db
from src.vendor_analytics.performance import VendorPerformanceModel

logger = get_logger(__name__)


@dataclass
class PredictionResult:
    """Prediction result with confidence and factors."""
    vendor_id: str
    prediction: bool  # True = churn/success
    probability: float
    confidence_tier: str  # 'high', 'medium', 'low'
    top_factors: List[Dict]
    feature_importance: Dict[str, float]
    
    @property
    def risk_level(self) -> str:
        """Human-readable risk level."""
        if self.probability > 0.8:
            return "very_high"
        elif self.probability > 0.6:
            return "high"
        elif self.probability > 0.4:
            return "medium"
        else:
            return "low"


class ChurnPredictor:
    """Predicts vendor churn probability."""
    
    def __init__(self):
        self.db = get_db()
        self.performance_model = VendorPerformanceModel()
        self.model = None
        self.feature_columns = None
        self.model_path = Path("models/trained/churn_model.pkl")
    
    def _extract_features(
        self,
        vendor_id: str,
        lookback_days: int = 90
    ) -> Optional[Dict]:
        """Extract features for churn prediction."""
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=lookback_days)
        
        try:
            # Sales trend
            sales_query = """
            WITH monthly_sales AS (
                SELECT 
                    DATE_TRUNC('month', o.created_at) as month,
                    SUM(oi.quantity * oi.price) as revenue
                FROM orders o
                JOIN order_items oi ON o.id = oi.order_id
                JOIN parts p ON oi.part_id = p.id
                WHERE p.vendor_id = :vendor_id
                AND o.created_at >= :start_date
                GROUP BY DATE_TRUNC('month', o.created_at)
                ORDER BY month
            )
            SELECT 
                COUNT(*) as active_months,
                COALESCE(AVG(revenue), 0) as avg_monthly_revenue,
                COALESCE(STDDEV(revenue), 0) as revenue_volatility,
                CASE 
                    WHEN COUNT(*) >= 2 THEN 
                        (MAX(revenue) - MIN(revenue)) / NULLIF(MAX(revenue), 0)
                    ELSE 0 
                END as revenue_trend
            FROM monthly_sales
            """
            
            sales = self.db.execute_query(sales_query, {
                'vendor_id': vendor_id,
                'start_date': start_date
            })
            
            # Activity metrics
            activity_query = """
            SELECT 
                COUNT(DISTINCT o.id) as total_orders,
                COUNT(DISTINCT DATE(o.created_at)) as active_days,
                MAX(o.created_at) as last_order_date
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            JOIN parts p ON oi.part_id = p.id
            WHERE p.vendor_id = :vendor_id
            """
            
            activity = self.db.execute_query(activity_query, {'vendor_id': vendor_id})
            
            # Quality metrics
            quality_query = """
            SELECT 
                COALESCE(AVG(rating), 5) as avg_rating,
                COUNT(CASE WHEN rating <= 2 THEN 1 END) as negative_reviews,
                COUNT(*) as total_reviews
            FROM reviews r
            JOIN parts p ON r.part_id = p.id
            WHERE p.vendor_id = :vendor_id
            AND r.created_at >= :start_date
            """
            
            quality = self.db.execute_query(quality_query, {
                'vendor_id': vendor_id,
                'start_date': start_date
            })
            
            # Support tickets
            support_query = """
            SELECT COUNT(*) as support_tickets
            FROM support_tickets
            WHERE vendor_id = :vendor_id
            AND created_at >= :start_date
            """
            
            support = self.db.execute_query(support_query, {
                'vendor_id': vendor_id,
                'start_date': start_date
            })
            
            # Days since last order
            last_order = activity.iloc[0]['last_order_date']
            days_since_order = (end_date - last_order).days if last_order else 365
            
            # Calculate features
            total_reviews = max(1, quality.iloc[0]['total_reviews'])
            
            features = {
                'active_months': float(sales.iloc[0]['active_months']),
                'avg_monthly_revenue': float(sales.iloc[0]['avg_monthly_revenue']),
                'revenue_volatility': float(sales.iloc[0]['revenue_volatility']),
                'revenue_trend': float(sales.iloc[0]['revenue_trend']),
                'total_orders': float(activity.iloc[0]['total_orders']),
                'active_days': float(activity.iloc[0]['active_days']),
                'days_since_last_order': float(days_since_order),
                'avg_rating': float(quality.iloc[0]['avg_rating']),
                'negative_review_rate': float(quality.iloc[0]['negative_reviews']) / total_reviews,
                'support_tickets': float(support.iloc[0]['support_tickets']),
                'orders_per_day': float(activity.iloc[0]['total_orders']) / max(1, (end_date - start_date).days)
            }
            
            return features
            
        except Exception as e:
            logger.error(f"Feature extraction failed for {vendor_id}: {e}")
            return None
    
    def train(self, labeled_data: Optional[pd.DataFrame] = None):
        """Train churn prediction model."""
        if labeled_data is None:
            labeled_data = self._fetch_training_data()
        
        if labeled_data.empty:
            logger.error("No training data available")
            return False
        
        # Prepare features
        X = labeled_data.drop(['vendor_id', 'churned'], axis=1)
        y = labeled_data['churned']
        
        self.feature_columns = X.columns.tolist()
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )
        
        # Train model
        self.model = GradientBoostingClassifier(
            n_estimators=100,
            max_depth=5,
            learning_rate=0.1,
            random_state=42
        )
        
        self.model.fit(X_train, y_train)
        
        # Evaluate
        y_pred = self.model.predict(X_test)
        accuracy = accuracy_score(y_test, y_pred)
        precision = precision_score(y_test, y_pred, zero_division=0)
        recall = recall_score(y_test, y_pred, zero_division=0)
        f1 = f1_score(y_test, y_pred, zero_division=0)
        
        logger.info(
            f"Churn model trained: accuracy={accuracy:.3f}, "
            f"precision={precision:.3f}, recall={recall:.3f}, f1={f1:.3f}"
        )
        
        # Save model
        self.model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump({
            'model': self.model,
            'feature_columns': self.feature_columns
        }, self.model_path)
        
        return True
    
    def _fetch_training_data(self) -> pd.DataFrame:
        """Fetch labeled training data for churn prediction."""
        # In real implementation, this would query vendors who have churned
        # For now, create synthetic labels based on activity
        query = "SELECT id FROM vendors"
        vendors = self.db.execute_query(query)
        
        data = []
        for _, row in vendors.iterrows():
            features = self._extract_features(row['id'])
            if features:
                # Label as churned if no orders in last 60 days
                features['vendor_id'] = row['id']
                features['churned'] = 1 if features['days_since_last_order'] > 60 else 0
                data.append(features)
        
        return pd.DataFrame(data)
    
    def predict(self, vendor_id: str) -> Optional[PredictionResult]:
        """Predict churn probability for a vendor."""
        if self.model is None:
            if self.model_path.exists():
                saved = joblib.load(self.model_path)
                self.model = saved['model']
                self.feature_columns = saved['feature_columns']
            else:
                logger.warning("No trained model available")
                return None
        
        features = self._extract_features(vendor_id)
        if not features:
            return None
        
        # Create feature vector
        X = pd.DataFrame([features])
        X = X[self.feature_columns]
        
        # Predict
        probability = self.model.predict_proba(X)[0][1]  # Churn probability
        prediction = probability > 0.5
        
        # Get feature importance
        importance = dict(zip(self.feature_columns, 
                            self.model.feature_importances_))
        
        # Top contributing factors
        top_factors = sorted(importance.items(), key=lambda x: x[1], reverse=True)[:5]
        top_factors = [{'feature': f, 'importance': i} for f, i in top_factors]
        
        # Confidence tier
        if probability < 0.3 or probability > 0.7:
            confidence = 'high'
        elif probability < 0.4 or probability > 0.6:
            confidence = 'medium'
        else:
            confidence = 'low'
        
        return PredictionResult(
            vendor_id=vendor_id,
            prediction=prediction,
            probability=probability,
            confidence_tier=confidence,
            top_factors=top_factors,
            feature_importance=importance
        )
    
    def get_at_risk_vendors(
        self,
        threshold: float = 0.7,
        limit: int = 50
    ) -> List[Dict]:
        """Get list of vendors at risk of churning."""
        query = "SELECT id FROM vendors WHERE status = 'active'"
        vendors = self.db.execute_query(query)
        
        at_risk = []
        for _, row in vendors.iterrows():
            prediction = self.predict(row['id'])
            if prediction and prediction.probability >= threshold:
                at_risk.append({
                    'vendor_id': row['id'],
                    'churn_probability': prediction.probability,
                    'risk_level': prediction.risk_level,
                    'top_factors': prediction.top_factors[:3]
                })
        
        # Sort by probability
        at_risk.sort(key=lambda x: x['churn_probability'], reverse=True)
        
        return at_risk[:limit]


class SuccessPredictor:
    """Predicts vendor success/growth potential."""
    
    def __init__(self):
        self.db = get_db()
        self.model = None
        self.feature_columns = None
    
    def _extract_features(self, vendor_id: str) -> Optional[Dict]:
        """Extract features for success prediction."""
        # Similar to churn but with different focus on growth indicators
        try:
            # Get vendor info
            query = """
            SELECT 
                v.id,
                v.created_at,
                v.category,
                COUNT(DISTINCT p.id) as product_count
            FROM vendors v
            LEFT JOIN parts p ON v.id = p.vendor_id
            WHERE v.id = :vendor_id
            GROUP BY v.id, v.created_at, v.category
            """
            
            vendor_info = self.db.execute_query(query, {'vendor_id': vendor_id})
            
            if vendor_info.empty:
                return None
            
            # Get performance metrics
            perf_query = """
            SELECT 
                COALESCE(AVG(rating), 0) as avg_rating,
                COUNT(DISTINCT o.id) as total_orders,
                SUM(oi.quantity * oi.price) as total_revenue
            FROM vendors v
            LEFT JOIN parts p ON v.id = p.vendor_id
            LEFT JOIN reviews r ON p.id = r.part_id
            LEFT JOIN order_items oi ON p.id = oi.part_id
            LEFT JOIN orders o ON oi.order_id = o.id
            WHERE v.id = :vendor_id
            """
            
            perf = self.db.execute_query(perf_query, {'vendor_id': vendor_id})
            
            # Calculate tenure
            tenure_days = (datetime.utcnow() - vendor_info.iloc[0]['created_at']).days
            
            features = {
                'tenure_days': tenure_days,
                'product_count': int(vendor_info.iloc[0]['product_count']),
                'avg_rating': float(perf.iloc[0]['avg_rating']),
                'total_orders': float(perf.iloc[0]['total_orders'] or 0),
                'total_revenue': float(perf.iloc[0]['total_revenue'] or 0),
                'orders_per_day': float(perf.iloc[0]['total_orders'] or 0) / max(1, tenure_days),
                'revenue_per_day': float(perf.iloc[0]['total_revenue'] or 0) / max(1, tenure_days)
            }
            
            return features
            
        except Exception as e:
            logger.error(f"Feature extraction failed for {vendor_id}: {e}")
            return None
    
    def predict_growth_potential(self, vendor_id: str) -> Optional[Dict]:
        """Predict vendor growth potential."""
        features = self._extract_features(vendor_id)
        
        if not features:
            return None
        
        # Simple heuristic-based prediction
        score = 0
        factors = []
        
        # Rating factor
        if features['avg_rating'] >= 4.5:
            score += 30
            factors.append({'factor': 'high_rating', 'impact': 'positive', 'weight': 30})
        elif features['avg_rating'] >= 4.0:
            score += 20
            factors.append({'factor': 'good_rating', 'impact': 'positive', 'weight': 20})
        
        # Revenue growth potential
        if features['revenue_per_day'] > 100:
            score += 25
            factors.append({'factor': 'strong_revenue', 'impact': 'positive', 'weight': 25})
        elif features['revenue_per_day'] > 50:
            score += 15
            factors.append({'factor': 'growing_revenue', 'impact': 'positive', 'weight': 15})
        
        # Product diversity
        if features['product_count'] >= 50:
            score += 20
            factors.append({'factor': 'diverse_catalog', 'impact': 'positive', 'weight': 20})
        elif features['product_count'] >= 20:
            score += 10
            factors.append({'factor': 'growing_catalog', 'impact': 'positive', 'weight': 10})
        
        # Tenure
        if features['tenure_days'] >= 365:
            score += 15
            factors.append({'factor': 'established', 'impact': 'positive', 'weight': 15})
        elif features['tenure_days'] >= 180:
            score += 10
            factors.append({'factor': 'proven', 'impact': 'positive', 'weight': 10})
        
        # Determine potential
        if score >= 70:
            potential = 'very_high'
            growth_multiple = 5.0
        elif score >= 50:
            potential = 'high'
            growth_multiple = 3.0
        elif score >= 30:
            potential = 'medium'
            growth_multiple = 2.0
        else:
            potential = 'low'
            growth_multiple = 1.2
        
        return {
            'vendor_id': vendor_id,
            'growth_potential': potential,
            'potential_score': score,
            'projected_growth_multiple': growth_multiple,
            'key_strengths': [f['factor'] for f in factors if f['impact'] == 'positive'],
            'factors': factors
        }
    
    def get_high_potential_vendors(self, limit: int = 20) -> List[Dict]:
        """Get vendors with high growth potential."""
        query = "SELECT id FROM vendors WHERE status = 'active'"
        vendors = self.db.execute_query(query)
        
        potentials = []
        for _, row in vendors.iterrows():
            prediction = self.predict_growth_potential(row['id'])
            if prediction and prediction['growth_potential'] in ['high', 'very_high']:
                potentials.append(prediction)
        
        # Sort by score
        potentials.sort(key=lambda x: x['potential_score'], reverse=True)
        
        return potentials[:limit]
