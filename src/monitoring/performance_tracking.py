"""Performance tracking for business metrics."""

from typing import Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime, timedelta
import pandas as pd
import numpy as np

from src.utils.logging import get_logger

logger = get_logger(__name__)


@dataclass
class BusinessMetric:
    """Business performance metric."""
    metric_name: str
    value: float
    timestamp: datetime
    dimension: Optional[str] = None
    target: Optional[float] = None
    
    @property
    def variance_from_target(self) -> Optional[float]:
        """Calculate variance from target."""
        if self.target is None:
            return None
        return (self.value - self.target) / self.target


class PerformanceTracker:
    """Track business performance metrics."""
    
    def __init__(self):
        self.metrics_history: List[BusinessMetric] = []
        self.kpis: Dict[str, Dict] = {}
    
    def record_metric(
        self,
        name: str,
        value: float,
        dimension: Optional[str] = None,
        target: Optional[float] = None
    ):
        """Record a business metric."""
        metric = BusinessMetric(
            metric_name=name,
            value=value,
            timestamp=datetime.utcnow(),
            dimension=dimension,
            target=target
        )
        
        self.metrics_history.append(metric)
        
        # Log if significantly below target
        if target and metric.variance_from_target and metric.variance_from_target < -0.1:
            logger.warning(
                f"Metric {name} below target: {value:.2f} vs {target:.2f} "
                f"({metric.variance_from_target:.1%})"
            )
    
    def get_metric_trend(
        self,
        metric_name: str,
        days: int = 30
    ) -> pd.DataFrame:
        """Get trend for a specific metric."""
        cutoff = datetime.utcnow() - timedelta(days=days)
        
        metrics = [
            m for m in self.metrics_history
            if m.metric_name == metric_name and m.timestamp >= cutoff
        ]
        
        if not metrics:
            return pd.DataFrame()
        
        df = pd.DataFrame([
            {
                'timestamp': m.timestamp,
                'value': m.value,
                'dimension': m.dimension
            }
            for m in metrics
        ])
        
        return df.sort_values('timestamp')
    
    def calculate_kpis(self) -> Dict[str, float]:
        """Calculate key performance indicators."""
        kpis = {}
        
        # Get recent metrics
        recent = [m for m in self.metrics_history 
                 if m.timestamp >= datetime.utcnow() - timedelta(days=30)]
        
        if recent:
            # Average by metric name
            df = pd.DataFrame([
                {'name': m.metric_name, 'value': m.value}
                for m in recent
            ])
            
            kpis = df.groupby('name')['value'].mean().to_dict()
        
        return kpis
    
    def get_performance_summary(self) -> Dict:
        """Get summary of all tracked metrics."""
        recent_metrics = [m for m in self.metrics_history 
                         if m.timestamp >= datetime.utcnow() - timedelta(hours=24)]
        
        return {
            'total_metrics_tracked': len(self.metrics_history),
            'metrics_last_24h': len(recent_metrics),
            'unique_metrics': len(set(m.metric_name for m in self.metrics_history)),
            'kpis': self.calculate_kpis()
        }
