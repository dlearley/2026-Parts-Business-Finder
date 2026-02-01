"""Vendor performance modeling and metrics tracking."""

from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

from src.utils.logging import get_logger
from src.utils.database import get_db

logger = get_logger(__name__)


@dataclass
class VendorPerformance:
    """Comprehensive vendor performance metrics."""
    vendor_id: str
    period_start: datetime
    period_end: datetime
    
    # Sales metrics
    total_revenue: float
    total_orders: int
    avg_order_value: float
    revenue_growth_rate: float
    
    # Quality metrics
    avg_rating: float
    return_rate: float
    complaint_count: int
    
    # Availability metrics
    stock_availability_rate: float
    fulfillment_speed_days: float
    on_time_delivery_rate: float
    
    # Pricing metrics
    avg_price_vs_market: float
    price_competitiveness_score: float
    
    # Customer metrics
    customer_satisfaction_score: float
    nps_score: Optional[float] = None
    
    # Platform compliance
    policy_violations: int
    dispute_resolution_rate: float
    
    @property
    def overall_score(self) -> float:
        """Calculate overall performance score (0-100)."""
        weights = {
            'sales': 0.25,
            'quality': 0.25,
            'availability': 0.20,
            'pricing': 0.15,
            'compliance': 0.15
        }
        
        scores = {
            'sales': min(100, self.revenue_growth_rate * 20 + 50),
            'quality': max(0, 100 - self.return_rate * 100 - self.complaint_count * 5),
            'availability': self.stock_availability_rate * 100,
            'pricing': self.price_competitiveness_score * 100,
            'compliance': max(0, 100 - self.policy_violations * 10)
        }
        
        return sum(scores[k] * weights[k] for k in weights)


