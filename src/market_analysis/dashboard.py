"""Market analysis dashboard and reporting."""

from typing import Dict, List, Optional
from datetime import datetime, timedelta
import pandas as pd
import json

from src.utils.logging import get_logger
from src.market_analysis.trends import TrendAnalyzer
from src.market_analysis.competitive import CompetitiveIntelligence

logger = get_logger(__name__)


class MarketDashboard:
    """Executive dashboard for market analysis."""
    
    def __init__(self):
        self.trend_analyzer = TrendAnalyzer()
        self.competitive_intel = CompetitiveIntelligence()
    
    def generate_executive_summary(self) -> Dict:
        """Generate executive summary for leadership."""
        try:
            # Market trends
            trend_summary = self.trend_analyzer.get_trend_summary()
            
            # Competitive landscape
            market_summary = self.competitive_intel.get_market_summary()
            
            # Emerging opportunities
            emerging_parts = self.trend_analyzer.identify_emerging_parts(min_growth_rate=0.3)
            white_space = self.trend_analyzer.identify_white_space_opportunities()
            
            # Competitive threats
            threats = self.competitive_intel.identify_competitive_threats()
            
            return {
                'generated_at': datetime.utcnow().isoformat(),
                'period': 'Last 90 days',
                'market_overview': market_summary,
                'key_insights': [
                    f"{trend_summary['demand_trends']['emerging']} emerging market trends detected",
                    f"{trend_summary['emerging_parts_count']} parts showing rapid growth",
                    f"{len(white_space)} white space opportunities identified",
                    f"{len([t for t in threats if t['threat_level'] == 'high'])} high-level competitive threats"
                ],
                'strategic_recommendations': self._generate_strategic_recommendations(
                    trend_summary, emerging_parts, white_space, threats
                ),
                'trend_summary': trend_summary,
                'top_opportunities': [
                    {
                        'type': 'emerging_part',
                        'name': p['part_name'],
                        'category': p['category'],
                        'potential': f"{p['growth_rate']:.0%} growth"
                    }
                    for p in emerging_parts[:5]
                ] + [
                    {
                        'type': 'white_space',
                        'name': w['category'],
                        'potential': w['opportunity_level']
                    }
                    for w in white_space[:3]
                ],
                'risk_alerts': [
                    {
                        'type': 'competitive_threat',
                        'description': f"{t['vendor_name']} growing at {t['growth_rate']:.0%}",
                        'severity': t['threat_level']
                    }
                    for t in threats[:5]
                ]
            }
            
        except Exception as e:
            logger.error(f"Executive summary generation failed: {e}")
            return {'error': str(e)}
    
    def _generate_strategic_recommendations(
        self,
        trend_summary: Dict,
        emerging_parts: List[Dict],
        white_space: List[Dict],
        threats: List[Dict]
    ) -> List[Dict]:
        """Generate strategic recommendations."""
        recommendations = []
        
        # Trend-based recommendations
        if trend_summary['demand_trends']['emerging'] > 0:
            recommendations.append({
                'priority': 'high',
                'category': 'market_expansion',
                'title': 'Capitalize on Emerging Trends',
                'description': f"{trend_summary['demand_trends']['emerging']} categories showing strong growth. "
                              "Increase inventory and marketing focus on these segments.",
                'expected_impact': '15-20% revenue growth in targeted categories',
                'timeline': '30-60 days'
            })
        
        # Emerging parts recommendations
        if len(emerging_parts) > 5:
            recommendations.append({
                'priority': 'high',
                'category': 'product_strategy',
                'title': 'Fast-Track Emerging Parts',
                'description': f"{len(emerging_parts)} parts showing rapid demand growth. "
                              "Ensure adequate stock and consider exclusive supplier agreements.",
                'expected_impact': 'Capture market share in high-growth segments',
                'timeline': 'immediate'
            })
        
        # White space recommendations
        if white_space:
            top_opportunity = white_space[0]
            recommendations.append({
                'priority': 'medium',
                'category': 'market_expansion',
                'title': f"Expand into {top_opportunity['category']}",
                'description': f"{top_opportunity['category']} shows high demand with low vendor competition. "
                              "Opportunity to capture underserved market.",
                'expected_impact': f"${top_opportunity['demand_per_part']:.0f} revenue potential per part",
                'timeline': '90 days'
            })
        
        # Competitive response
        high_threats = [t for t in threats if t['threat_level'] == 'high']
        if high_threats:
            recommendations.append({
                'priority': 'high',
                'category': 'competitive_response',
                'title': 'Counter Competitive Threats',
                'description': f"{len(high_threats)} competitors showing rapid growth. "
                              "Analyze their strategies and adjust pricing/marketing.",
                'expected_impact': 'Maintain market position',
                'timeline': '30 days'
            })
        
        return recommendations
    
    def generate_weekly_report(self) -> Dict:
        """Generate weekly operational report."""
        try:
            # Trending parts this week
            emerging = self.trend_analyzer.identify_emerging_parts(
                min_growth_rate=0.2,
                min_orders=5
            )
            
            # Vendor opportunities
            opportunities = self.trend_analyzer.identify_white_space_opportunities()
            
            # Market movements
            threats = self.competitive_intel.identify_competitive_threats()
            
            return {
                'report_type': 'weekly',
                'period': f"{datetime.utcnow() - timedelta(days=7)} to {datetime.utcnow()}",
                'trending_parts': [
                    {
                        'part_id': p['part_id'],
                        'part_name': p['part_name'],
                        'category': p['category'],
                        'growth_rate': f"{p['growth_rate']:.0%}"
                    }
                    for p in emerging[:10]
                ],
                'vendor_opportunities': [
                    {
                        'category': o['category'],
                        'opportunity_level': o['opportunity_level'],
                        'rationale': o['rationale']
                    }
                    for o in opportunities[:5]
                ],
                'competitive_movements': [
                    {
                        'vendor_name': t['vendor_name'],
                        'growth_rate': f"{t['growth_rate']:.0%}",
                        'threat_level': t['threat_level']
                    }
                    for t in threats[:5]
                ],
                'action_items': [
                    'Review trending parts for inventory adjustments',
                    'Contact vendors in opportunity categories',
                    'Monitor high-growth competitors'
                ]
            }
            
        except Exception as e:
            logger.error(f"Weekly report generation failed: {e}")
            return {'error': str(e)}
    
    def get_trend_visualization_data(self) -> Dict:
        """Get data for trend visualization charts."""
        try:
            # Get demand trends
            demand_trends = self.trend_analyzer.analyze_demand_trends()
            
            chart_data = {
                'category_trends': [],
                'forecast_data': [],
                'growth_comparison': []
            }
            
            for trend in demand_trends:
                chart_data['category_trends'].append({
                    'category': trend.category,
                    'trend_type': trend.trend_type,
                    'growth_rate': trend.growth_rate,
                    'confidence': trend.confidence
                })
                
                chart_data['forecast_data'].append({
                    'category': trend.category,
                    'forecast': trend.forecast,
                    'historical_growth': trend.growth_rate
                })
            
            # Sort by growth rate for comparison
            sorted_trends = sorted(demand_trends, key=lambda x: x.growth_rate, reverse=True)
            chart_data['growth_comparison'] = [
                {
                    'category': t.category,
                    'growth_rate': t.growth_rate,
                    'type': 'positive' if t.growth_rate > 0 else 'negative'
                }
                for t in sorted_trends[:10]
            ]
            
            return chart_data
            
        except Exception as e:
            logger.error(f"Visualization data generation failed: {e}")
            return {}
    
    def get_competitive_positioning_data(self) -> Dict:
        """Get data for competitive positioning visualization."""
        try:
            # Market share data
            market_share = self.competitive_intel.analyze_market_share()
            
            share_data = [
                {
                    'vendor_id': k,
                    'vendor_name': v['vendor_name'],
                    'market_share': v['market_share'],
                    'revenue': v['revenue']
                }
                for k, v in market_share.items()
            ]
            
            # Sort by market share
            share_data.sort(key=lambda x: x['market_share'], reverse=True)
            
            # Customer segment data
            segments = self.competitive_intel.get_customer_segment_analysis()
            
            return {
                'market_share': share_data[:10],  # Top 10
                'customer_segments': [
                    {
                        'segment': k,
                        'total_orders': v['total_orders'],
                        'avg_order_value': v['avg_order_value'],
                        'top_categories': v['top_categories']
                    }
                    for k, v in segments.items()
                ]
            }
            
        except Exception as e:
            logger.error(f"Competitive positioning data failed: {e}")
            return {}
    
    def export_report(self, report_type: str = 'executive', format: str = 'json') -> str:
        """Export report in specified format."""
        if report_type == 'executive':
            data = self.generate_executive_summary()
        elif report_type == 'weekly':
            data = self.generate_weekly_report()
        else:
            data = {'error': 'Unknown report type'}
        
        if format == 'json':
            return json.dumps(data, indent=2, default=str)
        elif format == 'csv':
            # Simplified CSV export for tabular data
            if 'trending_parts' in data:
                df = pd.DataFrame(data['trending_parts'])
                return df.to_csv(index=False)
            return "No tabular data available"
        else:
            return json.dumps(data, indent=2, default=str)
    
    def get_alert_metrics(self) -> Dict:
        """Get metrics for monitoring and alerting."""
        try:
            trend_summary = self.trend_analyzer.get_trend_summary()
            threats = self.competitive_intel.identify_competitive_threats()
            
            return {
                'declining_categories': trend_summary['demand_trends']['declining'],
                'high_growth_competitors': len([t for t in threats if t['threat_level'] == 'high']),
                'emerging_opportunities': trend_summary['emerging_parts_count'],
                'white_space_count': trend_summary['white_space_opportunities'],
                'alert_thresholds': {
                    'declining_categories_max': 2,
                    'competitor_growth_max': 3,
                    'min_emerging_opportunities': 5
                }
            }
            
        except Exception as e:
            logger.error(f"Alert metrics failed: {e}")
            return {}
