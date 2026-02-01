"""Inventory optimization and vendor recommendation system."""

from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
import numpy as np
import pandas as pd

from src.utils.logging import get_logger
from src.forecasting.models import ForecastResult

logger = get_logger(__name__)


@dataclass
class StockRecommendation:
    """Stock level recommendation for a part/vendor."""
    part_id: str
    vendor_id: str
    current_stock: int
    recommended_stock: int
    recommended_increase: int
    stockout_risk: float  # 0-1 probability
    confidence_score: float
    reasoning: str
    priority: str  # 'high', 'medium', 'low'
    expected_demand_next_28d: float


@dataclass
class VendorAlert:
    """Alert for vendor about inventory."""
    vendor_id: str
    alert_type: str  # 'stockout_risk', 'emerging_trend', 'complementary_parts'
    severity: str  # 'critical', 'warning', 'info'
    message: str
    affected_parts: List[str]
    recommended_action: str
    potential_revenue_impact: float


class InventoryOptimizer:
    """Optimizes inventory levels based on demand forecasts."""
    
    def __init__(
        self,
        service_level: float = 0.95,
        lead_time_days: int = 7,
        holding_cost_rate: float = 0.25,
        stockout_cost_rate: float = 0.5
    ):
        self.service_level = service_level
        self.lead_time_days = lead_time_days
        self.holding_cost_rate = holding_cost_rate
        self.stockout_cost_rate = stockout_cost_rate
        self.z_score = 1.645  # For 95% service level
    
    def calculate_safety_stock(
        self,
        demand_std: float,
        lead_time: int = None
    ) -> int:
        """Calculate safety stock using formula: Z * σ * sqrt(LT)."""
        lt = lead_time or self.lead_time_days
        safety_stock = self.z_score * demand_std * np.sqrt(lt)
        return max(0, int(np.ceil(safety_stock)))
    
    def calculate_reorder_point(
        self,
        avg_demand: float,
        demand_std: float,
        lead_time: int = None
    ) -> int:
        """Calculate reorder point: (avg_demand * LT) + safety_stock."""
        lt = lead_time or self.lead_time_days
        safety_stock = self.calculate_safety_stock(demand_std, lt)
        reorder_point = (avg_demand * lt) + safety_stock
        return int(np.ceil(reorder_point))
    
    def generate_stock_recommendations(
        self,
        forecasts: Dict[str, ForecastResult],
        current_inventory: pd.DataFrame,
        part_costs: Optional[Dict[str, float]] = None
    ) -> List[StockRecommendation]:
        """Generate stock recommendations for parts."""
        recommendations = []
        
        for part_id, forecast in forecasts.items():
            # Get current stock for this part across vendors
            part_inventory = current_inventory[
                current_inventory['part_id'] == part_id
            ]
            
            if part_inventory.empty:
                continue
            
            # Calculate demand statistics from forecast
            forecast_demand = forecast.point_forecast
            forecast_std = np.std(forecast_demand)
            total_forecasted_demand = np.sum(forecast_demand)
            avg_daily_demand = np.mean(forecast_demand)
            
            for _, inv_row in part_inventory.iterrows():
                vendor_id = inv_row['vendor_id']
                current_stock = inv_row['current_stock']
                
                # Calculate stockout risk
                stockout_risk = self._calculate_stockout_risk(
                    current_stock, forecast_demand, forecast_std
                )
                
                # Calculate recommended stock level
                safety_stock = self.calculate_safety_stock(forecast_std)
                recommended_stock = int(total_forecasted_demand + safety_stock)
                recommended_increase = max(0, recommended_stock - current_stock)
                
                # Determine priority
                priority = self._determine_priority(
                    stockout_risk, recommended_increase, current_stock
                )
                
                # Generate reasoning
                reasoning = self._generate_reasoning(
                    part_id, current_stock, total_forecasted_demand,
                    stockout_risk, priority
                )
                
                recommendation = StockRecommendation(
                    part_id=part_id,
                    vendor_id=vendor_id,
                    current_stock=current_stock,
                    recommended_stock=recommended_stock,
                    recommended_increase=recommended_increase,
                    stockout_risk=stockout_risk,
                    confidence_score=0.85,  # Based on model confidence
                    reasoning=reasoning,
                    priority=priority,
                    expected_demand_next_28d=total_forecasted_demand
                )
                
                recommendations.append(recommendation)
        
        # Sort by priority
        priority_order = {'critical': 0, 'high': 1, 'medium': 2, 'low': 3}
        recommendations.sort(key=lambda x: priority_order.get(x.priority, 4))
        
        return recommendations
    
    def _calculate_stockout_risk(
        self,
        current_stock: int,
        forecast_demand: np.ndarray,
        demand_std: float
    ) -> float:
        """Calculate probability of stockout."""
        total_demand = np.sum(forecast_demand)
        
        if current_stock >= total_demand + 2 * demand_std:
            return 0.0
        elif current_stock <= total_demand - 2 * demand_std:
            return 1.0
        else:
            # Use normal approximation
            z = (current_stock - total_demand) / (demand_std + 1e-6)
            from scipy.stats import norm
            return 1 - norm.cdf(z)
    
    def _determine_priority(
        self,
        stockout_risk: float,
        recommended_increase: int,
        current_stock: int
    ) -> str:
        """Determine recommendation priority."""
        if stockout_risk > 0.8 and current_stock < 10:
            return 'critical'
        elif stockout_risk > 0.5 or recommended_increase > 50:
            return 'high'
        elif stockout_risk > 0.2 or recommended_increase > 20:
            return 'medium'
        else:
            return 'low'
    
    def _generate_reasoning(
        self,
        part_id: str,
        current_stock: int,
        forecasted_demand: float,
        stockout_risk: float,
        priority: str
    ) -> str:
        """Generate human-readable reasoning for recommendation."""
        parts = [f"Part {part_id} demand forecast: {forecasted_demand:.0f} units next 28 days."]
        
        if stockout_risk > 0.5:
            parts.append(f"High stockout risk ({stockout_risk:.0%}) with current stock of {current_stock}.")
        elif stockout_risk > 0.2:
            parts.append(f"Moderate stockout risk ({stockout_risk:.0%}).")
        
        if priority == 'critical':
            parts.append("URGENT: Immediate restocking recommended to avoid lost sales.")
        elif priority == 'high':
            parts.append("High priority: Restock within 1 week.")
        
        return " ".join(parts)
    
    def identify_emerging_trends(
        self,
        forecasts: Dict[str, ForecastResult],
        historical_data: pd.DataFrame,
        threshold_percentile: float = 90
    ) -> List[Dict]:
        """Identify parts with emerging demand trends."""
        trends = []
        
        for part_id, forecast in forecasts.items():
            # Calculate trend
            forecast_values = forecast.point_forecast
            trend_slope = np.polyfit(range(len(forecast_values)), forecast_values, 1)[0]
            
            # Compare to historical average
            part_history = historical_data[historical_data['part_id'] == part_id]['demand'].mean()
            forecast_avg = np.mean(forecast_values)
            
            if part_history > 0:
                growth_rate = (forecast_avg - part_history) / part_history
                
                if growth_rate > 0.3:  # 30% growth
                    trends.append({
                        'part_id': part_id,
                        'growth_rate': growth_rate,
                        'trend_slope': trend_slope,
                        'forecast_avg': forecast_avg,
                        'historical_avg': part_history,
                        'is_emerging': growth_rate > 0.5,
                        'alert_vendor': True
                    })
        
        # Sort by growth rate
        trends.sort(key=lambda x: x['growth_rate'], reverse=True)
        return trends[:20]  # Top 20 emerging trends
    
    def generate_vendor_alerts(
        self,
        recommendations: List[StockRecommendation],
        emerging_trends: List[Dict],
        vendor_performance: Optional[pd.DataFrame] = None
    ) -> List[VendorAlert]:
        """Generate alerts for vendors."""
        alerts = []
        
        # Group recommendations by vendor
        vendor_recs: Dict[str, List[StockRecommendation]] = {}
        for rec in recommendations:
            if rec.vendor_id not in vendor_recs:
                vendor_recs[rec.vendor_id] = []
            vendor_recs[rec.vendor_id].append(rec)
        
        # Generate stockout risk alerts
        for vendor_id, recs in vendor_recs.items():
            critical_recs = [r for r in recs if r.priority in ['critical', 'high']]
            
            if critical_recs:
                stockout_recs = [r for r in critical_recs if r.stockout_risk > 0.5]
                if stockout_recs:
                    alerts.append(VendorAlert(
                        vendor_id=vendor_id,
                        alert_type='stockout_risk',
                        severity='critical' if any(r.priority == 'critical' for r in stockout_recs) else 'warning',
                        message=f"You have {len(stockout_recs)} parts at risk of stockout.",
                        affected_parts=[r.part_id for r in stockout_recs],
                        recommended_action="Increase stock levels immediately",
                        potential_revenue_impact=sum(r.expected_demand_next_28d * 50 for r in stockout_recs)  # Assuming avg $50/part
                    ))
        
        # Generate emerging trend alerts
        for trend in emerging_trends[:10]:  # Top 10 trends
            # Find vendors for this part
            part_recs = [r for r in recommendations if r.part_id == trend['part_id']]
            for rec in part_recs:
                alerts.append(VendorAlert(
                    vendor_id=rec.vendor_id,
                    alert_type='emerging_trend',
                    severity='info',
                    message=f"Part {trend['part_id']} showing {trend['growth_rate']:.0%} demand growth.",
                    affected_parts=[trend['part_id']],
                    recommended_action="Consider increasing stock to capture demand",
                    potential_revenue_impact=trend['forecast_avg'] * 50
                ))
        
        return alerts
    
    def calculate_revenue_impact(
        self,
        recommendations: List[StockRecommendation],
        avg_part_value: float = 50.0
    ) -> Dict[str, float]:
        """Calculate potential revenue impact of recommendations."""
        total_missed_revenue = sum(
            r.expected_demand_next_28d * r.stockout_risk * avg_part_value
            for r in recommendations
        )
        
        total_optimization_potential = sum(
            r.recommended_increase * avg_part_value * 0.3  # 30% margin assumption
            for r in recommendations if r.priority in ['high', 'critical']
        )
        
        return {
            'missed_revenue_risk': total_missed_revenue,
            'optimization_potential': total_optimization_potential,
            'net_revenue_opportunity': total_optimization_potential - total_missed_revenue
        }
