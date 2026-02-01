"""Data ingestion pipeline for processing raw data."""

from typing import Dict, List, Optional
from datetime import datetime, timedelta
import pandas as pd
import numpy as np

from src.utils.logging import get_logger
from src.utils.database import get_db

logger = get_logger(__name__)


class DataIngestionPipeline:
    """Pipeline for ingesting and preprocessing raw data."""
    
    def __init__(self):
        self.db = get_db()
    
    def ingest_sales_data(
        self,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None
    ) -> pd.DataFrame:
        """Ingest sales data from database."""
        if end_date is None:
            end_date = datetime.utcnow()
        if start_date is None:
            start_date = end_date - timedelta(days=365)
        
        query = """
        SELECT 
            s.id,
            s.part_id,
            p.name as part_name,
            p.category,
            p.subcategory,
            p.vendor_id,
            v.name as vendor_name,
            s.order_id,
            s.quantity,
            s.price,
            s.total_amount,
            s.date,
            o.customer_id,
            o.status as order_status
        FROM sales s
        JOIN parts p ON s.part_id = p.id
        JOIN vendors v ON p.vendor_id = v.id
        JOIN orders o ON s.order_id = o.id
        WHERE s.date BETWEEN :start_date AND :end_date
        ORDER BY s.date
        """
        
        try:
            data = self.db.execute_query(query, {
                'start_date': start_date,
                'end_date': end_date
            })
            
            logger.info(f"Ingested {len(data)} sales records")
            return data
            
        except Exception as e:
            logger.error(f"Sales data ingestion failed: {e}")
            return pd.DataFrame()
    
    def ingest_inventory_data(self) -> pd.DataFrame:
        """Ingest current inventory data."""
        query = """
        SELECT 
            i.id,
            i.part_id,
            p.name as part_name,
            p.category,
            p.vendor_id,
            v.name as vendor_name,
            i.current_stock,
            i.reserved_stock,
            i.available_stock,
            i.reorder_point,
            i.last_restock_date,
            i.last_updated
        FROM inventory i
        JOIN parts p ON i.part_id = p.id
        JOIN vendors v ON p.vendor_id = v.id
        """
        
        try:
            data = self.db.execute_query(query)
            logger.info(f"Ingested {len(data)} inventory records")
            return data
            
        except Exception as e:
            logger.error(f"Inventory data ingestion failed: {e}")
            return pd.DataFrame()
    
    def ingest_vendor_data(self) -> pd.DataFrame:
        """Ingest vendor information."""
        query = """
        SELECT 
            v.id,
            v.name,
            v.email,
            v.phone,
            v.category as vendor_category,
            v.status,
            v.created_at,
            v.verified,
            v.rating as vendor_rating,
            COUNT(DISTINCT p.id) as product_count,
            COUNT(DISTINCT o.id) as total_orders
        FROM vendors v
        LEFT JOIN parts p ON v.id = p.vendor_id
        LEFT JOIN order_items oi ON p.id = oi.part_id
        LEFT JOIN orders o ON oi.order_id = o.id AND o.status = 'completed'
        GROUP BY v.id, v.name, v.email, v.phone, v.category, v.status, 
                 v.created_at, v.verified, v.rating
        """
        
        try:
            data = self.db.execute_query(query)
            logger.info(f"Ingested {len(data)} vendor records")
            return data
            
        except Exception as e:
            logger.error(f"Vendor data ingestion failed: {e}")
            return pd.DataFrame()
    
    def ingest_customer_data(self) -> pd.DataFrame:
        """Ingest customer information."""
        query = """
        SELECT 
            c.id,
            c.segment,
            c.created_at,
            COUNT(DISTINCT o.id) as total_orders,
            SUM(o.total_amount) as total_spent,
            MAX(o.created_at) as last_order_date
        FROM customers c
        LEFT JOIN orders o ON c.id = o.customer_id AND o.status = 'completed'
        GROUP BY c.id, c.segment, c.created_at
        """
        
        try:
            data = self.db.execute_query(query)
            logger.info(f"Ingested {len(data)} customer records")
            return data
            
        except Exception as e:
            logger.error(f"Customer data ingestion failed: {e}")
            return pd.DataFrame()
    
    def ingest_search_data(
        self,
        days: int = 30
    ) -> pd.DataFrame:
        """Ingest search volume data."""
        start_date = datetime.utcnow() - timedelta(days=days)
        
        query = """
        SELECT 
            search_query,
            part_id,
            COUNT(*) as search_count,
            DATE(created_at) as search_date
        FROM search_logs
        WHERE created_at >= :start_date
        GROUP BY search_query, part_id, DATE(created_at)
        ORDER BY search_date, search_count DESC
        """
        
        try:
            data = self.db.execute_query(query, {'start_date': start_date})
            logger.info(f"Ingested {len(data)} search records")
            return data
            
        except Exception as e:
            logger.error(f"Search data ingestion failed: {e}")
            return pd.DataFrame()
    
    def create_demand_dataset(
        self,
        frequency: str = 'D'
    ) -> pd.DataFrame:
        """Create aggregated demand dataset for forecasting."""
        sales = self.ingest_sales_data()
        
        if sales.empty:
            return pd.DataFrame()
        
        # Aggregate by part and date
        demand = sales.groupby([
            'part_id',
            pd.Grouper(key='date', freq=frequency)
        ]).agg({
            'quantity': 'sum',
            'price': 'mean',
            'total_amount': 'sum'
        }).reset_index()
        
        demand = demand.rename(columns={
            'quantity': 'demand',
            'price': 'avg_price',
            'total_amount': 'revenue'
        })
        
        # Add features
        demand['day_of_week'] = demand['date'].dt.dayofweek
        demand['month'] = demand['date'].dt.month
        demand['is_weekend'] = demand['day_of_week'].isin([5, 6]).astype(int)
        
        logger.info(f"Created demand dataset with {len(demand)} records")
        return demand
    
    def run_full_ingestion(self) -> Dict[str, pd.DataFrame]:
        """Run complete data ingestion."""
        logger.info("Starting full data ingestion")
        
        datasets = {
            'sales': self.ingest_sales_data(),
            'inventory': self.ingest_inventory_data(),
            'vendors': self.ingest_vendor_data(),
            'customers': self.ingest_customer_data(),
            'search': self.ingest_search_data(),
            'demand': self.create_demand_dataset()
        }
        
        # Log summary
        for name, df in datasets.items():
            logger.info(f"Dataset '{name}': {len(df)} records")
        
        return datasets
