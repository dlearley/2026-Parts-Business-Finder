"""Model training pipeline for all ML models."""

from typing import Dict, List, Optional
from datetime import datetime
import pandas as pd
import joblib
from pathlib import Path

from src.utils.logging import get_logger
from src.forecasting.models import EnsembleForecaster
from src.pricing.elasticity import PriceElasticityModel
from src.vendor_analytics.predictions import ChurnPredictor

logger = get_logger(__name__)


class ModelTrainingPipeline:
    """Pipeline for training and managing all ML models."""
    
    def __init__(self):
        self.models_path = Path("models/trained")
        self.models_path.mkdir(parents=True, exist_ok=True)
        self.training_log: List[Dict] = []
    
    def train_forecasting_models(
        self,
        demand_data: pd.DataFrame,
        part_ids: Optional[List[str]] = None
    ) -> Dict[str, Dict]:
        """Train demand forecasting models."""
        logger.info("Starting forecasting model training")
        
        from src.forecasting.pipeline import ForecastingPipeline
        
        pipeline = ForecastingPipeline()
        results = pipeline.train_all_models(part_ids=part_ids)
        
        # Log training
        for result in results:
            self.training_log.append({
                'timestamp': datetime.utcnow().isoformat(),
                'model_type': 'forecasting',
                'target': result.get('part_id', 'unknown'),
                'status': result.get('status', 'unknown'),
                'metrics': result.get('metrics', {})
            })
        
        successful = len([r for r in results if r['status'] == 'success'])
        logger.info(f"Trained {successful}/{len(results)} forecasting models")
        
        return {r['part_id']: r for r in results if 'part_id' in r}
    
    def train_pricing_models(
        self,
        sales_data: pd.DataFrame
    ) -> Dict:
        """Train pricing elasticity models."""
        logger.info("Starting pricing model training")
        
        elasticity = PriceElasticityModel()
        elasticities = elasticity.estimate_all_elasticities(sales_data)
        
        # Save model
        model_path = self.models_path / "elasticity_model.pkl"
        joblib.dump(elasticity, model_path)
        
        # Log training
        self.training_log.append({
            'timestamp': datetime.utcnow().isoformat(),
            'model_type': 'pricing',
            'target': 'all_parts',
            'status': 'success',
            'metrics': {
                'elasticities_estimated': len(elasticities),
                'significant': len([e for e in elasticities.values() if e.is_significant])
            }
        })
        
        logger.info(f"Trained pricing models for {len(elasticities)} parts")
        
        return {
            'status': 'success',
            'elasticities_count': len(elasticities),
            'model_path': str(model_path)
        }
    
    def train_vendor_models(
        self,
        vendor_data: Optional[pd.DataFrame] = None
    ) -> Dict:
        """Train vendor prediction models."""
        logger.info("Starting vendor model training")
        
        results = {}
        
        # Train churn predictor
        churn = ChurnPredictor()
        churn.train(vendor_data)
        
        results['churn'] = {
            'status': 'success',
            'model_path': str(churn.model_path)
        }
        
        # Log training
        self.training_log.append({
            'timestamp': datetime.utcnow().isoformat(),
            'model_type': 'vendor_churn',
            'target': 'all_vendors',
            'status': 'success'
        })
        
        logger.info("Trained vendor prediction models")
        
        return results
    
    def train_anomaly_detector(
        self,
        reference_data: pd.DataFrame
    ) -> Dict:
        """Train anomaly detection models."""
        logger.info("Starting anomaly detector training")
        
        from src.anomaly_detection.detectors import EnsembleAnomalyDetector
        
        detector = EnsembleAnomalyDetector()
        detector.fit(reference_data)
        
        # Save model
        model_path = self.models_path / "anomaly_detector.pkl"
        joblib.dump(detector, model_path)
        
        # Log training
        self.training_log.append({
            'timestamp': datetime.utcnow().isoformat(),
            'model_type': 'anomaly_detection',
            'target': 'data_quality',
            'status': 'success'
        })
        
        logger.info("Trained anomaly detection models")
        
        return {
            'status': 'success',
            'model_path': str(model_path)
        }
    
    def run_full_training(
        self,
        data_ingestion_pipeline=None
    ) -> Dict:
        """Run training for all models."""
        logger.info("Starting full model training pipeline")
        
        if data_ingestion_pipeline is None:
            from src.pipelines.data_ingestion import DataIngestionPipeline
            data_ingestion_pipeline = DataIngestionPipeline()
        
        # Ingest data
        datasets = data_ingestion_pipeline.run_full_ingestion()
        
        results = {
            'timestamp': datetime.utcnow().isoformat(),
            'models': {}
        }
        
        # Train forecasting models
        if not datasets['demand'].empty:
            results['models']['forecasting'] = self.train_forecasting_models(
                datasets['demand']
            )
        
        # Train pricing models
        if not datasets['sales'].empty:
            results['models']['pricing'] = self.train_pricing_models(
                datasets['sales']
            )
        
        # Train vendor models
        results['models']['vendor'] = self.train_vendor_models(
            datasets['vendors']
        )
        
        # Train anomaly detector
        if not datasets['sales'].empty:
            results['models']['anomaly'] = self.train_anomaly_detector(
                datasets['sales']
            )
        
        logger.info("Full training pipeline complete")
        
        return results
    
    def get_training_history(self) -> pd.DataFrame:
        """Get training history as DataFrame."""
        return pd.DataFrame(self.training_log)
    
    def get_model_status(self) -> Dict:
        """Get status of all trained models."""
        status = {}
        
        for model_file in self.models_path.glob("*.pkl"):
            model_name = model_file.stem
            stat = model_file.stat()
            status[model_name] = {
                'path': str(model_file),
                'size_mb': stat.st_size / (1024 * 1024),
                'last_modified': datetime.fromtimestamp(stat.st_mtime).isoformat()
            }
        
        return status
