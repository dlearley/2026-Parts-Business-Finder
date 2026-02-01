"""Model performance monitoring and drift detection."""

from typing import Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime, timedelta
import numpy as np
import pandas as pd
from scipy import stats

from src.utils.logging import get_logger

logger = get_logger(__name__)


@dataclass
class ModelPerformanceMetrics:
    """Model performance metrics snapshot."""
    model_name: str
    version: str
    timestamp: datetime
    accuracy: Optional[float] = None
    mape: Optional[float] = None
    rmse: Optional[float] = None
    latency_ms: Optional[float] = None
    prediction_count: int = 0
    data_drift_score: Optional[float] = None
    concept_drift_detected: bool = False


class ModelMonitor:
    """Monitors model performance and detects drift."""
    
    def __init__(self):
        self.metrics_history: List[ModelPerformanceMetrics] = []
        self.baseline_distributions: Dict[str, Dict] = {}
        self.drift_threshold: float = 0.05
    
    def record_prediction(
        self,
        model_name: str,
        version: str,
        latency_ms: float,
        features: Optional[Dict] = None
    ):
        """Record a prediction event."""
        metric = ModelPerformanceMetrics(
            model_name=model_name,
            version=version,
            timestamp=datetime.utcnow(),
            latency_ms=latency_ms,
            prediction_count=1
        )
        
        self.metrics_history.append(metric)
        
        # Update feature distribution if provided
        if features:
            self._update_feature_distribution(model_name, features)
    
    def record_accuracy(
        self,
        model_name: str,
        version: str,
        actual: float,
        predicted: float
    ):
        """Record prediction accuracy."""
        error = abs(actual - predicted)
        
        # Find or create metrics entry
        metric = self._get_latest_metrics(model_name, version)
        
        if metric:
            # Update running metrics
            if metric.prediction_count == 0:
                metric.mape = error / actual if actual != 0 else 0
                metric.rmse = error ** 2
            else:
                # Update MAPE
                current_mape = metric.mape or 0
                metric.mape = (current_mape * metric.prediction_count + 
                              (error / actual if actual != 0 else 0)) / (metric.prediction_count + 1)
                
                # Update RMSE
                current_mse = (metric.rmse or 0) ** 2
                metric.rmse = np.sqrt((current_mse * metric.prediction_count + error ** 2) / 
                                      (metric.prediction_count + 1))
            
            metric.prediction_count += 1
    
    def _get_latest_metrics(
        self,
        model_name: str,
        version: str
    ) -> Optional[ModelPerformanceMetrics]:
        """Get latest metrics for a model."""
        for metric in reversed(self.metrics_history):
            if metric.model_name == model_name and metric.version == version:
                return metric
        
        # Create new entry
        metric = ModelPerformanceMetrics(
            model_name=model_name,
            version=version,
            timestamp=datetime.utcnow()
        )
        self.metrics_history.append(metric)
        return metric
    
    def _update_feature_distribution(self, model_name: str, features: Dict):
        """Update feature distribution for drift detection."""
        if model_name not in self.baseline_distributions:
            self.baseline_distributions[model_name] = {}
        
        for feature_name, value in features.items():
            if feature_name not in self.baseline_distributions[model_name]:
                self.baseline_distributions[model_name][feature_name] = {
                    'values': [],
                    'mean': 0,
                    'std': 0,
                    'count': 0
                }
            
            dist = self.baseline_distributions[model_name][feature_name]
            
            if isinstance(value, (int, float)):
                dist['values'].append(value)
                
                # Update running statistics
                dist['count'] += 1
                delta = value - dist['mean']
                dist['mean'] += delta / dist['count']
                if dist['count'] > 1:
                    dist['std'] = np.std(dist['values'][-1000:])  # Use last 1000 values
    
    def detect_drift(
        self,
        model_name: str,
        recent_data: pd.DataFrame,
        reference_data: Optional[pd.DataFrame] = None
    ) -> Dict:
        """Detect data drift for a model."""
        drift_results = {
            'model_name': model_name,
            'drift_detected': False,
            'features_drifted': [],
            'drift_scores': {}
        }
        
        numeric_cols = recent_data.select_dtypes(include=[np.number]).columns
        
        for col in numeric_cols:
            if reference_data is not None and col in reference_data.columns:
                # Kolmogorov-Smirnov test
                ks_stat, p_value = stats.ks_2samp(
                    reference_data[col].dropna(),
                    recent_data[col].dropna()
                )
                
                drift_results['drift_scores'][col] = {
                    'ks_statistic': ks_stat,
                    'p_value': p_value,
                    'drifted': p_value < self.drift_threshold
                }
                
                if p_value < self.drift_threshold:
                    drift_results['features_drifted'].append(col)
                    drift_results['drift_detected'] = True
        
        return drift_results
    
    def get_model_health(
        self,
        model_name: str,
        version: Optional[str] = None
    ) -> Dict:
        """Get overall model health status."""
        # Get recent metrics
        recent_metrics = [
            m for m in self.metrics_history
            if m.model_name == model_name
            and (version is None or m.version == version)
            and m.timestamp >= datetime.utcnow() - timedelta(hours=24)
        ]
        
        if not recent_metrics:
            return {
                'model_name': model_name,
                'status': 'unknown',
                'message': 'No recent metrics available'
            }
        
        # Calculate aggregate metrics
        avg_latency = np.mean([m.latency_ms for m in recent_metrics if m.latency_ms])
        total_predictions = sum(m.prediction_count for m in recent_metrics)
        
        # Check for issues
        issues = []
        
        if avg_latency and avg_latency > 1000:  # > 1 second
            issues.append(f"High latency: {avg_latency:.0f}ms")
        
        # Get latest accuracy metrics
        latest = recent_metrics[-1]
        
        if latest.mape and latest.mape > 0.20:  # > 20% error
            issues.append(f"High error rate: MAPE {latest.mape:.1%}")
        
        if latest.data_drift_score and latest.data_drift_score > 0.1:
            issues.append(f"Data drift detected: {latest.data_drift_score:.3f}")
        
        status = 'healthy' if not issues else 'degraded' if len(issues) < 3 else 'critical'
        
        return {
            'model_name': model_name,
            'version': version or latest.version,
            'status': status,
            'issues': issues,
            'metrics': {
                'avg_latency_ms': avg_latency,
                'total_predictions_24h': total_predictions,
                'mape': latest.mape,
                'rmse': latest.rmse
            },
            'last_updated': latest.timestamp.isoformat()
        }
    
    def get_performance_report(self, days: int = 7) -> Dict:
        """Generate performance report for all models."""
        cutoff = datetime.utcnow() - timedelta(days=days)
        
        recent_metrics = [m for m in self.metrics_history if m.timestamp >= cutoff]
        
        # Group by model
        by_model: Dict[str, List[ModelPerformanceMetrics]] = {}
        for m in recent_metrics:
            key = f"{m.model_name}:{m.version}"
            if key not in by_model:
                by_model[key] = []
            by_model[key].append(m)
        
        report = {
            'period_days': days,
            'models': []
        }
        
        for model_key, metrics in by_model.items():
            model_name, version = model_key.split(':')
            
            latencies = [m.latency_ms for m in metrics if m.latency_ms]
            mapes = [m.mape for m in metrics if m.mape]
            
            report['models'].append({
                'model_name': model_name,
                'version': version,
                'prediction_count': sum(m.prediction_count for m in metrics),
                'avg_latency_ms': np.mean(latencies) if latencies else None,
                'p95_latency_ms': np.percentile(latencies, 95) if latencies else None,
                'avg_mape': np.mean(mapes) if mapes else None,
                'health_status': self.get_model_health(model_name, version)['status']
            })
        
        return report
