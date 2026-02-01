"""Anomaly detection algorithms for data quality monitoring."""

from abc import ABC, abstractmethod
from typing import Dict, List, Optional, Tuple, Any
from dataclasses import dataclass
import numpy as np
import pandas as pd
from scipy import stats

from src.utils.logging import get_logger

logger = get_logger(__name__)


@dataclass
class AnomalyResult:
    """Result of anomaly detection."""
    record_id: str
    anomaly_score: float  # 0-100, higher = more anomalous
    is_anomaly: bool
    anomaly_type: str
    detected_by: str
    affected_fields: List[str]
    description: str
    severity: str  # 'critical', 'warning', 'info'
    confidence: float


class AnomalyDetector(ABC):
    """Base class for anomaly detectors."""
    
    def __init__(self, name: str, threshold: float = 0.95):
        self.name = name
        self.threshold = threshold
        self.is_fitted = False
    
    @abstractmethod
    def fit(self, data: pd.DataFrame) -> 'AnomalyDetector':
        """Fit the detector to training data."""
        pass
    
    @abstractmethod
    def detect(self, data: pd.DataFrame) -> List[AnomalyResult]:
        """Detect anomalies in data."""
        pass
    
    def calculate_anomaly_score(self, raw_score: float) -> float:
        """Convert raw score to 0-100 scale."""
        return min(100, max(0, raw_score * 100))


class StatisticalDetector(AnomalyDetector):
    """Statistical anomaly detection using z-score and IQR."""
    
    def __init__(self, z_threshold: float = 3.0, iqr_multiplier: float = 1.5):
        super().__init__("Statistical", threshold=z_threshold)
        self.z_threshold = z_threshold
        self.iqr_multiplier = iqr_multiplier
        self.statistics = {}
    
    def fit(self, data: pd.DataFrame) -> 'StatisticalDetector':
        """Calculate statistics for numeric columns."""
        numeric_cols = data.select_dtypes(include=[np.number]).columns
        
        for col in numeric_cols:
            self.statistics[col] = {
                'mean': data[col].mean(),
                'std': data[col].std(),
                'q1': data[col].quantile(0.25),
                'q3': data[col].quantile(0.75),
                'median': data[col].median()
            }
        
        self.is_fitted = True
        return self
    
    def detect(self, data: pd.DataFrame) -> List[AnomalyResult]:
        """Detect anomalies using z-score and IQR methods."""
        if not self.is_fitted:
            raise RuntimeError("Detector must be fitted before detection")
        
        anomalies = []
        
        for idx, row in data.iterrows():
            record_anomalies = []
            
            for col, stats_dict in self.statistics.items():
                if col not in row or pd.isna(row[col]):
                    continue
                
                value = row[col]
                
                # Z-score method
                z_score = abs((value - stats_dict['mean']) / (stats_dict['std'] + 1e-10))
                
                # IQR method
                iqr = stats_dict['q3'] - stats_dict['q1']
                lower_bound = stats_dict['q1'] - self.iqr_multiplier * iqr
                upper_bound = stats_dict['q3'] + self.iqr_multiplier * iqr
                
                is_outlier = z_score > self.z_threshold or value < lower_bound or value > upper_bound
                
                if is_outlier:
                    anomaly_score = self.calculate_anomaly_score(z_score / self.z_threshold)
                    record_anomalies.append({
                        'field': col,
                        'value': value,
                        'z_score': z_score,
                        'anomaly_score': anomaly_score
                    })
            
            if record_anomalies:
                # Get record ID
                record_id = str(idx)
                if 'id' in row:
                    record_id = str(row['id'])
                elif 'part_id' in row:
                    record_id = str(row['part_id'])
                
                max_score = max(a['anomaly_score'] for a in record_anomalies)
                
                anomalies.append(AnomalyResult(
                    record_id=record_id,
                    anomaly_score=max_score,
                    is_anomaly=True,
                    anomaly_type='statistical_outlier',
                    detected_by=self.name,
                    affected_fields=[a['field'] for a in record_anomalies],
                    description=f"Statistical outliers detected in {len(record_anomalies)} fields",
                    severity='critical' if max_score > 90 else 'warning',
                    confidence=min(1.0, max_score / 100)
                ))
        
        return anomalies


