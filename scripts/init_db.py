#!/usr/bin/env python3
"""
Database initialization script for Change Management System
"""

import asyncio
import os
from dotenv import load_dotenv

from src.database.db import database, init_db, create_tables, drop_tables


async def main():
    """Main database initialization function"""
    load_dotenv()
    
    print("🚀 Starting database initialization...")
    print(f"📊 Database URL: {os.getenv('DATABASE_URL', 'not set')}")
    
    try:
        # Connect to database
        await init_db()
        print("✅ Connected to database")
        
        # Check if tables already exist
        try:
            await database.execute("SELECT 1 FROM change_requests LIMIT 1")
            tables_exist = True
            print("⚠️  Database tables already exist")
        except Exception:
            tables_exist = False
            print("📋 No existing tables found")
        
        # Prompt for action
        if tables_exist:
            print("\n🔥 WARNING: Tables already exist!")
            print("1. Drop and recreate all tables (DESTRUCTIVE)")
            print("2. Keep existing tables")
            print("3. Exit")
            
            # In production, you would prompt for input
            # For automation, we'll default to keeping existing tables
            choice = "2"  # Default: keep existing
            
            if choice == "1":
                print("🔥 Dropping all tables...")
                await drop_tables()
                print("✅ Tables dropped")
                print("📋 Creating new tables...")
                await create_tables()
                print("✅ Tables created")
            elif choice == "2":
                print("✅ Keeping existing tables")
            else:
                print("❌ Exiting without changes")
                return
        else:
            print("📋 Creating database tables...")
            await create_tables()
            print("✅ Tables created successfully")
        
        # Verify tables
        print("\n🔍 Verifying tables...")
        tables = [
            "change_requests",
            "affected_systems",
            "change_dependencies",
            "approval_workflow",
            "change_comments",
            "change_attachments",
            "deployment_steps",
            "rollback_steps",
            "change_audit_trail",
            "change_calendar"
        ]
        
        for table in tables:
            try:
                await database.execute(f"SELECT 1 FROM {table} LIMIT 1")
                print(f"  ✅ {table}")
            except Exception as e:
                print(f"  ❌ {table}: {e}")
        
        print("\n✅ Database initialization complete!")
        
    except Exception as e:
        print(f"\n❌ Error during initialization: {e}")
        raise
    finally:
        await database.disconnect()
        print("🔌 Database connection closed")


if __name__ == "__main__":
    asyncio.run(main())
