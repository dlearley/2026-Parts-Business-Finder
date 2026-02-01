"""Dynamic pricing engine for real-time price adjustments."""

from typing import Dict, List, Optional, Any
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
import numpy as np
import pandas as pd

from src.pricing.elasticity import PriceElasticityModel
from src.pricing.optimizer import PricingOptimizer, PriceRecommendation, OptimizationObjective
from src.pricing.constraints import PricingConstraints, FairnessCheck
from src.utils.logging import get_logger
from src.utils.database import get_db

logger = get_logger(__name__)


class PricingTrigger(Enum):
    SCHEDULED = "scheduled"
    DEMAND_SURGE = "demand_surge"
    COMPETITOR_CHANGE = "competitor_change"
    INVENTORY_LEVEL = "inventory_level"
    SEASONAL = "seasonal"
    MANUAL = "manual"


@dataclass
class PriceChangeEvent:
    """Record of a price change event."""
    part_id: str
    old_price: float
    new_price: float
    trigger: PricingTrigger
    timestamp: datetime = field(default_factory=datetime.utcnow)
    reason: str = ""
    expected_impact: float = 0.0
    constraints_checked: List[FairnessCheck] = field(default_factory=list)
    approved: bool = False


class DynamicPricingEngine:
    """Real-time dynamic pricing engine."""
    
    def __init__(
        self,
        elasticity_model: Optional[PriceElasticityModel] = None,
        optimizer: Optional[PricingOptimizer] = None,
        constraints: Optional[PricingConstraints] = None
    ):
        self.elasticity_model = elasticity_model or PriceElasticityModel()
        self.optimizer = optimizer or PricingOptimizer(self.elasticity_model)
        self.constraints = constraints or PricingConstraints()
        self.db = get_db()
        
        self.price_change_history: List[PriceChangeEvent] = []
        self.demand_signals: Dict[str, float] = {}
        self.competitor_prices: Dict[str, Dict[str, float]] = {}
    
    def update_demand_signal(
        self,
        part_id: str,
        signal_type: str,
        value: float
    ):
        """Update demand signal for real-time pricing."""
        key = f"{part_id}:{signal_type}"
        self.demand_signals[key] = value
        
        # Check if surge pricing should trigger
        if signal_type == 'search_volume' and value > 2.0:  # 2x normal
            self._evaluate_surge_pricing(part_id)
    
    def update_competitor_price(
        self,
        part_id: str,
        competitor_id: str,
        price: float
    ):
        """Update competitor price for competitive pricing."""
        if part_id not in self.competitor_prices:
            self.competitor_prices[part_id] = {}
        
        old_price = self.competitor_prices[part_id].get(competitor_id)
        self.competitor_prices[part_id][competitor_id] = price
        
        # Check if competitive response needed
        if old_price and abs(price - old_price) / old_price > 0.05:
            self._evaluate_competitive_response(part_id, competitor_id, price)
    
    def _evaluate_surge_pricing(self, part_id: str):
        """Evaluate surge pricing opportunity."""
        logger.info(f"Evaluating surge pricing for {part_id}")
        
        # Get current price and cost
        current_data = self._get_part_data(part_id)
        if not current_data:
            return
        
        # Temporarily adjust objective to revenue maximization
        original_objective = self.optimizer.objective
        self.optimizer.objective = OptimizationObjective.REVENUE
        
        # Generate recommendation with surge context
        recommendation = self.optimizer.optimize_price(
            part_id=part_id,
            current_price=current_data['price'],
            current_quantity=current_data['avg_daily_sales'],
            cost_structure=current_data.get('cost_structure')
        )
        
        # Restore original objective
        self.optimizer.objective = original_objective
        
        if recommendation and recommendation.price_change_percent > 0:
            self._propose_price_change(
                part_id,
                current_data['price'],
                recommendation.recommended_price,
                PricingTrigger.DEMAND_SURGE,
                f"Surge pricing: demand signal at {self.demand_signals.get(f'{part_id}:search_volume', 0):.1f}x"
            )
    
    def _evaluate_competitive_response(
        self,
        part_id: str,
        competitor_id: str,
        new_competitor_price: float
    ):
        """Evaluate competitive pricing response."""
        logger.info(f"Competitor {competitor_id} changed price for {part_id}")
        
        current_data = self._get_part_data(part_id)
        if not current_data:
            return
        
        # Check if we need to respond
        current_price = current_data['price']
        price_gap = (current_price - new_competitor_price) / new_competitor_price
        
        if price_gap > 0.1:  # We're more than 10% higher
            # Consider price decrease
            target_price = new_competitor_price * 0.98  # Match or beat slightly
            
            self._propose_price_change(
                part_id,
                current_price,
                target_price,
                PricingTrigger.COMPETITOR_CHANGE,
                f"Competitor {competitor_id} priced at ${new_competitor_price:.2f}"
            )
    
    def _get_part_data(self, part_id: str) -> Optional[Dict]:
        """Fetch current part data from database."""
        try:
            query = """
            SELECT 
                p.id as part_id,
                p.current_price,
                p.cost,
                COALESCE(AVG(s.quantity), 0) as avg_daily_sales
            FROM parts p
            LEFT JOIN sales s ON p.id = s.part_id 
                AND s.date >= CURRENT_DATE - INTERVAL '30 days'
            WHERE p.id = :part_id
            GROUP BY p.id, p.current_price, p.cost
            """
            
            df = self.db.execute_query(query, {'part_id': part_id})
            
            if df.empty:
                return None
            
            row = df.iloc[0]
            return {
                'part_id': row['part_id'],
                'price': float(row['current_price']),
                'cost': float(row['cost']) if row['cost'] else row['current_price'] * 0.5,
                'avg_daily_sales': float(row['avg_daily_sales']),
                'cost_structure': None  # Would create CostStructure if detailed costs available
            }
        except Exception as e:
            logger.error(f"Failed to fetch part data for {part_id}: {e}")
            return None
    
    def _propose_price_change(
        self,
        part_id: str,
        old_price: float,
        new_price: float,
        trigger: PricingTrigger,
        reason: str
    ) -> Optional[PriceChangeEvent]:
        """Propose a price change with validation."""
        # Get cost for margin check
        part_data = self._get_part_data(part_id)
        cost = part_data['cost'] if part_data else old_price * 0.5
        
        # Validate constraints
        competitor_price = None
        if part_id in self.competitor_prices:
            competitor_price = np.mean(list(self.competitor_prices[part_id].values()))
        
        constraint_checks = self.constraints.validate_price_change(
            part_id, old_price, new_price, cost,
            competitor_price=competitor_price
        )
        
        # Create event
        event = PriceChangeEvent(
            part_id=part_id,
            old_price=old_price,
            new_price=new_price,
            trigger=trigger,
            reason=reason,
            constraints_checked=constraint_checks,
            approved=all(c.passed for c in constraint_checks)
        )
        
        self.price_change_history.append(event)
        
        if event.approved:
            logger.info(f"Price change approved for {part_id}: ${old_price:.2f} -> ${new_price:.2f}")
            # Record the change
            self.constraints.record_price_change(
                part_id, old_price, new_price, reason=reason
            )
        else:
            failed_checks = [c.check_name for c in constraint_checks if not c.passed]
            logger.warning(f"Price change rejected for {part_id}: {failed_checks}")
        
        return event
    
    def generate_vendor_price_recommendations(
        self,
        vendor_id: str,
        top_n: int = 20
    ) -> List[Dict]:
        """Generate price recommendations for a vendor."""
        try:
            query = """
            SELECT 
                p.id as part_id,
                p.current_price,
                p.cost,
                p.name as part_name,
                COALESCE(AVG(s.quantity), 0) as avg_monthly_sales,
                COUNT(DISTINCT s.id) as total_orders
            FROM parts p
            LEFT JOIN sales s ON p.id = s.part_id 
                AND s.date >= CURRENT_DATE - INTERVAL '90 days'
            WHERE p.vendor_id = :vendor_id
            GROUP BY p.id, p.current_price, p.cost, p.name
            HAVING COUNT(DISTINCT s.id) >= 5
            ORDER BY avg_monthly_sales DESC
            LIMIT :limit
            """
            
            df = self.db.execute_query(query, {
                'vendor_id': vendor_id,
                'limit': top_n
            })
            
            recommendations = []
            
            for _, row in df.iterrows():
                part_id = row['part_id']
                
                if part_id not in self.elasticity_model.elasticities:
                    continue
                
                rec = self.optimizer.optimize_price(
                    part_id=part_id,
                    current_price=float(row['current_price']),
                    current_quantity=float(row['avg_monthly_sales'])
                )
                
                if rec and abs(rec.price_change_percent) > 1:
                    recommendations.append({
                        'part_id': part_id,
                        'part_name': row['part_name'],
                        'current_price': rec.current_price,
                        'recommended_price': rec.recommended_price,
                        'price_change_percent': rec.price_change_percent,
                        'expected_revenue': rec.expected_revenue,
                        'expected_profit': rec.expected_profit,
                        'confidence': rec.confidence_score,
                        'reasoning': rec.reasoning
                    })
            
            # Sort by expected impact
            recommendations.sort(
                key=lambda x: abs(x['expected_revenue'] - x['current_price'] * row['avg_monthly_sales']),
                reverse=True
            )
            
            return recommendations[:top_n]
            
        except Exception as e:
            logger.error(f"Failed to generate recommendations for vendor {vendor_id}: {e}")
            return []
    
    def run_scheduled_optimization(
        self,
        part_ids: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Run scheduled price optimization for all parts or specified parts."""
        logger.info("Running scheduled price optimization")
        
        # Fetch parts data
        if part_ids:
            parts_data = self._fetch_parts_data(part_ids)
        else:
            parts_data = self._fetch_all_parts_data(limit=1000)
        
        if parts_data.empty:
            logger.warning("No parts data available for optimization")
            return {'status': 'failed', 'reason': 'no_data'}
        
        # Batch optimize
        recommendations = self.optimizer.batch_optimize(parts_data)
        
        # Filter for significant changes
        significant_recs = [
            r for r in recommendations
            if abs(r.price_change_percent) >= 2  # At least 2% change
        ]
        
        # Validate and create events
        approved_changes = []
        rejected_changes = []
        
        for rec in significant_recs:
            part_data = parts_data[parts_data['part_id'] == rec.part_id].iloc[0]
            
            event = self._propose_price_change(
                rec.part_id,
                rec.current_price,
                rec.recommended_price,
                PricingTrigger.SCHEDULED,
                rec.reasoning
            )
            
            if event.approved:
                approved_changes.append({
                    'part_id': rec.part_id,
                    'old_price': rec.current_price,
                    'new_price': rec.recommended_price,
                    'expected_revenue': rec.expected_revenue
                })
            else:
                rejected_changes.append({
                    'part_id': rec.part_id,
                    'proposed_price': rec.recommended_price,
                    'failed_checks': [c.check_name for c in event.constraints_checked if not c.passed]
                })
        
        return {
            'timestamp': datetime.utcnow().isoformat(),
            'parts_evaluated': len(parts_data),
            'recommendations_generated': len(recommendations),
            'significant_changes': len(significant_recs),
            'approved_changes': len(approved_changes),
            'rejected_changes': len(rejected_changes),
            'approved': approved_changes[:10],
            'rejected': rejected_changes[:10]
        }
    
    def _fetch_parts_data(self, part_ids: List[str]) -> pd.DataFrame:
        """Fetch data for specific parts."""
        query = """
        SELECT 
            p.id as part_id,
            p.current_price,
            p.cost,
            COALESCE(AVG(s.quantity), 0) as avg_quantity
        FROM parts p
        LEFT JOIN sales s ON p.id = s.part_id 
            AND s.date >= CURRENT_DATE - INTERVAL '90 days'
        WHERE p.id = ANY(:part_ids)
        GROUP BY p.id, p.current_price, p.cost
        """
        return self.db.execute_query(query, {'part_ids': part_ids})
    
    def _fetch_all_parts_data(self, limit: int = 1000) -> pd.DataFrame:
        """Fetch data for top parts by sales volume."""
        query = """
        SELECT 
            p.id as part_id,
            p.current_price,
            p.cost,
            COALESCE(AVG(s.quantity), 0) as avg_quantity
        FROM parts p
        LEFT JOIN sales s ON p.id = s.part_id 
            AND s.date >= CURRENT_DATE - INTERVAL '90 days'
        GROUP BY p.id, p.current_price, p.cost
        ORDER BY COALESCE(AVG(s.quantity), 0) DESC
        LIMIT :limit
        """
        return self.db.execute_query(query, {'limit': limit})
    
    def get_price_change_audit_log(
        self,
        part_id: Optional[str] = None,
        start_date: Optional[datetime] = None,
        limit: int = 100
    ) -> List[Dict]:
        """Get audit log of price changes."""
        events = self.price_change_history
        
        if part_id:
            events = [e for e in events if e.part_id == part_id]
        
        if start_date:
            events = [e for e in events if e.timestamp >= start_date]
        
        events = sorted(events, key=lambda e: e.timestamp, reverse=True)[:limit]
        
        return [
            {
                'part_id': e.part_id,
                'old_price': e.old_price,
                'new_price': e.new_price,
                'change_percent': (e.new_price - e.old_price) / e.old_price * 100,
                'trigger': e.trigger.value,
                'timestamp': e.timestamp.isoformat(),
                'reason': e.reason,
                'approved': e.approved
            }
            for e in events
        ]
