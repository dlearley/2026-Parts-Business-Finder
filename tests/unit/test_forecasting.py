"""Unit tests for forecasting module."""

import unittest
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

from src.forecasting.models import (
    ARIMAForecaster, ProphetForecaster, ForecastResult
)
from src.forecasting.inventory_optimizer import InventoryOptimizer, StockRecommendation


class TestARIMAForecaster(unittest.TestCase):
    """Test ARIMA forecasting model."""
    
    def setUp(self):
        """Set up test data."""
        np.random.seed(42)
        dates = pd.date_range(start='2023-01-01', periods=100, freq='D')
        trend = np.linspace(100, 150, 100)
        seasonal = 10 * np.sin(2 * np.pi * np.arange(100) / 7)
        noise = np.random.normal(0, 5, 100)
        
        self.test_data = pd.DataFrame({
            'date': dates,
            'demand': trend + seasonal + noise
        })
        
        self.forecaster = ARIMAForecaster(forecast_horizon=14)
    
    def test_fit(self):
        """Test model fitting."""
        result = self.forecaster.fit(self.test_data, target_col='demand')
        self.assertIsNotNone(result)
        self.assertTrue(self.forecaster.is_trained)
    
    def test_predict(self):
        """Test forecasting."""
        self.forecaster.fit(self.test_data, target_col='demand')
        forecast = self.forecaster.predict(steps=14)
        
        self.assertIsInstance(forecast, ForecastResult)
        self.assertEqual(len(forecast.point_forecast), 14)
        self.assertIsNotNone(forecast.lower_bound)
        self.assertIsNotNone(forecast.upper_bound)
    
    def test_evaluate(self):
        """Test model evaluation."""
        # Split data
        train = self.test_data.iloc[:80]
        test = self.test_data.iloc[80:]
        
        self.forecaster.fit(train, target_col='demand')
        metrics = self.forecaster.evaluate(test, target_col='demand')
        
        self.assertIn('rmse', metrics)
        self.assertIn('mape', metrics)
        self.assertIn('mae', metrics)


class TestProphetForecaster(unittest.TestCase):
    """Test Prophet forecasting model."""
    
    def setUp(self):
        """Set up test data."""
        np.random.seed(42)
        dates = pd.date_range(start='2023-01-01', periods=100, freq='D')
        trend = np.linspace(100, 150, 100)
        seasonal = 10 * np.sin(2 * np.pi * np.arange(100) / 7)
        noise = np.random.normal(0, 5, 100)
        
        self.test_data = pd.DataFrame({
            'date': dates,
            'demand': trend + seasonal + noise
        })
        
        self.forecaster = ProphetForecaster(forecast_horizon=14)
    
    def test_fit(self):
        """Test model fitting."""
        result = self.forecaster.fit(self.test_data, target_col='demand')
        self.assertIsNotNone(result)
        self.assertTrue(self.forecaster.is_trained)
    
    def test_predict(self):
        """Test forecasting."""
        self.forecaster.fit(self.test_data, target_col='demand')
        forecast = self.forecaster.predict(steps=14)
        
        self.assertIsInstance(forecast, ForecastResult)
        self.assertEqual(len(forecast.point_forecast), 14)


class TestInventoryOptimizer(unittest.TestCase):
    """Test inventory optimization."""
    
    def setUp(self):
        """Set up test data."""
        self.optimizer = InventoryOptimizer()
        
        # Create sample forecasts
        self.forecasts = {
            'part_1': ForecastResult(
                dates=pd.date_range(start='2024-01-01', periods=28, freq='D'),
                point_forecast=np.array([10, 12, 11, 13, 10, 9, 11] * 4),
                lower_bound=np.array([8, 10, 9, 11, 8, 7, 9] * 4),
                upper_bound=np.array([12, 14, 13, 15, 12, 11, 13] * 4),
                model_name='Test'
            )
        }
        
        # Create sample inventory
        self.inventory = pd.DataFrame({
            'part_id': ['part_1'],
            'vendor_id': ['vendor_1'],
            'current_stock': [50]
        })
    
    def test_calculate_safety_stock(self):
        """Test safety stock calculation."""
        safety_stock = self.optimizer.calculate_safety_stock(demand_std=10)
        self.assertGreater(safety_stock, 0)
    
    def test_calculate_reorder_point(self):
        """Test reorder point calculation."""
        reorder_point = self.optimizer.calculate_reorder_point(
            avg_demand=10,
            demand_std=5
        )
        self.assertGreater(reorder_point, 0)
    
    def test_generate_stock_recommendations(self):
        """Test stock recommendation generation."""
        recommendations = self.optimizer.generate_stock_recommendations(
            self.forecasts,
            self.inventory
        )
        
        self.assertIsInstance(recommendations, list)
        if recommendations:
            self.assertIsInstance(recommendations[0], StockRecommendation)


class TestForecastResult(unittest.TestCase):
    """Test ForecastResult dataclass."""
    
    def test_forecast_df(self):
        """Test conversion to DataFrame."""
        result = ForecastResult(
            dates=pd.date_range(start='2024-01-01', periods=7, freq='D'),
            point_forecast=np.array([10, 11, 12, 13, 14, 15, 16]),
            lower_bound=np.array([8, 9, 10, 11, 12, 13, 14]),
            upper_bound=np.array([12, 13, 14, 15, 16, 17, 18]),
            model_name='Test'
        )
        
        df = result.forecast_df
        self.assertEqual(len(df), 7)
        self.assertIn('date', df.columns)
        self.assertIn('forecast', df.columns)
        self.assertIn('lower_bound', df.columns)
        self.assertIn('upper_bound', df.columns)


if __name__ == '__main__':
    unittest.main()
