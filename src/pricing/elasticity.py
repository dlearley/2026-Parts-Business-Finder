"""Price elasticity modeling for demand-price relationship analysis."""

from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
import numpy as np
import pandas as pd
from scipy import stats

from src.utils.logging import get_logger

logger = get_logger(__name__)


@dataclass
class ElasticityResult:
    """Container for price elasticity estimation results."""
    part_id: str
    elasticity: float  # Price elasticity of demand
    elasticity_se: float  # Standard error
    p_value: float
    r_squared: float
    is_significant: bool
    price_range: Tuple[float, float]
    quantity_range: Tuple[int, int]
    sample_size: int
    model_type: str = "log_linear"
    
    @property
    def interpretation(self) -> str:
        """Human-readable interpretation of elasticity."""
        abs_e = abs(self.elasticity)
        if abs_e < 0.5:
            return "Inelastic demand - price changes have small effect on quantity"
        elif abs_e < 1.0:
            return "Somewhat inelastic - moderate price sensitivity"
        elif abs_e < 2.0:
            return "Elastic demand - quantity changes more than price"
        else:
            return "Highly elastic - very price sensitive"
    
    @property
    def optimal_price_direction(self) -> str:
        """Recommend price direction based on elasticity."""
        if self.elasticity < -1:
            return "decrease"  # Elastic: lower price increases revenue
        elif self.elasticity > -1 and self.elasticity < 0:
            return "increase"  # Inelastic: raise price increases revenue
        else:
            return "maintain"


