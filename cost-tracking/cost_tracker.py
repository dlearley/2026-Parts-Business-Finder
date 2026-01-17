#!/usr/bin/env python3
"""
Cost Tracking and Monitoring System
Integrates with cloud provider APIs to track and optimize costs
"""

import boto3
import json
import os
import logging
import datetime
from typing import Dict, List, Optional
from dataclasses import dataclass
from prometheus_client import start_http_server, Gauge, Counter
import schedule
import time

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class CostBudget:
    """Budget configuration for different environments"""
    environment: str
    monthly_budget: float
    daily_budget: float
    warning_threshold: float  # Percentage of budget
    critical_threshold: float  # Percentage of budget

# Budget configurations as per specification
BUDGETS = {
    "development": CostBudget("development", 5000.0, 167.0, 0.8, 1.0),
    "staging": CostBudget("staging", 3000.0, 100.0, 0.8, 1.0),
    "production": CostBudget("production", 15000.0, 500.0, 0.8, 1.0),
    "total": CostBudget("total", 23000.0, 767.0, 0.8, 1.0)
}

# Prometheus metrics
cost_gauge = Gauge('cloud_cost_dollars', 'Cloud cost in dollars', ['environment', 'service'])
budget_utilization_gauge = Gauge('budget_utilization_percent', 'Budget utilization percentage', ['environment'])
cost_anomaly_gauge = Gauge('cost_anomaly_detected', 'Cost anomaly detected', ['environment', 'service'])
right_sizing_opportunities_gauge = Gauge('right_sizing_opportunities', 'Right sizing opportunities', ['namespace', 'service'])

