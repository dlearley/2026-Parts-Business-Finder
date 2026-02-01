#!/usr/bin/env python3
"""
Database initialization script for AI-powered parts search system.
"""
import os
import sys
from sqlalchemy import create_engine, text
from backend.core.database import Base, engine
from backend.models import *

def init_database():
    """Initialize database with tables and sample data."""
    print("🔧 Initializing database...")
    
    # Create all tables
    print("📊 Creating database tables...")
    Base.metadata.create_all(bind=engine)
    
    # Insert sample data
    insert_sample_data()
    
    print("✅ Database initialization completed!")

def insert_sample_data():
    """Insert sample data for testing and development."""
    print("📝 Inserting sample data...")
    
    from backend.core.database import SessionLocal
    
    db = SessionLocal()
    
    try:
        # Sample users
        users = [
            {
                'id': 'user-001',
                'email': 'test@example.com',
                'username': 'testuser',
                'full_name': 'Test User',
                'industry': 'Electronics',
                'company_size': 'Small Business',
                'preferred_currency': 'USD'
            },
            {
                'id': 'user-002', 
                'email': 'engineer@example.com',
                'username': 'engineer',
                'full_name': 'John Engineer',
                'industry': 'Automotive',
                'company_size': 'Enterprise',
                'preferred_currency': 'USD'
            }
        ]
        
        for user_data in users:
            user = User(**user_data)
            db.add(user)
        
        # Sample parts
        parts = [
            {
                'id': 'part-001',
                'name': 'Arduino Uno R3 Microcontroller Board',
                'description': 'Arduino Uno R3 development board with ATmega328P microcontroller',
                'category': 'electronic_component',
                'subcategory': 'microcontroller',
                'manufacturer': 'Arduino',
                'part_number': 'A000066',
                'sku': 'ARD-UNO-R3',
                'price': 25.00,
                'currency': 'USD',
                'availability': 'in_stock',
                'weight': 25.0,
                'dimensions': '68.6 x 53.4 mm',
                'specifications': {
                    'voltage': 5.0,
                    'current': 0.04,
                    'memory_flash': 32,
                    'memory_sram': 2,
                    'digital_pins': 14,
                    'analog_pins': 6
                },
                'image_url': 'https://example.com/arduino-uno.jpg'
            },
            {
                'id': 'part-002',
                'name': 'Raspberry Pi 4 Model B 4GB',
                'description': 'Raspberry Pi 4 Model B single-board computer with 4GB RAM',
                'category': 'electronic_component',
                'subcategory': 'single_board_computer',
                'manufacturer': 'Raspberry Pi Foundation',
                'part_number': 'RPI4-MODBP-4GB',
                'sku': 'RPI-4B-4GB',
                'price': 75.00,
                'currency': 'USD',
                'availability': 'in_stock',
                'weight': 46.0,
                'dimensions': '85 x 56 mm',
                'specifications': {
                    'voltage': 5.0,
                    'processor': 'Broadcom BCM2711',
                    'cores': 4,
                    'ram': 4,
                    'usb_ports': 4,
                    'gpio_pins': 40
                },
                'image_url': 'https://example.com/raspberry-pi-4.jpg'
            },
            {
                'id': 'part-003',
                'name': 'ESP32 Development Board',
                'description': 'ESP32-WROOM-32 development board with WiFi and Bluetooth',
                'category': 'electronic_component',
                'subcategory': 'microcontroller',
                'manufacturer': 'Espressif',
                'part_number': 'ESP32-WROOM-32',
                'sku': 'ESP32-DEV',
                'price': 12.50,
                'currency': 'USD',
                'availability': 'in_stock',
                'weight': 10.0,
                'dimensions': '55 x 26 mm',
                'specifications': {
                    'voltage': 3.3,
                    'current': 0.16,
                    'wifi': '802.11 b/g/n',
                    'bluetooth': '4.2',
                    'flash_memory': 4,
                    'ram': 0.5
                },
                'image_url': 'https://example.com/esp32.jpg'
            },
            {
                'id': 'part-004',
                'name': 'LM358 Dual Operational Amplifier',
                'description': 'Dual operational amplifier IC for signal processing',
                'category': 'electronic_component',
                'subcategory': 'amplifier',
                'manufacturer': 'Texas Instruments',
                'part_number': 'LM358N',
                'sku': 'TI-LM358',
                'price': 0.75,
                'currency': 'USD',
                'availability': 'in_stock',
                'weight': 1.0,
                'dimensions': '10 x 8 mm',
                'specifications': {
                    'voltage': 12.0,
                    'current': 0.008,
                    'bandwidth': 1.0,
                    'package': 'DIP-8'
                }
            },
            {
                'id': 'part-005',
                'name': '10kΩ Resistor 1/4W',
                'description': 'Carbon film resistor 10k ohm 1/4 watt tolerance 5%',
                'category': 'electronic_component',
                'subcategory': 'resistor',
                'manufacturer': 'Vishay',
                'part_number': 'CF-1/4W-103-J',
                'sku': 'RES-10K-1/4W',
                'price': 0.05,
                'currency': 'USD',
                'availability': 'in_stock',
                'weight': 0.5,
                'dimensions': '6 x 2 mm',
                'specifications': {
                    'resistance': 10000,
                    'power': 0.25,
                    'tolerance': 5,
                    'package': 'Axial'
                }
            }
        ]
        
        for part_data in parts:
            part = Part(**part_data)
            db.add(part)
        
        # Sample vendors
        vendors = [
            {
                'part_id': 'part-001',
                'vendor_name': 'Arduino Store',
                'vendor_part_number': 'A000066',
                'price': 25.00,
                'currency': 'USD',
                'minimum_order_quantity': 1,
                'stock_quantity': 150,
                'lead_time_days': 3,
                'availability': 'in_stock'
            },
            {
                'part_id': 'part-001',
                'vendor_name': 'Mouser Electronics',
                'vendor_part_number': 'A000066',
                'price': 23.50,
                'currency': 'USD',
                'minimum_order_quantity': 1,
                'stock_quantity': 75,
                'lead_time_days': 5,
                'availability': 'in_stock'
            },
            {
                'part_id': 'part-002',
                'vendor_name': 'Raspberry Pi Store',
                'vendor_part_number': 'RPI4-MODBP-4GB',
                'price': 75.00,
                'currency': 'USD',
                'minimum_order_quantity': 1,
                'stock_quantity': 45,
                'lead_time_days': 7,
                'availability': 'in_stock'
            },
            {
                'part_id': 'part-003',
                'vendor_name': 'SparkFun',
                'vendor_part_number': 'DEV-13907',
                'price': 12.50,
                'currency': 'USD',
                'minimum_order_quantity': 1,
                'stock_quantity': 200,
                'lead_time_days': 2,
                'availability': 'in_stock'
            }
        ]
        
        for vendor_data in vendors:
            vendor = PartVendor(**vendor_data)
            db.add(vendor)
        
        # Sample user behaviors
        behaviors = [
            {
                'user_id': 'user-001',
                'part_id': 'part-001',
                'behavior_type': 'view',
                'session_id': 'session-001'
            },
            {
                'user_id': 'user-001',
                'part_id': 'part-001',
                'behavior_type': 'click',
                'session_id': 'session-001'
            },
            {
                'user_id': 'user-001',
                'part_id': 'part-002',
                'behavior_type': 'view',
                'session_id': 'session-001'
            },
            {
                'user_id': 'user-001',
                'part_id': 'part-003',
                'behavior_type': 'purchase',
                'value': 12.50,
                'session_id': 'session-002'
            },
            {
                'user_id': 'user-002',
                'part_id': 'part-002',
                'behavior_type': 'view',
                'session_id': 'session-003'
            },
            {
                'user_id': 'user-002',
                'part_id': 'part-002',
                'behavior_type': 'purchase',
                'value': 75.00,
                'session_id': 'session-003'
            }
        ]
        
        for behavior_data in behaviors:
            behavior = UserBehavior(**behavior_data)
            db.add(behavior)
        
        # Sample search queries
        searches = [
            {
                'user_id': 'user-001',
                'original_query': 'microcontroller for Arduino projects',
                'processed_query': 'microcontroller Arduino',
                'query_type': 'nlq',
                'intent': 'search',
                'confidence_score': 0.85,
                'results_count': 5,
                'response_time_ms': 150,
                'session_id': 'session-001'
            },
            {
                'user_id': 'user-001',
                'original_query': 'cheap alternative to Arduino Uno',
                'processed_query': 'cheap alternative Arduino',
                'query_type': 'nlq',
                'intent': 'search',
                'confidence_score': 0.78,
                'results_count': 3,
                'response_time_ms': 120,
                'session_id': 'session-001'
            },
            {
                'user_id': 'user-002',
                'original_query': 'Raspberry Pi 4GB RAM availability',
                'processed_query': 'Raspberry Pi 4GB',
                'query_type': 'nlq',
                'intent': 'availability',
                'confidence_score': 0.92,
                'results_count': 2,
                'response_time_ms': 95,
                'session_id': 'session-003'
            }
        ]
        
        for search_data in searches:
            search = SearchQuery(**search_data)
            db.add(search)
        
        # Sample part similarities
        similarities = [
            {
                'part_a_id': 'part-001',
                'part_b_id': 'part-003',
                'similarity_type': 'alternative',
                'similarity_score': 0.75,
                'confidence_score': 0.82,
                'explanation': 'Both are microcontroller boards, alternative to each other',
                'matching_attributes': {
                    'category': 'electronic_component',
                    'voltage': [5.0, 3.3],
                    'microcontroller_type': True
                },
                'is_verified': True
            },
            {
                'part_a_id': 'part-002',
                'part_b_id': 'part-001',
                'similarity_type': 'upgrade',
                'similarity_score': 0.68,
                'confidence_score': 0.71,
                'explanation': 'Raspberry Pi is more powerful alternative to Arduino for complex projects',
                'matching_attributes': {
                    'development_board': True,
                    'electronics_project': True
                },
                'is_verified': False
            }
        ]
        
        for similarity_data in similarities:
            similarity = PartSimilarity(**similarity_data)
            db.add(similarity)
        
        db.commit()
        print(f"✅ Inserted {len(users)} users, {len(parts)} parts, {len(vendors)} vendors, {len(behaviors)} behaviors")
        
    except Exception as e:
        print(f"❌ Error inserting sample data: {e}")
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == "__main__":
    # Set environment variables for development
    os.environ.setdefault("DATABASE_URL", "postgresql://ai_user:ai_password@localhost/parts_ai")
    
    try:
        init_database()
    except Exception as e:
        print(f"❌ Database initialization failed: {e}")
        sys.exit(1)