class PriceElasticityModel:
    """Estimates price elasticity of demand for parts."""
    
    def __init__(self, min_observations: int = 20, significance_level: float = 0.05):
        self.min_observations = min_observations
        self.significance_level = significance_level
        self.elasticities: Dict[str, ElasticityResult] = {}
    
    def estimate_elasticity(
        self,
        sales_data: pd.DataFrame,
        part_id: str,
        method: str = "log_linear"
    ) -> Optional[ElasticityResult]:
        """Estimate price elasticity for a specific part."""
        # Filter data for this part
        part_data = sales_data[sales_data['part_id'] == part_id].copy()
        
        if len(part_data) < self.min_observations:
            logger.warning(f"Insufficient data for {part_id}: {len(part_data)} observations")
            return None
        
        # Remove zero/negative values
        part_data = part_data[
            (part_data['price'] > 0) & 
            (part_data['quantity_sold'] > 0)
        ]
        
        if len(part_data) < self.min_observations:
            logger.warning(f"Insufficient valid data for {part_id} after cleaning")
            return None
        
        try:
            if method == "log_linear":
                return self._log_linear_regression(part_data, part_id)
            elif method == "midpoint":
                return self._midpoint_elasticity(part_data, part_id)
            else:
                raise ValueError(f"Unknown method: {method}")
        except Exception as e:
            logger.error(f"Elasticity estimation failed for {part_id}: {e}")
            return None
    
    def _log_linear_regression(
        self,
        data: pd.DataFrame,
        part_id: str
    ) -> ElasticityResult:
        """Estimate elasticity using log-linear regression."""
        # Log transform
        log_price = np.log(data['price'])
        log_quantity = np.log(data['quantity_sold'])
        
        # Add controls if available
        X = log_price.values.reshape(-1, 1)
        
        # Fit regression
        slope, intercept, r_value, p_value, std_err = stats.linregress(
            log_price, log_quantity
        )
        
        # Elasticity is the slope in log-log model
        elasticity = slope
        
        return ElasticityResult(
            part_id=part_id,
            elasticity=elasticity,
            elasticity_se=std_err,
            p_value=p_value,
            r_squared=r_value ** 2,
            is_significant=p_value < self.significance_level,
            price_range=(data['price'].min(), data['price'].max()),
            quantity_range=(data['quantity_sold'].min(), data['quantity_sold'].max()),
            sample_size=len(data),
            model_type="log_linear"
        )
    
    def _midpoint_elasticity(
        self,
        data: pd.DataFrame,
        part_id: str
    ) -> ElasticityResult:
        """Calculate elasticity using midpoint (arc) method."""
        # Sort by price
        data = data.sort_values('price')
        
        # Calculate percentage changes using midpoints
        price_changes = []
        quantity_changes = []
        
        for i in range(1, len(data)):
            p1, p2 = data['price'].iloc[i-1], data['price'].iloc[i]
            q1, q2 = data['quantity_sold'].iloc[i-1], data['quantity_sold'].iloc[i]
            
            p_mid = (p1 + p2) / 2
            q_mid = (q1 + q2) / 2
            
            pct_change_p = (p2 - p1) / p_mid
            pct_change_q = (q2 - q1) / q_mid
            
            if pct_change_p != 0:
                price_changes.append(pct_change_p)
                quantity_changes.append(pct_change_q)
        
        if not price_changes:
            raise ValueError("No price variation found")
        
        # Average elasticity
        elasticities = [q/p for p, q in zip(price_changes, quantity_changes)]
        elasticity = np.mean(elasticities)
        elasticity_se = np.std(elasticities) / np.sqrt(len(elasticities))
        
        # Simple t-test for significance
        t_stat = elasticity / (elasticity_se + 1e-10)
        p_value = 2 * (1 - stats.t.cdf(abs(t_stat), len(elasticities) - 1))
        
        return ElasticityResult(
            part_id=part_id,
            elasticity=elasticity,
            elasticity_se=elasticity_se,
            p_value=p_value,
            r_squared=0.5,  # Approximate for midpoint method
            is_significant=p_value < self.significance_level,
            price_range=(data['price'].min(), data['price'].max()),
            quantity_range=(data['quantity_sold'].min(), data['quantity_sold'].max()),
            sample_size=len(data),
            model_type="midpoint"
        )
    
    def estimate_all_elasticities(
        self,
        sales_data: pd.DataFrame,
        min_sales: int = 10
    ) -> Dict[str, ElasticityResult]:
        """Estimate elasticity for all parts in dataset."""
        # Get parts with sufficient sales data
        part_counts = sales_data.groupby('part_id').size()
        valid_parts = part_counts[part_counts >= self.min_observations].index
        
        logger.info(f"Estimating elasticity for {len(valid_parts)} parts")
        
        for part_id in valid_parts:
            result = self.estimate_elasticity(sales_data, part_id)
            if result:
                self.elasticities[part_id] = result
        
        # Log summary
        significant = sum(1 for e in self.elasticities.values() if e.is_significant)
        logger.info(
            f"Elasticity estimation complete: {len(self.elasticities)} parts, "
            f"{significant} significant"
        )
        
        return self.elasticities
    
    def get_elasticity_by_category(
        self,
        sales_data: pd.DataFrame
    ) -> pd.DataFrame:
        """Get average elasticity by product category."""
        if not self.elasticities:
            logger.warning("No elasticities estimated yet")
            return pd.DataFrame()
        
        # Join with category info
        elasticity_df = pd.DataFrame([
            {
                'part_id': e.part_id,
                'elasticity': e.elasticity,
                'is_significant': e.is_significant
            }
            for e in self.elasticities.values()
        ])
        
        # Get category info
        categories = sales_data[['part_id', 'category']].drop_duplicates()
        elasticity_df = elasticity_df.merge(categories, on='part_id', how='left')
        
        # Aggregate by category
        summary = elasticity_df.groupby('category').agg({
            'elasticity': ['mean', 'std', 'count'],
            'is_significant': 'mean'
        }).reset_index()
        
        summary.columns = ['category', 'avg_elasticity', 'std_elasticity', 
                          'count', 'significance_rate']
        
        return summary
    
    def predict_quantity_at_price(
        self,
        part_id: str,
        current_price: float,
        current_quantity: float,
        new_price: float
    ) -> float:
        """Predict quantity sold at a new price given elasticity."""
        if part_id not in self.elasticities:
            raise ValueError(f"No elasticity data for {part_id}")
        
        elasticity = self.elasticities[part_id].elasticity
        
        # Using constant elasticity formula: %ΔQ = elasticity × %ΔP
        pct_price_change = (new_price - current_price) / current_price
        pct_quantity_change = elasticity * pct_price_change
        
        new_quantity = current_quantity * (1 + pct_quantity_change)
        
        return max(0, new_quantity)
    
    def predict_revenue_at_price(
        self,
        part_id: str,
        current_price: float,
        current_quantity: float,
        new_price: float
    ) -> float:
        """Predict revenue at a new price."""
        new_quantity = self.predict_quantity_at_price(
            part_id, current_price, current_quantity, new_price
        )
        return new_price * new_quantity
    
    def get_price_sensitivity_segment(
        self,
        part_id: str
    ) -> str:
        """Classify part into price sensitivity segment."""
        if part_id not in self.elasticities:
            return "unknown"
        
        elasticity = self.elasticities[part_id].elasticity
        
        if elasticity < -2:
            return "highly_elastic"
        elif elasticity < -1:
            return "elastic"
        elif elasticity < -0.5:
            return "moderately_elastic"
        elif elasticity < 0:
            return "inelastic"
        else:
            return "positive_elasticity"  # Giffen good or data issue