class IsolationForestDetector(AnomalyDetector):
    """Isolation Forest anomaly detection."""
    
    def __init__(
        self,
        contamination: float = 0.1,
        n_estimators: int = 100,
        random_state: int = 42
    ):
        super().__init__("IsolationForest", threshold=contamination)
        self.contamination = contamination
        self.n_estimators = n_estimators
        self.random_state = random_state
        self.model = None
        self.feature_columns = None
    
    def fit(self, data: pd.DataFrame) -> 'IsolationForestDetector':
        """Fit Isolation Forest model."""
        from sklearn.ensemble import IsolationForest
        
        # Select numeric columns
        numeric_data = data.select_dtypes(include=[np.number])
        
        if numeric_data.empty:
            raise ValueError("No numeric columns found for Isolation Forest")
        
        self.feature_columns = numeric_data.columns.tolist()
        
        # Handle missing values
        numeric_data = numeric_data.fillna(numeric_data.median())
        
        self.model = IsolationForest(
            contamination=self.contamination,
            n_estimators=self.n_estimators,
            random_state=self.random_state
        )
        
        self.model.fit(numeric_data)
        self.is_fitted = True
        
        return self
    
    def detect(self, data: pd.DataFrame) -> List[AnomalyResult]:
        """Detect anomalies using Isolation Forest."""
        if not self.is_fitted:
            raise RuntimeError("Model must be fitted before detection")
        
        # Prepare features
        X = data[self.feature_columns].fillna(0)
        
        # Predict (-1 for anomaly, 1 for normal)
        predictions = self.model.predict(X)
        # Get anomaly scores (negative = more anomalous)
        scores = self.model.score_samples(X)
        
        anomalies = []
        
        for idx, (pred, score) in enumerate(zip(predictions, scores)):
            if pred == -1:  # Anomaly
                record_id = str(data.index[idx])
                if 'id' in data.columns:
                    record_id = str(data.iloc[idx]['id'])
                
                # Convert score to 0-100 (scores are negative, lower = more anomalous)
                anomaly_score = self.calculate_anomaly_score(abs(score) * 2)
                
                anomalies.append(AnomalyResult(
                    record_id=record_id,
                    anomaly_score=anomaly_score,
                    is_anomaly=True,
                    anomaly_type='multivariate_outlier',
                    detected_by=self.name,
                    affected_fields=self.feature_columns,
                    description="Multivariate anomaly detected by Isolation Forest",
                    severity='critical' if anomaly_score > 85 else 'warning',
                    confidence=min(1.0, anomaly_score / 100)
                ))
        
        return anomalies


