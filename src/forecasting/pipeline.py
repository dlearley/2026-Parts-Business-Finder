"""Forecasting pipeline for end-to-end demand forecasting."""

from typing import Dict, List, Optional, Any
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import joblib
import json
from pathlib import Path

from src.utils.config import Config
from src.utils.logging import get_logger
from src.utils.database import get_db
from src.forecasting.models import (
    BaseForecaster, ARIMAForecaster, ProphetForecaster,
    LSTMForecaster, XGBoostForecaster, EnsembleForecaster,
    ForecastResult
)
from src.forecasting.inventory_optimizer import (
    InventoryOptimizer, StockRecommendation, VendorAlert
)

logger = get_logger(__name__)


class ForecastingPipeline:
    """End-to-end forecasting pipeline."""
    
    def __init__(self):
        self.config = Config()
        self.db = get_db()
        self.models: Dict[str, BaseForecaster] = {}
        self.optimizer = InventoryOptimizer()
        self.trained_models_path = Path("models/trained")
        self.trained_models_path.mkdir(parents=True, exist_ok=True)
    
    def fetch_training_data(
        self,
        part_ids: Optional[List[str]] = None,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None
    ) -> pd.DataFrame:
        """Fetch historical demand data from database."""
        query = """
        SELECT 
            d.part_id,
            d.date,
            d.demand,
            d.search_volume,
            p.category,
            p.subcategory
        FROM demand_history d
        JOIN parts p ON d.part_id = p.id
        WHERE 1=1
        """
        
        params = {}
        
        if part_ids:
            query += " AND d.part_id = ANY(:part_ids)"
            params['part_ids'] = part_ids
        
        if start_date:
            query += " AND d.date >= :start_date"
            params['start_date'] = start_date
        
        if end_date:
            query += " AND d.date <= :end_date"
            params['end_date'] = end_date
        
        query += " ORDER BY d.part_id, d.date"
        
        try:
            df = self.db.execute_query(query, params)
            logger.info(f"Fetched {len(df)} records for training")
            return df
        except Exception as e:
            logger.error(f"Failed to fetch training data: {e}")
            # Return empty DataFrame with expected columns
            return pd.DataFrame(columns=['part_id', 'date', 'demand', 'search_volume', 'category', 'subcategory'])
    
    def fetch_inventory_data(self) -> pd.DataFrame:
        """Fetch current inventory levels."""
        query = """
        SELECT 
            part_id,
            vendor_id,
            current_stock,
            reserved_stock,
            last_updated
        FROM inventory
        WHERE current_stock > 0
        """
        
        try:
            return self.db.execute_query(query)
        except Exception as e:
            logger.error(f"Failed to fetch inventory data: {e}")
            return pd.DataFrame(columns=['part_id', 'vendor_id', 'current_stock', 'reserved_stock', 'last_updated'])
    
    def create_ensemble_model(self) -> EnsembleForecaster:
        """Create ensemble forecaster with configured models."""
        config = self.config.get('models.forecasting')
        horizon = config.get('forecast_horizon', 28)
        
        ensemble = EnsembleForecaster(forecast_horizon=horizon)
        
        # Add models based on configuration
        model_names = config.get('models', ['arima', 'prophet'])
        
        if 'arima' in model_names:
            ensemble.add_model(ARIMAForecaster(forecast_horizon=horizon))
        
        if 'prophet' in model_names:
            ensemble.add_model(ProphetForecaster(forecast_horizon=horizon))
        
        if 'lstm' in model_names:
            ensemble.add_model(LSTMForecaster(forecast_horizon=horizon))
        
        if 'xgboost' in model_names:
            ensemble.add_model(XGBoostForecaster(forecast_horizon=horizon))
        
        return ensemble
    
    def train_part_model(
        self,
        part_id: str,
        data: pd.DataFrame,
        validation_split: float = 0.2
    ) -> Dict[str, Any]:
        """Train forecasting model for a specific part."""
        logger.info(f"Training model for part {part_id}")
        
        # Filter data for this part
        part_data = data[data['part_id'] == part_id].copy()
        
        if len(part_data) < 30:  # Minimum data requirement
            logger.warning(f"Insufficient data for part {part_id}: {len(part_data)} records")
            return {'status': 'failed', 'reason': 'insufficient_data'}
        
        # Sort by date
        part_data = part_data.sort_values('date')
        
        # Split into train and validation
        split_idx = int(len(part_data) * (1 - validation_split))
        train_data = part_data.iloc[:split_idx]
        val_data = part_data.iloc[split_idx:]
        
        # Create and train ensemble model
        ensemble = self.create_ensemble_model()
        
        try:
            ensemble.fit(train_data, target_col='demand')
            
            # Evaluate on validation set
            metrics = ensemble.evaluate(val_data, target_col='demand')
            
            # Store model
            self.models[part_id] = ensemble
            
            # Save model
            model_path = self.trained_models_path / f"{part_id}_model.pkl"
            joblib.dump(ensemble, model_path)
            
            logger.info(f"Model trained for {part_id}: MAPE={metrics['mape']:.2f}%")
            
            return {
                'status': 'success',
                'part_id': part_id,
                'metrics': metrics,
                'model_path': str(model_path)
            }
            
        except Exception as e:
            logger.error(f"Training failed for {part_id}: {e}")
            return {'status': 'failed', 'reason': str(e)}
    
    def train_all_models(
        self,
        part_ids: Optional[List[str]] = None,
        min_records: int = 30
    ) -> List[Dict[str, Any]]:
        """Train models for all parts or specified parts."""
        # Fetch data
        data = self.fetch_training_data(part_ids=part_ids)
        
        if data.empty:
            logger.error("No training data available")
            return []
        
        # Get unique part IDs
        if part_ids is None:
            part_ids = data['part_id'].unique().tolist()
        
        # Train models for each part
        results = []
        for part_id in part_ids:
            result = self.train_part_model(part_id, data)
            results.append(result)
        
        # Log summary
        successful = sum(1 for r in results if r['status'] == 'success')
        logger.info(f"Training complete: {successful}/{len(results)} models trained successfully")
        
        return results
    
    def generate_forecasts(
        self,
        part_ids: Optional[List[str]] = None,
        steps: int = 28
    ) -> Dict[str, ForecastResult]:
        """Generate forecasts for parts."""
        forecasts = {}
        
        # Use loaded models or load from disk
        if not self.models:
            self._load_saved_models(part_ids)
        
        for part_id, model in self.models.items():
            if part_ids and part_id not in part_ids:
                continue
            
            try:
                forecast = model.predict(steps=steps)
                forecasts[part_id] = forecast
                logger.debug(f"Forecast generated for {part_id}")
            except Exception as e:
                logger.error(f"Forecast failed for {part_id}: {e}")
        
        return forecasts
    
    def _load_saved_models(self, part_ids: Optional[List[str]] = None):
        """Load saved models from disk."""
        pattern = "*_model.pkl"
        model_files = list(self.trained_models_path.glob(pattern))
        
        for model_file in model_files:
            part_id = model_file.stem.replace("_model", "")
            
            if part_ids and part_id not in part_ids:
                continue
            
            try:
                model = joblib.load(model_file)
                self.models[part_id] = model
                logger.debug(f"Loaded model for {part_id}")
            except Exception as e:
                logger.error(f"Failed to load model {model_file}: {e}")
    
    def run_full_pipeline(
        self,
        part_ids: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Run complete forecasting and optimization pipeline."""
        logger.info("Starting full forecasting pipeline")
        
        # Step 1: Train models (if needed)
        training_results = self.train_all_models(part_ids=part_ids)
        
        # Step 2: Generate forecasts
        forecasts = self.generate_forecasts(part_ids=part_ids)
        
        # Step 3: Fetch inventory data
        inventory_data = self.fetch_inventory_data()
        
        # Step 4: Generate stock recommendations
        recommendations = self.optimizer.generate_stock_recommendations(
            forecasts, inventory_data
        )
        
        # Step 5: Identify emerging trends
        historical_data = self.fetch_training_data(part_ids=part_ids)
        emerging_trends = self.optimizer.identify_emerging_trends(
            forecasts, historical_data
        )
        
        # Step 6: Generate vendor alerts
        vendor_alerts = self.optimizer.generate_vendor_alerts(
            recommendations, emerging_trends
        )
        
        # Step 7: Calculate revenue impact
        revenue_impact = self.optimizer.calculate_revenue_impact(recommendations)
        
        # Compile results
        results = {
            'timestamp': datetime.utcnow().isoformat(),
            'training_summary': {
                'total_attempted': len(training_results),
                'successful': sum(1 for r in training_results if r['status'] == 'success')
            },
            'forecasts_generated': len(forecasts),
            'stock_recommendations': [
                {
                    'part_id': r.part_id,
                    'vendor_id': r.vendor_id,
                    'current_stock': r.current_stock,
                    'recommended_increase': r.recommended_increase,
                    'stockout_risk': r.stockout_risk,
                    'priority': r.priority,
                    'reasoning': r.reasoning
                }
                for r in recommendations[:50]  # Top 50
            ],
            'emerging_trends': emerging_trends[:20],
            'vendor_alerts': [
                {
                    'vendor_id': a.vendor_id,
                    'type': a.alert_type,
                    'severity': a.severity,
                    'message': a.message,
                    'potential_impact': a.potential_revenue_impact
                }
                for a in vendor_alerts[:30]
            ],
            'revenue_impact': revenue_impact
        }
        
        # Save results
        results_path = self.trained_models_path / f"pipeline_results_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.json"
        with open(results_path, 'w') as f:
            json.dump(results, f, indent=2, default=str)
        
        logger.info("Pipeline complete")
        return results
    
    def backtest_models(
        self,
        part_ids: Optional[List[str]] = None,
        test_periods: int = 3,
        period_days: int = 28
    ) -> pd.DataFrame:
        """Backtest forecasting models on historical data."""
        end_date = datetime.utcnow()
        all_results = []
        
        for period in range(test_periods):
            test_end = end_date - timedelta(days=period * period_days)
            test_start = test_end - timedelta(days=period_days)
            train_end = test_start - timedelta(days=1)
            
            # Fetch training and test data
            train_data = self.fetch_training_data(
                part_ids=part_ids,
                end_date=train_end
            )
            test_data = self.fetch_training_data(
                part_ids=part_ids,
                start_date=test_start,
                end_date=test_end
            )
            
            # Train and evaluate
            for part_id in (part_ids or train_data['part_id'].unique()):
                result = self._evaluate_backtest_period(
                    part_id, train_data, test_data
                )
                if result:
                    result['test_period'] = period + 1
                    result['test_start'] = test_start.isoformat()
                    all_results.append(result)
        
        return pd.DataFrame(all_results)
    
    def _evaluate_backtest_period(
        self,
        part_id: str,
        train_data: pd.DataFrame,
        test_data: pd.DataFrame
    ) -> Optional[Dict]:
        """Evaluate a single backtest period."""
        part_train = train_data[train_data['part_id'] == part_id]
        part_test = test_data[test_data['part_id'] == part_id]
        
        if len(part_train) < 30 or len(part_test) < 7:
            return None
        
        try:
            ensemble = self.create_ensemble_model()
            ensemble.fit(part_train, target_col='demand')
            metrics = ensemble.evaluate(part_test, target_col='demand')
            
            return {
                'part_id': part_id,
                'mape': metrics['mape'],
                'rmse': metrics['rmse'],
                'mae': metrics['mae'],
                'bias': metrics['bias'],
                'train_samples': len(part_train),
                'test_samples': len(part_test)
            }
        except Exception as e:
            logger.error(f"Backtest failed for {part_id}: {e}")
            return None
