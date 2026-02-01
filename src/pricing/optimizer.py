"""Price optimization engine for revenue and profit maximization."""

from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
from enum import Enum
import numpy as np
import pandas as pd
from scipy.optimize import minimize_scalar

from src.pricing.elasticity import PriceElasticityModel, ElasticityResult
from src.utils.logging import get_logger

logger = get_logger(__name__)


class OptimizationObjective(Enum):
    REVENUE = "revenue"
    PROFIT = "profit"
    MARKET_SHARE = "market_share"


@dataclass
class PriceRecommendation:
    """Price optimization recommendation."""
    part_id: str
    current_price: float
    recommended_price: float
    price_change_percent: float
    objective: str
    expected_quantity: float
    expected_revenue: float
    expected_profit: float
    confidence_score: float
    constraints_applied: List[str]
    reasoning: str
    
    @property
    def revenue_change_percent(self) -> float:
        """Calculate expected revenue change."""
        if not hasattr(self, '_current_revenue'):
            return 0
        return (self.expected_revenue - self._current_revenue) / self._current_revenue * 100


@dataclass
class CostStructure:
    """Cost structure for profit calculations."""
    cogs: float  # Cost of goods sold
    shipping_cost: float
    overhead_allocation: float
    
    @property
    def total_cost(self) -> float:
        return self.cogs + self.shipping_cost + self.overhead_allocation


