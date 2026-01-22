#!/usr/bin/env python3
"""
Automated Cleanup Script for Parts Business Finder Platform

This script performs automated cleanup of unused AWS resources with approval workflow:
- Stops unused EC2 instances after warning period
- Deletes unattached EBS volumes after warning period
- Deletes old snapshots
- Archives S3 objects
- Removes old Lambda versions
"""

import boto3
import json
import argparse
import logging
from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional
import sys

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class AutoCleaner:
    """Main class for automated resource cleanup"""

    def __init__(self, region: str = 'us-east-1', dry_run: bool = True):
        self.region = region
        self.dry_run = dry_run
        self.ec2 = boto3.client('ec2', region_name=region)
        self.rds = boto3.client('rds', region_name=region)
        self.lambda_client = boto3.client('lambda', region_name=region)
        self.s3 = boto3.client('s3', region_name=region)
        self.sns = boto3.client('sns', region_name=region)
        self.ssm = boto3.client('ssm', region_name=region)

    def cleanup_ec2_instances(self, environment: str = 'development',
                             cpu_threshold: float = 5.0,
                             days_unused: int = 7,
                             require_approval: bool = True) -> Dict[str, Any]:
        """
        Stop or terminate unused EC2 instances

        Args:
            environment: Target environment (e.g., 'development', 'staging')
            cpu_threshold: CPU utilization threshold
            days_unused: Days unused threshold
            require_approval: Whether to require approval before action

        Returns:
            Cleanup results
        """
        logger.info(f"Checking unused EC2 instances in {environment} environment...")

        results = {
            'stopped': [],
            'terminated': [],
            'skipped': [],
            'errors': []
        }

        # Get instances with tags
        response = self.ec2.describe_instances(
            Filters=[
                {'Name': 'tag:Environment', 'Values': [environment]},
                {'Name': 'instance-state-name', 'Values': ['running']}
            ]
        )

        for reservation in response['Reservations']:
            for instance in reservation['Instances']:
                instance_id = instance['InstanceId']
                instance_type = instance['InstanceType']
                tags = {tag['Key']: tag['Value'] for tag in instance.get('Tags', [])}

                # Check if AutoShutdown is disabled
                if tags.get('AutoShutdown') == 'false':
                    logger.info(f"Skipping {instance_id} - AutoShutdown disabled")
                    results['skipped'].append({
                        'id': instance_id,
                        'reason': 'AutoShutdown disabled'
                    })
                    continue

                # Check utilization
                utilization = self._get_ec2_utilization(instance_id, days_unused)

                if utilization['avg_cpu'] < cpu_threshold:
                    action = 'stop' if tags.get('Criticality') != 'critical' else 'review'

                    if require_approval:
                        # Check for approval
                        approval = self._check_approval(instance_id, action)

                        if not approval:
                            logger.warning(f"No approval for {instance_id}, skipping...")
                            results['skipped'].append({
                                'id': instance_id,
                                'reason': 'No approval'
                            })
                            continue

                    # Perform action
                    if not self.dry_run:
                        try:
                            if action == 'stop':
                                self.ec2.stop_instances(InstanceIds=[instance_id])
                                logger.info(f"Stopped instance {instance_id}")
                                results['stopped'].append(instance_id)
                            elif action == 'terminate':
                                self.ec2.terminate_instances(InstanceIds=[instance_id])
                                logger.info(f"Terminated instance {instance_id}")
                                results['terminated'].append(instance_id)
                        except Exception as e:
                            logger.error(f"Error processing {instance_id}: {e}")
                            results['errors'].append({
                                'id': instance_id,
                                'error': str(e)
                            })
                    else:
                        logger.info(f"[DRY RUN] Would {action} instance {instance_id}")
                        if action == 'stop':
                            results['stopped'].append(instance_id)
                        elif action == 'terminate':
                            results['terminated'].append(instance_id)

        return results

    def cleanup_ebs_volumes(self, days_unused: int = 14,
                           require_approval: bool = True) -> Dict[str, Any]:
        """
        Delete unattached or unused EBS volumes

        Args:
            days_unused: Days unused threshold
            require_approval: Whether to require approval before deletion

        Returns:
            Cleanup results
        """
        logger.info(f"Checking unused EBS volumes (inactive for {days_unused}+ days)...")

        results = {
            'deleted': [],
            'skipped': [],
            'errors': []
        }

        response = self.ec2.describe_volumes(
            Filters=[
                {'Name': 'status', 'Values': ['available']}
            ]
        )

        cutoff_date = datetime.now() - timedelta(days=days_unused)

        for volume in response['Volumes']:
            volume_id = volume['VolumeId']
            size = volume['Size']
            create_time = volume.get('CreateTime', datetime.now())
            tags = {tag['Key']: tag['Value'] for tag in volume.get('Tags', [])}

            # Skip if AutoDelete is disabled
            if tags.get('AutoDelete') == 'false':
                logger.info(f"Skipping {volume_id} - AutoDelete disabled")
                results['skipped'].append({
                    'id': volume_id,
                    'reason': 'AutoDelete disabled'
                })
                continue

            # Check if volume is old enough
            if create_time < cutoff_date.replace(tzinfo=create_time.tzinfo):
                # Create snapshot before deletion (if not dry run)
                if not self.dry_run:
                    try:
                        snapshot = self.ec2.create_snapshot(
                            VolumeId=volume_id,
                            Description=f'Auto-backup before deletion: {volume_id}',
                            TagSpecifications=[
                                {
                                    'ResourceType': 'snapshot',
                                    'Tags': [
                                        {'Key': 'AutoCleanup', 'Value': 'true'},
                                        {'Key': 'OriginalVolumeId', 'Value': volume_id}
                                    ]
                                }
                            ]
                        )
                        logger.info(f"Created snapshot {snapshot['SnapshotId']} for {volume_id}")

                        # Wait for snapshot to complete
                        self.ec2.get_waiter('snapshot_completed').wait(
                            SnapshotIds=[snapshot['SnapshotId']]
                        )

                        # Check approval
                        if require_approval:
                            approval = self._check_approval(volume_id, 'delete')

                            if not approval:
                                logger.warning(f"No approval for {volume_id}, skipping...")
                                results['skipped'].append({
                                    'id': volume_id,
                                    'reason': 'No approval'
                                })
                                continue

                        # Delete volume
                        self.ec2.delete_volume(VolumeId=volume_id)
                        logger.info(f"Deleted volume {volume_id} ({size} GB)")
                        results['deleted'].append(volume_id)

                    except Exception as e:
                        logger.error(f"Error processing {volume_id}: {e}")
                        results['errors'].append({
                            'id': volume_id,
                            'error': str(e)
                        })
                else:
                    logger.info(f"[DRY RUN] Would delete volume {volume_id} ({size} GB)")
                    results['deleted'].append(volume_id)

        return results

    def cleanup_old_snapshots(self, days_old: int = 90) -> Dict[str, Any]:
        """
        Delete old EBS snapshots

        Args:
            days_old: Age threshold for deletion

        Returns:
            Cleanup results
        """
        logger.info(f"Checking for snapshots older than {days_old} days...")

        results = {
            'deleted': [],
            'skipped': [],
            'errors': []
        }

        # Get snapshots owned by this account
        account_id = boto3.client('sts').get_caller_identity()['Account']
        response = self.ec2.describe_snapshots(OwnerIds=[account_id])

        cutoff_date = datetime.now() - timedelta(days=days_old)

        for snapshot in response['Snapshots']:
            snapshot_id = snapshot['SnapshotId']
            start_time = snapshot['StartTime']
            description = snapshot.get('Description', '')
            tags = {tag['Key']: tag['Value'] for tag in snapshot.get('Tags', [])}

            # Skip AMI-related snapshots and auto-cleanup snapshots
            if 'ami-' in description.lower() or tags.get('AutoCleanup') == 'true':
                results['skipped'].append({
                    'id': snapshot_id,
                    'reason': 'AMI or auto-cleanup snapshot'
                })
                continue

            # Check age
            if start_time < cutoff_date.replace(tzinfo=start_time.tzinfo):
                if not self.dry_run:
                    try:
                        self.ec2.delete_snapshot(SnapshotId=snapshot_id)
                        logger.info(f"Deleted snapshot {snapshot_id}")
                        results['deleted'].append(snapshot_id)
                    except Exception as e:
                        logger.error(f"Error deleting {snapshot_id}: {e}")
                        results['errors'].append({
                            'id': snapshot_id,
                            'error': str(e)
                        })
                else:
                    logger.info(f"[DRY RUN] Would delete snapshot {snapshot_id}")
                    results['deleted'].append(snapshot_id)

        return results

    def cleanup_old_lambda_versions(self, keep_versions: int = 3) -> Dict[str, Any]:
        """
        Delete old Lambda function versions (keeping latest N)

        Args:
            keep_versions: Number of versions to keep

        Returns:
            Cleanup results
        """
        logger.info(f"Checking for old Lambda versions (keeping {keep_versions})...")

        results = {
            'deleted': [],
            'skipped': [],
            'errors': []
        }

        # Get all functions
        response = self.lambda_client.list_functions()

        for function in response['Functions']:
            function_name = function['FunctionName']

            try:
                # Get all versions
                versions_response = self.lambda_client.list_versions_by_function(
                    FunctionName=function_name
                )

                versions = sorted(
                    [v for v in versions_response['Versions'] if v['Version'] != '$LATEST'],
                    key=lambda x: datetime.fromisoformat(x['LastModified'].replace('+00:00', 'Z')),
                    reverse=True
                )

                # Delete old versions
                versions_to_delete = versions[keep_versions:]

                for version in versions_to_delete:
                    version_arn = f"{function['FunctionArn']}:{version['Version']}"

                    if not self.dry_run:
                        try:
                            self.lambda_client.delete_function(
                                FunctionName=function_name,
                                Qualifier=version['Version']
                            )
                            logger.info(f"Deleted {function_name} version {version['Version']}")
                            results['deleted'].append(version_arn)
                        except Exception as e:
                            logger.error(f"Error deleting {function_name} v{version['Version']}: {e}")
                            results['errors'].append({
                                'id': version_arn,
                                'error': str(e)
                            })
                    else:
                        logger.info(f"[DRY RUN] Would delete {function_name} version {version['Version']}")
                        results['deleted'].append(version_arn)

            except Exception as e:
                logger.error(f"Error processing {function_name}: {e}")
                results['errors'].append({
                    'id': function_name,
                    'error': str(e)
                })

        return results

    def archive_s3_objects(self, bucket_name: str, days_old: int = 180,
                          archive_class: str = 'GLACIER') -> Dict[str, Any]:
        """
        Archive old S3 objects to Glacier

        Args:
            bucket_name: Bucket name
            days_old: Age threshold for archival
            archive_class: Storage class for archival

        Returns:
            Archival results
        """
        logger.info(f"Archiving objects older than {days_old} days in bucket {bucket_name}...")

        results = {
            'archived': [],
            'skipped': [],
            'errors': []
        }

        # List objects
        paginator = self.s3.get_paginator('list_objects_v2')
        cutoff_date = datetime.now() - timedelta(days=days_old)

        for page in paginator.paginate(Bucket=bucket_name):
            for obj in page.get('Contents', []):
                key = obj['Key']
                last_modified = obj['LastModified']
                size = obj['Size']

                # Skip if already in Glacier
                storage_class = obj.get('StorageClass', 'STANDARD')
                if storage_class.startswith('GLACIER'):
                    results['skipped'].append({
                        'key': key,
                        'reason': 'Already archived'
                    })
                    continue

                # Check age
                if last_modified < cutoff_date.replace(tzinfo=last_modified.tzinfo):
                    if not self.dry_run:
                        try:
                            self.s3.copy_object(
                                CopySource={'Bucket': bucket_name, 'Key': key},
                                Bucket=bucket_name,
                                Key=key,
                                StorageClass=archive_class
                            )
                            logger.info(f"Archived {key} to {archive_class}")
                            results['archived'].append({
                                'key': key,
                                'size': size,
                                'archiveClass': archive_class
                            })
                        except Exception as e:
                            logger.error(f"Error archiving {key}: {e}")
                            results['errors'].append({
                                'key': key,
                                'error': str(e)
                            })
                    else:
                        logger.info(f"[DRY RUN] Would archive {key} to {archive_class}")
                        results['archived'].append({
                            'key': key,
                            'size': size,
                            'archiveClass': archive_class
                        })

        return results

    def send_cleanup_notification(self, results: Dict[str, Any], sns_topic_arn: Optional[str] = None):
        """
        Send cleanup notification via SNS

        Args:
            results: Cleanup results
            sns_topic_arn: SNS topic ARN for notifications
        """
        if not sns_topic_arn:
            logger.info("No SNS topic provided, skipping notification")
            return

        summary = []
        summary.append("AWS Resource Auto-Cleanup Report")
        summary.append("=" * 50)
        summary.append(f"Timestamp: {datetime.now().isoformat()}")
        summary.append(f"Mode: {'DRY RUN' if self.dry_run else 'LIVE'}")
        summary.append("")

        for resource_type, actions in results.items():
            if isinstance(actions, dict):
                summary.append(f"\n{resource_type.upper()}:")
                for action, items in actions.items():
                    if isinstance(items, list) and items:
                        summary.append(f"  {action}: {len(items)} items")

        message = "\n".join(summary)

        try:
            self.sns.publish(
                TopicArn=sns_topic_arn,
                Subject=f"AWS Auto-Cleanup Report - {datetime.now().strftime('%Y-%m-%d')}",
                Message=message
            )
            logger.info("Cleanup notification sent")
        except Exception as e:
            logger.error(f"Failed to send notification: {e}")

    def run_all_cleanup(self, environment: str = 'development') -> Dict[str, Any]:
        """
        Run all cleanup operations

        Args:
            environment: Target environment

        Returns:
            Combined cleanup results
        """
        logger.info(f"Starting cleanup for {environment} environment...")

        results = {
            'timestamp': datetime.now().isoformat(),
            'environment': environment,
            'dryRun': self.dry_run,
            'ec2': self.cleanup_ec2_instances(environment),
            'ebs': self.cleanup_ebs_volumes(),
            'snapshots': self.cleanup_old_snapshots(),
            'lambda': self.cleanup_old_lambda_versions(),
            's3': {}  # Would need specific bucket configuration
        }

        # Summary
        total_actions = 0
        for resource_type, actions in results.items():
            if isinstance(actions, dict) and 'deleted' in actions:
                total_actions += len(actions.get('deleted', []))
                total_actions += len(actions.get('stopped', []))
                total_actions += len(actions.get('archived', []))

        results['summary'] = {
            'totalActions': total_actions
        }

        logger.info(f"Cleanup complete. Total actions: {total_actions}")

        return results

    def _get_ec2_utilization(self, instance_id: str, days: int) -> Dict[str, float]:
        """Get EC2 utilization metrics"""
        cloudwatch = boto3.client('cloudwatch', region_name=self.region)
        end_time = datetime.now()
        start_time = end_time - timedelta(days=days)

        response = cloudwatch.get_metric_statistics(
            Namespace='AWS/EC2',
            MetricName='CPUUtilization',
            Dimensions=[{'Name': 'InstanceId', 'Value': instance_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Average']
        )

        values = [dp['Average'] for dp in response.get('Datapoints', [])]
        return {'avg_cpu': sum(values) / len(values) if values else 0}

    def _check_approval(self, resource_id: str, action: str) -> bool:
        """
        Check if action has been approved

        In production, this would integrate with an approval system.
        For now, we'll check for a parameter in SSM Parameter Store.
        """
        try:
            param_name = f"/autocleanup/approvals/{resource_id}/{action}"
            response = self.ssm.get_parameter(Name=param_name)

            # Check if approval is valid (not expired)
            approval_data = json.loads(response['Parameter']['Value'])
            approved_at = datetime.fromisoformat(approval_data['approvedAt'])
            expiry = approved_at + timedelta(hours=24)

            if datetime.now() < expiry:
                # Delete the parameter after use
                self.ssm.delete_parameter(Name=param_name)
                return True

        except Exception:
            pass

        return False


def main():
    parser = argparse.ArgumentParser(description='Automated AWS resource cleanup')
    parser.add_argument('--region', type=str, default='us-east-1', help='AWS region')
    parser.add_argument('--environment', type=str, default='development', help='Target environment')
    parser.add_argument('--resource-type', type=str,
                        choices=['ec2', 'ebs', 'snapshots', 'lambda', 's3', 'all'],
                        default='all', help='Resource type to clean up')
    parser.add_argument('--dry-run', action='store_true', default=True, help='Dry run mode (no changes)')
    parser.add_argument('--live', action='store_true', help='Run in live mode (makes changes)')
    parser.add_argument('--require-approval', action='store_true', default=True, help='Require approval before actions')
    parser.add_argument('--sns-topic', type=str, help='SNS topic ARN for notifications')
    parser.add_argument('--output', type=str, choices=['json', 'text'], default='json', help='Output format')

    args = parser.parse_args()

    # Set dry run mode
    dry_run = args.dry_run and not args.live
    cleaner = AutoCleaner(region=args.region, dry_run=dry_run)

    if dry_run:
        logger.info("Running in DRY RUN mode - no changes will be made")
    else:
        logger.warning("Running in LIVE mode - changes will be made!")

    try:
        results = {}

        if args.resource_type == 'all':
            results = cleaner.run_all_cleanup(args.environment)
        elif args.resource_type == 'ec2':
            results['ec2'] = cleaner.cleanup_ec2_instances(args.environment)
        elif args.resource_type == 'ebs':
            results['ebs'] = cleaner.cleanup_ebs_volumes()
        elif args.resource_type == 'snapshots':
            results['snapshots'] = cleaner.cleanup_old_snapshots()
        elif args.resource_type == 'lambda':
            results['lambda'] = cleaner.cleanup_old_lambda_versions()
        elif args.resource_type == 's3':
            # Would need bucket name
            logger.error("S3 cleanup requires bucket name via config")
            sys.exit(1)

        # Send notification if SNS topic provided
        if args.sns_topic:
            cleaner.send_cleanup_notification(results, args.sns_topic)

        # Output results
        if args.output == 'json':
            print(json.dumps(results, indent=2, default=str))
        else:
            print("\n" + "=" * 70)
            print("AUTO-CLEANUP RESULTS")
            print("=" * 70)
            print(f"Mode: {'DRY RUN' if dry_run else 'LIVE'}")
            print(f"Environment: {args.environment}")
            print(f"Timestamp: {datetime.now().isoformat()}")
            print()

            for resource_type, actions in results.items():
                if isinstance(actions, dict):
                    print(f"{resource_type.upper()}:")
                    for action, items in actions.items():
                        if isinstance(items, list):
                            print(f"  {action}: {len(items)} items")

    except Exception as e:
        logger.error(f"Error during cleanup: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
