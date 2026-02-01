"""Database utilities for the AI/ML Analytics Platform."""

from contextlib import contextmanager
from typing import Generator, Optional

import pandas as pd
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import QueuePool

from src.utils.config import Config
from src.utils.logging import get_logger

logger = get_logger(__name__)


class DatabaseManager:
    """Manages database connections and operations."""
    
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._init_engine()
        return cls._instance
    
    def _init_engine(self):
        """Initialize database engine."""
        config = Config()
        db_config = config.get('database.postgres')
        
        self.engine = create_engine(
            config.get_database_url(),
            poolclass=QueuePool,
            pool_size=db_config.get('pool_size', 20),
            max_overflow=db_config.get('max_overflow', 10),
            pool_pre_ping=True,
            pool_recycle=3600
        )
        
        self.SessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=self.engine
        )
        
        logger.info("Database engine initialized")
    
    @contextmanager
    def get_session(self) -> Generator[Session, None, None]:
        """Get database session context manager."""
        session = self.SessionLocal()
        try:
            yield session
            session.commit()
        except Exception as e:
            session.rollback()
            logger.error(f"Database session error: {e}")
            raise
        finally:
            session.close()
    
    def execute_query(self, query: str, params: Optional[dict] = None) -> pd.DataFrame:
        """Execute SQL query and return results as DataFrame."""
        with self.engine.connect() as conn:
            return pd.read_sql(text(query), conn, params=params)
    
    def execute_command(self, command: str, params: Optional[dict] = None) -> int:
        """Execute SQL command (INSERT, UPDATE, DELETE)."""
        with self.engine.connect() as conn:
            result = conn.execute(text(command), params)
            conn.commit()
            return result.rowcount
    
    def bulk_insert(self, df: pd.DataFrame, table_name: str, if_exists: str = 'append'):
        """Bulk insert DataFrame to database."""
        df.to_sql(
            table_name,
            self.engine,
            if_exists=if_exists,
            index=False,
            method='multi',
            chunksize=1000
        )
    
    def table_exists(self, table_name: str) -> bool:
        """Check if table exists."""
        with self.engine.connect() as conn:
            return self.engine.dialect.has_table(conn, table_name)


def get_db() -> DatabaseManager:
    """Get database manager instance."""
    return DatabaseManager()
