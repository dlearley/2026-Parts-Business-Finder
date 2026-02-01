"""Competitive intelligence and market positioning analysis."""

from typing import Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

from src.utils.logging import get_logger
from src.utils.database import get_db

logger = get_logger(__name__)


@dataclass
class CompetitivePosition:
    """Competitive position analysis for a vendor/category."""
    entity_id: str
    entity_type: str  # 'vendor', 'category'
    market_share: float  # Percentage
    price_position: str  # 'premium', 'competitive', 'value'
    quality_position: str  # 'high', 'medium', 'low'
    growth_trajectory: str  # 'growing', 'stable', 'declining'
    strengths: List[str]
    weaknesses: List[str]
    opportunities: List[str]
    threats: List[str]


class CompetitiveIntelligence:
    """Analyzes competitive landscape and market positioning."""
    
    def __init__(self):
        self.db = get_db()
    
    def analyze_market_share(
        self,
        category: Optional[str] = None
    ) -> Dict[str, float]:
        """Calculate market share by vendor."""
        query = """
        SELECT 
            v.id as vendor_id,
            v.name as vendor_name,
            SUM(oi.quantity * oi.price) as revenue
        FROM vendors v
        JOIN parts p ON v.id = p.vendor_id
        JOIN order_items oi ON p.id = oi.part_id
        JOIN orders o ON oi.order_id = o.id
        WHERE o.created_at >= :start_date
        """
        
        if category:
            query += " AND p.category = :category"
        
        query += """
        AND o.status = 'completed'
        GROUP BY v.id, v.name
        ORDER BY revenue DESC
        """
        
        start_date = datetime.utcnow() - timedelta(days=90)
        
        try:
            data = self.db.execute_query(query, {
                'start_date': start_date,
                'category': category
            })
            
            if data.empty:
                return {}
            
            total_revenue = data['revenue'].sum()
            
            market_share = {}
            for _, row in data.iterrows():
                share = row['revenue'] / total_revenue if total_revenue > 0 else 0
                market_share[row['vendor_id']] = {
                    'vendor_name': row['vendor_name'],
                    'market_share': share,
                    'revenue': float(row['revenue'])
                }
            
            return market_share
            
        except Exception as e:
            logger.error(f"Market share analysis failed: {e}")
            return {}
    
    def analyze_vendor_positioning(self, vendor_id: str) -> Optional[CompetitivePosition]:
        """Analyze competitive positioning for a vendor."""
        try:
            # Get vendor's market share
            market_share = self.analyze_market_share()
            vendor_share = market_share.get(vendor_id, {}).get('market_share', 0)
            
            # Get pricing position
            price_position = self._analyze_price_position(vendor_id)
            
            # Get quality position
            quality_position = self._analyze_quality_position(vendor_id)
            
            # Get growth trajectory
            growth = self._analyze_growth_trajectory(vendor_id)
            
            # SWOT analysis
            strengths, weaknesses, opportunities, threats = self._swot_analysis(
                vendor_id, vendor_share, price_position, quality_position, growth
            )
            
            return CompetitivePosition(
                entity_id=vendor_id,
                entity_type='vendor',
                market_share=vendor_share,
                price_position=price_position,
                quality_position=quality_position,
                growth_trajectory=growth,
                strengths=strengths,
                weaknesses=weaknesses,
                opportunities=opportunities,
                threats=threats
            )
            
        except Exception as e:
            logger.error(f"Vendor positioning analysis failed for {vendor_id}: {e}")
            return None
    
    def _analyze_price_position(self, vendor_id: str) -> str:
        """Analyze vendor's price positioning."""
        query = """
        WITH vendor_avg AS (
            SELECT AVG(current_price) as avg_price
            FROM parts
            WHERE vendor_id = :vendor_id
        ),
        market_avg AS (
            SELECT AVG(current_price) as avg_price
            FROM parts
        )
        SELECT 
            v.avg_price / NULLIF(m.avg_price, 0) as price_ratio
        FROM vendor_avg v, market_avg m
        """
        
        try:
            result = self.db.execute_query(query, {'vendor_id': vendor_id})
            
            if result.empty or result.iloc[0]['price_ratio'] is None:
                return 'competitive'
            
            ratio = result.iloc[0]['price_ratio']
            
            if ratio > 1.15:
                return 'premium'
            elif ratio < 0.85:
                return 'value'
            else:
                return 'competitive'
                
        except Exception:
            return 'competitive'
    
    def _analyze_quality_position(self, vendor_id: str) -> str:
        """Analyze vendor's quality positioning."""
        query = """
        SELECT 
            AVG(r.rating) as avg_rating,
            AVG(CASE WHEN r.rating >= 4 THEN 1.0 ELSE 0.0 END) as high_rating_rate
        FROM reviews r
        JOIN parts p ON r.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        """
        
        try:
            result = self.db.execute_query(query, {'vendor_id': vendor_id})
            
            if result.empty:
                return 'medium'
            
            avg_rating = result.iloc[0]['avg_rating'] or 0
            high_rate = result.iloc[0]['high_rating_rate'] or 0
            
            if avg_rating >= 4.5 and high_rate > 0.8:
                return 'high'
            elif avg_rating < 3.5 or high_rate < 0.5:
                return 'low'
            else:
                return 'medium'
                
        except Exception:
            return 'medium'
    
    def _analyze_growth_trajectory(self, vendor_id: str) -> str:
        """Analyze vendor's growth trajectory."""
        query = """
        WITH monthly_revenue AS (
            SELECT 
                DATE_TRUNC('month', o.created_at) as month,
                SUM(oi.quantity * oi.price) as revenue
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            JOIN parts p ON oi.part_id = p.id
            WHERE p.vendor_id = :vendor_id
            AND o.created_at >= CURRENT_DATE - INTERVAL '6 months'
            AND o.status = 'completed'
            GROUP BY DATE_TRUNC('month', o.created_at)
            ORDER BY month
        )
        SELECT 
            AVG(CASE WHEN month >= CURRENT_DATE - INTERVAL '3 months' THEN revenue END) as recent,
            AVG(CASE WHEN month < CURRENT_DATE - INTERVAL '3 months' THEN revenue END) as older
        FROM monthly_revenue
        """
        
        try:
            result = self.db.execute_query(query, {'vendor_id': vendor_id})
            
            if result.empty:
                return 'stable'
            
            recent = result.iloc[0]['recent'] or 0
            older = result.iloc[0]['older'] or 1
            
            if older > 0:
                growth = (recent - older) / older
                
                if growth > 0.2:
                    return 'growing'
                elif growth < -0.2:
                    return 'declining'
            
            return 'stable'
            
        except Exception:
            return 'stable'
    
    def _swot_analysis(
        self,
        vendor_id: str,
        market_share: float,
        price_position: str,
        quality_position: str,
        growth: str
    ) -> Tuple[List[str], List[str], List[str], List[str]]:
        """Perform SWOT analysis."""
        strengths = []
        weaknesses = []
        opportunities = []
        threats = []
        
        # Strengths
        if market_share > 0.1:
            strengths.append("Strong market position")
        if quality_position == 'high':
            strengths.append("High product quality")
        if price_position == 'competitive':
            strengths.append("Competitive pricing")
        if growth == 'growing':
            strengths.append("Growing sales trajectory")
        
        # Weaknesses
        if market_share < 0.05:
            weaknesses.append("Small market share")
        if quality_position == 'low':
            weaknesses.append("Quality concerns")
        if price_position == 'premium':
            weaknesses.append("Premium pricing may limit volume")
        if growth == 'declining':
            weaknesses.append("Declining sales")
        
        # Opportunities
        if growth == 'growing' and market_share < 0.1:
            opportunities.append("Expand market share while growing")
        if quality_position == 'medium':
            opportunities.append("Improve quality to differentiate")
        if price_position == 'value':
            opportunities.append("Consider premium product line")
        
        # Threats
        if market_share > 0.2:
            threats.append("Market saturation risk")
        if growth == 'declining':
            threats.append("Competitive pressure")
        if quality_position == 'low':
            threats.append("Reputation risk")
        
        return strengths, weaknesses, opportunities, threats
    
    def identify_competitive_threats(self) -> List[Dict]:
        """Identify competitive threats and opportunities."""
        threats = []
        
        # Fast-growing competitors
        query = """
        WITH vendor_growth AS (
            SELECT 
                v.id as vendor_id,
                v.name as vendor_name,
                SUM(CASE WHEN o.created_at >= CURRENT_DATE - INTERVAL '30 days' 
                    THEN oi.quantity * oi.price ELSE 0 END) as recent_revenue,
                SUM(CASE WHEN o.created_at < CURRENT_DATE - INTERVAL '30 days' 
                    AND o.created_at >= CURRENT_DATE - INTERVAL '60 days'
                    THEN oi.quantity * oi.price ELSE 0 END) as older_revenue
            FROM vendors v
            JOIN parts p ON v.id = p.vendor_id
            JOIN order_items oi ON p.id = oi.part_id
            JOIN orders o ON oi.order_id = o.id
            WHERE o.status = 'completed'
            GROUP BY v.id, v.name
        )
        SELECT 
            *,
            CASE 
                WHEN older_revenue > 0 THEN (recent_revenue - older_revenue) / older_revenue
                ELSE 0
            END as growth_rate
        FROM vendor_growth
        WHERE recent_revenue > 10000
        ORDER BY growth_rate DESC
        LIMIT 20
        """
        
        try:
            data = self.db.execute_query(query)
            
            fast_growers = data[data['growth_rate'] > 0.5]
            
            for _, row in fast_growers.iterrows():
                threats.append({
                    'type': 'fast_growing_competitor',
                    'vendor_id': row['vendor_id'],
                    'vendor_name': row['vendor_name'],
                    'growth_rate': float(row['growth_rate']),
                    'recent_revenue': float(row['recent_revenue']),
                    'threat_level': 'high' if row['growth_rate'] > 1.0 else 'medium'
                })
            
        except Exception as e:
            logger.error(f"Competitive threat analysis failed: {e}")
        
        return threats
    
    def get_customer_segment_analysis(self) -> Dict:
        """Analyze customer segments and preferences."""
        query = """
        SELECT 
            c.segment,
            p.category,
            SUM(oi.quantity) as total_quantity,
            AVG(oi.price) as avg_price,
            COUNT(DISTINCT o.id) as order_count
        FROM customers c
        JOIN orders o ON c.id = o.customer_id
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE o.created_at >= CURRENT_DATE - INTERVAL '90 days'
        GROUP BY c.segment, p.category
        ORDER BY c.segment, total_quantity DESC
        """
        
        try:
            data = self.db.execute_query(query)
            
            segments = {}
            for segment in data['segment'].unique():
                segment_data = data[data['segment'] == segment]
                
                top_categories = segment_data.nlargest(3, 'total_quantity')
                
                segments[segment] = {
                    'total_orders': int(segment_data['order_count'].sum()),
                    'avg_order_value': float(segment_data['avg_price'].mean()),
                    'top_categories': [
                        {
                            'category': row['category'],
                            'volume': int(row['total_quantity']),
                            'avg_price': float(row['avg_price'])
                        }
                        for _, row in top_categories.iterrows()
                    ]
                }
            
            return segments
            
        except Exception as e:
            logger.error(f"Segment analysis failed: {e}")
            return {}
    
    def get_market_summary(self) -> Dict:
        """Get comprehensive market summary."""
        try:
            # Total market size
            size_query = """
            SELECT 
                SUM(oi.quantity * oi.price) as total_revenue,
                COUNT(DISTINCT o.id) as total_orders,
                COUNT(DISTINCT o.customer_id) as unique_customers
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            WHERE o.created_at >= CURRENT_DATE - INTERVAL '90 days'
            AND o.status = 'completed'
            """
            
            market_size = self.db.execute_query(size_query)
            
            # Category breakdown
            category_query = """
            SELECT 
                p.category,
                SUM(oi.quantity * oi.price) as revenue,
                COUNT(DISTINCT p.vendor_id) as vendor_count
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            JOIN parts p ON oi.part_id = p.id
            WHERE o.created_at >= CURRENT_DATE - INTERVAL '90 days'
            AND o.status = 'completed'
            GROUP BY p.category
            ORDER BY revenue DESC
            """
            
            categories = self.db.execute_query(category_query)
            
            return {
                'market_size_90d': {
                    'revenue': float(market_size.iloc[0]['total_revenue'] or 0),
                    'orders': int(market_size.iloc[0]['total_orders'] or 0),
                    'unique_customers': int(market_size.iloc[0]['unique_customers'] or 0)
                },
                'category_breakdown': categories.to_dict('records'),
                'competitive_threats': len(self.identify_competitive_threats()),
                'timestamp': datetime.utcnow().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Market summary failed: {e}")
            return {}