class CostTracker:
    """Main cost tracking class"""
    
    def __init__(self):
        self.ce = boto3.client('ce', region_name='us-west-2')
        self.cloudwatch = boto3.client('cloudwatch', region_name='us-west-2')
        self.ec2 = boto3.client('ec2', region_name='us-west-2')
        
    def get_daily_costs(self, start_date: str, end_date: str, granularity: str = 'DAILY') -> Dict:
        """Get daily cost breakdown from Cost Explorer"""
        try:
            response = self.ce.get_cost_and_usage(
                TimePeriod={
                    'Start': start_date,
                    'End': end_date
                },
                Granularity=granularity,
                Metrics=['BlendedCost'],
                GroupBy=[{'Type': 'DIMENSION', 'Key': 'SERVICE'}]
            )
            return response
        except Exception as e:
            logger.error(f"Error fetching costs: {e}")
            return {}
    
    def get_cost_anomalies(self, days: int = 7) -> List[Dict]:
        """Detect cost anomalies using CloudWatch"""
        try:
            end_time = datetime.datetime.now()
            start_time = end_time - datetime.timedelta(days=days)
            
            # Get cost metrics
            response = self.cloudwatch.get_metric_statistics(
                Namespace='AWS/Billing',
                MetricName='EstimatedCharges',
                Dimensions=[
                    {
                        'Name': 'Service',
                        'Value': 'AmazonEC2-Instance'
                    }
                ],
                StartTime=start_time,
                EndTime=end_time,
                Period=86400,  # Daily
                Statistics=['Average']
            )
            
            datapoints = response['Datapoints']
            if len(datapoints) < 2:
                return []
            
            # Calculate anomaly threshold (2 standard deviations)
            values = [dp['Average'] for dp in datapoints]
            mean = sum(values) / len(values)
            variance = sum((x - mean) ** 2 for x in values) / len(values)
            std_dev = variance ** 0.5
            threshold = mean + (2 * std_dev)
            
            anomalies = []
            for dp in datapoints:
                if dp['Average'] > threshold:
                    anomalies.append({
                        'timestamp': dp['Timestamp'],
                        'cost': dp['Average'],
                        'threshold': threshold,
                        'service': 'AmazonEC2-Instance'
                    })
            
            return anomalies
        except Exception as e:
            logger.error(f"Error detecting anomalies: {e}")
            return []
    
    def get_reserved_instance_utilization(self) -> Dict:
        """Get reserved instance utilization"""
        try:
            # Get current EC2 instances
            response = self.ec2.describe_instances()
            
            running_instances = []
            for reservation in response['Reservations']:
                for instance in reservation['Instances']:
                    if instance['State']['Name'] == 'running':
                        running_instances.append(instance)
            
            # Calculate utilization metrics
            total_instances = len(running_instances)
            reserved_like = sum(1 for i in running_instances 
                              if i.get('InstanceLifecycle') == 'scheduled' or 
                                 i.get('TagSpecifications'))
            
            utilization = (reserved_like / max(total_instances, 1)) * 100
            
            return {
                'total_instances': total_instances,
                'reserved_like': reserved_like,
                'utilization_percent': utilization
            }
        except Exception as e:
            logger.error(f"Error getting reserved instance utilization: {e}")
            return {}
    
    def analyze_right_sizing_opportunities(self, prometheus_url: str = 'http://prometheus:9090') -> List[Dict]:
        """Analyze right-sizing opportunities using resource metrics"""
        # This would typically query Prometheus for resource usage data
        # For demo purposes, returning sample data
        opportunities = [
            {
                'namespace': 'production',
                'service': 'api-gateway',
                'current_cpu_request': '500m',
                'current_cpu_usage': '100m',
                'recommended_cpu_request': '200m',
                'potential_savings': 15.0,
                'confidence': 'high'
            },
            {
                'namespace': 'production',
                'service': 'user-service',
                'current_memory_request': '1Gi',
                'current_memory_usage': '400Mi',
                'recommended_memory_request': '512Mi',
                'potential_savings': 8.0,
                'confidence': 'medium'
            }
        ]
        return opportunities
    
    def get_spot_instance_recommendations(self) -> List[Dict]:
        """Get spot instance recommendations"""
        # This would typically use AWS EC2 Spot Instance advisor
        # For demo purposes, returning sample data
        recommendations = [
            {
                'instance_type': 't3.medium',
                'current_price': 0.0416,
                'spot_price': 0.0124,
                'savings_percent': 70.2,
                'availability': 'high',
                'recommended': True
            },
            {
                'instance_type': 't3.large',
                'current_price': 0.0832,
                'spot_price': 0.0248,
                'savings_percent': 70.2,
                'availability': 'medium',
                'recommended': True
            }
        ]
        return recommendations
    
    def check_budget_alerts(self) -> List[Dict]:
        """Check budget utilization and generate alerts"""
        alerts = []
        today = datetime.date.today()
        start_of_month = today.replace(day=1)
        
        try:
            # Get current month costs
            response = self.ce.get_cost_and_usage(
                TimePeriod={
                    'Start': start_of_month.strftime('%Y-%m-%d'),
                    'End': today.strftime('%Y-%m-%d')
                },
                Granularity='MONTHLY',
                Metrics=['BlendedCost']
            )
            
            current_cost = 0.0
            if response['ResultsByTime']:
                current_cost = float(response['ResultsByTime'][0]['Total']['BlendedCost']['Amount'])
            
            # Check each environment budget
            for env, budget in BUDGETS.items():
                if env == 'total':
                    continue
                
                utilization = (current_cost / budget.monthly_budget) * 100
                
                if utilization >= budget.critical_threshold * 100:
                    alerts.append({
                        'level': 'critical',
                        'environment': env,
                        'current_cost': current_cost,
                        'budget': budget.monthly_budget,
                        'utilization': utilization,
                        'message': f'CRITICAL: {env} budget exceeded {utilization:.1f}%'
                    })
                elif utilization >= budget.warning_threshold * 100:
                    alerts.append({
                        'level': 'warning',
                        'environment': env,
                        'current_cost': current_cost,
                        'budget': budget.monthly_budget,
                        'utilization': utilization,
                        'message': f'WARNING: {env} budget at {utilization:.1f}%'
                    })
                
                # Update Prometheus metrics
                cost_gauge.labels(environment=env, service='total').set(current_cost)
                budget_utilization_gauge.labels(environment=env).set(utilization)
            
            return alerts
        except Exception as e:
            logger.error(f"Error checking budget alerts: {e}")
            return []
    
    def generate_cost_report(self, period: str = 'weekly') -> Dict:
        """Generate comprehensive cost report"""
        try:
            end_date = datetime.date.today()
            if period == 'weekly':
                start_date = end_date - datetime.timedelta(days=7)
            elif period == 'monthly':
                start_date = end_date.replace(day=1)
            else:
                start_date = end_date - datetime.timedelta(days=30)
            
            # Get cost breakdown
            costs = self.get_daily_costs(
                start_date.strftime('%Y-%m-%d'),
                end_date.strftime('%Y-%m-%d')
            )
            
            # Get anomalies
            anomalies = self.get_cost_anomalies()
            
            # Get right-sizing opportunities
            right_sizing = self.analyze_right_sizing_opportunities()
            
            # Get spot recommendations
            spot_recommendations = self.get_spot_instance_recommendations()
            
            # Get reserved instance utilization
            reserved_util = self.get_reserved_instance_utilization()
            
            # Get budget alerts
            budget_alerts = self.check_budget_alerts()
            
            report = {
                'period': period,
                'start_date': start_date.strftime('%Y-%m-%d'),
                'end_date': end_date.strftime('%Y-%m-%d'),
                'cost_breakdown': costs,
                'cost_anomalies': anomalies,
                'right_sizing_opportunities': right_sizing,
                'spot_recommendations': spot_recommendations,
                'reserved_instance_utilization': reserved_util,
                'budget_alerts': budget_alerts,
                'generated_at': datetime.datetime.now().isoformat()
            }
            
            return report
        except Exception as e:
            logger.error(f"Error generating cost report: {e}")
            return {}

def main():
    """Main execution function"""
    tracker = CostTracker()
    
    # Start Prometheus metrics server
    start_http_server(8000)
    logger.info("Started Prometheus metrics server on port 8000")
    
    # Schedule cost analysis
    def run_analysis():
        logger.info("Running cost analysis...")
        
        # Check budget alerts
        alerts = tracker.check_budget_alerts()
        for alert in alerts:
            logger.warning(f"Budget Alert: {alert['message']}")
        
        # Get cost anomalies
        anomalies = tracker.get_cost_anomalies()
        for anomaly in anomalies:
            cost_anomaly_gauge.labels(
                environment='production',
                service=anomaly['service']
            ).set(1)
            logger.warning(f"Cost anomaly detected: {anomaly}")
        
        # Get right-sizing opportunities
        opportunities = tracker.analyze_right_sizing_opportunities()
        for opp in opportunities:
            right_sizing_opportunities_gauge.labels(
                namespace=opp['namespace'],
                service=opp['service']
            ).set(1)
            logger.info(f"Right-sizing opportunity: {opp['service']} - ${opp['potential_savings']}/month")
        
        logger.info("Cost analysis completed")
    
    # Schedule daily analysis
    schedule.every().day.at("09:00").do(run_analysis)
    
    # Run initial analysis
    run_analysis()
    
    # Keep the service running
    logger.info("Cost tracking service started")
    while True:
        schedule.run_pending()
        time.sleep(60)  # Check every minute

if __name__ == "__main__":
    main()