class PricingOptimizer:
    """Optimizes prices based on elasticity and objectives."""
    
    def __init__(
        self,
        elasticity_model: PriceElasticityModel,
        objective: OptimizationObjective = OptimizationObjective.REVENUE,
        min_margin_percent: float = 10,
        max_price_change_percent: float = 20
    ):
        self.elasticity_model = elasticity_model
        self.objective = objective
        self.min_margin_percent = min_margin_percent
        self.max_price_change_percent = max_price_change_percent
        self.competitor_prices: Dict[str, float] = {}
    
    def optimize_price(
        self,
        part_id: str,
        current_price: float,
        current_quantity: float,
        cost_structure: Optional[CostStructure] = None,
        competitor_price: Optional[float] = None,
        constraints: Optional[Dict] = None
    ) -> Optional[PriceRecommendation]:
        """Find optimal price for a part."""
        # Check if we have elasticity data
        if part_id not in self.elasticity_model.elasticities:
            logger.warning(f"No elasticity data for {part_id}")
            return None
        
        elasticity = self.elasticity_model.elasticities[part_id]
        
        if not elasticity.is_significant:
            logger.warning(f"Elasticity not significant for {part_id}")
            return None
        
        # Set up cost structure
        if cost_structure is None:
            # Assume 50% COGS as default
            cogs = current_price * 0.5
            cost_structure = CostStructure(cogs, 0, 0)
        
        # Define price bounds
        min_price, max_price = self._calculate_price_bounds(
            current_price, cost_structure, constraints
        )
        
        if competitor_price:
            self.competitor_prices[part_id] = competitor_price
        
        # Objective function
        def objective_fn(price):
            return -self._calculate_objective_value(
                part_id, price, current_price, current_quantity,
                cost_structure
            )
        
        # Optimize
        try:
            result = minimize_scalar(
                objective_fn,
                bounds=(min_price, max_price),
                method='bounded'
            )
            
            optimal_price = result.x
            
            # Calculate metrics at optimal price
            expected_quantity = self.elasticity_model.predict_quantity_at_price(
                part_id, current_price, current_quantity, optimal_price
            )
            expected_revenue = optimal_price * expected_quantity
            expected_profit = (optimal_price - cost_structure.total_cost) * expected_quantity
            
            # Calculate confidence
            confidence = self._calculate_confidence(elasticity)
            
            # Track applied constraints
            applied_constraints = self._get_applied_constraints(
                optimal_price, current_price, cost_structure
            )
            
            # Generate reasoning
            reasoning = self._generate_reasoning(
                part_id, current_price, optimal_price, elasticity,
                expected_revenue, expected_profit
            )
            
            recommendation = PriceRecommendation(
                part_id=part_id,
                current_price=current_price,
                recommended_price=round(optimal_price, 2),
                price_change_percent=(optimal_price - current_price) / current_price * 100,
                objective=self.objective.value,
                expected_quantity=round(expected_quantity, 2),
                expected_revenue=round(expected_revenue, 2),
                expected_profit=round(expected_profit, 2),
                confidence_score=confidence,
                constraints_applied=applied_constraints,
                reasoning=reasoning
            )
            
            # Store current revenue for change calculation
            current_revenue = current_price * current_quantity
            recommendation._current_revenue = current_revenue
            
            return recommendation
            
        except Exception as e:
            logger.error(f"Price optimization failed for {part_id}: {e}")
            return None
    
    def _calculate_objective_value(
        self,
        part_id: str,
        price: float,
        current_price: float,
        current_quantity: float,
        cost_structure: CostStructure
    ) -> float:
        """Calculate objective function value."""
        # Predict quantity at this price
        quantity = self.elasticity_model.predict_quantity_at_price(
            part_id, current_price, current_quantity, price
        )
        
        if self.objective == OptimizationObjective.REVENUE:
            return price * quantity
        
        elif self.objective == OptimizationObjective.PROFIT:
            profit_per_unit = price - cost_structure.total_cost
            return profit_per_unit * quantity
        
        elif self.objective == OptimizationObjective.MARKET_SHARE:
            # Maximize quantity (market share)
            return quantity
        
        return 0
    
    def _calculate_price_bounds(
        self,
        current_price: float,
        cost_structure: CostStructure,
        constraints: Optional[Dict]
    ) -> Tuple[float, float]:
        """Calculate min and max allowable prices."""
        # Minimum price: must maintain minimum margin
        min_margin_price = cost_structure.total_cost / (1 - self.min_margin_percent / 100)
        
        # Maximum price change constraint
        max_increase = current_price * (1 + self.max_price_change_percent / 100)
        max_decrease = current_price * (1 - self.max_price_change_percent / 100)
        
        # Apply custom constraints if provided
        if constraints:
            if 'min_price' in constraints:
                min_margin_price = max(min_margin_price, constraints['min_price'])
            if 'max_price' in constraints:
                max_increase = min(max_increase, constraints['max_price'])
        
        min_price = max(min_margin_price, max_decrease)
        max_price = max_increase
        
        return min_price, max_price
    
    def _calculate_confidence(self, elasticity: ElasticityResult) -> float:
        """Calculate confidence score for recommendation."""
        # Base confidence on R-squared and significance
        base_confidence = elasticity.r_squared
        
        # Adjust for sample size
        sample_factor = min(1.0, elasticity.sample_size / 100)
        
        # Adjust for significance
        sig_factor = 1.0 if elasticity.is_significant else 0.7
        
        return base_confidence * sample_factor * sig_factor
    
    def _get_applied_constraints(
        self,
        optimal_price: float,
        current_price: float,
        cost_structure: CostStructure
    ) -> List[str]:
        """List constraints that were applied."""
        constraints = []
        
        # Check if margin constraint was binding
        min_price = cost_structure.total_cost / (1 - self.min_margin_percent / 100)
        if abs(optimal_price - min_price) < 0.01:
            constraints.append("min_margin")
        
        # Check if price change constraint was binding
        max_change = current_price * self.max_price_change_percent / 100
        if abs(optimal_price - current_price) >= max_change * 0.99:
            constraints.append("max_price_change")
        
        return constraints
    
    def _generate_reasoning(
        self,
        part_id: str,
        current_price: float,
        optimal_price: float,
        elasticity: ElasticityResult,
        expected_revenue: float,
        expected_profit: float
    ) -> str:
        """Generate human-readable reasoning."""
        parts = []
        
        # Elasticity interpretation
        parts.append(f"Price elasticity: {elasticity.elasticity:.2f} ({elasticity.interpretation}).")
        
        # Price direction
        if optimal_price > current_price:
            parts.append(f"Price increase recommended due to {elasticity.interpretation.lower()}.")
        elif optimal_price < current_price:
            parts.append(f"Price decrease recommended to drive volume.")
        else:
            parts.append("Current price is near optimal.")
        
        # Objective-specific reasoning
        if self.objective == OptimizationObjective.REVENUE:
            parts.append(f"Expected revenue: ${expected_revenue:,.2f}.")
        elif self.objective == OptimizationObjective.PROFIT:
            parts.append(f"Expected profit: ${expected_profit:,.2f}.")
        
        return " ".join(parts)
    
    def batch_optimize(
        self,
        parts_data: pd.DataFrame,
        costs_data: Optional[pd.DataFrame] = None
    ) -> List[PriceRecommendation]:
        """Optimize prices for multiple parts."""
        recommendations = []
        
        for _, row in parts_data.iterrows():
            part_id = row['part_id']
            current_price = row['current_price']
            current_quantity = row.get('avg_quantity', row.get('current_quantity', 100))
            
            # Get cost structure if available
            cost_structure = None
            if costs_data is not None:
                cost_row = costs_data[costs_data['part_id'] == part_id]
                if not cost_row.empty:
                    cost_structure = CostStructure(
                        cogs=cost_row.iloc[0]['cogs'],
                        shipping_cost=cost_row.iloc[0].get('shipping_cost', 0),
                        overhead_allocation=cost_row.iloc[0].get('overhead', 0)
                    )
            
            # Get competitor price if available
            comp_price = row.get('competitor_price')
            
            rec = self.optimize_price(
                part_id, current_price, current_quantity,
                cost_structure, comp_price
            )
            
            if rec:
                recommendations.append(rec)
        
        # Sort by expected impact
        recommendations.sort(
            key=lambda x: abs(x.expected_revenue - x.current_price * x.expected_quantity),
            reverse=True
        )
        
        return recommendations
    
    def analyze_price_sensitivity(
        self,
        part_id: str,
        current_price: float,
        current_quantity: float,
        price_range_percent: float = 30,
        num_points: int = 20
    ) -> pd.DataFrame:
        """Analyze revenue/profit sensitivity to price changes."""
        if part_id not in self.elasticity_model.elasticities:
            raise ValueError(f"No elasticity data for {part_id}")
        
        # Generate price range
        min_price = current_price * (1 - price_range_percent / 100)
        max_price = current_price * (1 + price_range_percent / 100)
        prices = np.linspace(min_price, max_price, num_points)
        
        results = []
        for price in prices:
            quantity = self.elasticity_model.predict_quantity_at_price(
                part_id, current_price, current_quantity, price
            )
            revenue = price * quantity
            
            results.append({
                'price': price,
                'quantity': quantity,
                'revenue': revenue,
                'price_change_pct': (price - current_price) / current_price * 100
            })
        
        return pd.DataFrame(results)
