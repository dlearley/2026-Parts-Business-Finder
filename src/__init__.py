"""
AI/ML Analytics Platform for Business Intelligence and Optimization

This package provides advanced analytics capabilities including:
- Demand Forecasting & Inventory Optimization
- Dynamic Pricing Optimization
- Vendor Analytics & Performance Prediction
- Anomaly Detection & Data Quality Monitoring
- Market Analysis & Trend Detection
"""

__version__ = "1.0.0"
__author__ = "AI/ML Team"

from src.utils.config import Config
from src.utils.logging import get_logger

__all__ = ["Config", "get_logger"]