class AutoencoderDetector(AnomalyDetector):
    """Autoencoder-based anomaly detection."""
    
    def __init__(
        self,
        encoding_dim: int = 8,
        epochs: int = 50,
        batch_size: int = 32,
        threshold_percentile: float = 95
    ):
        super().__init__("Autoencoder", threshold=threshold_percentile)
        self.encoding_dim = encoding_dim
        self.epochs = epochs
        self.batch_size = batch_size
        self.threshold_percentile = threshold_percentile
        self.model = None
        self.scaler = None
        self.reconstruction_threshold = None
        self.feature_columns = None
    
    def fit(self, data: pd.DataFrame) -> 'AutoencoderDetector':
        """Train autoencoder on normal data."""
        from tensorflow.keras.models import Model
        from tensorflow.keras.layers import Input, Dense
        from sklearn.preprocessing import StandardScaler
        
        # Prepare data
        numeric_data = data.select_dtypes(include=[np.number])
        self.feature_columns = numeric_data.columns.tolist()
        
        X = numeric_data.fillna(numeric_data.median()).values
        
        # Scale data
        self.scaler = StandardScaler()
        X_scaled = self.scaler.fit_transform(X)
        
        input_dim = X_scaled.shape[1]
        
        # Build autoencoder
        input_layer = Input(shape=(input_dim,))
        encoded = Dense(self.encoding_dim, activation='relu')(input_layer)
        decoded = Dense(input_dim, activation='linear')(encoded)
        
        self.model = Model(input_layer, decoded)
        self.model.compile(optimizer='adam', loss='mse')
        
        # Train
        self.model.fit(
            X_scaled, X_scaled,
            epochs=self.epochs,
            batch_size=self.batch_size,
            validation_split=0.2,
            verbose=0
        )
        
        # Calculate reconstruction error threshold
        reconstructions = self.model.predict(X_scaled, verbose=0)
        mse = np.mean(np.power(X_scaled - reconstructions, 2), axis=1)
        self.reconstruction_threshold = np.percentile(mse, self.threshold_percentile)
        
        self.is_fitted = True
        return self
    
    def detect(self, data: pd.DataFrame) -> List[AnomalyResult]:
        """Detect anomalies using reconstruction error."""
        if not self.is_fitted:
            raise RuntimeError("Model must be fitted before detection")
        
        # Prepare data
        X = data[self.feature_columns].fillna(0).values
        X_scaled = self.scaler.transform(X)
        
        # Get reconstructions
        reconstructions = self.model.predict(X_scaled, verbose=0)
        
        # Calculate reconstruction error
        mse = np.mean(np.power(X_scaled - reconstructions, 2), axis=1)
        
        anomalies = []
        
        for idx, error in enumerate(mse):
            if error > self.reconstruction_threshold:
                record_id = str(data.index[idx])
                if 'id' in data.columns:
                    record_id = str(data.iloc[idx]['id'])
                
                # Calculate anomaly score
                anomaly_score = min(100, (error / self.reconstruction_threshold) * 50)
                
                anomalies.append(AnomalyResult(
                    record_id=record_id,
                    anomaly_score=anomaly_score,
                    is_anomaly=True,
                    anomaly_type='reconstruction_anomaly',
                    detected_by=self.name,
                    affected_fields=self.feature_columns,
                    description=f"High reconstruction error: {error:.4f}",
                    severity='critical' if anomaly_score > 90 else 'warning',
                    confidence=min(1.0, error / self.reconstruction_threshold)
                ))
        
        return anomalies


class TimeSeriesAnomalyDetector(AnomalyDetector):
    """Time series anomaly detection."""
    
    def __init__(
        self,
        window_size: int = 7,
        threshold_std: float = 3.0
    ):
        super().__init__("TimeSeries", threshold=threshold_std)
        self.window_size = window_size
        self.threshold_std = threshold_std
        self.baseline_stats = {}
    
    def fit(self, data: pd.DataFrame) -> 'TimeSeriesAnomalyDetector':
        """Calculate baseline statistics for time series."""
        if 'date' not in data.columns and 'timestamp' not in data.columns:
            raise ValueError("Time series data must have 'date' or 'timestamp' column")
        
        time_col = 'date' if 'date' in data.columns else 'timestamp'
        data[time_col] = pd.to_datetime(data[time_col])
        
        # Calculate rolling statistics
        numeric_cols = data.select_dtypes(include=[np.number]).columns
        
        for col in numeric_cols:
            self.baseline_stats[col] = {
                'rolling_mean': data[col].rolling(window=self.window_size).mean().mean(),
                'rolling_std': data[col].rolling(window=self.window_size).std().mean()
            }
        
        self.is_fitted = True
        return self
    
    def detect(self, data: pd.DataFrame) -> List[AnomalyResult]:
        """Detect anomalies in time series data."""
        if not self.is_fitted:
            raise RuntimeError("Detector must be fitted before detection")
        
        time_col = 'date' if 'date' in data.columns else 'timestamp'
        data[time_col] = pd.to_datetime(data[time_col])
        data = data.sort_values(time_col)
        
        anomalies = []
        
        for col, stats in self.baseline_stats.items():
            if col not in data.columns:
                continue
            
            # Calculate rolling statistics
            rolling_mean = data[col].rolling(window=self.window_size).mean()
            rolling_std = data[col].rolling(window=self.window_size).std()
            
            # Detect anomalies
            z_scores = abs((data[col] - rolling_mean) / (rolling_std + 1e-10))
            
            for idx, z_score in z_scores.items():
                if z_score > self.threshold_std:
                    record_id = str(data.loc[idx].get('id', idx))
                    
                    anomaly_score = self.calculate_anomaly_score(z_score / self.threshold_std)
                    
                    anomalies.append(AnomalyResult(
                        record_id=record_id,
                        anomaly_score=anomaly_score,
                        is_anomaly=True,
                        anomaly_type='time_series_anomaly',
                        detected_by=self.name,
                        affected_fields=[col],
                        description=f"Unusual {col} value at {data.loc[idx, time_col]}",
                        severity='critical' if anomaly_score > 90 else 'warning',
                        confidence=min(1.0, anomaly_score / 100)
                    ))
        
        return anomalies


