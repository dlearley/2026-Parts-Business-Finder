"""Data quality monitoring and validation."""

from typing import Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime, timedelta
import pandas as pd
import numpy as np

from src.utils.logging import get_logger
from src.utils.database import get_db
from src.anomaly_detection.detectors import (
    AnomalyDetector, StatisticalDetector, IsolationForestDetector,
    EnsembleAnomalyDetector, AnomalyResult
)

logger = get_logger(__name__)


@dataclass
class QualityCheckResult:
    """Result of a data quality check."""
    check_name: str
    check_type: str
    passed: bool
    pass_rate: float
    total_records: int
    failed_records: int
    details: Dict
    timestamp: datetime


class DataQualityMonitor:
    """Monitors data quality across the platform."""
    
    def __init__(self):
        self.db = get_db()
        self.anomaly_detector: Optional[EnsembleAnomalyDetector] = None
        self.check_history: List[QualityCheckResult] = []
    
    def initialize_detector(self) -> EnsembleAnomalyDetector:
        """Initialize the ensemble anomaly detector."""
        ensemble = EnsembleAnomalyDetector(voting_threshold=0.5)
        
        # Add statistical detector
        ensemble.add_detector(StatisticalDetector(z_threshold=3.0))
        
        # Add Isolation Forest
        try:
            ensemble.add_detector(IsolationForestDetector(contamination=0.05))
        except Exception as e:
            logger.warning(f"Could not add Isolation Forest: {e}")
        
        self.anomaly_detector = ensemble
        return ensemble
    
    def run_completeness_check(
        self,
        table_name: str,
        required_fields: List[str]
    ) -> QualityCheckResult:
        """Check data completeness for required fields."""
        query = f"SELECT {', '.join(required_fields)} FROM {table_name}"
        
        try:
            data = self.db.execute_query(query)
            total = len(data)
            
            # Check each field for completeness
            completeness = {}
            failed_count = 0
            
            for field in required_fields:
                null_count = data[field].isnull().sum()
                empty_count = (data[field] == '').sum() if data[field].dtype == 'object' else 0
                missing_count = null_count + empty_count
                
                completeness[field] = {
                    'complete': total - missing_count,
                    'missing': missing_count,
                    'completeness_rate': (total - missing_count) / total
                }
                
                if missing_count > 0:
                    failed_count += missing_count
            
            # Overall pass rate
            total_fields = total * len(required_fields)
            pass_rate = (total_fields - failed_count) / total_fields
            
            return QualityCheckResult(
                check_name=f"{table_name}_completeness",
                check_type='completeness',
                passed=pass_rate >= 0.95,
                pass_rate=pass_rate,
                total_records=total,
                failed_records=failed_count,
                details={'field_completeness': completeness},
                timestamp=datetime.utcnow()
            )
            
        except Exception as e:
            logger.error(f"Completeness check failed for {table_name}: {e}")
            return QualityCheckResult(
                check_name=f"{table_name}_completeness",
                check_type='completeness',
                passed=False,
                pass_rate=0,
                total_records=0,
                failed_records=0,
                details={'error': str(e)},
                timestamp=datetime.utcnow()
            )
    
    def run_accuracy_check(
        self,
        table_name: str,
        field_rules: Dict[str, Dict]
    ) -> QualityCheckResult:
        """Check data accuracy based on validation rules."""
        fields = list(field_rules.keys())
        query = f"SELECT id, {', '.join(fields)} FROM {table_name}"
        
        try:
            data = self.db.execute_query(query)
            total = len(data)
            
            failed_count = 0
            field_results = {}
            
            for field, rules in field_rules.items():
                violations = []
                
                for idx, value in data[field].items():
                    is_valid = True
                    
                    # Check range
                    if 'min' in rules and pd.notna(value) and value < rules['min']:
                        is_valid = False
                    if 'max' in rules and pd.notna(value) and value > rules['max']:
                        is_valid = False
                    
                    # Check pattern (for strings)
                    if 'pattern' in rules and pd.notna(value):
                        import re
                        if not re.match(rules['pattern'], str(value)):
                            is_valid = False
                    
                    # Check allowed values
                    if 'allowed_values' in rules and pd.notna(value):
                        if value not in rules['allowed_values']:
                            is_valid = False
                    
                    if not is_valid:
                        violations.append({
                            'record_id': data.loc[idx, 'id'],
                            'value': value,
                            'rule': rules
                        })
                        failed_count += 1
                
                field_results[field] = {
                    'violations': len(violations),
                    'samples': violations[:5]  # Keep first 5 examples
                }
            
            pass_rate = (total * len(fields) - failed_count) / (total * len(fields))
            
            return QualityCheckResult(
                check_name=f"{table_name}_accuracy",
                check_type='accuracy',
                passed=pass_rate >= 0.95,
                pass_rate=pass_rate,
                total_records=total,
                failed_records=failed_count,
                details={'field_results': field_results},
                timestamp=datetime.utcnow()
            )
            
        except Exception as e:
            logger.error(f"Accuracy check failed for {table_name}: {e}")
            return QualityCheckResult(
                check_name=f"{table_name}_accuracy",
                check_type='accuracy',
                passed=False,
                pass_rate=0,
                total_records=0,
                failed_records=0,
                details={'error': str(e)},
                timestamp=datetime.utcnow()
            )
    
    def run_freshness_check(
        self,
        table_name: str,
        timestamp_field: str,
        max_age_hours: int = 24
    ) -> QualityCheckResult:
        """Check data freshness."""
        query = f"""
        SELECT 
            MAX({timestamp_field}) as latest_timestamp,
            COUNT(*) as total_records
        FROM {table_name}
        """
        
        try:
            result = self.db.execute_query(query)
            
            if result.empty or result.iloc[0]['latest_timestamp'] is None:
                return QualityCheckResult(
                    check_name=f"{table_name}_freshness",
                    check_type='freshness',
                    passed=False,
                    pass_rate=0,
                    total_records=0,
                    failed_records=0,
                    details={'error': 'No timestamp data available'},
                    timestamp=datetime.utcnow()
                )
            
            latest = result.iloc[0]['latest_timestamp']
            if isinstance(latest, str):
                latest = pd.to_datetime(latest)
            
            age_hours = (datetime.utcnow() - latest.replace(tzinfo=None)).total_seconds() / 3600
            
            is_fresh = age_hours <= max_age_hours
            
            return QualityCheckResult(
                check_name=f"{table_name}_freshness",
                check_type='freshness',
                passed=is_fresh,
                pass_rate=1.0 if is_fresh else 0.0,
                total_records=result.iloc[0]['total_records'],
                failed_records=0 if is_fresh else 1,
                details={
                    'latest_timestamp': latest.isoformat(),
                    'age_hours': age_hours,
                    'max_allowed_hours': max_age_hours
                },
                timestamp=datetime.utcnow()
            )
            
        except Exception as e:
            logger.error(f"Freshness check failed for {table_name}: {e}")
            return QualityCheckResult(
                check_name=f"{table_name}_freshness",
                check_type='freshness',
                passed=False,
                pass_rate=0,
                total_records=0,
                failed_records=0,
                details={'error': str(e)},
                timestamp=datetime.utcnow()
            )
    
    def run_duplicate_check(
        self,
        table_name: str,
        key_fields: List[str]
    ) -> QualityCheckResult:
        """Check for duplicate records."""
        fields_str = ', '.join(key_fields)
        query = f"""
        SELECT {fields_str}, COUNT(*) as count
        FROM {table_name}
        GROUP BY {fields_str}
        HAVING COUNT(*) > 1
        """
        
        try:
            duplicates = self.db.execute_query(query)
            
            # Get total count
            total_query = f"SELECT COUNT(*) as total FROM {table_name}"
            total_result = self.db.execute_query(total_query)
            total = total_result.iloc[0]['total']
            
            duplicate_count = len(duplicates)
            duplicate_records = duplicates['count'].sum() if not duplicates.empty else 0
            
            pass_rate = (total - duplicate_records) / total if total > 0 else 1.0
            
            return QualityCheckResult(
                check_name=f"{table_name}_duplicates",
                check_type='uniqueness',
                passed=duplicate_count == 0,
                pass_rate=pass_rate,
                total_records=total,
                failed_records=duplicate_records,
                details={
                    'duplicate_groups': duplicate_count,
                    'sample_duplicates': duplicates.head(5).to_dict('records') if not duplicates.empty else []
                },
                timestamp=datetime.utcnow()
            )
            
        except Exception as e:
            logger.error(f"Duplicate check failed for {table_name}: {e}")
            return QualityCheckResult(
                check_name=f"{table_name}_duplicates",
                check_type='uniqueness',
                passed=False,
                pass_rate=0,
                total_records=0,
                failed_records=0,
                details={'error': str(e)},
                timestamp=datetime.utcnow()
            )
    
    def detect_anomalies(
        self,
        table_name: str,
        training_sample_size: int = 10000
    ) -> List[AnomalyResult]:
        """Run anomaly detection on table data."""
        if self.anomaly_detector is None:
            self.initialize_detector()
        
        # Fetch training data
        train_query = f"""
        SELECT * FROM {table_name}
        ORDER BY random()
        LIMIT {training_sample_size}
        """
        
        try:
            train_data = self.db.execute_query(train_query)
            
            if train_data.empty:
                logger.warning(f"No training data for anomaly detection on {table_name}")
                return []
            
            # Fit detector
            self.anomaly_detector.fit(train_data)
            
            # Fetch recent data for detection
            detect_query = f"""
            SELECT * FROM {table_name}
            WHERE created_at >= CURRENT_DATE - INTERVAL '1 day'
            """
            
            detect_data = self.db.execute_query(detect_query)
            
            if detect_data.empty:
                return []
            
            # Detect anomalies
            anomalies = self.anomaly_detector.detect(detect_data)
            
            logger.info(f"Detected {len(anomalies)} anomalies in {table_name}")
            
            return anomalies
            
        except Exception as e:
            logger.error(f"Anomaly detection failed for {table_name}: {e}")
            return []
    
    def run_full_data_quality_check(self) -> Dict:
        """Run comprehensive data quality checks."""
        logger.info("Starting full data quality check")
        
        results = {
            'timestamp': datetime.utcnow().isoformat(),
            'checks': []
        }
        
        # Define checks
        checks_config = [
            {
                'type': 'completeness',
                'table': 'parts',
                'required_fields': ['id', 'name', 'category', 'current_price', 'vendor_id']
            },
            {
                'type': 'completeness',
                'table': 'vendors',
                'required_fields': ['id', 'name', 'email', 'status']
            },
            {
                'type': 'accuracy',
                'table': 'parts',
                'field_rules': {
                    'current_price': {'min': 0, 'max': 100000},
                    'category': {'allowed_values': ['engine', 'transmission', 'electrical', 'body', 'interior']}
                }
            },
            {
                'type': 'freshness',
                'table': 'orders',
                'timestamp_field': 'created_at',
                'max_age_hours': 24
            },
            {
                'type': 'duplicates',
                'table': 'parts',
                'key_fields': ['name', 'vendor_id']
            }
        ]
        
        # Run checks
        for config in checks_config:
            try:
                if config['type'] == 'completeness':
                    result = self.run_completeness_check(
                        config['table'], config['required_fields']
                    )
                elif config['type'] == 'accuracy':
                    result = self.run_accuracy_check(
                        config['table'], config['field_rules']
                    )
                elif config['type'] == 'freshness':
                    result = self.run_freshness_check(
                        config['table'],
                        config['timestamp_field'],
                        config['max_age_hours']
                    )
                elif config['type'] == 'duplicates':
                    result = self.run_duplicate_check(
                        config['table'], config['key_fields']
                    )
                else:
                    continue
                
                results['checks'].append({
                    'name': result.check_name,
                    'type': result.check_type,
                    'passed': result.passed,
                    'pass_rate': result.pass_rate,
                    'total_records': result.total_records,
                    'failed_records': result.failed_records
                })
                
                self.check_history.append(result)
                
            except Exception as e:
                logger.error(f"Check failed for {config}: {e}")
                results['checks'].append({
                    'name': config.get('table', 'unknown'),
                    'error': str(e)
                })
        
        # Run anomaly detection
        try:
            anomalies = self.detect_anomalies('parts')
            results['anomalies_detected'] = len(anomalies)
            results['anomaly_samples'] = [
                {
                    'record_id': a.record_id,
                    'score': a.anomaly_score,
                    'type': a.anomaly_type,
                    'severity': a.severity
                }
                for a in anomalies[:10]
            ]
        except Exception as e:
            logger.error(f"Anomaly detection failed: {e}")
            results['anomalies_error'] = str(e)
        
        # Calculate overall metrics
        total_checks = len([c for c in results['checks'] if 'passed' in c])
        passed_checks = len([c for c in results['checks'] if c.get('passed')])
        
        results['summary'] = {
            'total_checks': total_checks,
            'passed_checks': passed_checks,
            'failed_checks': total_checks - passed_checks,
            'overall_pass_rate': passed_checks / total_checks if total_checks > 0 else 0,
            'quality_score': (passed_checks / total_checks * 100) if total_checks > 0 else 0
        }
        
        logger.info(f"Data quality check complete: {passed_checks}/{total_checks} passed")
        
        return results
    
    def get_quality_trend(self, days: int = 30) -> pd.DataFrame:
        """Get data quality trend over time."""
        cutoff = datetime.utcnow() - timedelta(days=days)
        recent_checks = [c for c in self.check_history if c.timestamp >= cutoff]
        
        if not recent_checks:
            return pd.DataFrame()
        
        # Group by day
        df = pd.DataFrame([
            {
                'date': c.timestamp.date(),
                'pass_rate': c.pass_rate,
                'check_type': c.check_type
            }
            for c in recent_checks
        ])
        
        trend = df.groupby('date')['pass_rate'].mean().reset_index()
        trend.columns = ['date', 'avg_pass_rate']
        
        return trend
