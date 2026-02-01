"""Vendor recommendation engine for growth opportunities."""

from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

from src.utils.logging import get_logger
from src.utils.database import get_db
from src.vendor_analytics.performance import VendorPerformanceModel
from src.forecasting.pipeline import ForecastingPipeline

logger = get_logger(__name__)


@dataclass
class VendorRecommendation:
    """Growth recommendation for a vendor."""
    vendor_id: str
    recommendation_type: str
    priority: str  # 'high', 'medium', 'low'
    title: str
    description: str
    expected_impact: str
    potential_revenue_lift: float
    implementation_difficulty: str  # 'easy', 'medium', 'hard'
    timeframe: str
    action_steps: List[str]
    supporting_data: Dict


class VendorRecommendationEngine:
    """Generates actionable growth recommendations for vendors."""
    
    def __init__(self):
        self.db = get_db()
        self.performance_model = VendorPerformanceModel()
        self.forecasting_pipeline = ForecastingPipeline()
    
    def generate_recommendations(self, vendor_id: str) -> List[VendorRecommendation]:
        """Generate comprehensive recommendations for a vendor."""
        recommendations = []
        
        # Get vendor performance
        performance = self.performance_model.calculate_performance(vendor_id)
        
        if not performance:
            logger.warning(f"Could not get performance for vendor {vendor_id}")
            return []
        
        # Get vendor's current parts and sales data
        vendor_data = self._get_vendor_data(vendor_id)
        
        # Generate different types of recommendations
        recommendations.extend(self._generate_pricing_recommendations(vendor_id, performance, vendor_data))
        recommendations.extend(self._generate_inventory_recommendations(vendor_id, performance, vendor_data))
        recommendations.extend(self._generate_catalog_recommendations(vendor_id, performance, vendor_data))
        recommendations.extend(self._generate_fulfillment_recommendations(vendor_id, performance, vendor_data))
        recommendations.extend(self._generate_quality_recommendations(vendor_id, performance, vendor_data))
        recommendations.extend(self._generate_market_opportunity_recommendations(vendor_id, performance))
        
        # Sort by priority and potential impact
        priority_order = {'high': 0, 'medium': 1, 'low': 2}
        recommendations.sort(key=lambda x: (priority_order.get(x.priority, 3), -x.potential_revenue_lift))
        
        return recommendations[:10]  # Return top 10
    
    def _get_vendor_data(self, vendor_id: str) -> Dict:
        """Fetch vendor's parts and sales data."""
        query = """
        SELECT 
            p.id as part_id,
            p.name as part_name,
            p.current_price,
            p.category,
            p.subcategory,
            COALESCE(SUM(oi.quantity), 0) as total_sold,
            COALESCE(AVG(r.rating), 0) as avg_rating,
            i.current_stock
        FROM parts p
        LEFT JOIN order_items oi ON p.id = oi.part_id
        LEFT JOIN reviews r ON p.id = r.part_id
        LEFT JOIN inventory i ON p.id = i.part_id
        WHERE p.vendor_id = :vendor_id
        GROUP BY p.id, p.name, p.current_price, p.category, p.subcategory, i.current_stock
        """
        
        parts = self.db.execute_query(query, {'vendor_id': vendor_id})
        
        return {
            'parts': parts,
            'total_parts': len(parts),
            'top_categories': parts['category'].value_counts().head(3).to_dict() if not parts.empty else {}
        }
    
    def _generate_pricing_recommendations(
        self,
        vendor_id: str,
        performance: VendorPerformance,
        vendor_data: Dict
    ) -> List[VendorRecommendation]:
        """Generate pricing optimization recommendations."""
        recommendations = []
        
        # Check if pricing is above market average
        if performance.avg_price_vs_market > 1.15:  # 15% above market
            recommendations.append(VendorRecommendation(
                vendor_id=vendor_id,
                recommendation_type='pricing',
                priority='high',
                title='Reduce Prices to Improve Competitiveness',
                description=f'Your prices are {((performance.avg_price_vs_market - 1) * 100):.0f}% above market average. Reducing prices could increase sales volume.',
                expected_impact='Estimated 15-25% increase in order volume',
                potential_revenue_lift=performance.total_revenue * 0.15,
                implementation_difficulty='easy',
                timeframe='immediate',
                action_steps=[
                    'Analyze top 20 products with highest price premiums',
                    'Reduce prices by 5-10% on competitive parts',
                    'Monitor sales volume changes over 2 weeks',
                    'Adjust pricing strategy based on results'
                ],
                supporting_data={'price_vs_market': performance.avg_price_vs_market}
            ))
        
        # Check for low-volume, high-price parts
        parts_df = vendor_data['parts']
        if not parts_df.empty:
            slow_movers = parts_df[
                (parts_df['total_sold'] < 5) & 
                (parts_df['current_price'] > parts_df['current_price'].median())
            ]
            
            if len(slow_movers) >= 5:
                recommendations.append(VendorRecommendation(
                    vendor_id=vendor_id,
                    recommendation_type='pricing',
                    priority='medium',
                    title='Clear Slow-Moving Inventory with Promotional Pricing',
                    description=f'You have {len(slow_movers)} parts with low sales and above-median pricing.',
                    expected_impact='Improve inventory turnover and cash flow',
                    potential_revenue_lift=len(slow_movers) * 100,  # Estimate
                    implementation_difficulty='easy',
                    timeframe='1 week',
                    action_steps=[
                        f'Identify {len(slow_movers)} slow-moving parts',
                        'Create flash sale with 20-30% discount',
                        'Promote sale through platform notifications',
                        'Monitor clearance rate'
                    ],
                    supporting_data={'slow_mover_count': len(slow_movers)}
                ))
        
        return recommendations
    
    def _generate_inventory_recommendations(
        self,
        vendor_id: str,
        performance: VendorPerformance,
        vendor_data: Dict
    ) -> List[VendorRecommendation]:
        """Generate inventory optimization recommendations."""
        recommendations = []
        
        # Check stock availability
        if performance.stock_availability_rate < 0.8:
            recommendations.append(VendorRecommendation(
                vendor_id=vendor_id,
                recommendation_type='inventory',
                priority='high',
                title='Improve Stock Availability',
                description=f'Your stock availability is {(performance.stock_availability_rate * 100):.0f}%, below the recommended 90%.',
                expected_impact='Reduce lost sales from stockouts',
                potential_revenue_lift=performance.total_revenue * 0.10,
                implementation_difficulty='medium',
                timeframe='2-4 weeks',
                action_steps=[
                    'Identify top 50 parts by sales volume',
                    'Set reorder points at 2x lead time demand',
                    'Establish safety stock levels',
                    'Implement automated reorder alerts'
                ],
                supporting_data={'stock_availability': performance.stock_availability_rate}
            ))
        
        # Check for trending parts
        try:
            forecasts = self.forecasting_pipeline.generate_forecasts()
            high_demand_parts = []
            
            for part_id, forecast in forecasts.items():
                if any(p['part_id'] == part_id for _, p in vendor_data['parts'].iterrows()):
                    growth = (forecast.point_forecast[-1] - forecast.point_forecast[0]) / forecast.point_forecast[0]
                    if growth > 0.3:  # 30% growth
                        high_demand_parts.append(part_id)
            
            if high_demand_parts:
                recommendations.append(VendorRecommendation(
                    vendor_id=vendor_id,
                    recommendation_type='inventory',
                    priority='high',
                    title=f'Stock Up on {len(high_demand_parts)} High-Demand Parts',
                    description=f'Demand forecasting shows significant growth expected for {len(high_demand_parts)} of your parts.',
                    expected_impact='Capture increased demand and avoid stockouts',
                    potential_revenue_lift=len(high_demand_parts) * 500,  # Estimate
                    implementation_difficulty='medium',
                    timeframe='1-2 weeks',
                    action_steps=[
                        f'Increase stock for parts: {", ".join(high_demand_parts[:5])}',
                        'Monitor demand signals weekly',
                        'Set up automatic replenishment'
                    ],
                    supporting_data={'high_demand_parts': high_demand_parts}
                ))
        except Exception as e:
            logger.debug(f"Could not generate demand-based recommendations: {e}")
        
        return recommendations
    
    def _generate_catalog_recommendations(
        self,
        vendor_id: str,
        performance: VendorPerformance,
        vendor_data: Dict
    ) -> List[VendorRecommendation]:
        """Generate product catalog expansion recommendations."""
        recommendations = []
        
        # Check for complementary parts opportunities
        parts_df = vendor_data['parts']
        if not parts_df.empty and len(parts_df) < 50:
            # Find frequently bought together parts that vendor doesn't carry
            complementary_query = """
            SELECT 
                p2.category as opportunity_category,
                COUNT(*) as co_purchase_count
            FROM order_items oi1
            JOIN order_items oi2 ON oi1.order_id = oi2.order_id AND oi1.part_id != oi2.part_id
            JOIN parts p1 ON oi1.part_id = p1.id
            JOIN parts p2 ON oi2.part_id = p2.id
            WHERE p1.vendor_id = :vendor_id
            AND p2.vendor_id != :vendor_id
            AND oi1.created_at >= CURRENT_DATE - INTERVAL '90 days'
            GROUP BY p2.category
            ORDER BY co_purchase_count DESC
            LIMIT 5
            """
            
            opportunities = self.db.execute_query(complementary_query, {'vendor_id': vendor_id})
            
            if not opportunities.empty and opportunities.iloc[0]['co_purchase_count'] > 10:
                top_category = opportunities.iloc[0]['opportunity_category']
                recommendations.append(VendorRecommendation(
                    vendor_id=vendor_id,
                    recommendation_type='catalog',
                    priority='medium',
                    title=f'Expand into {top_category} Category',
                    description=f'Customers frequently buy {top_category} parts with your products.',
                    expected_impact='Increase average order value by 15-20%',
                    potential_revenue_lift=performance.total_revenue * 0.15,
                    implementation_difficulty='hard',
                    timeframe='1-2 months',
                    action_steps=[
                        f'Research top-selling {top_category} parts',
                        'Source 10-20 complementary products',
                        'Create bundle offers with existing parts',
                        'Cross-promote new category'
                    ],
                    supporting_data={'opportunity_categories': opportunities.to_dict('records')}
                ))
        
        return recommendations
    
    def _generate_fulfillment_recommendations(
        self,
        vendor_id: str,
        performance: VendorPerformance,
        vendor_data: Dict
    ) -> List[VendorRecommendation]:
        """Generate fulfillment optimization recommendations."""
        recommendations = []
        
        # Check fulfillment speed
        if performance.fulfillment_speed_days > 5:
            recommendations.append(VendorRecommendation(
                vendor_id=vendor_id,
                recommendation_type='fulfillment',
                priority='high',
                title='Reduce Fulfillment Time',
                description=f'Your average fulfillment time is {performance.fulfillment_speed_days:.1f} days vs. platform average of 3 days.',
                expected_impact='Improve customer satisfaction and conversion rates',
                potential_revenue_lift=performance.total_revenue * 0.08,
                implementation_difficulty='medium',
                timeframe='2-4 weeks',
                action_steps=[
                    'Audit current fulfillment process',
                    'Implement same-day picking for orders before 2pm',
                    'Negotiate faster shipping with carriers',
                    'Consider using platform fulfillment services'
                ],
                supporting_data={'current_fulfillment_days': performance.fulfillment_speed_days}
            ))
        
        # Check on-time delivery
        if performance.on_time_delivery_rate < 0.9:
            recommendations.append(VendorRecommendation(
                vendor_id=vendor_id,
                recommendation_type='fulfillment',
                priority='medium',
                title='Improve On-Time Delivery Rate',
                description=f'Your on-time delivery rate is {(performance.on_time_delivery_rate * 100):.0f}%.',
                expected_impact='Reduce customer complaints and returns',
                potential_revenue_lift=performance.total_revenue * 0.05,
                implementation_difficulty='medium',
                timeframe='2-4 weeks',
                action_steps=[
                    'Review carriers with highest delays',
                    'Set realistic delivery estimates',
                    'Implement shipment tracking notifications',
                    'Proactively communicate delays'
                ],
                supporting_data={'on_time_rate': performance.on_time_delivery_rate}
            ))
        
        return recommendations
    
    def _generate_quality_recommendations(
        self,
        vendor_id: str,
        performance: VendorPerformance,
        vendor_data: Dict
    ) -> List[VendorRecommendation]:
        """Generate product quality improvement recommendations."""
        recommendations = []
        
        # Check return rate
        if performance.return_rate > 0.05:  # 5% return rate
            recommendations.append(VendorRecommendation(
                vendor_id=vendor_id,
                recommendation_type='quality',
                priority='high',
                title='Address High Return Rate',
                description=f'Your return rate is {(performance.return_rate * 100):.1f}% vs. platform average of 2%.',
                expected_impact='Reduce costs and improve customer satisfaction',
                potential_revenue_lift=performance.total_revenue * 0.07,
                implementation_difficulty='medium',
                timeframe='1-2 months',
                action_steps=[
                    'Analyze return reasons for top returned parts',
                    'Review product descriptions for accuracy',
                    'Improve packaging to prevent damage',
                    'Implement quality checks before shipping'
                ],
                supporting_data={'return_rate': performance.return_rate}
            ))
        
        # Check rating
        if performance.avg_rating < 4.0:
            recommendations.append(VendorRecommendation(
                vendor_id=vendor_id,
                recommendation_type='quality',
                priority='high',
                title='Improve Customer Ratings',
                description=f'Your average rating is {performance.avg_rating:.1f}/5.0.',
                expected_impact='Increase conversion and customer trust',
                potential_revenue_lift=performance.total_revenue * 0.10,
                implementation_difficulty='medium',
                timeframe='ongoing',
                action_steps=[
                    'Respond to all negative reviews within 24 hours',
                    'Identify common complaints and address root causes',
                    'Request reviews from satisfied customers',
                    'Implement customer feedback loop'
                ],
                supporting_data={'avg_rating': performance.avg_rating}
            ))
        
        return recommendations
    
    def _generate_market_opportunity_recommendations(
        self,
        vendor_id: str,
        performance: VendorPerformance
    ) -> List[VendorRecommendation]:
        """Generate market opportunity recommendations."""
        recommendations = []
        
        # Check for underperforming vs peers
        benchmark = self.performance_model.benchmark_vendor(vendor_id)
        
        if benchmark.get('peer_comparison'):
            peer_comp = benchmark['peer_comparison']
            
            if peer_comp['overall_percentile'] < 50:
                recommendations.append(VendorRecommendation(
                    vendor_id=vendor_id,
                    recommendation_type='market_opportunity',
                    priority='medium',
                    title='Catch Up to Peer Performance',
                    description=f'You are performing below the median of your peer group.',
                    expected_impact='Reach peer average performance',
                    potential_revenue_lift=peer_comp['peer_avg_revenue'] - performance.total_revenue,
                    implementation_difficulty='hard',
                    timeframe='3-6 months',
                    action_steps=[
                        f'Analyze top {peer_comp["peer_count"]//5} performers in your category',
                        'Study their pricing and catalog strategies',
                        'Implement best practices from top performers',
                        'Set monthly improvement targets'
                    ],
                    supporting_data={'percentile': peer_comp['overall_percentile']}
                ))
        
        return recommendations
    
    def get_vendor_dashboard_insights(self, vendor_id: str) -> Dict:
        """Get summarized insights for vendor dashboard."""
        recommendations = self.generate_recommendations(vendor_id)
        performance = self.performance_model.calculate_performance(vendor_id)
        
        if not performance:
            return {'error': 'Could not retrieve performance data'}
        
        # Get benchmark data
        benchmark = self.performance_model.benchmark_vendor(vendor_id)
        
        # Count recommendations by priority
        high_priority = len([r for r in recommendations if r.priority == 'high'])
        medium_priority = len([r for r in recommendations if r.priority == 'medium'])
        
        total_potential_lift = sum(r.potential_revenue_lift for r in recommendations)
        
        return {
            'vendor_id': vendor_id,
            'performance_summary': {
                'overall_score': performance.overall_score,
                'revenue': performance.total_revenue,
                'rating': performance.avg_rating,
                'growth_rate': performance.revenue_growth_rate
            },
            'benchmark': benchmark.get('peer_comparison'),
            'recommendations': {
                'high_priority_count': high_priority,
                'medium_priority_count': medium_priority,
                'total_potential_revenue_lift': total_potential_lift,
                'top_recommendations': [
                    {
                        'type': r.recommendation_type,
                        'title': r.title,
                        'priority': r.priority,
                        'potential_lift': r.potential_revenue_lift
                    }
                    for r in recommendations[:3]
                ]
            }
        }