class EnsembleAnomalyDetector(AnomalyDetector):
    """Ensemble of multiple anomaly detectors."""
    
    def __init__(
        self,
        detectors: Optional[List[AnomalyDetector]] = None,
        voting_threshold: float = 0.5
    ):
        super().__init__("Ensemble", threshold=voting_threshold)
        self.detectors = detectors or []
        self.voting_threshold = voting_threshold
    
    def add_detector(self, detector: AnomalyDetector) -> 'EnsembleAnomalyDetector':
        """Add a detector to the ensemble."""
        self.detectors.append(detector)
        return self
    
    def fit(self, data: pd.DataFrame) -> 'EnsembleAnomalyDetector':
        """Fit all detectors in the ensemble."""
        for detector in self.detectors:
            try:
                detector.fit(data)
            except Exception as e:
                logger.warning(f"Failed to fit {detector.name}: {e}")
        
        self.is_fitted = True
        return self
    
    def detect(self, data: pd.DataFrame) -> List[AnomalyResult]:
        """Detect anomalies using ensemble voting."""
        if not self.is_fitted:
            raise RuntimeError("Ensemble must be fitted before detection")
        
        # Collect results from all detectors
        all_results: Dict[str, List[AnomalyResult]] = {}
        
        for detector in self.detectors:
            try:
                results = detector.detect(data)
                for result in results:
                    if result.record_id not in all_results:
                        all_results[result.record_id] = []
                    all_results[result.record_id].append(result)
            except Exception as e:
                logger.warning(f"Detection failed for {detector.name}: {e}")
        
        # Apply voting
        ensemble_results = []
        
        for record_id, results in all_results.items():
            vote_count = len(results)
            vote_fraction = vote_count / len(self.detectors)
            
            if vote_fraction >= self.voting_threshold:
                # Calculate aggregated score
                avg_score = np.mean([r.anomaly_score for r in results])
                max_severity = max(
                    results,
                    key=lambda x: {'critical': 3, 'warning': 2, 'info': 1}.get(x.severity, 0)
                ).severity
                
                # Combine affected fields
                all_fields = []
                for r in results:
                    all_fields.extend(r.affected_fields)
                affected_fields = list(set(all_fields))
                
                # Combine descriptions
                detectors_involved = ', '.join(set(r.detected_by for r in results))
                
                ensemble_results.append(AnomalyResult(
                    record_id=record_id,
                    anomaly_score=avg_score,
                    is_anomaly=True,
                    anomaly_type='ensemble_detected',
                    detected_by=f"Ensemble ({detectors_involved})",
                    affected_fields=affected_fields,
                    description=f"Anomaly confirmed by {vote_count}/{len(self.detectors)} detectors",
                    severity=max_severity,
                    confidence=vote_fraction
                ))
        
        return ensemble_results
