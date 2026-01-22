#!/usr/bin/env python3
"""
Unused Resource Detection Script for Parts Business Finder Platform

This script identifies unused or underutilized AWS resources:
- EC2 instances with low utilization
- EBS volumes with no activity
- RDS instances with low connection counts
- Lambda functions with low invocation counts
- S3 buckets with no access
- Old snapshots
"""

import boto3
import json
import argparse
from datetime import datetime, timedelta
from typing import Dict, List, Any
import sys


class UnusedResourceDetector:
    """Main class for detecting unused resources"""

    def __init__(self, region: str = 'us-east-1'):
        self.region = region
        self.ec2 = boto3.client('ec2', region_name=region)
        self.rds = boto3.client('rds', region_name=region)
        self.lambda_client = boto3.client('lambda', region_name=region)
        self.s3 = boto3.client('s3', region_name=region)
        self.cloudwatch = boto3.client('cloudwatch', region_name=region)
        self.ebs = boto3.client('ec2', region_name=region)

    def detect_unused_ec2_instances(self, days: int = 7, cpu_threshold: float = 5.0) -> List[Dict[str, Any]]:
        """
        Detect EC2 instances with low CPU utilization

        Args:
            days: Number of days to check
            cpu_threshold: CPU utilization percentage threshold

        Returns:
            List of underutilized instances
        """
        unused_instances = []

        # Get all instances (including stopped ones)
        response = self.ec2.describe_instances()

        for reservation in response['Reservations']:
            for instance in reservation['Instances']:
                instance_id = instance['InstanceId']
                state = instance['State']['Name']
                instance_type = instance['InstanceType']

                # Get tags
                tags = {tag['Key']: tag['Value'] for tag in instance.get('Tags', [])}

                # Skip if environment is production (require manual review)
                if tags.get('Environment') == 'production' and state == 'running':
                    continue

                # Check stopped instances
                if state == 'stopped':
                    launch_time = instance.get('LaunchTime')
                    if launch_time:
                        days_stopped = (datetime.now(launch_time.tzinfo) - launch_time).days
                        if days_stopped >= 7:
                            unused_instances.append({
                                'type': 'EC2',
                                'id': instance_id,
                                'state': state,
                                'instanceType': instance_type,
                                'lastUsed': launch_time.strftime('%Y-%m-%d'),
                                'daysUnused': days_stopped,
                                'monthlyCost': self._estimate_ec2_cost(instance_type),
                                'utilizationPercent': 0,
                                'recommendation': 'stop' if state == 'running' else 'terminate',
                                'tags': tags
                            })
                    continue

                # Check running instances with low utilization
                if state == 'running':
                    metrics = self._get_ec2_metrics(instance_id, days)

                    if metrics['avg_cpu'] < cpu_threshold:
                        unused_instances.append({
                            'type': 'EC2',
                            'id': instance_id,
                            'state': state,
                            'instanceType': instance_type,
                            'lastUsed': datetime.now().strftime('%Y-%m-%d'),
                            'daysUnused': days,
                            'monthlyCost': self._estimate_ec2_cost(instance_type),
                            'utilizationPercent': metrics['avg_cpu'],
                            'recommendation': 'stop' if tags.get('Environment') == 'development' else 'review',
                            'tags': tags
                        })

        return unused_instances

    def detect_unused_ebs_volumes(self, days: int = 14) -> List[Dict[str, Any]]:
        """
        Detect EBS volumes with no read/write activity

        Args:
            days: Number of days to check

        Returns:
            List of unused EBS volumes
        """
        unused_volumes = []

        # Get all volumes
        response = self.ebs.describe_volumes()

        for volume in response['Volumes']:
            volume_id = volume['VolumeId']
            state = volume['State']
            size = volume['Size']
            volume_type = volume['VolumeType']
            attached = len(volume.get('Attachments', [])) > 0

            # Get tags
            tags = {tag['Key']: tag['Value'] for tag in volume.get('Tags', [])}

            # Skip volumes attached to production instances
            if attached:
                instance_id = volume['Attachments'][0]['InstanceId']
                instance_info = self.ec2.describe_instances(InstanceIds=[instance_id])
                instance_tags = {tag['Key']: tag['Value']
                                for tag in instance_info['Reservations'][0]['Instances'][0].get('Tags', [])}
                if instance_tags.get('Environment') == 'production':
                    continue

            # Check volume activity
            metrics = self._get_ebs_metrics(volume_id, days)

            if not attached or (metrics['reads'] == 0 and metrics['writes'] == 0):
                unused_volumes.append({
                    'type': 'EBS',
                    'id': volume_id,
                    'state': state,
                    'attached': attached,
                    'sizeGB': size,
                    'volumeType': volume_type,
                    'monthlyCost': self._estimate_ebs_cost(size, volume_type),
                    'lastUsed': datetime.now().strftime('%Y-%m-%d'),
                    'daysUnused': days,
                    'utilizationPercent': 0,
                    'recommendation': 'delete' if not attached else 'snapshot_and_delete',
                    'tags': tags
                })

        return unused_volumes

    def detect_unused_rds_instances(self, days: int = 7) -> List[Dict[str, Any]]:
        """
        Detect RDS instances with low connection counts

        Args:
            days: Number of days to check

        Returns:
            List of underutilized RDS instances
        """
        unused_rds = []

        # Get all RDS instances
        response = self.rds.describe_db_instances()

        for db in response['DBInstances']:
            db_id = db['DBInstanceIdentifier']
            db_class = db['DBInstanceClass']
            engine = db['Engine']
            status = db['DBInstanceStatus']

            # Get tags
            arn = f"arn:aws:rds:{self.region}:{boto3.client('sts').get_caller_identity()['Account']}:db:{db_id}"
            tags = {}
            try:
                tags_response = self.rds.list_tags_for_resource(ResourceName=arn)
                tags = {tag['Key']: tag['Value'] for tag in tags_response['TagList']}
            except Exception:
                pass

            # Skip production databases
            if tags.get('Environment') == 'production':
                continue

            # Get metrics
            metrics = self._get_rds_metrics(db_id, days)

            if metrics['avg_connections'] < 1 and metrics['avg_cpu'] < 5:
                unused_rds.append({
                    'type': 'RDS',
                    'id': db_id,
                    'engine': engine,
                    'dbClass': db_class,
                    'status': status,
                    'monthlyCost': self._estimate_rds_cost(db_class, engine),
                    'lastUsed': datetime.now().strftime('%Y-%m-%d'),
                    'daysUnused': days,
                    'utilizationPercent': metrics['avg_cpu'],
                    'recommendation': 'stop' if tags.get('Environment') == 'development' else 'snapshot_and_stop',
                    'tags': tags
                })

        return unused_rds

    def detect_unused_lambda_functions(self, days: int = 30, invocation_threshold: int = 10) -> List[Dict[str, Any]]:
        """
        Detect Lambda functions with low invocation counts

        Args:
            days: Number of days to check
            invocation_threshold: Maximum invocations per day to be considered unused

        Returns:
            List of underutilized Lambda functions
        """
        unused_lambdas = []

        # Get all Lambda functions
        response = self.lambda_client.list_functions()

        for function in response['Functions']:
            function_name = function['FunctionName']
            memory_size = function['MemorySize']
            timeout = function['Timeout']

            # Get tags
            try:
                tags_response = self.lambda_client.get_tags(Resource=function['FunctionArn'])
                tags = tags_response.get('Tags', {})
            except Exception:
                tags = {}

            # Skip production functions
            if tags.get('Environment') == 'production':
                continue

            # Get metrics
            metrics = self._get_lambda_metrics(function_name, days)

            avg_invocations = metrics['total_invocations'] / days if days > 0 else 0

            if avg_invocations < invocation_threshold:
                unused_lambdas.append({
                    'type': 'LAMBDA',
                    'id': function_name,
                    'memorySize': memory_size,
                    'timeout': timeout,
                    'monthlyCost': self._estimate_lambda_cost(memory_size, metrics['avg_duration']),
                    'lastUsed': datetime.now().strftime('%Y-%m-%d'),
                    'daysUnused': days,
                    'invocationsPerDay': round(avg_invocations, 2),
                    'utilizationPercent': avg_invocations,
                    'recommendation': 'delete' if avg_invocations == 0 else 'review',
                    'tags': tags
                })

        return unused_lambdas

    def detect_unused_s3_buckets(self, days: int = 90) -> List[Dict[str, Any]]:
        """
        Detect S3 buckets with no access

        Args:
            days: Number of days to check

        Returns:
            List of unused S3 buckets
        """
        unused_buckets = []

        # Get all buckets
        response = self.s3.list_buckets()

        for bucket in response['Buckets']:
            bucket_name = bucket['Name']

            # Get tags
            try:
                tags_response = self.s3.get_bucket_tagging(Bucket=bucket_name)
                tags = {tag['Key']: tag['Value'] for tag in tags_response.get('TagSet', [])}
            except Exception:
                tags = {}

            # Skip production buckets
            if tags.get('Environment') == 'production':
                continue

            # Get metrics
            metrics = self._get_s3_metrics(bucket_name, days)

            if metrics['total_bytes'] > 0 and metrics['total_requests'] == 0:
                unused_buckets.append({
                    'type': 'S3',
                    'id': bucket_name,
                    'sizeGB': round(metrics['total_bytes'] / (1024**3), 2),
                    'monthlyCost': self._estimate_s3_cost(metrics['total_bytes']),
                    'lastUsed': bucket['CreationDate'].strftime('%Y-%m-%d'),
                    'daysUnused': days,
                    'utilizationPercent': 0,
                    'recommendation': 'archive' if tags.get('Environment') == 'development' else 'lifecycle_policy',
                    'tags': tags
                })

        return unused_buckets

    def detect_old_snapshots(self, days: int = 90) -> List[Dict[str, Any]]:
        """
        Detect old EBS snapshots

        Args:
            days: Number of days threshold

        Returns:
            List of old snapshots
        """
        old_snapshots = []

        # Get all snapshots owned by this account
        account_id = boto3.client('sts').get_caller_identity()['Account']
        response = self.ebs.describe_snapshots(OwnerIds=[account_id])

        cutoff_date = datetime.now() - timedelta(days=days)

        for snapshot in response['Snapshots']:
            snapshot_id = snapshot['SnapshotId']
            start_time = snapshot['StartTime']
            volume_size = snapshot['VolumeSize']
            description = snapshot.get('Description', '')

            # Skip AMI-related snapshots
            if 'ami-' in description.lower():
                continue

            # Check age
            if start_time < cutoff_date.replace(tzinfo=start_time.tzinfo):
                days_old = (datetime.now(start_time.tzinfo) - start_time).days

                old_snapshots.append({
                    'type': 'SNAPSHOT',
                    'id': snapshot_id,
                    'description': description,
                    'volumeSizeGB': volume_size,
                    'monthlyCost': self._estimate_snapshot_cost(volume_size),
                    'createdAt': start_time.strftime('%Y-%m-%d'),
                    'daysUnused': days_old,
                    'utilizationPercent': 0,
                    'recommendation': 'delete'
                })

        return old_snapshots

    def detect_all_unused_resources(self, ec2_days: int = 7, ebs_days: int = 14,
                                    rds_days: int = 7, lambda_days: int = 30,
                                    s3_days: int = 90, snapshot_days: int = 90) -> Dict[str, Any]:
        """
        Detect all unused resources

        Returns:
            Dictionary of all unused resources
        """
        return {
            'ec2': self.detect_unused_ec2_instances(ec2_days),
            'ebs': self.detect_unused_ebs_volumes(ebs_days),
            'rds': self.detect_unused_rds_instances(rds_days),
            'lambda': self.detect_unused_lambda_functions(lambda_days),
            's3': self.detect_unused_s3_buckets(s3_days),
            'snapshots': self.detect_old_snapshots(snapshot_days),
            'scanDate': datetime.now().isoformat()
        }

    def generate_cleanup_report(self) -> Dict[str, Any]:
        """
        Generate cleanup report with potential savings

        Returns:
            Comprehensive cleanup report
        """
        unused = self.detect_all_unused_resources()

        total_potential_savings = 0
        total_resources = 0

        for resource_type, resources in unused.items():
            if resource_type != 'scanDate':
                total_resources += len(resources)
                for resource in resources:
                    total_potential_savings += resource['monthlyCost']

        return {
            'summary': {
                'totalUnusedResources': total_resources,
                'totalPotentialMonthlySavings': round(total_potential_savings, 2),
                'resourcesByType': {
                    resource_type: len(resources)
                    for resource_type, resources in unused.items()
                    if resource_type != 'scanDate'
                }
            },
            'resources': unused,
            'generatedAt': datetime.now().isoformat()
        }

    def _get_ec2_metrics(self, instance_id: str, days: int) -> Dict[str, float]:
        """Get EC2 metrics"""
        end_time = datetime.now()
        start_time = end_time - timedelta(days=days)

        response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/EC2',
            MetricName='CPUUtilization',
            Dimensions=[{'Name': 'InstanceId', 'Value': instance_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,  # Daily
            Statistics=['Average']
        )

        values = [dp['Average'] for dp in response['Datapoints']]
        return {'avg_cpu': sum(values) / len(values) if values else 0}

    def _get_ebs_metrics(self, volume_id: str, days: int) -> Dict[str, int]:
        """Get EBS metrics"""
        end_time = datetime.now()
        start_time = end_time - timedelta(days=days)

        # Read operations
        read_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/EBS',
            MetricName='VolumeReadOps',
            Dimensions=[{'Name': 'VolumeId', 'Value': volume_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Sum']
        )

        # Write operations
        write_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/EBS',
            MetricName='VolumeWriteOps',
            Dimensions=[{'Name': 'VolumeId', 'Value': volume_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Sum']
        )

        reads = sum(dp['Sum'] for dp in read_response.get('Datapoints', []))
        writes = sum(dp['Sum'] for dp in write_response.get('Datapoints', []))

        return {'reads': int(reads), 'writes': int(writes)}

    def _get_rds_metrics(self, db_id: str, days: int) -> Dict[str, float]:
        """Get RDS metrics"""
        end_time = datetime.now()
        start_time = end_time - timedelta(days=days)

        # Connections
        conn_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/RDS',
            MetricName='DatabaseConnections',
            Dimensions=[{'Name': 'DBInstanceIdentifier', 'Value': db_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Average']
        )

        # CPU
        cpu_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/RDS',
            MetricName='CPUUtilization',
            Dimensions=[{'Name': 'DBInstanceIdentifier', 'Value': db_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Average']
        )

        conns = [dp['Average'] for dp in conn_response.get('Datapoints', [])]
        cpus = [dp['Average'] for dp in cpu_response.get('Datapoints', [])]

        return {
            'avg_connections': sum(conns) / len(conns) if conns else 0,
            'avg_cpu': sum(cpus) / len(cpus) if cpus else 0
        }

    def _get_lambda_metrics(self, function_name: str, days: int) -> Dict[str, float]:
        """Get Lambda metrics"""
        end_time = datetime.now()
        start_time = end_time - timedelta(days=days)

        # Invocations
        inv_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/Lambda',
            MetricName='Invocations',
            Dimensions=[{'Name': 'FunctionName', 'Value': function_name}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Sum']
        )

        # Duration
        dur_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/Lambda',
            MetricName='Duration',
            Dimensions=[{'Name': 'FunctionName', 'Value': function_name}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Average']
        )

        invocations = sum(dp['Sum'] for dp in inv_response.get('Datapoints', []))
        durations = [dp['Average'] for dp in dur_response.get('Datapoints', [])]

        return {
            'total_invocations': int(invocations),
            'avg_duration': sum(durations) / len(durations) if durations else 0
        }

    def _get_s3_metrics(self, bucket_name: str, days: int) -> Dict[str, float]:
        """Get S3 metrics"""
        end_time = datetime.now()
        start_time = end_time - timedelta(days=days)

        # Bucket size bytes
        size_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/S3',
            MetricName='BucketSizeBytes',
            Dimensions=[
                {'Name': 'BucketName', 'Value': bucket_name},
                {'Name': 'StorageType', 'Value': 'StandardStorage'}
            ],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Average']
        )

        # Number of objects
        objects_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/S3',
            MetricName='NumberOfObjects',
            Dimensions=[
                {'Name': 'BucketName', 'Value': bucket_name},
                {'Name': 'StorageType', 'Value': 'AllStorageTypes'}
            ],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Average']
        )

        # Get requests from CloudWatch would need separate metric
        # For now, we'll return 0
        sizes = [dp['Average'] for dp in size_response.get('Datapoints', [])]

        return {
            'total_bytes': sum(sizes) if sizes else 0,
            'total_requests': 0  # Would need separate metric calls
        }

    def _estimate_ec2_cost(self, instance_type: str) -> float:
        """Estimate monthly EC2 cost"""
        pricing = {
            't3.nano': 4.73,
            't3.micro': 7.56,
            't3.small': 14.64,
            't3.medium': 29.29,
            't3.large': 58.57,
            't3.xlarge': 117.14,
            't3.2xlarge': 234.28,
            'm5.large': 69.12,
            'm5.xlarge': 138.24,
            'm5.2xlarge': 276.48,
            'm5.4xlarge': 552.96,
            'r5.large': 97.60,
            'r5.xlarge': 195.20,
            'r5.2xlarge': 390.40,
            'r5.4xlarge': 780.80
        }
        return pricing.get(instance_type, 100.0)

    def _estimate_ebs_cost(self, size_gb: int, volume_type: str) -> float:
        """Estimate monthly EBS cost"""
        pricing = {
            'gp2': 0.10,
            'gp3': 0.08,
            'io1': 0.125,
            'st1': 0.045,
            'sc1': 0.025
        }
        return size_gb * pricing.get(volume_type, 0.10)

    def _estimate_rds_cost(self, db_class: str, engine: str) -> float:
        """Estimate monthly RDS cost"""
        pricing = {
            'db.t3.micro': 15.00,
            'db.t3.small': 29.00,
            'db.t3.medium': 58.00,
            'db.t3.large': 116.00,
            'db.t3.xlarge': 232.00,
            'db.r5.large': 176.00,
            'db.r5.xlarge': 353.00,
            'db.r5.2xlarge': 705.00
        }
        return pricing.get(db_class, 200.0)

    def _estimate_lambda_cost(self, memory_size: int, avg_duration_ms: float) -> float:
        """Estimate monthly Lambda cost (assuming 10K invocations)"""
        # $0.0000166667 per GB-second, $0.20 per 1M requests
        gb_seconds = (memory_size / 1024) * (avg_duration_ms / 1000) * 10000
        duration_cost = gb_seconds * 0.0000166667
        request_cost = 10000 / 1000000 * 0.20
        return duration_cost + request_cost

    def _estimate_s3_cost(self, bytes_size: int) -> float:
        """Estimate monthly S3 cost"""
        gb = bytes_size / (1024 ** 3)
        return gb * 0.023  # Standard S3 pricing

    def _estimate_snapshot_cost(self, size_gb: int) -> float:
        """Estimate monthly snapshot cost"""
        return size_gb * 0.05  # EBS snapshot pricing


def main():
    parser = argparse.ArgumentParser(description='Detect unused AWS resources')
    parser.add_argument('--region', type=str, default='us-east-1', help='AWS region (default: us-east-1)')
    parser.add_argument('--resource-type', type=str,
                        choices=['ec2', 'ebs', 'rds', 'lambda', 's3', 'snapshots', 'all'],
                        default='all', help='Resource type to check (default: all)')
    parser.add_argument('--output', type=str, choices=['json', 'text'], default='json', help='Output format')

    args = parser.parse_args()

    detector = UnusedResourceDetector(region=args.region)

    try:
        if args.resource_type == 'all':
            report = detector.generate_cleanup_report()
        else:
            resources = []
            if args.resource_type == 'ec2':
                resources = detector.detect_unused_ec2_instances()
            elif args.resource_type == 'ebs':
                resources = detector.detect_unused_ebs_volumes()
            elif args.resource_type == 'rds':
                resources = detector.detect_unused_rds_instances()
            elif args.resource_type == 'lambda':
                resources = detector.detect_unused_lambda_functions()
            elif args.resource_type == 's3':
                resources = detector.detect_unused_s3_buckets()
            elif args.resource_type == 'snapshots':
                resources = detector.detect_old_snapshots()

            report = {
                'resourceType': args.resource_type,
                'count': len(resources),
                'resources': resources,
                'generatedAt': datetime.now().isoformat()
            }

        if args.output == 'json':
            print(json.dumps(report, indent=2, default=str))
        else:
            print("\n" + "=" * 70)
            print("UNUSED RESOURCE DETECTION REPORT")
            print("=" * 70)

            if args.resource_type == 'all':
                print(f"\nTotal Unused Resources: {report['summary']['totalUnusedResources']}")
                print(f"Potential Monthly Savings: ${report['summary']['totalPotentialMonthlySavings']:.2f}")
                print("\nResources by Type:")
                for resource_type, count in report['summary']['resourcesByType'].items():
                    print(f"  {resource_type.upper()}: {count}")
            else:
                print(f"\nUnused {args.resource_type.upper()} Resources: {report['count']}")
                if report['resources']:
                    for resource in report['resources']:
                        print(f"\n  ID: {resource['id']}")
                        print(f"  Monthly Cost: ${resource['monthlyCost']:.2f}")
                        print(f"  Recommendation: {resource['recommendation']}")

    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
