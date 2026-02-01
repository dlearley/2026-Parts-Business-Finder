"""Unit tests for vendor analytics module."""

import unittest
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

from src.vendor_analytics.predictions import PredictionResult
from src.vendor_analytics.risk_scoring import RiskScore


class TestPredictionResult(unittest.TestCase):
    """Test prediction result dataclass."""
    
    def test_risk_level_high(self):
        """Test risk level for high probability."""
        result = PredictionResult(
            vendor_id='vendor_1',
            prediction=True,
            probability=0.85,
            confidence_tier='high',
            top_factors=[{'feature': 'days_since_order', 'importance': 0.4}],
            feature_importance={'days_since_order': 0.4}
        )
        
        self.assertEqual(result.risk_level, 'very_high')
    
    def test_risk_level_low(self):
        """Test risk level for low probability."""
        result = PredictionResult(
            vendor_id='vendor_1',
            prediction=False,
            probability=0.2,
            confidence_tier='high',
            top_factors=[],
            feature_importance={}
        )
        
        self.assertEqual(result.risk_level, 'low')


class TestRiskScore(unittest.TestCase):
    """Test risk score dataclass."""
    
    def setUp(self):
        """Set up test risk score."""
        self.risk = RiskScore(
            vendor_id='vendor_1',
            overall_score=65,
            risk_level='high',
            fraud_risk=30,
            compliance_risk=40,
            financial_risk=70,
            operational_risk=50,
            reputation_risk=45,
            red_flags=['High financial risk', 'Compliance issues'],
            yellow_flags=['Operational inefficiencies'],
            recommended_actions=['Review financials', 'Compliance audit']
        )
    
    def test_risk_level_classification(self):
        """Test risk level classification."""
        self.assertEqual(self.risk.risk_level, 'high')
        self.assertGreater(self.risk.overall_score, 50)
    
    def test_component_scores(self):
        """Test component risk scores."""
        self.assertEqual(self.risk.fraud_risk, 30)
        self.assertEqual(self.risk.compliance_risk, 40)
        self.assertEqual(self.risk.financial_risk, 70)
    
    def test_flags(self):
        """Test risk flags."""
        self.assertEqual(len(self.risk.red_flags), 2)
        self.assertEqual(len(self.risk.yellow_flags), 1)
    
    def test_recommendations(self):
        """Test recommended actions."""
        self.assertEqual(len(self.risk.recommended_actions), 2)


class TestVendorPerformanceMetrics(unittest.TestCase):
    """Test vendor performance metrics calculations."""
    
    def test_overall_score_calculation(self):
        """Test overall performance score calculation."""
        from src.vendor_analytics.performance import VendorPerformance
        
        performance = VendorPerformance(
            vendor_id='vendor_1',
            period_start=datetime.utcnow() - timedelta(days=90),
            period_end=datetime.utcnow(),
            total_revenue=100000,
            total_orders=500,
            avg_order_value=200,
            revenue_growth_rate=0.15,
            avg_rating=4.5,
            return_rate=0.02,
            complaint_count=2,
            stock_availability_rate=0.95,
            fulfillment_speed_days=3.5,
            on_time_delivery_rate=0.96,
            avg_price_vs_market=1.0,
            price_competitiveness_score=0.8,
            customer_satisfaction_score=4.4,
            policy_violations=1,
            dispute_resolution_rate=0.9
        )
        
        # Score should be between 0 and 100
        self.assertGreaterEqual(performance.overall_score, 0)
        self.assertLessEqual(performance.overall_score, 100)


if __name__ == '__main__':
    unittest.main()
