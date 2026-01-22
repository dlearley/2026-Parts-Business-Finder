#!/usr/bin/env python3
"""
Cost Analysis Script for Parts Business Finder Platform

This script analyzes AWS costs across all services and provides:
- Cost breakdown by service and category
- Cost attribution by tags
- Benchmarking against industry standards
- Identification of cost anomalies
- Recommendations for optimization
"""

import boto3
import json
import argparse
from datetime import datetime, timedelta
from typing import Dict, List, Any
import sys


class CostAnalyzer:
    """Main cost analysis class"""

    def __init__(self, region: str = 'us-east-1'):
        self.region = region
        self.ce_client = boto3.client('ce', region_name=region)
        self.cloudwatch = boto3.client('cloudwatch', region_name=region)

    def get_cost_breakdown(self, start_date: str, end_date: str) -> Dict[str, Any]:
        """
        Get comprehensive cost breakdown by service category

        Args:
            start_date: Start date in YYYY-MM-DD format
            end_date: End date in YYYY-MM-DD format

        Returns:
            Cost breakdown dictionary
        """
        result = {
            "compute": {"total": 0, "byService": {}, "percentage": 0},
            "storage": {"total": 0, "byService": {}, "percentage": 0},
            "networking": {"total": 0, "dataTransfer": 0, "loadBalancers": 0, "percentage": 0},
            "database": {"total": 0, "byType": {}, "percentage": 0},
            "cdn": {"total": 0, "byProvider": {}, "percentage": 0},
            "monitoring": {"total": 0, "percentage": 0},
            "other": {"total": 0, "byService": {}, "percentage": 0},
            "total": 0
        }

        # Get costs by service
        services_response = self._get_costs_by_service(start_date, end_date)
        total_cost = sum(item['Amount']['Amount'] for item in services_response)
        result['total'] = float(total_cost)

        # Categorize services
        for item in services_response:
            service = item['Keys'][0]
            cost = float(item['Amount']['Amount'])
            category = self._categorize_service(service)

            if category in result:
                result[category]['total'] += cost
                result[category]['percentage'] = (result[category]['total'] / total_cost * 100) if total_cost > 0 else 0

                # Add specific service breakdown
                if 'byService' in result[category]:
                    result[category]['byService'][service] = cost
                elif category == 'networking':
                    if 'Transfer' in service:
                        result[category]['dataTransfer'] += cost
                    elif 'LoadBalancer' in service:
                        result[category]['loadBalancers'] += cost
                elif category == 'database':
                    db_type = self._get_database_type(service)
                    result[category]['byType'][db_type] = result[category]['byType'].get(db_type, 0) + cost
                elif category == 'cdn':
                    provider = self._get_cdn_provider(service)
                    result[category]['byProvider'][provider] = result[category]['byProvider'].get(provider, 0) + cost
            else:
                result['other']['total'] += cost
                result['other']['byService'][service] = cost
                result['other']['percentage'] = (result['other']['total'] / total_cost * 100) if total_cost > 0 else 0

        return result

    def get_cost_by_tag(self, start_date: str, end_date: str, tag_key: str) -> Dict[str, float]:
        """
        Get costs broken down by a specific tag

        Args:
            start_date: Start date in YYYY-MM-DD format
            end_date: End date in YYYY-MM-DD format
            tag_key: Tag key to group by (e.g., 'Environment', 'Project')

        Returns:
            Dictionary mapping tag values to costs
        """
        result = {}

        response = self.ce_client.get_cost_and_usage(
            TimePeriod={'Start': start_date, 'End': end_date},
            Granularity='MONTHLY',
            Metrics=['UnblendedCost'],
            GroupBy=[{'Type': 'TAG', 'Key': tag_key}]
        )

        for result_by_time in response['ResultsByTime']:
            for group in result_by_time['Groups']:
                tag_value = group['Keys'][0] if group['Keys'][0] != 'No TagValue' else 'Untagged'
                cost = float(group['Metrics']['UnblendedCost']['Amount'])
                result[tag_value] = result.get(tag_value, 0) + cost

        return result

    def get_cost_anomalies(self, days: int = 30) -> List[Dict[str, Any]]:
        """
        Detect cost anomalies based on historical data

        Args:
            days: Number of days to look back for baseline

        Returns:
            List of detected anomalies
        """
        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)

        anomalies = []

        # Get daily costs
        daily_costs = self._get_daily_costs(start_date.strftime('%Y-%m-%d'), end_date.strftime('%Y-%m-%d'))

        if not daily_costs:
            return anomalies

        # Calculate average and standard deviation for first (days-7) days
        baseline_days = days - 7
        baseline_costs = [item['Amount'] for item in daily_costs[:baseline_days]]
        avg_cost = sum(baseline_costs) / len(baseline_costs)
        std_dev = (sum((x - avg_cost) ** 2 for x in baseline_costs) / len(baseline_costs)) ** 0.5

        # Check for anomalies in last 7 days
        for item in daily_costs[baseline_days:]:
            cost = item['Amount']
            if cost > avg_cost + 2 * std_dev:  # 2 standard deviations
                anomalies.append({
                    'date': item['Date'],
                    'cost': cost,
                    'average': avg_cost,
                    'deviation': ((cost - avg_cost) / avg_cost * 100) if avg_cost > 0 else 0,
                    'severity': 'HIGH' if cost > avg_cost + 3 * std_dev else 'MEDIUM'
                })

        return anomalies

    def generate_benchmark_report(self, start_date: str, end_date: str) -> Dict[str, Any]:
        """
        Generate benchmarking report against industry standards

        Args:
            start_date: Start date in YYYY-MM-DD format
            end_date: End date in YYYY-MM-DD format

        Returns:
            Benchmark report with comparisons
        """
        breakdown = self.get_cost_breakdown(start_date, end_date)

        # Industry benchmarks (as percentages of total compute cost)
        industry_benchmarks = {
            'compute_percentage': 45,
            'storage_percentage': 15,
            'database_percentage': 20,
            'networking_percentage': 10,
            'cdn_percentage': 5,
            'other_percentage': 5
        }

        report = {
            'industryComparison': {},
            'recommendations': []
        }

        for category, benchmark in industry_benchmarks.items():
            current_value = breakdown.get(category.replace('_percentage', ''), {}).get('percentage', 0)
            variance = current_value - benchmark

            report['industryComparison'][category] = {
                'current': round(current_value, 2),
                'benchmark': benchmark,
                'variance': round(variance, 2),
                'status': 'ON_TRACK' if abs(variance) < 5 else ('HIGH' if variance > 5 else 'LOW')
            }

            # Generate recommendations
            if variance > 10:
                report['recommendations'].append({
                    'category': category,
                    'type': 'REDUCE',
                    'message': f"{category.replace('_', ' ').title()} costs are {variance:.1f}% above industry benchmark. Review optimization opportunities."
                })
            elif variance < -10:
                report['recommendations'].append({
                    'category': category,
                    'type': 'REVIEW',
                    'message': f"{category.replace('_', ' ').title()} costs are {abs(variance):.1f}% below industry benchmark. Verify accuracy."
                })

        return report

    def get_instance_utilization_report(self) -> List[Dict[str, Any]]:
        """
        Get EC2 instance utilization data for right-sizing recommendations

        Returns:
            List of instances with utilization data and recommendations
        """
        ec2 = boto3.client('ec2', region_name=self.region)
        instances = []

        # Get all running instances
        response = ec2.describe_instances(Filters=[{'Name': 'instance-state-name', 'Values': ['running']}])

        for reservation in response['Reservations']:
            for instance in reservation['Instances']:
                instance_id = instance['InstanceId']
                instance_type = instance['InstanceType']

                # Get CloudWatch metrics for CPU utilization
                metrics = self._get_instance_metrics(instance_id)

                # Get tags
                tags = {tag['Key']: tag['Value'] for tag in instance.get('Tags', [])}

                # Generate recommendation
                avg_cpu = metrics.get('avg_cpu', 0)
                avg_memory = metrics.get('avg_memory', 0)  # May need CloudWatch agent

                recommendation = self._generate_instance_recommendation(instance_type, avg_cpu, avg_memory)

                instances.append({
                    'instanceId': instance_id,
                    'instanceType': instance_type,
                    'region': instance['Placement']['AvailabilityZone'][:-1],
                    'tags': tags,
                    'cpuUtilization': round(avg_cpu, 2),
                    'memoryUtilization': round(avg_memory, 2),
                    'monthlyCost': self._estimate_instance_cost(instance_type),
                    'recommendation': recommendation
                })

        return instances

    def generate_optimization_report(self, start_date: str, end_date: str) -> Dict[str, Any]:
        """
        Generate comprehensive cost optimization report

        Args:
            start_date: Start date in YYYY-MM-DD format
            end_date: End date in YYYY-MM-DD format

        Returns:
            Optimization report with recommendations
        """
        breakdown = self.get_cost_breakdown(start_date, end_date)
        anomalies = self.get_cost_anomalies()
        benchmark_report = self.generate_benchmark_report(start_date, end_date)
        instance_report = self.get_instance_utilization_report()

        # Calculate potential savings
        potential_savings = {
            'ec2_rightsizing': 0,
            'reserved_instances': 0,
            'storage_optimization': 0,
            'lambda_optimization': 0,
            'cleanup_unused': 0,
            'total': 0
        }

        # EC2 right-sizing savings
        for instance in instance_report:
            if instance['recommendation']['type'] in ['DOWNSIZE', 'UPGRADE']:
                potential_savings['ec2_rightsizing'] += instance['recommendation'].get('monthlySavings', 0)

        # Reserved instance savings (30% of on-demand compute costs)
        potential_savings['reserved_instances'] = breakdown['compute']['total'] * 0.30

        # Storage optimization savings (20% of storage costs)
        potential_savings['storage_optimization'] = breakdown['storage']['total'] * 0.20

        total_savings = sum(potential_savings.values())
        potential_savings['total'] = total_savings

        return {
            'period': {'start': start_date, 'end': end_date},
            'costBreakdown': breakdown,
            'anomalies': anomalies,
            'benchmarkReport': benchmark_report,
            'instanceRecommendations': instance_report,
            'potentialSavings': potential_savings,
            'generatedAt': datetime.now().isoformat()
        }

    def _get_costs_by_service(self, start_date: str, end_date: str) -> List[Dict]:
        """Helper method to get costs by service"""
        response = self.ce_client.get_cost_and_usage(
            TimePeriod={'Start': start_date, 'End': end_date},
            Granularity='MONTHLY',
            Metrics=['UnblendedCost'],
            GroupBy=[{'Type': 'DIMENSION', 'Key': 'SERVICE'}]
        )

        costs = []
        for result_by_time in response['ResultsByTime']:
            for group in result_by_time['Groups']:
                costs.append({
                    'Keys': group['Keys'],
                    'Amount': group['Metrics']['UnblendedCost']
                })

        return costs

    def _categorize_service(self, service: str) -> str:
        """Categorize AWS service"""
        compute_services = ['Amazon EC2', 'AWS Lambda', 'Amazon ECS', 'Amazon EKS', 'AWS Fargate']
        storage_services = ['Amazon S3', 'Amazon EBS', 'Amazon EFS', 'Amazon Glacier']
        networking_services = ['Amazon VPC', 'AWS Direct Connect', 'Amazon CloudFront', 'Elastic Load Balancing']
        database_services = ['Amazon RDS', 'Amazon DynamoDB', 'Amazon ElastiCache', 'Amazon DocumentDB']
        monitoring_services = ['Amazon CloudWatch', 'AWS X-Ray']

        if any(s in service for s in compute_services):
            return 'compute'
        elif any(s in service for s in storage_services):
            return 'storage'
        elif any(s in service for s in networking_services):
            return 'networking'
        elif any(s in service for s in database_services):
            return 'database'
        elif any(s in service for s in monitoring_services):
            return 'monitoring'
        elif 'CloudFront' in service or 'CloudFlare' in service:
            return 'cdn'
        else:
            return 'other'

    def _get_database_type(self, service: str) -> str:
        """Extract database type from service name"""
        if 'RDS' in service:
            return 'postgresql'
        elif 'DynamoDB' in service:
            return 'mongodb'
        elif 'ElastiCache' in service:
            return 'redis'
        else:
            return 'other'

    def _get_cdn_provider(self, service: str) -> str:
        """Extract CDN provider from service name"""
        if 'CloudFront' in service:
            return 'cloudfront'
        else:
            return 'cloudflare'

    def _get_daily_costs(self, start_date: str, end_date: str) -> List[Dict[str, Any]]:
        """Get daily cost data"""
        response = self.ce_client.get_cost_and_usage(
            TimePeriod={'Start': start_date, 'End': end_date},
            Granularity='DAILY',
            Metrics=['UnblendedCost']
        )

        daily_costs = []
        for result_by_time in response['ResultsByTime']:
            daily_costs.append({
                'Date': result_by_time['TimePeriod']['Start'],
                'Amount': float(result_by_time['Metrics']['UnblendedCost']['Amount'])
            })

        return daily_costs

    def _get_instance_metrics(self, instance_id: str) -> Dict[str, float]:
        """Get CloudWatch metrics for an instance"""
        end_time = datetime.now()
        start_time = end_time - timedelta(days=7)

        # CPU Utilization
        cpu_response = self.cloudwatch.get_metric_statistics(
            Namespace='AWS/EC2',
            MetricName='CPUUtilization',
            Dimensions=[{'Name': 'InstanceId', 'Value': instance_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600,  # 1 hour
            Statistics=['Average']
        )

        cpu_values = [dp['Average'] for dp in cpu_response['Datapoints']]
        avg_cpu = sum(cpu_values) / len(cpu_values) if cpu_values else 0

        return {
            'avg_cpu': avg_cpu,
            'avg_memory': 0  # Would require CloudWatch agent
        }

    def _generate_instance_recommendation(self, instance_type: str, cpu: float, memory: float) -> Dict[str, Any]:
        """Generate instance right-sizing recommendation"""
        # Instance type mapping for downsize/upgrade recommendations
        size_order = ['nano', 'micro', 'small', 'medium', 'large', 'xlarge', '2xlarge', '4xlarge', '8xlarge', '12xlarge', '16xlarge']

        family = ''.join([c for c in instance_type if not c.isdigit() or c == '.'])
        current_size = None

        for size in reversed(size_order):
            if size in instance_type:
                current_size = size
                break

        if not current_size:
            return {'type': 'NO_CHANGE', 'message': 'Cannot determine instance size'}

        current_index = size_order.index(current_size)

        if cpu < 30 and memory < 40:
            # Downsize
            if current_index > 1:
                new_size = size_order[current_index - 2]
                new_type = instance_type.replace(current_size, new_size)
                return {
                    'type': 'DOWNSIZE',
                    'message': f'Consider downsizing from {instance_type} to {new_type}',
                    'recommendedType': new_type,
                    'monthlySavings': round(self._estimate_instance_cost(instance_type) * 0.5, 2)
                }
        elif cpu > 80 or memory > 80:
            # Upgrade
            if current_index < len(size_order) - 1:
                new_size = size_order[current_index + 1]
                new_type = instance_type.replace(current_size, new_size)
                return {
                    'type': 'UPGRADE',
                    'message': f'Consider upgrading from {instance_type} to {new_type}',
                    'recommendedType': new_type
                }

        return {'type': 'NO_CHANGE', 'message': 'Current instance size is appropriate'}

    def _estimate_instance_cost(self, instance_type: str) -> float:
        """Estimate monthly instance cost (on-demand, us-east-1)"""
        # Simplified pricing estimates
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

        # Get base type
        base_type = instance_type.split('.')[0]

        # Try to match exact type first
        if instance_type in pricing:
            return pricing[instance_type]

        # Fall back to base type with size
        for size in ['2xlarge', '4xlarge', 'xlarge', 'large', 'medium', 'small', 'micro', 'nano']:
            if size in base_type:
                family = base_type.replace(size, '').replace('.', '')
                lookup_key = f"{family}.{size}"
                if lookup_key in pricing:
                    return pricing[lookup_key]

        return 100.0  # Default estimate


def main():
    parser = argparse.ArgumentParser(description='Analyze AWS costs for the Parts Business Finder platform')
    parser.add_argument('--start-date', type=str, help='Start date in YYYY-MM-DD format (default: 6 months ago)')
    parser.add_argument('--end-date', type=str, help='End date in YYYY-MM-DD format (default: today)')
    parser.add_argument('--region', type=str, default='us-east-1', help='AWS region (default: us-east-1)')
    parser.add_argument('--output', type=str, choices=['json', 'text'], default='json', help='Output format')
    parser.add_argument('--tag', type=str, help='Analyze costs by this tag')

    args = parser.parse_args()

    # Set default dates
    end_date = args.end_date or datetime.now().strftime('%Y-%m-%d')
    if not args.start_date:
        start_date = (datetime.now() - timedelta(days=180)).strftime('%Y-%m-%d')
    else:
        start_date = args.start_date

    # Initialize analyzer
    analyzer = CostAnalyzer(region=args.region)

    try:
        if args.tag:
            # Analyze costs by tag
            costs_by_tag = analyzer.get_cost_by_tag(start_date, end_date, args.tag)

            if args.output == 'json':
                print(json.dumps(costs_by_tag, indent=2))
            else:
                print(f"\nCosts by {args.tag}:")
                print("=" * 50)
                for tag_value, cost in sorted(costs_by_tag.items(), key=lambda x: x[1], reverse=True):
                    print(f"  {tag_value}: ${cost:.2f}")
        else:
            # Generate full optimization report
            report = analyzer.generate_optimization_report(start_date, end_date)

            if args.output == 'json':
                print(json.dumps(report, indent=2, default=str))
            else:
                print("\n" + "=" * 70)
                print("COST OPTIMIZATION REPORT")
                print("=" * 70)
                print(f"\nPeriod: {start_date} to {end_date}")
                print(f"Total Cost: ${report['costBreakdown']['total']:.2f}")

                print("\nCost Breakdown:")
                print("-" * 70)
                for category, data in report['costBreakdown'].items():
                    if isinstance(data, dict) and 'total' in data:
                        print(f"  {category.title()}: ${data['total']:.2f} ({data['percentage']:.1f}%)")

                print(f"\nPotential Monthly Savings: ${report['potentialSavings']['total']:.2f}")
                print("-" * 70)
                for category, savings in report['potentialSavings'].items():
                    if category != 'total' and savings > 0:
                        print(f"  {category.replace('_', ' ').title()}: ${savings:.2f}")

    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
