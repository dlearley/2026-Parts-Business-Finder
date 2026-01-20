#!/usr/bin/env python3
"""Unit tests for backup operations."""

import pytest
from unittest.mock import Mock, patch, MagicMock
from datetime import datetime, timedelta
import json

# Import the modules under test
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from parts_finder_backup_recovery.backup_manager import (
    BackupManager,
    BackupType,
    BackupStatus,
    BackupError,
    BackupNotFoundError
)


class TestBackupType:
    """Tests for BackupType enum."""
    
    def test_backup_types(self):
        assert BackupType.FULL.value == "full"
        assert BackupType.INCREMENTAL.value == "incremental"
        assert BackupType.WAL.value == "wal"
        assert BackupType.SNAPSHOT.value == "snapshot"


class TestBackupStatus:
    """Tests for BackupStatus enum."""
    
    def test_status_values(self):
        assert BackupStatus.IN_PROGRESS.value == "in_progress"
        assert BackupStatus.SUCCESS.value == "success"
        assert BackupStatus.FAILED.value == "failed"
        assert BackupStatus.VALIDATING.value == "validating"


class TestBackupManager:
    """Tests for BackupManager class."""
    
    @pytest.fixture
    def mock_aws_resources(self):
        """Mock AWS resources."""
        with patch('boto3.resource') as mock_dynamo, \
             patch('boto3.client') as mock_s3, \
             patch('boto3.client') as mock_rds:
            
            mock_table = MagicMock()
            mock_dynamo.return_value.Table.return_value = mock_table
            
            yield {
                'table': mock_table,
                's3': mock_s3.return_value,
                'rds': mock_rds.return_value
            }
    
    @pytest.fixture
    def backup_manager(self, mock_aws_resources):
        """Create a BackupManager instance with mocked resources."""
        manager = BackupManager(
            region='us-east-1',
            table_name='backup_metadata',
            bucket='parts-finder-backups'
        )
        return manager
    
    def test_init(self, backup_manager):
        """Test BackupManager initialization."""
        assert backup_manager.region == 'us-east-1'
        assert backup_manager.table_name == 'backup_metadata'
        assert backup_manager.bucket == 'parts-finder-backups'
    
    def test_start_backup(self, backup_manager, mock_aws_resources):
        """Test starting a backup."""
        mock_aws_resources['table'].put_item.return_value = {}
        
        backup_id = backup_manager.start_backup(
            backup_type='full',
            database='parts_finder'
        )
        
        assert backup_id.startswith('BACKUP-FULL-')
        mock_aws_resources['table'].put_item.assert_called_once()
    
    def test_get_backup_status_success(self, backup_manager, mock_aws_resources):
        """Test getting backup status for existing backup."""
        mock_aws_resources['table'].get_item.return_value = {
            'Item': {
                'backup_id': 'BACKUP-FULL-20240115_020000-xxxx',
                'backup_type': 'full',
                'status': 'success',
                'start_time': '2024-01-15T02:00:00',
                'end_time': '2024-01-15T02:08:00',
                'size_bytes': 52428800
            }
        }
        
        status = backup_manager.get_backup_status('BACKUP-FULL-20240115_020000-xxxx')
        
        assert status['backup_id'] == 'BACKUP-FULL-20240115_020000-xxxx'
        assert status['status'] == 'success'
    
    def test_get_backup_status_not_found(self, backup_manager, mock_aws_resources):
        """Test getting status for non-existent backup."""
        mock_aws_resources['table'].get_item.return_value = {}
        
        with pytest.raises(BackupNotFoundError):
            backup_manager.get_backup_status('NONEXISTENT')
    
    def test_list_backups(self, backup_manager, mock_aws_resources):
        """Test listing backups."""
        mock_aws_resources['table'].scan.return_value = {
            'Items': [
                {'backup_id': 'BACKUP-1', 'backup_type': 'full'},
                {'backup_id': 'BACKUP-2', 'backup_type': 'incremental'}
            ]
        }
        
        backups = backup_manager.list_backups(limit=10)
        
        assert len(backups) == 2
        assert backups[0]['backup_id'] == 'BACKUP-1'
    
    def test_list_backups_with_filter(self, backup_manager, mock_aws_resources):
        """Test listing backups with filters."""
        mock_aws_resources['table'].scan.return_value = {
            'Items': [
                {'backup_id': 'BACKUP-1', 'backup_type': 'full'}
            ]
        }
        
        backups = backup_manager.list_backups(
            limit=10,
            backup_type='full',
            status='success'
        )
        
        mock_aws_resources['table'].scan.assert_called_once()
        call_args = mock_aws_resources['table'].scan.call_args
        assert 'FilterExpression' in call_args.kwargs
    
    def test_validate_backup_success(self, backup_manager, mock_aws_resources):
        """Test successful backup validation."""
        mock_aws_resources['table'].get_item.return_value = {
            'Item': {
                'backup_id': 'BACKUP-FULL-20240115_020000-xxxx',
                'status': 'success'
            }
        }
        mock_aws_resources['table'].update_item.return_value = {}
        
        result = backup_manager.validate_backup('BACKUP-FULL-20240115_020000-xxxx')
        
        assert result is True
        mock_aws_resources['table'].update_item.assert_called_once()
    
    def test_validate_backup_failed(self, backup_manager, mock_aws_resources):
        """Test validation of failed backup."""
        mock_aws_resources['table'].get_item.return_value = {
            'Item': {
                'backup_id': 'BACKUP-FULL-20240115_020000-xxxx',
                'status': 'failed'
            }
        }
        
        with pytest.raises(BackupError):
            backup_manager.validate_backup('BACKUP-FULL-20240115_020000-xxxx')
    
    def test_delete_backup(self, backup_manager, mock_aws_resources):
        """Test deleting a backup."""
        mock_aws_resources['table'].get_item.return_value = {
            'Item': {
                'backup_id': 'BACKUP-FULL-20240115_020000-xxxx',
                's3_location': 's3://bucket/key'
            }
        }
        mock_aws_resources['table'].delete_item.return_value = {}
        
        result = backup_manager.delete_backup('BACKUP-FULL-20240115_020000-xxxx')
        
        assert result is True
        mock_aws_resources['table'].delete_item.assert_called_once()
    
    def test_parse_s3_path(self, backup_manager):
        """Test S3 path parsing."""
        bucket, key = backup_manager._parse_s3_path('s3://my-bucket/path/to/file')
        assert bucket == 'my-bucket'
        assert key == 'path/to/file'
        
        bucket, key = backup_manager._parse_s3_path('another-bucket/file')
        assert bucket == 'another-bucket'
        assert key == 'file'


class TestBackupErrorHandling:
    """Tests for backup error handling."""
    
    @pytest.fixture
    def mock_aws_resources(self):
        with patch('boto3.resource') as mock_dynamo, \
             patch('boto3.client') as mock_s3, \
             patch('boto3.client') as mock_rds:
            mock_table = MagicMock()
            mock_dynamo.return_value.Table.return_value = mock_table
            yield {'table': mock_table}
    
    @pytest.fixture
    def backup_manager(self, mock_aws_resources):
        return BackupManager(
            region='us-east-1',
            table_name='backup_metadata'
        )
    
    def test_backup_error_exception(self):
        """Test BackupError exception."""
        with pytest.raises(BackupError) as exc_info:
            raise BackupError("Test error message")
        
        assert "Test error message" in str(exc_info.value)
    
    def test_backup_not_found_error(self):
        """Test BackupNotFoundError exception."""
        with pytest.raises(BackupNotFoundError) as exc_info:
            raise BackupNotFoundError("Backup not found")
        
        assert "Backup not found" in str(exc_info.value)
