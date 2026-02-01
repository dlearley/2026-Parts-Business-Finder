"""Market trend analysis and identification."""

from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
from datetime import datetime, timedelta
import numpy as np
import pandas as pd
from scipy import stats

from src.utils.logging import get_logger
from src.utils.database import get_db

logger = get_logger(__name__)


@dataclass
class TrendResult:
    """Market trend identification result."""
    trend_id: str
    trend_type: str  # 'emerging', 'declining', 'seasonal', 'stable'
    category: str
    metric: str  # 'demand', 'price', 'supply'
    start_date: datetime
    detected_date: datetime
    confidence: float  # 0-1
    growth_rate: float  # Percentage change
    forecast: List[float]
    supporting_data: Dict
    description: str


class TrendAnalyzer:
    """Analyzes market trends and patterns."""
    
    def __init__(self, analysis_window_days: int = 90):
        self.db = get_db()
        self.analysis_window = analysis_window_days
        self.detected_trends: List[TrendResult] = []
    
    def analyze_demand_trends(
        self,
        category: Optional[str] = None
    ) -> List[TrendResult]:
        """Analyze demand trends across categories."""
        trends = []
        
        # Fetch demand data
        query = """
        SELECT 
            p.category,
            DATE_TRUNC('week', o.created_at) as week,
            SUM(oi.quantity) as total_quantity,
            COUNT(DISTINCT o.id) as order_count
        FROM orders o
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE o.created_at >= :start_date
        """
        
        if category:
            query += " AND p.category = :category"
        
        query += """
        GROUP BY p.category, DATE_TRUNC('week', o.created_at)
        ORDER BY p.category, week
        """
        
        start_date = datetime.utcnow() - timedelta(days=self.analysis_window)
        
        try:
            data = self.db.execute_query(query, {
                'start_date': start_date,
                'category': category
            })
            
            if data.empty:
                return trends
            
            # Analyze each category
            for cat in data['category'].unique():
                cat_data = data[data['category'] == cat].copy()
                
                if len(cat_data) < 4:  # Need at least 4 weeks
                    continue
                
                trend = self._analyze_category_trend(cat, cat_data)
                if trend:
                    trends.append(trend)
            
        except Exception as e:
            logger.error(f"Demand trend analysis failed: {e}")
        
        return trends
    
    def _analyze_category_trend(
        self,
        category: str,
        data: pd.DataFrame
    ) -> Optional[TrendResult]:
        """Analyze trend for a specific category."""
        if len(data) < 4:
            return None
        
        # Calculate trend using linear regression
        x = np.arange(len(data))
        y = data['total_quantity'].values
        
        slope, intercept, r_value, p_value, std_err = stats.linregress(x, y)
        
        # Calculate growth rate
        if len(y) > 1 and y[0] > 0:
            growth_rate = (y[-1] - y[0]) / y[0]
        else:
            growth_rate = 0
        
        # Determine trend type
        if slope > 0 and p_value < 0.05 and growth_rate > 0.2:
            trend_type = 'emerging'
        elif slope < 0 and p_value < 0.05 and growth_rate < -0.2:
            trend_type = 'declining'
        else:
            trend_type = 'stable'
        
        # Check for seasonality
        if self._detect_seasonality(data):
            trend_type = 'seasonal'
        
        # Generate forecast
        forecast = [slope * (len(data) + i) + intercept for i in range(1, 5)]
        
        return TrendResult(
            trend_id=f"{category}_{datetime.utcnow().strftime('%Y%m%d')}",
            trend_type=trend_type,
            category=category,
            metric='demand',
            start_date=data['week'].min(),
            detected_date=datetime.utcnow(),
            confidence=1 - p_value if p_value else 0.5,
            growth_rate=growth_rate,
            forecast=forecast,
            supporting_data={
                'r_squared': r_value ** 2,
                'slope': slope,
                'p_value': p_value,
                'data_points': len(data)
            },
            description=self._generate_trend_description(category, trend_type, growth_rate)
        )
    
    def _detect_seasonality(self, data: pd.DataFrame) -> bool:
        """Detect if trend shows seasonality."""
        if len(data) < 12:  # Need at least 12 weeks
            return False
        
        # Simple seasonality check: look for repeating patterns
        values = data['total_quantity'].values
        
        # Calculate autocorrelation
        if len(values) > 4:
            autocorr = np.corrcoef(values[:-4], values[4:])[0, 1]
            return autocorr > 0.5  # Strong 4-week correlation suggests seasonality
        
        return False
    
    def _generate_trend_description(
        self,
        category: str,
        trend_type: str,
        growth_rate: float
    ) -> str:
        """Generate human-readable trend description."""
        descriptions = {
            'emerging': f"{category} showing strong growth ({growth_rate:.0%}) - emerging opportunity",
            'declining': f"{category} declining ({growth_rate:.0%}) - consider strategy adjustment",
            'seasonal': f"{category} showing seasonal patterns",
            'stable': f"{category} demand stable"
        }
        
        return descriptions.get(trend_type, f"{category} trend unclear")
    
    def analyze_price_trends(self) -> List[TrendResult]:
        """Analyze price trends by category."""
        trends = []
        
        query = """
        SELECT 
            p.category,
            DATE_TRUNC('week', s.date) as week,
            AVG(s.price) as avg_price,
            STDDEV(s.price) as price_std
        FROM sales s
        JOIN parts p ON s.part_id = p.id
        WHERE s.date >= :start_date
        GROUP BY p.category, DATE_TRUNC('week', s.date)
        ORDER BY p.category, week
        """
        
        start_date = datetime.utcnow() - timedelta(days=self.analysis_window)
        
        try:
            data = self.db.execute_query(query, {'start_date': start_date})
            
            for cat in data['category'].unique():
                cat_data = data[data['category'] == cat].copy()
                
                if len(cat_data) < 4:
                    continue
                
                # Calculate price trend
                x = np.arange(len(cat_data))
                y = cat_data['avg_price'].values
                
                slope, intercept, r_value, p_value, std_err = stats.linregress(x, y)
                
                if len(y) > 1 and y[0] > 0:
                    price_change = (y[-1] - y[0]) / y[0]
                else:
                    price_change = 0
                
                # Only report significant trends
                if abs(price_change) > 0.1 and p_value < 0.05:
                    trend_type = 'inflation' if price_change > 0 else 'deflation'
                    
                    trends.append(TrendResult(
                        trend_id=f"price_{cat}_{datetime.utcnow().strftime('%Y%m%d')}",
                        trend_type=trend_type,
                        category=cat,
                        metric='price',
                        start_date=cat_data['week'].min(),
                        detected_date=datetime.utcnow(),
                        confidence=1 - p_value,
                        growth_rate=price_change,
                        forecast=[slope * (len(cat_data) + i) + intercept for i in range(1, 5)],
                        supporting_data={'r_squared': r_value ** 2},
                        description=f"{cat} prices {'increasing' if price_change > 0 else 'decreasing'} by {abs(price_change):.0%}"
                    ))
            
        except Exception as e:
            logger.error(f"Price trend analysis failed: {e}")
        
        return trends
    
    def identify_emerging_parts(
        self,
        min_growth_rate: float = 0.5,
        min_orders: int = 10
    ) -> List[Dict]:
        """Identify emerging (fast-growing) parts."""
        query = """
        WITH part_growth AS (
            SELECT 
                p.id as part_id,
                p.name as part_name,
                p.category,
                SUM(CASE WHEN s.date >= :recent_start THEN s.quantity ELSE 0 END) as recent_sales,
                SUM(CASE WHEN s.date < :recent_start AND s.date >= :older_start THEN s.quantity ELSE 0 END) as older_sales,
                COUNT(DISTINCT CASE WHEN s.date >= :recent_start THEN s.order_id END) as recent_orders
            FROM parts p
            LEFT JOIN sales s ON p.id = s.part_id
            WHERE s.date >= :older_start
            GROUP BY p.id, p.name, p.category
            HAVING COUNT(DISTINCT CASE WHEN s.date >= :recent_start THEN s.order_id END) >= :min_orders
        )
        SELECT 
            *,
            CASE 
                WHEN older_sales > 0 THEN (recent_sales - older_sales)::float / older_sales
                ELSE 999
            END as growth_rate
        FROM part_growth
        WHERE recent_sales > older_sales
        ORDER BY growth_rate DESC
        LIMIT 50
        """
        
        recent_start = datetime.utcnow() - timedelta(days=30)
        older_start = datetime.utcnow() - timedelta(days=60)
        
        try:
            data = self.db.execute_query(query, {
                'recent_start': recent_start,
                'older_start': older_start,
                'min_orders': min_orders
            })
            
            emerging = data[data['growth_rate'] >= min_growth_rate].to_dict('records')
            
            return [
                {
                    'part_id': e['part_id'],
                    'part_name': e['part_name'],
                    'category': e['category'],
                    'growth_rate': float(e['growth_rate']),
                    'recent_sales': int(e['recent_sales']),
                    'confidence': 'high' if e['recent_orders'] > 20 else 'medium'
                }
                for e in emerging
            ]
            
        except Exception as e:
            logger.error(f"Emerging parts identification failed: {e}")
            return []
    
    def identify_white_space_opportunities(self) -> List[Dict]:
        """Identify underserved categories/markets."""
        query = """
        WITH category_metrics AS (
            SELECT 
                p.category,
                COUNT(DISTINCT p.id) as part_count,
                COUNT(DISTINCT p.vendor_id) as vendor_count,
                SUM(s.quantity) as total_demand,
                AVG(r.rating) as avg_satisfaction
            FROM parts p
            LEFT JOIN sales s ON p.id = s.part_id 
                AND s.date >= CURRENT_DATE - INTERVAL '90 days'
            LEFT JOIN reviews r ON p.id = r.part_id
            GROUP BY p.category
        )
        SELECT 
            *,
            CASE 
                WHEN total_demand / NULLIF(part_count, 0) > 100 
                     AND avg_satisfaction < 4.0 
                THEN 'high_opportunity'
                WHEN total_demand / NULLIF(part_count, 0) > 50 
                     AND vendor_count < 5 
                THEN 'medium_opportunity'
                ELSE 'saturated'
            END as opportunity_level
        FROM category_metrics
        ORDER BY total_demand / NULLIF(part_count, 0) DESC
        """
        
        try:
            data = self.db.execute_query(query)
            
            opportunities = data[data['opportunity_level'].isin(['high_opportunity', 'medium_opportunity'])]
            
            return [
                {
                    'category': o['category'],
                    'opportunity_level': o['opportunity_level'],
                    'current_parts': int(o['part_count']),
                    'current_vendors': int(o['vendor_count']),
                    'demand_per_part': float(o['total_demand']) / max(1, o['part_count']),
                    'avg_satisfaction': float(o['avg_satisfaction'] or 0),
                    'rationale': f"High demand/low satisfaction" if o['opportunity_level'] == 'high_opportunity' 
                                else "Low vendor competition"
                }
                for o in opportunities.to_dict('records')
            ]
            
        except Exception as e:
            logger.error(f"White space analysis failed: {e}")
            return []
    
    def forecast_trends(
        self,
        horizon_days: int = 180
    ) -> Dict:
        """Forecast future market trends."""
        # Get current trends
        demand_trends = self.analyze_demand_trends()
        price_trends = self.analyze_price_trends()
        emerging = self.identify_emerging_parts()
        opportunities = self.identify_white_space_opportunities()
        
        # Simple forecasting based on current trajectories
        forecasts = {
            'hot_categories': [],
            'declining_categories': [],
            'price_outlook': {},
            'emerging_parts_forecast': [],
            'market_size_growth': {}
        }
        
        for trend in demand_trends:
            if trend.trend_type == 'emerging':
                forecasts['hot_categories'].append({
                    'category': trend.category,
                    'expected_growth': trend.growth_rate,
                    'confidence': trend.confidence
                })
            elif trend.trend_type == 'declining':
                forecasts['declining_categories'].append({
                    'category': trend.category,
                    'expected_decline': trend.growth_rate,
                    'confidence': trend.confidence
                })
        
        for trend in price_trends:
            forecasts['price_outlook'][trend.category] = {
                'direction': 'up' if trend.growth_rate > 0 else 'down',
                'expected_change': trend.growth_rate,
                'confidence': trend.confidence
            }
        
        forecasts['emerging_parts_forecast'] = emerging[:10]
        forecasts['white_space_opportunities'] = opportunities[:5]
        
        return forecasts
    
    def get_trend_summary(self) -> Dict:
        """Get summary of all detected trends."""
        demand_trends = self.analyze_demand_trends()
        price_trends = self.analyze_price_trends()
        
        return {
            'timestamp': datetime.utcnow().isoformat(),
            'analysis_window_days': self.analysis_window,
            'demand_trends': {
                'total_detected': len(demand_trends),
                'emerging': len([t for t in demand_trends if t.trend_type == 'emerging']),
                'declining': len([t for t in demand_trends if t.trend_type == 'declining']),
                'seasonal': len([t for t in demand_trends if t.trend_type == 'seasonal']),
                'stable': len([t for t in demand_trends if t.trend_type == 'stable'])
            },
            'price_trends': {
                'total_detected': len(price_trends),
                'inflationary': len([t for t in price_trends if t.trend_type == 'inflation']),
                'deflationary': len([t for t in price_trends if t.trend_type == 'deflation'])
            },
            'emerging_parts_count': len(self.identify_emerging_parts()),
            'white_space_opportunities': len(self.identify_white_space_opportunities())
        }