class VendorPerformanceModel:
    """Models and tracks vendor performance metrics."""
    
    def __init__(self):
        self.db = get_db()
        self.performance_cache: Dict[str, VendorPerformance] = {}
    
    def calculate_performance(
        self,
        vendor_id: str,
        period_days: int = 90
    ) -> Optional[VendorPerformance]:
        """Calculate comprehensive performance metrics for a vendor."""
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=period_days)
        
        try:
            # Fetch sales data
            sales_metrics = self._get_sales_metrics(vendor_id, start_date, end_date)
            
            # Fetch quality data
            quality_metrics = self._get_quality_metrics(vendor_id, start_date, end_date)
            
            # Fetch availability data
            availability_metrics = self._get_availability_metrics(vendor_id)
            
            # Fetch pricing data
            pricing_metrics = self._get_pricing_metrics(vendor_id)
            
            # Fetch compliance data
            compliance_metrics = self._get_compliance_metrics(vendor_id, start_date, end_date)
            
            performance = VendorPerformance(
                vendor_id=vendor_id,
                period_start=start_date,
                period_end=end_date,
                **sales_metrics,
                **quality_metrics,
                **availability_metrics,
                **pricing_metrics,
                **compliance_metrics
            )
            
            self.performance_cache[vendor_id] = performance
            return performance
            
        except Exception as e:
            logger.error(f"Failed to calculate performance for {vendor_id}: {e}")
            return None
    
    def _get_sales_metrics(
        self,
        vendor_id: str,
        start_date: datetime,
        end_date: datetime
    ) -> Dict:
        """Get sales-related metrics."""
        query = """
        SELECT 
            COALESCE(SUM(total_amount), 0) as total_revenue,
            COUNT(*) as total_orders,
            COALESCE(AVG(total_amount), 0) as avg_order_value
        FROM orders o
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        AND o.created_at BETWEEN :start_date AND :end_date
        AND o.status = 'completed'
        """
        
        current = self.db.execute_query(query, {
            'vendor_id': vendor_id,
            'start_date': start_date,
            'end_date': end_date
        })
        
        # Get previous period for growth calculation
        prev_start = start_date - timedelta(days=(end_date - start_date).days)
        prev = self.db.execute_query(query, {
            'vendor_id': vendor_id,
            'start_date': prev_start,
            'end_date': start_date
        })
        
        current_revenue = current.iloc[0]['total_revenue']
        prev_revenue = prev.iloc[0]['total_revenue']
        
        growth_rate = 0
        if prev_revenue > 0:
            growth_rate = (current_revenue - prev_revenue) / prev_revenue
        
        return {
            'total_revenue': float(current_revenue),
            'total_orders': int(current.iloc[0]['total_orders']),
            'avg_order_value': float(current.iloc[0]['avg_order_value']),
            'revenue_growth_rate': float(growth_rate)
        }
    
    def _get_quality_metrics(
        self,
        vendor_id: str,
        start_date: datetime,
        end_date: datetime
    ) -> Dict:
        """Get quality-related metrics."""
        query = """
        SELECT 
            COALESCE(AVG(rating), 0) as avg_rating,
            COUNT(CASE WHEN rating <= 2 THEN 1 END) as low_ratings,
            COUNT(*) as total_reviews
        FROM reviews r
        JOIN parts p ON r.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        AND r.created_at BETWEEN :start_date AND :end_date
        """
        
        reviews = self.db.execute_query(query, {
            'vendor_id': vendor_id,
            'start_date': start_date,
            'end_date': end_date
        })
        
        # Get returns data
        returns_query = """
        SELECT COUNT(*) as return_count
        FROM returns r
        JOIN orders o ON r.order_id = o.id
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        AND r.created_at BETWEEN :start_date AND :end_date
        """
        
        returns = self.db.execute_query(returns_query, {
            'vendor_id': vendor_id,
            'start_date': start_date,
            'end_date': end_date
        })
        
        total_orders = max(1, reviews.iloc[0]['total_reviews'])  # Avoid div by zero
        return_count = returns.iloc[0]['return_count']
        
        return {
            'avg_rating': float(reviews.iloc[0]['avg_rating']),
            'return_rate': float(return_count / total_orders),
            'complaint_count': int(reviews.iloc[0]['low_ratings'])
        }
    
    def _get_availability_metrics(self, vendor_id: str) -> Dict:
        """Get availability and fulfillment metrics."""
        query = """
        SELECT 
            COALESCE(AVG(CASE WHEN current_stock > 0 THEN 1.0 ELSE 0.0 END), 0) as stock_rate,
            COALESCE(AVG(fulfillment_time_days), 3.0) as avg_fulfillment
        FROM inventory i
        JOIN parts p ON i.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        """
        
        availability = self.db.execute_query(query, {'vendor_id': vendor_id})
        
        # Get on-time delivery rate
        delivery_query = """
        SELECT 
            COALESCE(AVG(CASE 
                WHEN delivered_at <= estimated_delivery THEN 1.0 
                ELSE 0.0 
            END), 0) as on_time_rate
        FROM shipments s
        JOIN orders o ON s.order_id = o.id
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE p.vendor_id = :vendor_id
        AND s.delivered_at IS NOT NULL
        """
        
        delivery = self.db.execute_query(delivery_query, {'vendor_id': vendor_id})
        
        return {
            'stock_availability_rate': float(availability.iloc[0]['stock_rate']),
            'fulfillment_speed_days': float(availability.iloc[0]['avg_fulfillment']),
            'on_time_delivery_rate': float(delivery.iloc[0]['on_time_rate'])
        }
    
    def _get_pricing_metrics(self, vendor_id: str) -> Dict:
        """Get pricing competitiveness metrics."""
        query = """
        WITH vendor_prices AS (
            SELECT 
                p.id as part_id,
                p.current_price,
                p.category
            FROM parts p
            WHERE p.vendor_id = :vendor_id
        ),
        market_prices AS (
            SELECT 
                category,
                AVG(current_price) as avg_market_price
            FROM parts
            GROUP BY category
        )
        SELECT 
            COALESCE(AVG(vp.current_price / mp.avg_market_price), 1.0) as price_ratio
        FROM vendor_prices vp
        JOIN market_prices mp ON vp.category = mp.category
        """
        
        pricing = self.db.execute_query(query, {'vendor_id': vendor_id})
        price_ratio = pricing.iloc[0]['price_ratio']
        
        # Competitiveness score: 1.0 is perfect, lower is better price, higher is expensive
        competitiveness = max(0, 1 - abs(1 - price_ratio))
        
        return {
            'avg_price_vs_market': float(price_ratio),
            'price_competitiveness_score': float(competitiveness)
        }
    
    def _get_compliance_metrics(
        self,
        vendor_id: str,
        start_date: datetime,
        end_date: datetime
    ) -> Dict:
        """Get compliance and policy metrics."""
        query = """
        SELECT 
            COUNT(*) as violation_count
        FROM policy_violations
        WHERE vendor_id = :vendor_id
        AND created_at BETWEEN :start_date AND :end_date
        """
        
        violations = self.db.execute_query(query, {
            'vendor_id': vendor_id,
            'start_date': start_date,
            'end_date': end_date
        })
        
        # Get dispute resolution rate
        dispute_query = """
        SELECT 
            COALESCE(AVG(CASE WHEN resolved_in_favor = 'vendor' THEN 1.0 ELSE 0.0 END), 0.5) as resolution_rate
        FROM disputes
        WHERE vendor_id = :vendor_id
        AND created_at BETWEEN :start_date AND :end_date
        """
        
        disputes = self.db.execute_query(dispute_query, {
            'vendor_id': vendor_id,
            'start_date': start_date,
            'end_date': end_date
        })
        
        return {
            'policy_violations': int(violations.iloc[0]['violation_count']),
            'dispute_resolution_rate': float(disputes.iloc[0]['resolution_rate'])
        }
    
    def get_performance_trend(
        self,
        vendor_id: str,
        periods: int = 6,
        period_days: int = 30
    ) -> pd.DataFrame:
        """Get performance trend over multiple periods."""
        trends = []
        
        for i in range(periods):
            end_date = datetime.utcnow() - timedelta(days=i * period_days)
            
            # Calculate performance for this period
            performance = self.calculate_performance(vendor_id, period_days)
            
            if performance:
                trends.append({
                    'period': i,
                    'end_date': end_date,
                    'overall_score': performance.overall_score,
                    'revenue': performance.total_revenue,
                    'revenue_growth': performance.revenue_growth_rate,
                    'rating': performance.avg_rating,
                    'return_rate': performance.return_rate
                })
        
        return pd.DataFrame(trends)
    
    def benchmark_vendor(
        self,
        vendor_id: str,
        category: Optional[str] = None
    ) -> Dict:
        """Benchmark vendor against peers."""
        # Get vendor's performance
        vendor_perf = self.calculate_performance(vendor_id)
        
        if not vendor_perf:
            return {'error': 'Could not calculate vendor performance'}
        
        # Get peer group performance
        peer_query = """
        SELECT DISTINCT v.vendor_id
        FROM vendor_performance v
        JOIN vendors ven ON v.vendor_id = ven.id
        WHERE ven.category = :category OR :category IS NULL
        AND v.vendor_id != :vendor_id
        """
        
        peers = self.db.execute_query(peer_query, {
            'vendor_id': vendor_id,
            'category': category
        })
        
        peer_performances = []
        for _, row in peers.iterrows():
            perf = self.calculate_performance(row['vendor_id'])
            if perf:
                peer_performances.append(perf)
        
        if not peer_performances:
            return {'vendor_performance': vendor_perf, 'peer_comparison': None}
        
        # Calculate percentiles
        def get_percentile(value, values):
            return sum(1 for v in values if v < value) / len(values) * 100
        
        peer_revenues = [p.total_revenue for p in peer_performances]
        peer_ratings = [p.avg_rating for p in peer_performances]
        peer_scores = [p.overall_score for p in peer_performances]
        
        return {
            'vendor_performance': vendor_perf,
            'peer_comparison': {
                'revenue_percentile': get_percentile(vendor_perf.total_revenue, peer_revenues),
                'rating_percentile': get_percentile(vendor_perf.avg_rating, peer_ratings),
                'overall_percentile': get_percentile(vendor_perf.overall_score, peer_scores),
                'peer_count': len(peer_performances),
                'peer_avg_revenue': np.mean(peer_revenues),
                'peer_avg_rating': np.mean(peer_ratings)
            }
        }
    
    def get_top_performers(
        self,
        category: Optional[str] = None,
        limit: int = 10
    ) -> List[Dict]:
        """Get top performing vendors."""
        # Get all vendor IDs
        query = "SELECT id FROM vendors"
        if category:
            query += " WHERE category = :category"
        
        vendors = self.db.execute_query(query, {'category': category} if category else {})
        
        # Calculate performance for each
        performances = []
        for _, row in vendors.iterrows():
            perf = self.calculate_performance(row['id'])
            if perf:
                performances.append({
                    'vendor_id': perf.vendor_id,
                    'overall_score': perf.overall_score,
                    'revenue': perf.total_revenue,
                    'rating': perf.avg_rating,
                    'growth_rate': perf.revenue_growth_rate
                })
        
        # Sort by overall score
        performances.sort(key=lambda x: x['overall_score'], reverse=True)
        
        return performances[:limit]
