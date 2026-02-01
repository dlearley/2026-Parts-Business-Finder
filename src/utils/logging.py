"""Logging utilities for the AI/ML Analytics Platform."""

import logging
import sys
from typing import Optional


def get_logger(name: str, level: Optional[int] = None) -> logging.Logger:
    """Get configured logger instance."""
    logger = logging.getLogger(name)
    
    if level is None:
        level = logging.INFO
    
    logger.setLevel(level)
    
    # Remove existing handlers to avoid duplicates
    logger.handlers = []
    
    # Console handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(level)
    
    # Formatter
    formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        datefmt='%Y-%m-%d %H:%M:%S'
    )
    console_handler.setFormatter(formatter)
    
    logger.addHandler(console_handler)
    
    return logger


class ModelLogger:
    """Logger for model training and inference events."""
    
    def __init__(self, model_name: str):
        self.logger = get_logger(f"model.{model_name}")
        self.model_name = model_name
    
    def log_training_start(self, params: dict):
        """Log model training start."""
        self.logger.info(f"[{self.model_name}] Training started with params: {params}")
    
    def log_training_end(self, metrics: dict):
        """Log model training completion."""
        self.logger.info(f"[{self.model_name}] Training completed. Metrics: {metrics}")
    
    def log_prediction(self, input_shape: tuple, output_shape: tuple):
        """Log prediction event."""
        self.logger.debug(
            f"[{self.model_name}] Prediction: input={input_shape}, output={output_shape}"
        )
    
    def log_error(self, error: Exception, context: str = ""):
        """Log error with context."""
        self.logger.error(f"[{self.model_name}] Error in {context}: {str(error)}")
