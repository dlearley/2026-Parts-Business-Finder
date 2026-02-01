"""Unit tests for pricing module."""

import unittest
import pandas as pd
import numpy as np

from src.pricing.elasticity import PriceElasticityModel, ElasticityResult
from src.pricing.optimizer import PricingOptimizer, OptimizationObjective
from src.pricing.constraints import PricingConstraints, FairnessCheck


class TestPriceElasticityModel(unittest.TestCase):
    """Test price elasticity modeling."""
    
    def setUp(self):
        """Set up test data."""
        np.random.seed(42)
        
        # Create synthetic sales data with known elasticity
        prices = np.linspace(50, 100, 50)
        # Elasticity = -1.5 (1% price increase -> 1.5% quantity decrease)
        quantities = 1000 * (prices / 75) ** -1.5 + np.random.normal(0, 20, 50)
        
        self.sales_data = pd.DataFrame({
            'part_id': ['part_1'] * 50,
            'price': prices,
            'quantity_sold': quantities
        })
        
        self.model = PriceElasticityModel()
    
    def test_estimate_elasticity(self):
        """Test elasticity estimation."""
        result = self.model.estimate_elasticity(self.sales_data, 'part_1')
        
        self.assertIsNotNone(result)
        self.assertIsInstance(result, ElasticityResult)
        self.assertEqual(result.part_id, 'part_1')
        self.assertTrue(result.is_significant)
        
        # Check elasticity is negative (as expected)
        self.assertLess(result.elasticity, 0)
    
    def test_elasticity_interpretation(self):
        """Test elasticity interpretation."""
        result = self.model.estimate_elasticity(self.sales_data, 'part_1')
        
        self.assertIsNotNone(result)
        interpretation = result.interpretation
        self.assertIsInstance(interpretation, str)
        self.assertGreater(len(interpretation), 0)
    
    def test_predict_quantity_at_price(self):
        """Test quantity prediction at new price."""
        self.model.estimate_elasticity(self.sales_data, 'part_1')
        
        new_quantity = self.model.predict_quantity_at_price(
            'part_1',
            current_price=75,
            current_quantity=100,
            new_price=80
        )
        
        # Price increased, quantity should decrease
        self.assertLess(new_quantity, 100)
    
    def test_get_price_sensitivity_segment(self):
        """Test price sensitivity segmentation."""
        self.model.estimate_elasticity(self.sales_data, 'part_1')
        
        segment = self.model.get_price_sensitivity_segment('part_1')
        self.assertIsInstance(segment, str)
        self.assertIn(segment, [
            'highly_elastic', 'elastic', 'moderately_elastic',
            'inelastic', 'positive_elasticity', 'unknown'
        ])


class TestPricingOptimizer(unittest.TestCase):
    """Test pricing optimization."""
    
    def setUp(self):
        """Set up test data."""
        self.elasticity = PriceElasticityModel()
        
        # Create synthetic data
        np.random.seed(42)
        prices = np.linspace(50, 100, 50)
        quantities = 1000 * (prices / 75) ** -1.5 + np.random.normal(0, 20, 50)
        
        sales_data = pd.DataFrame({
            'part_id': ['part_1'] * 50,
            'price': prices,
            'quantity_sold': quantities
        })
        
        self.elasticity.estimate_all_elasticities(sales_data)
        
        self.optimizer = PricingOptimizer(
            elasticity_model=self.elasticity,
            objective=OptimizationObjective.REVENUE
        )
    
    def test_optimize_price(self):
        """Test price optimization."""
        recommendation = self.optimizer.optimize_price(
            part_id='part_1',
            current_price=75,
            current_quantity=100
        )
        
        self.assertIsNotNone(recommendation)
        self.assertEqual(recommendation.part_id, 'part_1')
        self.assertEqual(recommendation.current_price, 75)
        self.assertIn(recommendation.objective, ['revenue', 'profit', 'market_share'])
    
    def test_analyze_price_sensitivity(self):
        """Test price sensitivity analysis."""
        df = self.optimizer.analyze_price_sensitivity(
            part_id='part_1',
            current_price=75,
            current_quantity=100,
            price_range_percent=20,
            num_points=10
        )
        
        self.assertIsInstance(df, pd.DataFrame)
        self.assertEqual(len(df), 10)
        self.assertIn('price', df.columns)
        self.assertIn('quantity', df.columns)
        self.assertIn('revenue', df.columns)


class TestPricingConstraints(unittest.TestCase):
    """Test pricing constraints."""
    
    def setUp(self):
        """Set up test constraints."""
        self.constraints = PricingConstraints(
            min_margin_percent=10,
            max_price_change_percent=20
        )
    
    def test_margin_constraint_pass(self):
        """Test margin constraint passing."""
        checks = self.constraints.validate_price_change(
            part_id='part_1',
            current_price=100,
            proposed_price=120,
            cost=50
        )
        
        margin_check = next((c for c in checks if c.check_name == 'min_margin'), None)
        self.assertIsNotNone(margin_check)
        self.assertTrue(margin_check.passed)
    
    def test_margin_constraint_fail(self):
        """Test margin constraint failing."""
        checks = self.constraints.validate_price_change(
            part_id='part_1',
            current_price=100,
            proposed_price=55,  # Below 10% margin
            cost=50
        )
        
        margin_check = next((c for c in checks if c.check_name == 'min_margin'), None)
        self.assertIsNotNone(margin_check)
        self.assertFalse(margin_check.passed)
        self.assertEqual(margin_check.severity, 'critical')
    
    def test_price_change_constraint(self):
        """Test price change magnitude constraint."""
        checks = self.constraints.validate_price_change(
            part_id='part_1',
            current_price=100,
            proposed_price=150,  # 50% increase
            cost=50
        )
        
        change_check = next((c for c in checks if c.check_name == 'max_price_change'), None)
        self.assertIsNotNone(change_check)
        self.assertFalse(change_check.passed)
    
    def test_price_change_allowed(self):
        """Test price change validation."""
        allowed = self.constraints.is_price_change_allowed(
            part_id='part_1',
            current_price=100,
            proposed_price=110,  # 10% increase
            cost=50
        )
        
        self.assertTrue(allowed)


class TestElasticityResult(unittest.TestCase):
    """Test ElasticityResult dataclass."""
    
    def test_interpretation_elastic(self):
        """Test interpretation for elastic demand."""
        result = ElasticityResult(
            part_id='part_1',
            elasticity=-1.5,
            elasticity_se=0.1,
            p_value=0.01,
            r_squared=0.8,
            is_significant=True,
            price_range=(50, 100),
            quantity_range=(100, 500),
            sample_size=100
        )
        
        self.assertIn('elastic', result.interpretation.lower())
        self.assertEqual(result.optimal_price_direction, 'decrease')
    
    def test_interpretation_inelastic(self):
        """Test interpretation for inelastic demand."""
        result = ElasticityResult(
            part_id='part_1',
            elasticity=-0.3,
            elasticity_se=0.1,
            p_value=0.01,
            r_squared=0.8,
            is_significant=True,
            price_range=(50, 100),
            quantity_range=(100, 500),
            sample_size=100
        )
        
        self.assertIn('inelastic', result.interpretation.lower())
        self.assertEqual(result.optimal_price_direction, 'increase')


if __name__ == '__main__':
    unittest.main()
