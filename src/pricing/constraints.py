"""Pricing constraints and fairness validation."""

from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from datetime import datetime, timedelta
import numpy as np

from src.utils.logging import get_logger

logger = get_logger(__name__)


@dataclass
class FairnessCheck:
    """Result of a fairness check."""
    check_name: str
    passed: bool
    severity: str  # 'critical', 'warning', 'info'
    message: str
    details: Optional[Dict] = None


class PricingConstraints:
    """Enforces pricing constraints and fairness rules."""
    
    def __init__(
        self,
        min_margin_percent: float = 10,
        max_price_change_percent: float = 20,
        min_hours_between_changes: int = 24,
        max_price_multiplier_vs_competitor: float = 1.5,
        fairness_threshold: float = 0.05
    ):
        self.min_margin_percent = min_margin_percent
        self.max_price_change_percent = max_price_change_percent
        self.min_hours_between_changes = min_hours_between_changes
        self.max_price_multiplier_vs_competitor = max_price_multiplier_vs_competitor
        self.fairness_threshold = fairness_threshold
        
        # Track price history
        self.price_history: Dict[str, List[Dict]] = {}
    
    def validate_price_change(
        self,
        part_id: str,
        current_price: float,
        proposed_price: float,
        cost: float,
        customer_segment: Optional[str] = None,
        competitor_price: Optional[float] = None
    ) -> List[FairnessCheck]:
        """Validate a proposed price change against all constraints."""
        checks = []
        
        # 1. Margin constraint
        checks.append(self._check_margin_constraint(proposed_price, cost))
        
        # 2. Price change magnitude
        checks.append(self._check_price_change_magnitude(
            current_price, proposed_price
        ))
        
        # 3. Price stability (frequency of changes)
        checks.append(self._check_price_stability(part_id))
        
        # 4. Competitor parity
        if competitor_price:
            checks.append(self._check_competitor_parity(
                proposed_price, competitor_price
            ))
        
        # 5. Fairness (non-discrimination)
        if customer_segment:
            checks.append(self._check_fairness(
                part_id, proposed_price, customer_segment
            ))
        
        return checks
    
    def _check_margin_constraint(
        self,
        price: float,
        cost: float
    ) -> FairnessCheck:
        """Check minimum margin requirement."""
        if cost <= 0:
            return FairnessCheck(
                check_name="min_margin",
                passed=True,
                severity="info",
                message="No cost data available for margin check"
            )
        
        margin_percent = (price - cost) / price * 100
        
        if margin_percent < self.min_margin_percent:
            return FairnessCheck(
                check_name="min_margin",
                passed=False,
                severity="critical",
                message=f"Margin {margin_percent:.1f}% below minimum {self.min_margin_percent}%",
                details={
                    'actual_margin': margin_percent,
                    'required_margin': self.min_margin_percent,
                    'minimum_price': cost / (1 - self.min_margin_percent / 100)
                }
            )
        
        return FairnessCheck(
            check_name="min_margin",
            passed=True,
            severity="info",
            message=f"Margin {margin_percent:.1f}% acceptable",
            details={'margin_percent': margin_percent}
        )
    
    def _check_price_change_magnitude(
        self,
        current_price: float,
        proposed_price: float
    ) -> FairnessCheck:
        """Check price change is within allowed range."""
        change_percent = abs(proposed_price - current_price) / current_price * 100
        
        if change_percent > self.max_price_change_percent:
            return FairnessCheck(
                check_name="max_price_change",
                passed=False,
                severity="warning",
                message=f"Price change {change_percent:.1f}% exceeds limit of {self.max_price_change_percent}%",
                details={
                    'change_percent': change_percent,
                    'max_allowed': self.max_price_change_percent
                }
            )
        
        return FairnessCheck(
            check_name="max_price_change",
            passed=True,
            severity="info",
            message=f"Price change {change_percent:.1f}% within limits",
            details={'change_percent': change_percent}
        )
    
    def _check_price_stability(self, part_id: str) -> FairnessCheck:
        """Check price hasn't changed too recently."""
        if part_id not in self.price_history:
            return FairnessCheck(
                check_name="price_stability",
                passed=True,
                severity="info",
                message="No price history for this part"
            )
        
        history = self.price_history[part_id]
        if not history:
            return FairnessCheck(
                check_name="price_stability",
                passed=True,
                severity="info",
                message="No recent price changes"
            )
        
        last_change = max(h['timestamp'] for h in history)
        hours_since_change = (datetime.utcnow() - last_change).total_seconds() / 3600
        
        if hours_since_change < self.min_hours_between_changes:
            return FairnessCheck(
                check_name="price_stability",
                passed=False,
                severity="warning",
                message=f"Price changed {hours_since_change:.1f} hours ago. Minimum: {self.min_hours_between_changes} hours",
                details={
                    'hours_since_change': hours_since_change,
                    'minimum_hours': self.min_hours_between_changes
                }
            )
        
        return FairnessCheck(
            check_name="price_stability",
            passed=True,
            severity="info",
            message=f"Price stability OK ({hours_since_change:.1f} hours since last change)",
            details={'hours_since_change': hours_since_change}
        )
    
    def _check_competitor_parity(
        self,
        proposed_price: float,
        competitor_price: float
    ) -> FairnessCheck:
        """Check price isn't too far from competitor."""
        if competitor_price <= 0:
            return FairnessCheck(
                check_name="competitor_parity",
                passed=True,
                severity="info",
                message="No competitor price available"
            )
        
        ratio = proposed_price / competitor_price
        
        if ratio > self.max_price_multiplier_vs_competitor:
            return FairnessCheck(
                check_name="competitor_parity",
                passed=False,
                severity="warning",
                message=f"Price {ratio:.2f}x competitor (max: {self.max_price_multiplier_vs_competitor}x)",
                details={
                    'price_ratio': ratio,
                    'max_ratio': self.max_price_multiplier_vs_competitor
                }
            )
        
        return FairnessCheck(
            check_name="competitor_parity",
            passed=True,
            severity="info",
            message=f"Price competitive ({ratio:.2f}x competitor)",
            details={'price_ratio': ratio}
        )
    
    def _check_fairness(
        self,
        part_id: str,
        proposed_price: float,
        customer_segment: str
    ) -> FairnessCheck:
        """Check for discriminatory pricing."""
        # Get base price for this part (average across segments)
        if part_id not in self.price_history:
            return FairnessCheck(
                check_name="fairness",
                passed=True,
                severity="info",
                message="No price history for fairness comparison"
            )
        
        # Calculate average price across all segments
        segment_prices = []
        for record in self.price_history[part_id]:
            if 'segment' in record:
                segment_prices.append(record['price'])
        
        if len(segment_prices) < 2:
            return FairnessCheck(
                check_name="fairness",
                passed=True,
                severity="info",
                message="Insufficient data for fairness check"
            )
        
        avg_price = np.mean(segment_prices)
        price_deviation = abs(proposed_price - avg_price) / avg_price
        
        if price_deviation > self.fairness_threshold:
            return FairnessCheck(
                check_name="fairness",
                passed=False,
                severity="critical",
                message=f"Price deviation {price_deviation:.1%} exceeds fairness threshold",
                details={
                    'price_deviation': price_deviation,
                    'threshold': self.fairness_threshold,
                    'avg_price': avg_price
                }
            )
        
        return FairnessCheck(
            check_name="fairness",
            passed=True,
            severity="info",
            message="Price within fairness bounds",
            details={'price_deviation': price_deviation}
        )
    
    def record_price_change(
        self,
        part_id: str,
        old_price: float,
        new_price: float,
        customer_segment: Optional[str] = None,
        reason: Optional[str] = None
    ):
        """Record a price change in history."""
        if part_id not in self.price_history:
            self.price_history[part_id] = []
        
        self.price_history[part_id].append({
            'timestamp': datetime.utcnow(),
            'old_price': old_price,
            'new_price': new_price,
            'segment': customer_segment,
            'reason': reason
        })
        
        # Keep only last 100 changes per part
        self.price_history[part_id] = self.price_history[part_id][-100:]
    
    def is_price_change_allowed(
        self,
        part_id: str,
        current_price: float,
        proposed_price: float,
        cost: float,
        **kwargs
    ) -> bool:
        """Quick check if price change is allowed."""
        checks = self.validate_price_change(
            part_id, current_price, proposed_price, cost, **kwargs
        )
        
        # Fail if any critical checks fail
        for check in checks:
            if not check.passed and check.severity == 'critical':
                return False
        
        return True
    
    def get_constraint_summary(self) -> Dict[str, Any]:
        """Get summary of constraint configuration."""
        return {
            'min_margin_percent': self.min_margin_percent,
            'max_price_change_percent': self.max_price_change_percent,
            'min_hours_between_changes': self.min_hours_between_changes,
            'max_price_multiplier_vs_competitor': self.max_price_multiplier_vs_competitor,
            'fairness_threshold': self.fairness_threshold,
            'tracked_parts': len(self.price_history),
            'total_price_changes': sum(len(h) for h in self.price_history.values())
        }
