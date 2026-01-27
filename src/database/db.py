import os
from databases import Database
from sqlalchemy import create_engine

# Database configuration
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/change_management")

# SQLAlchemy engine for migrations
def get_sqlalchemy_engine():
    return create_engine(DATABASE_URL)

# Database instance
database = Database(DATABASE_URL)


async def init_db():
    """Initialize database connection"""
    await database.connect()
    
    # Check if database is reachable
    try:
        await database.execute("SELECT 1")
        print("✅ Database connection successful")
    except Exception as e:
        print(f"❌ Database connection failed: {e}")
        raise


async def create_tables():
    """Create database tables from schema"""
    from src.database.schema import schema_sql
    
    # Split schema into individual statements
    statements = schema_sql.split(";")
    
    async with database.transaction():
        for stmt in statements:
            stmt = stmt.strip()
            if stmt:
                try:
                    await database.execute(stmt)
                except Exception as e:
                    # Ignore errors for already existing types/tables
                    if "already exists" not in str(e).lower():
                        raise


async def drop_tables():
    """Drop all tables (for testing only)"""
    # In production, this would be more sophisticated
    # For now, we'll just drop the main tables
    tables = [
        "change_notifications",
        "change_integrations",
        "change_calendar",
        "change_audit_trail",
        "change_monitoring_metrics",
        "rollback_steps",
        "deployment_steps",
        "change_dependencies",
        "affected_systems",
        "change_request_versions",
        "change_attachments",
        "change_comments",
        "approval_history",
        "approval_workflow",
        "deployment_history",
        "change_requests"
    ]
    
    async with database.transaction():
        for table in tables:
            try:
                await database.execute(f"DROP TABLE IF EXISTS {table} CASCADE")
            except Exception as e:
                print(f"Warning: Could not drop table {table}: {e}")


async def get_db_connection():
    """Get database connection (for raw SQL operations)"""
    return database


# Read schema file
with open("/home/engine/project/src/database/schema.sql", "r") as f:
    schema_sql = f.read()
