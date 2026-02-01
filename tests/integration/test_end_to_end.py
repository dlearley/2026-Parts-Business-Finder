"""Integration tests for end-to-end workflows."""

import unittest
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

from src.forecasting.models import ARIMAForecaster, ProphetForecaster
from src.pricing.elasticity import PriceElasticityModel
from src.pipelines.feature_engineering import FeatureEngineeringPipeline


class TestEndToEndForecasting(unittest.TestCase):
    """Test end-to-end forecasting workflow."""
    
    def setUp(self):
        """Set up test data."""
        np.random.seed(42)
        
        # Create synthetic time series data
        dates = pd.date_range(start='2023-01-01', periods=180, freq='D')
        trend = np.linspace(100, 200, 180)
        seasonal = 20 * np.sin(2 * np.pi * np.arange(180) / 7)
        noise = np.random.normal(0, 10, 180)
        
        self.sales_data = pd.DataFrame({
            'date': dates,
            'demand': trend + seasonal + noise,
            'price': np.random.uniform(50, 100, 180),
            'part_id': ['PART001'] * 180
        })
    
    def test_forecasting_pipeline(self):
        """Test complete forecasting pipeline."""
        # Create features
        feature_pipeline = FeatureEngineeringPipeline()
        features = feature_pipeline.create_demand_features(self.sales_data)
        
        # Train model
        forecaster = ARIMAForecaster(forecast_horizon=14)
        forecaster.fit(features, target_col='demand')
        
        # Generate forecast
        forecast = forecaster.predict(steps=14)
        
        # Verify results
        self.assertEqual(len(forecast.point_forecast), 14)
        self.assertIsNotNone(forecast.lower_bound)
        self.assertIsNotNone(forecast.upper_bound)
        
        # Verify forecast is reasonable (positive values)
        self.assertTrue(all(forecast.point_forecast > 0))


class TestEndToEndPricing(unittest.TestCase):
    """Test end-to-end pricing workflow."""
    
    def setUp(self):
        """Set up test data."""
        np.random.seed(42)
        
        # Create synthetic price-quantity data
        prices = np.linspace(50, 100, 100)
        # Elasticity = -1.5
        quantities = 1000 * (prices / 75) ** -1.5 + np.random.normal(0, 30, 100)
        
        self.sales_data = pd.DataFrame({
            'part_id': ['PART001'] * 100,
            'price': prices,
            'quantity_sold': quantities
        })
    
    def test_pricing_pipeline(self):
        """Test complete pricing optimization pipeline."""
        # Estimate elasticity
        elasticity_model = PriceElasticityModel()
        result = elasticity_model.estimate_elasticity(self.sales_data, 'PART001')
        
        # Verify elasticity estimation
        self.assertIsNotNone(result)
        self.assertLess(result.elasticity, 0)  # Should be negative
        
        # Test quantity prediction
        new_qty = elasticity_model.predict_quantity_at_price(
            'PART001',
            current_price=75,
            current_quantity=100,
            new_price=85
        )
        
        # Higher price should result in lower quantity
        self.assertLess(new_qty, 100)


class TestFeatureEngineering(unittest.TestCase):
    """Test feature engineering pipeline."""
    
    def setUp(self):
        """Set up test data."""
        dates = pd.date_range(start='2023-01-01', periods=30, freq='D')
        
        self.demand_data = pd.DataFrame({
            'date': dates,
            'demand': np.random.randint(50, 150, 30),
            'part_id': ['PART001'] * 30
        })
    
    def test_demand_features(self):
        """Test demand feature creation."""
        pipeline = FeatureEngineeringPipeline()
        features = pipeline.create_demand_features(self.demand_data)
        
        # Verify features were created
        self.assertIn('day_of_week', features.columns)
        self.assertIn('month', features.columns)
        self.assertIn('is_weekend', features.columns)
        
        # Verify lag features
        self.assertIn('demand_lag_1', features.columns)
        self.assertIn('demand_lag_7', features.columns)
        
        # Verify rolling features
        self.assertIn('demand_rolling_mean_7', features.columns)
        self.assertIn('demand_rolling_std_7', features.columns)


class TestModelSerialization(unittest.TestCase):
    """Test model saving and loading."""
    
    def setUp(self):
        """Set up test data and model."""
        np.random.seed(42)
        
        dates = pd.date_range(start='2023-01-01', periods=100, freq='D')
        self.data = pd.DataFrame({
            'date': dates,
            'demand': np.random.randint(50, 150, 100) + np.linspace(0, 50, 100)
        })
        
        self.model = ARIMAForecaster(forecast_horizon=14)
        self.model.fit(self.data, target_col='demand')
    
    def test_model_save_load(self):
        """Test saving and loading a model."""
        import tempfile
        import joblib
        import os
        
        # Save model
        with tempfile.NamedTemporaryFile(suffix='.pkl', delete=False) as f:
            model_path = f.name
        
        try:
            joblib.dump(self.model, model_path)
            
            # Load model
            loaded_model = joblib.load(model_path)
            
            # Verify loaded model works
            self.assertTrue(loaded_model.is_trained)
            
            forecast = loaded_model.predict(steps=7)
            self.assertEqual(len(forecast.point_forecast), 7)
            
        finally:
            os.unlink(model_path)


if __name__ == '__main__':
    unittest.main()
