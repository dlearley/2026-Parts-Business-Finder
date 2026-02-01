"""Feature engineering pipeline for ML models."""

from typing import Dict, List, Optional
import pandas as pd
import numpy as np

from src.utils.logging import get_logger

logger = get_logger(__name__)


class FeatureEngineeringPipeline:
    """Pipeline for creating ML features from raw data."""
    
    def __init__(self):
        self.feature_store: Dict[str, pd.DataFrame] = {}
    
    def create_demand_features(
        self,
        sales_data: pd.DataFrame,
        window_sizes: List[int] = [7, 14, 30]
    ) -> pd.DataFrame:
        """Create features for demand forecasting."""
        logger.info("Creating demand features")
        
        df = sales_data.copy()
        
        # Ensure date column exists
        if 'date' not in df.columns:
            logger.error("Date column required for feature engineering")
            return df
        
        df['date'] = pd.to_datetime(df['date'])
        df = df.sort_values('date')
        
        # Time-based features
        df['day_of_week'] = df['date'].dt.dayofweek
        df['month'] = df['date'].dt.month
        df['quarter'] = df['date'].dt.quarter
        df['day_of_year'] = df['date'].dt.dayofyear
        df['is_weekend'] = (df['day_of_week'] >= 5).astype(int)
        df['is_month_start'] = df['date'].dt.is_month_start.astype(int)
        df['is_month_end'] = df['date'].dt.is_month_end.astype(int)
        
        # Lag features (if demand column exists)
        if 'demand' in df.columns:
            for lag in [1, 7, 14]:
                df[f'demand_lag_{lag}'] = df['demand'].shift(lag)
        
        # Rolling statistics
        for window in window_sizes:
            if 'demand' in df.columns:
                df[f'demand_rolling_mean_{window}'] = df['demand'].rolling(window=window).mean()
                df[f'demand_rolling_std_{window}'] = df['demand'].rolling(window=window).std()
                df[f'demand_rolling_max_{window}'] = df['demand'].rolling(window=window).max()
                df[f'demand_rolling_min_{window}'] = df['demand'].rolling(window=window).min()
        
        # Growth features
        if 'demand' in df.columns:
            df['demand_growth_7d'] = df['demand'].pct_change(7)
            df['demand_growth_30d'] = df['demand'].pct_change(30)
        
        logger.info(f"Created {len(df.columns)} features")
        return df
    
    def create_pricing_features(
        self,
        sales_data: pd.DataFrame
    ) -> pd.DataFrame:
        """Create features for pricing models."""
        logger.info("Creating pricing features")
        
        df = sales_data.copy()
        
        # Price-based features
        if 'price' in df.columns:
            # Price percentiles within category
            if 'category' in df.columns:
                df['price_percentile'] = df.groupby('category')['price'].rank(pct=True)
            
            # Price changes
            df['price_change'] = df.groupby('part_id')['price'].pct_change()
            df['price_change_abs'] = df.groupby('part_id')['price'].diff()
        
        # Competition features
        if 'category' in df.columns and 'price' in df.columns:
            df['avg_category_price'] = df.groupby('category')['price'].transform('mean')
            df['price_vs_category'] = df['price'] / df['avg_category_price']
        
        # Sales velocity
        if 'quantity_sold' in df.columns:
            df['sales_velocity'] = df.groupby('part_id')['quantity_sold'].transform(
                lambda x: x.rolling(7).sum()
            )
        
        logger.info(f"Created {len(df.columns)} pricing features")
        return df
    
    def create_vendor_features(
        self,
        vendor_data: pd.DataFrame,
        sales_data: pd.DataFrame
    ) -> pd.DataFrame:
        """Create features for vendor analytics."""
        logger.info("Creating vendor features")
        
        df = vendor_data.copy()
        
        # Aggregate sales metrics by vendor
        if not sales_data.empty and 'vendor_id' in sales_data.columns:
            vendor_metrics = sales_data.groupby('vendor_id').agg({
                'quantity': ['sum', 'mean', 'std'],
                'total_amount': ['sum', 'mean'],
                'order_id': 'nunique'
            }).reset_index()
            
            vendor_metrics.columns = ['vendor_id', 'total_qty', 'avg_qty', 'qty_std',
                                     'total_revenue', 'avg_order_value', 'unique_orders']
            
            df = df.merge(vendor_metrics, on='vendor_id', how='left')
        
        # Tenure features
        if 'created_at' in df.columns:
            df['tenure_days'] = (pd.Timestamp.now() - pd.to_datetime(df['created_at'])).dt.days
            df['tenure_years'] = df['tenure_days'] / 365.25
        
        # Product portfolio features
        if 'product_count' in df.columns:
            df['products_per_year'] = df['product_count'] / df['tenure_years'].clip(lower=1)
        
        logger.info(f"Created {len(df.columns)} vendor features")
        return df
    
    def store_features(self, name: str, features: pd.DataFrame):
        """Store features in feature store."""
        self.feature_store[name] = features
        logger.info(f"Stored features: {name}")
    
    def get_features(self, name: str) -> Optional[pd.DataFrame]:
        """Retrieve features from feature store."""
        return self.feature_store.get(name)
