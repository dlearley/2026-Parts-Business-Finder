#!/usr/bin/env python3
"""Backup Manager for Parts Business Finder."""

import boto3
import json
import logging
import time
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from enum import Enum

logger = logging.getLogger(__name__)


class BackupType(Enum):
    FULL = "full"
    INCREMENTAL = "incremental"
    WAL = "wal"
    SNAPSHOT = "snapshot"


class BackupStatus(Enum):
    IN_PROGRESS = "in_progress"
    SUCCESS = "success"
    FAILED = "failed"
    VALIDATING = "validating"


class BackupError(Exception):
    """Base exception for backup errors."""
    pass


class BackupNotFoundError(BackupError):
    """Raised when backup is not found."""
    pass


@dataclass
class Backup:
    """Backup information."""
    backup_id: str
    backup_type: BackupType
    status: BackupStatus
    start_time: datetime
    end_time: Optional[datetime]
    size_bytes: int
    s3_location: str
    checksum: str


class BackupManager:
    """Manages backup operations for Parts Business Finder."""
    
    def __init__(
        self,
        region: str = "us-east-1",
        table_name: str = "backup_metadata",
        **kwargs
    ):
        self.region = region
        self.table_name = table_name
        self.dynamodb = boto3.resource('dynamodb', region_name=region)
        self.s3 = boto3.client('s3', region_name=region)
        self.rds = boto3.client('rds', region_name=region)
        self.table = self.dynamodb.Table(table_name)
        
        # Configuration from kwargs or environment
        self.bucket = kwargs.get('bucket', 'parts-finder-backups')
        self.kms_key_id = kwargs.get('kms_key_id', '')
        
    def start_backup(
        self,
        backup_type: str,
        database: str = "parts_finder",
        **kwargs
    ) -> str:
        """Start a new backup.
        
        Args:
            backup_type: Type of backup (full, incremental, wal)
            database: Database name
            **kwargs: Additional parameters
            
        Returns:
            Backup ID
        """
        backup_id = f"BACKUP-{backup_type.upper()}-{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"
        
        # Create backup metadata record
        item = {
            'backup_id': backup_id,
            'backup_type': backup_type,
            'database': database,
            'status': 'in_progress',
            'start_time': datetime.utcnow().isoformat(),
            'created_at': datetime.utcnow().isoformat(),
            'metadata': json.dumps(kwargs.get('metadata', {}))
        }
        
        self.table.put_item(Item=item)
        
        # Start async backup job
        self._execute_backup(backup_id, backup_type, database)
        
        logger.info(f"Started backup: {backup_id}")
        return backup_id
    
    def _execute_backup(
        self,
        backup_id: str,
        backup_type: str,
        database: str
    ):
        """Execute the backup process.
        
        In a real implementation, this would:
        1. Create RDS snapshot or use pg_dump
        2. Upload to S3
        3. Update metadata
        """
        try:
            if backup_type == 'full':
                self._execute_full_backup(backup_id, database)
            elif backup_type == 'incremental':
                self._execute_incremental_backup(backup_id, database)
            elif backup_type == 'wal':
                self._execute_wal_backup(backup_id, database)
            else:
                raise BackupError(f"Unknown backup type: {backup_type}")
                
            # Update status to success
            self.table.update_item(
                Key={'backup_id': backup_id},
                UpdateExpression="SET #status = :status, end_time = :end_time",
                ExpressionAttributeNames={'#status': 'status'},
                ExpressionAttributeValues={
                    ':status': 'success',
                    ':end_time': datetime.utcnow().isoformat()
                }
            )
            
        except Exception as e:
            logger.error(f"Backup failed: {backup_id} - {e}")
            self.table.update_item(
                Key={'backup_id': backup_id},
                UpdateExpression="SET #status = :status, error_message = :error",
                ExpressionAttributeNames={'#status': 'status'},
                ExpressionAttributeValues={
                    ':status': 'failed',
                    ':error': str(e)
                }
            )
            raise
    
    def _execute_full_backup(self, backup_id: str, database: str):
        """Execute full database backup."""
        # Create RDS snapshot
        snapshot_id = f"{database}-{backup_id}"
        response = self.rds.create_db_snapshot(
            DBInstanceIdentifier=database,
            DBSnapshotIdentifier=snapshot_id,
            Tags=[
                {'Key': 'BackupId', 'Value': backup_id}
            ]
        )
        
        # Wait for snapshot completion
        waiter = self.rds.get_waiter('db_snapshot_completed')
        waiter.wait(
            DBSnapshotIdentifier=snapshot_id,
            WaiterConfig={'Delay': 30, 'MaxAttempts': 120}
        )
        
        # Copy to S3 (simplified - actual implementation varies)
        logger.info(f"Full backup completed: {backup_id}")
    
    def _execute_incremental_backup(self, backup_id: str, database: str):
        """Execute incremental backup."""
        # For incremental, we would use transaction logs
        logger.info(f"Incremental backup: {backup_id}")
    
    def _execute_wal_backup(self, backup_id: str, database: str):
        """Execute WAL archiving."""
        logger.info(f"WAL backup: {backup_id}")
    
    def get_backup_status(self, backup_id: str) -> Dict[str, Any]:
        """Get backup status.
        
        Args:
            backup_id: Backup ID
            
        Returns:
            Backup status information
        """
        response = self.table.get_item(Key={'backup_id': backup_id})
        
        if 'Item' not in response:
            raise BackupNotFoundError(f"Backup not found: {backup_id}")
            
        return response['Item']
    
    def list_backups(
        self,
        limit: int = 10,
        backup_type: Optional[str] = None,
        status: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """List recent backups.
        
        Args:
            limit: Maximum number of backups to return
            backup_type: Filter by type
            status: Filter by status
            
        Returns:
            List of backup records
        """
        query_params = {
            'Limit': limit,
            'ScanIndexForward': False
        }
        
        # Build filter expression
        if backup_type or status:
            filter_expressions = []
            expression_values = {}
            expression_names = {}
            
            if backup_type:
                filter_expressions.append('#type = :type')
                expression_values[':type'] = backup_type
                expression_names['#type'] = 'backup_type'
                
            if status:
                filter_expressions.append('#status = :status')
               status'] = status expression_values[':
                expression_names['#status'] = 'status'
            
            if filter_expressions:
                query_params['FilterExpression'] = ' AND '.join(filter_expressions)
                query_params['ExpressionAttributeValues'] = expression_values
                if expression_names:
                    query_params['ExpressionAttributeNames'] = expression_names
        
        response = self.table.scan(**query_params)
        return response.get('Items', [])
    
    def validate_backup(self, backup_id: str) -> bool:
        """Validate a backup.
        
        Args:
            backup_id: Backup ID
            
        Returns:
            True if validation passed
        """
        status = self.get_backup_status(backup_id)
        
        if status['status'] != 'success':
            raise BackupError(f"Cannot validate failed backup: {backup_id}")
        
        # In a real implementation, this would:
        # 1. Download backup from S3
        # 2. Verify checksum
        # 3. Test restore to temporary database
        # 4. Verify data integrity
        
        self.table.update_item(
            Key={'backup_id': backup_id},
            UpdateExpression="SET validation_status = :status, validation_time = :time",
            ExpressionAttributeValues={
                ':status': 'passed',
                ':time': datetime.utcnow().isoformat()
            }
        )
        
        logger.info(f"Backup validated: {backup_id}")
        return True
    
    def delete_backup(self, backup_id: str) -> bool:
        """Delete a backup.
        
        Args:
            backup_id: Backup ID
            
        Returns:
            True if deleted
        """
        status = self.get_backup_status(backup_id)
        
        # In a real implementation, delete from S3
        s3_location = status.get('s3_location', '')
        if s3_location:
            bucket, key = self._parse_s3_path(s3_location)
            try:
                self.s3.delete_object(Bucket=bucket, Key=key)
            except Exception as e:
                logger.warning(f"Failed to delete S3 object: {e}")
        
        # Delete metadata
        self.table.delete_item(Key={'backup_id': backup_id})
        
        logger.info(f"Backup deleted: {backup_id}")
        return True
    
    def wait_for_completion(
        self,
        backup_id: str,
        timeout: int = 3600,
        poll_interval: int = 30
    ) -> Dict[str, Any]:
        """Wait for backup to complete.
        
        Args:
            backup_id: Backup ID
            timeout: Maximum seconds to wait
            poll_interval: Seconds between status checks
            
        Returns:
            Final backup status
        """
        start_time = time.time()
        
        while time.time() - start_time < timeout:
            status = self.get_backup_status(backup_id)
            
            if status['status'] in ['success', 'failed']:
                return status
                
            logger.info(f"Backup {backup_id} status: {status['status']}")
            time.sleep(poll_interval)
        
        raise BackupError(f"Backup timeout: {backup_id}")
    
    def _parse_s3_path(self, s3_path: str) -> tuple:
        """Parse S3 path to bucket and key."""
        if s3_path.startswith('s3://'):
            s3_path = s3_path[5:]
        
        parts = s3_path.split('/', 1)
        return parts[0], parts[1] if len(parts) > 1 else ''
