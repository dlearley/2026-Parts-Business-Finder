"""Metrics tracking and monitoring utilities."""

import time
from typing import Dict, Optional, Any
from dataclasses import dataclass, field
from datetime import datetime
import json

from src.utils.logging import get_logger

logger = get_logger(__name__)


@dataclass
class ModelMetrics:
    """Container for model performance metrics."""
    model_name: str
    version: str
    timestamp: datetime = field(default_factory=datetime.utcnow)
    training_metrics: Dict[str, float] = field(default_factory=dict)
    validation_metrics: Dict[str, float] = field(default_factory=dict)
    inference_latency_ms: Optional[float] = None
    throughput_qps: Optional[float] = None
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            'model_name': self.model_name,
            'version': self.version,
            'timestamp': self.timestamp.isoformat(),
            'training_metrics': self.training_metrics,
            'validation_metrics': self.validation_metrics,
            'inference_latency_ms': self.inference_latency_ms,
            'throughput_qps': self.throughput_qps
        }


class MetricsTracker:
    """Track and report model metrics."""
    
    def __init__(self):
        self.metrics_history: list = []
    
    def log_model_performance(
        self,
        model_name: str,
        version: str,
        metrics: Dict[str, float],
        metric_type: str = 'validation'
    ):
        """Log model performance metrics."""
        entry = {
            'model_name': model_name,
            'version': version,
            'timestamp': datetime.utcnow().isoformat(),
            'metric_type': metric_type,
            'metrics': metrics
        }
        self.metrics_history.append(entry)
        logger.info(f"Model {model_name} metrics: {metrics}")
    
    def log_inference(
        self,
        model_name: str,
        latency_ms: float,
        batch_size: int = 1
    ):
        """Log inference performance."""
        logger.debug(
            f"Inference: {model_name}, latency={latency_ms:.2f}ms, batch={batch_size}"
        )
    
    def log_data_quality(
        self,
        check_name: str,
        pass_rate: float,
        details: Optional[Dict] = None
    ):
        """Log data quality check results."""
        logger.info(
            f"Data Quality [{check_name}]: {pass_rate:.2%} pass rate"
        )
        if details:
            logger.debug(f"Details: {details}")
    
    def get_metrics_summary(self) -> Dict:
        """Get summary of all tracked metrics."""
        return {
            'total_records': len(self.metrics_history),
            'latest_metrics': self.metrics_history[-1] if self.metrics_history else None
        }
    
    def export_metrics(self, filepath: str):
        """Export metrics to JSON file."""
        with open(filepath, 'w') as f:
            json.dump(self.metrics_history, f, indent=2)


class Timer:
    """Context manager for timing operations."""
    
    def __init__(self, name: str = "operation"):
        self.name = name
        self.start_time: Optional[float] = None
        self.elapsed_ms: Optional[float] = None
    
    def __enter__(self):
        self.start_time = time.time()
        return self
    
    def __exit__(self, *args):
        self.elapsed_ms = (time.time() - self.start_time) * 1000
        logger.debug(f"{self.name} took {self.elapsed_ms:.2f}ms")
