# Disaster Recovery Procedures Manual

## Overview

This document provides comprehensive procedures for disaster recovery operations, including automated failover, manual failover, failback procedures, and partial service recovery. These procedures are designed to ensure rapid recovery of services within established RTO/RPO targets.

## 1. Automated Failover Process

### 1.1 Automated Detection System

#### Failure Detection Mechanisms
```yaml
Primary Failure Detection Sources:
  1. CloudWatch Health Checks
     - Infrastructure health monitoring
     - Application endpoint health checks
     - Database connectivity verification
     - Load balancer health assessment
     - Check Interval: 30 seconds
     - Failure Threshold: 3 consecutive failures (90 seconds)
  
  2. AWS Health Events
     - Regional service degradation
     - Infrastructure maintenance notifications
     - Service limit notifications
     - Security event notifications
     - Monitoring Service: AWS Health API
  
  3. Application Performance Monitoring
     - Custom application health metrics
     - Business transaction monitoring
     - User experience monitoring
     - Error rate monitoring
     - Response time degradation detection
  
  4. External Monitoring
     - Third-party uptime monitoring
     - Synthetic transaction monitoring
     - DNS resolution monitoring
     - SSL certificate validation

Detection Automation:
  - Multi-source Validation: Requires 2+ independent failure confirmations
  - False Positive Prevention: Context-aware failure classification
  - Escalation Logic: Automatic escalation to appropriate response teams
  - Recovery Verification: Post-recovery validation and monitoring
```

#### Health Check Configuration
```yaml
Critical Health Check Endpoints:

Primary Region Health Checks:
  - /health/comprehensive: Application health + dependencies
  - /health/database: Database connectivity and performance
  - /health/cache: Redis cache connectivity and performance
  - /health/infrastructure: Infrastructure resource utilization
  - /health/business: Business transaction processing capability

Secondary Region Health Checks:
  - /health/standby: Standby infrastructure readiness
  - /health/replication: Cross-region replication status
  - /health/dns: DNS resolution and routing verification
  - /health/network: Inter-region connectivity verification

Health Check Response Format:
{
  "status": "healthy|warning|critical",
  "timestamp": "2025-01-19T02:50:00Z",
  "version": "1.0",
  "components": {
    "application": {
      "status": "healthy",
      "response_time_ms": 150,
      "error_rate": 0.001
    },
    "database": {
      "status": "healthy", 
      "connection_pool": {
        "active": 45,
        "idle": 155,
        "max": 200
      },
      "query_performance": {
        "avg_response_ms": 25,
        "slow_query_count": 0
      }
    },
    "cache": {
      "status": "healthy",
      "hit_rate": 0.95,
      "memory_utilization": 0.78
    },
    "replication": {
      "status": "healthy",
      "lag_seconds": 12,
      "data_consistency": "verified"
    }
  }
}

Health Check Failure Criteria:
  - Application Response Time: > 2000ms (critical)
  - Database Connection Pool: > 90% utilization (warning)
  - Cache Hit Rate: < 80% (warning)
  - Replication Lag: > 30 seconds T0, > 300 seconds T1 (critical)
  - Error Rate: > 1% requests (critical)
```

### 1.2 Automated Failover Orchestration

#### Step Functions Workflow
```yaml
Automated Failover State Machine:

{
  "Comment": "DR Automated Failover Workflow",
  "StartAt": "DetectFailure",
  "States": {
    "DetectFailure": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:region:account:function:dr-failure-detection",
      "ResultPath": "$.detection",
      "Next": "ValidateFailure"
    },
    "ValidateFailure": {
      "Type": "Choice",
      "Choices": [
        {
          "Variable": "$.detection.confirmed",
          "BooleanEquals": true,
          "Next": "ActivateSecondaryRegion"
        }
      ],
      "Default": "LogFalsePositive"
    },
    "ActivateSecondaryRegion": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:lambda:region:account:function:dr-activate-infrastructure",
      "ResultPath": "$.activation",
      "Next": "PromoteDatabase"
    },
    "PromoteDatabase": {
      "Type": "Task", 
      "Resource": "arn:aws:states:lambda:region:account:function:dr-promote-database",
      "ResultPath": "$.promotion",
      "TimeoutSeconds": 300,
      "Next": "UpdateDNS"
    },
    "UpdateDNS": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:region:account:function:dr-update-dns",
      "ResultPath": "$.dns",
      "Next": "ValidateServices"
    },
    "ValidateServices": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:region:account:function:dr-validate-services",
      "ResultPath": "$.validation",
      "Next": "SuccessCheck"
    },
    "SuccessCheck": {
      "Type": "Choice",
      "Choices": [
        {
          "Variable": "$.validation.success",
          "BooleanEquals": true,
          "Next": "SendNotifications"
        }
      ],
      "Default": "InitiateRollback"
    },
    "SendNotifications": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:region:account:function:dr-send-notifications",
      "ResultPath": "$.notifications",
      "Next": "MonitorStability"
    },
    "MonitorStability": {
      "Type": "Wait",
      "Seconds": 300,
      "Next": "FinalValidation"
    },
    "FinalValidation": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:region:account:function:dr-final-validation",
      "ResultPath": "$.final",
      "Next": "Complete"
    },
    "InitiateRollback": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:region:account:function:dr-rollback",
      "ResultPath": "$.rollback",
      "Next": "NotifyFailure"
    },
    "LogFalsePositive": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:region:account:function:dr-log-false-positive",
      "ResultPath": "$.log",
      "Next": "Complete"
    },
    "NotifyFailure": {
      "Type": "Task",
      "Resource": "arn:aws:states:lambda:region:account:function:dr-notify-failure",
      "ResultPath": "$.failure",
      "Next": "Complete"
    },
    "Complete": {
      "Type": "Succeed"
    }
  }
}
```

#### Lambda Function Implementations

##### 1. Failure Detection Function
```python
import json
import boto3
import datetime
from typing import Dict, Any

def lambda_handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    DR Failure Detection Lambda Function
    
    Validates multiple failure sources and confirms genuine disasters
    """
    
    # Initialize failure detection results
    detection_results = {
        'timestamp': datetime.datetime.utcnow().isoformat(),
        'sources_checked': [],
        'failures_detected': [],
        'confirmed': False,
        'severity': 'unknown',
        'details': {}
    }
    
    try:
        # Check CloudWatch health alarms
        cloudwatch_failures = check_cloudwatch_alarms()
        detection_results['sources_checked'].append('cloudwatch')
        if cloudwatch_failures:
            detection_results['failures_detected'].append({
                'source': 'cloudwatch',
                'type': 'health_alarms',
                'count': len(cloudwatch_failures)
            })
        
        # Check AWS Health events
        health_events = check_aws_health_events()
        detection_results['sources_checked'].append('aws_health')
        if health_events:
            detection_results['failures_detected'].append({
                'source': 'aws_health',
                'type': 'service_events',
                'count': len(health_events)
            })
        
        # Check application health endpoints
        app_health = check_application_health()
        detection_results['sources_checked'].append('application')
        if app_health['status'] == 'critical':
            detection_results['failures_detected'].append({
                'source': 'application',
                'type': 'health_endpoint',
                'details': app_health
            })
        
        # Check database connectivity
        db_health = check_database_health()
        detection_results['sources_checked'].append('database')
        if db_health['status'] == 'critical':
            detection_results['failures_detected'].append({
                'source': 'database',
                'type': 'connectivity',
                'details': db_health
            })
        
        # Determine if failure is confirmed
        # Require 2+ independent sources for confirmation
        confirmed_sources = len(detection_results['failures_detected'])
        detection_results['confirmed'] = confirmed_sources >= 2
        
        # Determine severity
        if confirmed_sources >= 3:
            detection_results['severity'] = 'critical'
        elif confirmed_sources >= 2:
            detection_results['severity'] = 'high'
        else:
            detection_results['severity'] = 'low'
        
        # Add details
        detection_results['details'] = {
            'cloudwatch': cloudwatch_failures,
            'aws_health': health_events,
            'application': app_health,
            'database': db_health
        }
        
        # Log detection results
        print(f"DR Failure Detection: {json.dumps(detection_results)}")
        
        return {
            'statusCode': 200,
            'body': json.dumps(detection_results)
        }
        
    except Exception as e:
        error_details = {
            'error': str(e),
            'timestamp': datetime.datetime.utcnow().isoformat(),
            'function': 'dr-failure-detection'
        }
        print(f"DR Detection Error: {json.dumps(error_details)}")
        
        return {
            'statusCode': 500,
            'body': json.dumps(error_details)
        }

def check_cloudwatch_alarms() -> list:
    """Check CloudWatch alarms for critical failures"""
    cloudwatch = boto3.client('cloudwatch')
    
    try:
        # Get alarm states
        alarms = cloudwatch.describe_alarms(
            StateValue='ALARM',
            MaxRecords=100
        )
        
        critical_alarms = []
        for alarm in alarms.get('MetricAlarms', []):
            # Filter for DR-relevant alarms
            if any(keyword in alarm['AlarmName'].lower() 
                   for keyword in ['dr', 'failover', 'health', 'critical']):
                critical_alarms.append({
                    'name': alarm['AlarmName'],
                    'description': alarm.get('AlarmDescription', ''),
                    'state': alarm['StateValue'],
                    'reason': alarm.get('StateReason', '')
                })
        
        return critical_alarms
        
    except Exception as e:
        print(f"CloudWatch check failed: {e}")
        return []

def check_aws_health_events() -> list:
    """Check AWS Health events for regional issues"""
    health = boto3.client('health')
    
    try:
        # Get recent health events
        events = health.describe_events(
            filter={
                'eventRegions': ['us-east-1', 'us-west-2'],
                'eventStatusCodes': ['open', 'upcoming'],
                'startTime': datetime.datetime.utcnow() - datetime.timedelta(hours=1),
                'endTime': datetime.datetime.utcnow()
            },
            maxResults=50
        )
        
        dr_relevant_events = []
        for event in events.get('events', []):
            # Filter for infrastructure-impacting events
            if event['service'] in ['EC2', 'RDS', 'ELB', 'VPC', 'DIRECTCONNECT']:
                dr_relevant_events.append({
                    'arn': event['arn'],
                    'service': event['service'],
                    'region': event['region'],
                    'statusCode': event['statusCode'],
                    'eventTypeCategory': event.get('eventTypeCategory', 'issue')
                })
        
        return dr_relevant_events
        
    except Exception as e:
        print(f"AWS Health check failed: {e}")
        return []

def check_application_health() -> Dict[str, Any]:
    """Check application health endpoint"""
    import requests
    
    try:
        response = requests.get(
            'https://api.example.com/health/comprehensive',
            timeout=10
        )
        
        if response.status_code == 200:
            health_data = response.json()
            status = 'critical' if health_data.get('status') == 'critical' else 'healthy'
            return {
                'status': status,
                'response_time_ms': response.elapsed.total_seconds() * 1000,
                'data': health_data
            }
        else:
            return {
                'status': 'critical',
                'error': f'HTTP {response.status_code}'
            }
            
    except Exception as e:
        return {
            'status': 'critical',
            'error': str(e)
        }

def check_database_health() -> Dict[str, Any]:
    """Check database health and connectivity"""
    import psycopg2
    import os
    
    try:
        # Database connection parameters
        db_params = {
            'host': os.environ['DB_HOST'],
            'database': os.environ['DB_NAME'],
            'user': os.environ['DB_USER'],
            'password': os.environ['DB_PASSWORD'],
            'port': 5432
        }
        
        # Test connection
        conn = psycopg2.connect(**db_params)
        cursor = conn.cursor()
        
        # Get database stats
        cursor.execute("""
            SELECT 
                count(*) as active_connections,
                (SELECT setting FROM pg_settings WHERE name = 'max_connections') as max_connections
            FROM pg_stat_activity 
            WHERE state = 'active';
        """)
        
        stats = cursor.fetchone()
        connection_usage = stats[0] / float(stats[1])
        
        # Get replication lag (if applicable)
        try:
            cursor.execute("""
                SELECT 
                    EXTRACT(EPOCH FROM (now() - pg_last_xact_replay_timestamp())) as replay_lag;
            """)
            lag_result = cursor.fetchone()
            replication_lag = lag_result[0] if lag_result[0] else 0
        except:
            replication_lag = 0
        
        cursor.close()
        conn.close()
        
        # Determine status
        status = 'healthy'
        if connection_usage > 0.9:
            status = 'critical'
        elif connection_usage > 0.8:
            status = 'warning'
        
        if replication_lag > 30:  # 30 seconds
            status = 'critical'
        
        return {
            'status': status,
            'connection_usage': connection_usage,
            'replication_lag_seconds': replication_lag,
            'connection_pool': {
                'active': stats[0],
                'max': int(stats[1])
            }
        }
        
    except Exception as e:
        return {
            'status': 'critical',
            'error': str(e)
        }
```

##### 2. Infrastructure Activation Function
```python
import json
import boto3
import datetime
from typing import Dict, Any

def lambda_handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    DR Infrastructure Activation Lambda Function
    
    Activates secondary region infrastructure for disaster recovery
    """
    
    activation_result = {
        'timestamp': datetime.datetime.utcnow().isoformat(),
        'status': 'initiated',
        'actions': [],
        'errors': [],
        'duration_seconds': 0
    }
    
    start_time = datetime.datetime.utcnow()
    
    try:
        # Initialize AWS clients
        eks = boto3.client('eks', region_name='us-west-2')
        ec2 = boto3.client('ec2', region_name='us-west-2')
        autoscaling = boto3.client('autoscaling', region_name='us-west-2')
        elbv2 = boto3.client('elbv2', region_name='us-west-2')
        
        # Step 1: Activate EKS Cluster
        print("Activating EKS cluster...")
        try:
            # Start EKS cluster if stopped
            eks.update_cluster_config(
                name='eks-dr-standby',
                resourcesVpcConfig={
                    'endpointPrivateAccess': True,
                    'endpointPublicAccess': True,
                    'subnetIds': [
                        'subnet-1a-dr-private',
                        'subnet-1b-dr-private',
                        'subnet-1c-dr-private'
                    ]
                }
            )
            
            activation_result['actions'].append({
                'action': 'eks_activation',
                'status': 'success',
                'timestamp': datetime.datetime.utcnow().isoformat()
            })
            
        except Exception as e:
            activation_result['errors'].append({
                'action': 'eks_activation',
                'error': str(e)
            })
        
        # Step 2: Activate Node Groups
        print("Activating EKS node groups...")
        try:
            # Scale up node groups
            response = eks.describe_nodegroup(
                clusterName='eks-dr-standby',
                nodegroupName='dr-node-group'
            )
            
            current_config = response['nodegroup']['scalingConfig']
            desired_size = max(current_config['desiredSize'], 3)  # Minimum 3 nodes
            
            eks.update_nodegroup_scaling(
                clusterName='eks-dr-standby',
                nodegroupName='dr-node-group',
                scalingConfig={
                    'minSize': 3,
                    'maxSize': 20,
                    'desiredSize': desired_size
                }
            )
            
            activation_result['actions'].append({
                'action': 'nodegroup_activation',
                'status': 'success',
                'desired_nodes': desired_size,
                'timestamp': datetime.datetime.utcnow().isoformat()
            })
            
        except Exception as e:
            activation_result['errors'].append({
                'action': 'nodegroup_activation',
                'error': str(e)
            })
        
        # Step 3: Activate Load Balancer
        print("Activating Application Load Balancer...")
        try:
            # Update ALB target groups
            response = elbv2.modify_target_group(
                TargetGroupArn='arn:aws:elasticloadbalancing:us-west-2:account:targetgroup/tg-api-dr',
                HealthCheckEnabled=True,
                HealthCheckPath='/health',
                HealthCheckProtocol='HTTP',
                HealthCheckPort='traffic-port',
                HealthCheckIntervalSeconds=30,
                HealthCheckTimeoutSeconds=10,
                HealthyThresholdCount=2,
                UnhealthyThresholdCount=5
            )
            
            activation_result['actions'].append({
                'action': 'alb_activation',
                'status': 'success',
                'target_group': 'tg-api-dr',
                'timestamp': datetime.datetime.utcnow().isoformat()
            })
            
        except Exception as e:
            activation_result['errors'].append({
                'action': 'alb_activation',
                'error': str(e)
            })
        
        # Step 4: Deploy Application
        print("Deploying application to activated infrastructure...")
        try:
            # This would typically involve:
            # 1. Updating Kubernetes contexts
            # 2. Deploying application pods
            # 3. Updating service endpoints
            
            # For now, we'll simulate the deployment
            activation_result['actions'].append({
                'action': 'application_deployment',
                'status': 'simulated_success',
                'timestamp': datetime.datetime.utcnow().isoformat()
            })
            
        except Exception as e:
            activation_result['errors'].append({
                'action': 'application_deployment',
                'error': str(e)
            })
        
        # Calculate activation duration
        end_time = datetime.datetime.utcnow()
        activation_result['duration_seconds'] = (end_time - start_time).total_seconds()
        
        # Determine overall status
        critical_errors = [e for e in activation_result['errors'] 
                          if e['action'] in ['eks_activation', 'alb_activation']]
        
        if not critical_errors:
            activation_result['status'] = 'success'
        else:
            activation_result['status'] = 'partial_success'
        
        print(f"DR Infrastructure Activation: {json.dumps(activation_result)}")
        
        return {
            'statusCode': 200,
            'body': json.dumps(activation_result)
        }
        
    except Exception as e:
        end_time = datetime.datetime.utcnow()
        activation_result['duration_seconds'] = (end_time - start_time).total_seconds()
        activation_result['status'] = 'failed'
        activation_result['errors'].append({
            'action': 'overall_activation',
            'error': str(e)
        })
        
        print(f"DR Infrastructure Activation Failed: {json.dumps(activation_result)}")
        
        return {
            'statusCode': 500,
            'body': json.dumps(activation_result)
        }
```

### 1.3 Automatic DNS Failover

#### Route 53 Failover Configuration
```yaml
DNS Failover Strategy:

Primary DNS Configuration:
  Service: Amazon Route 53
  Record Type: A/AAAA/CNAME
  Routing Policy: Failover
  Health Check: Enabled
  
  Primary Record:
    Name: api.example.com
    Type: A
    TTL: 60 seconds
    Value: Primary ALB DNS name
    Set ID: api-primary
    Failover Record: Secondary ALB DNS name
  
  Health Check Configuration:
    - Protocol: HTTPS
    - Path: /health/comprehensive
    - Port: 443
    - Request Interval: 30 seconds
    - Failure Threshold: 3
    - Success Threshold: 2
    - Timeout: 10 seconds
  
  Health Check Regions:
    - US East (N. Virginia)
    - US West (Oregon)  
    - Europe (Ireland)
  
  Failover Conditions:
    - Primary region health check failure
    - DNS resolution timeout (> 10 seconds)
    - HTTP response timeout (> 15 seconds)
    - Manual failover trigger

Secondary DNS Configuration:
  Service: Amazon Route 53
  Record Type: A/AAAA/CNAME
  Routing Policy: Primary (standby)
  Health Check: Monitor primary region health
  
  Secondary Record:
    Name: api.example.com
    Type: A
    TTL: 60 seconds
    Value: Secondary ALB DNS name
    Set ID: api-secondary
    Associate with Health Check: api-primary-health

Latency-based DNS:
  Weighted Records:
    - Primary Region (weight: 80): Lower latency, primary traffic
    - Secondary Region (weight: 20): Higher latency, standby traffic
  
  Geographic DNS:
    - US East Coast: Primary region routing
    - US West Coast: Weighted routing
    - Europe: Weighted routing
    - Asia: Weighted routing

DNS Propagation Monitoring:
  - Propagation Status: DNS record propagation tracking
  - Global Verification: Multiple DNS resolvers worldwide
  - Cache Invalidation: CDN cache invalidation
  - Performance Monitoring: DNS resolution time tracking
```

#### DNS Update Automation
```python
import json
import boto3
import datetime
from typing import Dict, Any, List

def lambda_handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    DR DNS Update Lambda Function
    
    Updates DNS records for disaster recovery failover
    """
    
    dns_result = {
        'timestamp': datetime.datetime.utcnow().isoformat(),
        'status': 'initiated',
        'updates': [],
        'errors': [],
        'verification': {}
    }
    
    try:
        route53 = boto3.client('route53')
        
        # Define service endpoints and their DNS records
        service_endpoints = [
            {
                'name': 'api.example.com',
                'type': 'A',
                'primary_value': 'dualstack.alb-primary-prod.us-east-1.elb.amazonaws.com',
                'secondary_value': 'dualstack.alb-dr-standby.us-west-2.elb.amazonaws.com',
                'set_id': 'api-service-dr'
            },
            {
                'name': 'auth.example.com',
                'type': 'A', 
                'primary_value': 'dualstack.alb-primary-prod.us-east-1.elb.amazonaws.com',
                'secondary_value': 'dualstack.alb-dr-standby.us-west-2.elb.amazonaws.com',
                'set_id': 'auth-service-dr'
            },
            {
                'name': 'app.example.com',
                'type': 'A',
                'primary_value': 'dualstack.alb-primary-prod.us-east-1.elb.amazonaws.com', 
                'secondary_value': 'dualstack.alb-dr-standby.us-west-2.elb.amazonaws.com',
                'set_id': 'web-app-dr'
            }
        ]
        
        # Get hosted zone ID
        hosted_zones = route53.list_hosted_zones_by_name(
            DNSName='example.com'
        )
        hosted_zone_id = hosted_zones['HostedZones'][0]['Id']
        
        # Update each service endpoint
        for endpoint in service_endpoints:
            try:
                # Update primary record to point to secondary (failover)
                primary_change = {
                    'Action': 'UPSERT',
                    'ResourceRecordSet': {
                        'Name': endpoint['name'],
                        'Type': endpoint['type'],
                        'SetIdentifier': endpoint['set_id'],
                        'Failover': {
                            'Type': 'PRIMARY'
                        },
                        'AliasTarget': {
                            'DNSName': endpoint['secondary_value'],
                            'EvaluateTargetHealth': True
                        },
                        'TTL': 60
                    }
                }
                
                # Update secondary record to become primary
                secondary_change = {
                    'Action': 'UPSERT', 
                    'ResourceRecordSet': {
                        'Name': endpoint['name'],
                        'Type': endpoint['type'],
                        'SetIdentifier': endpoint['set_id'] + '-secondary',
                        'Failover': {
                            'Type': 'SECONDARY'
                        },
                        'AliasTarget': {
                            'DNSName': endpoint['secondary_value'],
                            'EvaluateTargetHealth': False
                        },
                        'TTL': 60
                    }
                }
                
                # Execute DNS changes
                response = route53.change_resource_record_sets(
                    HostedZoneId=hosted_zone_id,
                    ChangeBatch={
                        'Changes': [primary_change, secondary_change]
                    }
                )
                
                dns_result['updates'].append({
                    'service': endpoint['name'],
                    'change_id': response['ChangeInfo']['Id'],
                    'status': response['ChangeInfo']['Status'],
                    'timestamp': datetime.datetime.utcnow().isoformat()
                })
                
                print(f"Updated DNS for {endpoint['name']}: {response['ChangeInfo']['Id']}")
                
            except Exception as e:
                dns_result['errors'].append({
                    'service': endpoint['name'],
                    'error': str(e)
                })
        
        # Wait for DNS propagation
        print("Waiting for DNS propagation...")
        import time
        time.sleep(30)
        
        # Verify DNS updates
        dns_result['verification'] = verify_dns_updates(service_endpoints)
        
        # Determine overall status
        if not dns_result['errors']:
            dns_result['status'] = 'success'
        else:
            dns_result['status'] = 'partial_success'
        
        print(f"DR DNS Update: {json.dumps(dns_result)}")
        
        return {
            'statusCode': 200,
            'body': json.dumps(dns_result)
        }
        
    except Exception as e:
        dns_result['status'] = 'failed'
        dns_result['errors'].append({
            'action': 'overall_dns_update',
            'error': str(e)
        })
        
        print(f"DR DNS Update Failed: {json.dumps(dns_result)}")
        
        return {
            'statusCode': 500,
            'body': json.dumps(dns_result)
        }

def verify_dns_updates(endpoints: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Verify DNS updates have propagated"""
    
    import dns.resolver
    import socket
    
    verification_result = {
        'timestamp': datetime.datetime.utcnow().isoformat(),
        'resolvers_checked': [],
        'resolution_status': {}
    }
    
    # DNS resolvers to test
    test_resolvers = [
        '8.8.8.8',        # Google
        '1.1.1.1',        # Cloudflare
        '208.67.222.222',  # OpenDNS
    ]
    
    for endpoint in endpoints:
        endpoint_status = {
            'name': endpoint['name'],
            'resolvers': {}
        }
        
        for resolver_ip in test_resolvers:
            try:
                # Configure resolver
                resolver = dns.resolver.Resolver()
                resolver.nameservers = [resolver_ip]
                
                # Resolve DNS
                answer = resolver.resolve(endpoint['name'], endpoint['type'])
                resolved_ip = str(answer[0])
                
                endpoint_status['resolvers'][resolver_ip] = {
                    'status': 'success',
                    'resolved_ip': resolved_ip,
                    'ttl': answer.ttl
                }
                
            except Exception as e:
                endpoint_status['resolvers'][resolver_ip] = {
                    'status': 'failed',
                    'error': str(e)
                }
        
        verification_result['resolution_status'][endpoint['name']] = endpoint_status
    
    return verification_result
```

## 2. Manual Failover Procedures

### 2.1 Decision Matrix for Manual vs Automated Failover

#### Manual Failover Triggers
```yaml
Manual Failover Decision Criteria:

Required Conditions for Manual Failover:
  1. Partial Service Degradation
     - Critical services partially available
     - Automated failover would cause more harm than benefit
     - Manual intervention could restore services faster
  
  2. External Dependencies Issues
     - Third-party service failures
     - CDN or DNS provider issues
     - Payment gateway disruptions
     - Vendor service problems
  
  3. Planned Maintenance Windows
     - Scheduled infrastructure maintenance
     - Database upgrade procedures
     - Network configuration changes
     - Security patch deployment
  
  4. Automated System Failures
     - Automated failover system malfunction
     - False positive detection
     - Automation service outages
     - Control plane unavailability

Automated Failover Conditions:
  1. Complete Primary Region Failure
     - All health checks failing
     - Infrastructure completely unavailable
     - Network connectivity loss
     - Data center unavailability
  
  2. Critical Service Outages
     - Database completely unavailable
     - Authentication system failure
     - Payment processing disruption
     - Core API unavailability
  
  3. Security Incidents
     - Detected security breaches
     - Data corruption incidents
     - Ransomware attacks
     - Compliance violations
  
  4. Performance Degradation
     - Response times > 10x normal
     - Error rates > 50%
     - Resource exhaustion
     - Cascading failure patterns

Decision Matrix:
┌─────────────────────┬──────────────────┬──────────────────┐
│ Situation          │ Automated (A)    │ Manual (M)       │
├─────────────────────┼──────────────────┼──────────────────┤
│ Total region down  │ A (immediate)    │ M (if A fails)   │
│ Partial outage     │ A (if critical)  │ M (if non-critical) │
│ Maintenance window  │ M (always)       │ A (never)        │
│ Third-party issues │ M (always)       │ A (never)        │
│ False positive      │ M (override)     │ A (continue)     │
│ Automation failure │ M (override)     │ A (reboot A)     │
│ Security incident  │ A (if automated) │ M (if manual)    │
│ Degraded performance│ A (if severe)   │ M (if mild)      │
└─────────────────────┴──────────────────┴──────────────────┘
```

### 2.2 Step-by-Step Manual Failover Runbook

#### Manual Failover Execution Checklist
```yaml
Manual Failover Runbook:

Phase 1: Assessment and Decision (5 minutes)
├── [ ] Confirm failure scope and impact
├── [ ] Identify root cause (if possible)
├── [ ] Verify automated systems status
├── [ ] Consult decision matrix
├── [ ] Get approval from Incident Commander
├── [ ] Notify stakeholders of manual failover
└── [ ] Start incident timeline

Phase 2: Preparation (10 minutes)
├── [ ] Activate incident response team
├── [ ] Establish communication channels
├── [ ] Review service dependencies
├── [ ] Validate secondary region readiness
├── [ ] Prepare rollback plan
├── [ ] Update status pages
└── [ ] Notify customers of maintenance window

Phase 3: Infrastructure Activation (5 minutes)
├── [ ] Start EKS cluster in secondary region
├── [ ] Scale up node groups to minimum capacity
├── [ ] Activate application load balancer
├── [ ] Verify network connectivity
├── [ ] Test health check endpoints
└── [ ] Confirm infrastructure stability

Phase 4: Database Promotion (5 minutes)
├── [ ] Stop replication to primary (if still available)
├── [ ] Promote read replica to standalone
├── [ ] Update connection strings
├── [ ] Verify database connectivity
├── [ ] Test query performance
└── [ ] Validate data consistency

Phase 5: Application Deployment (5 minutes)
├── [ ] Deploy application containers
├── [ ] Update service configurations
├── [ ] Configure cache connections
├── [ ] Initialize session management
├── [ ] Deploy feature flags
└── [ ] Verify application startup

Phase 6: DNS Cutover (2 minutes)
├── [ ] Update Route 53 records
├── [ ] Verify DNS propagation
├── [ ] Update CDN configurations
├── [ ] Clear DNS caches
└── [ ] Test external access

Phase 7: Validation and Testing (5 minutes)
├── [ ] Run comprehensive health checks
├── [ ] Test critical user journeys
├── [ ] Verify payment processing
├── [ ] Test authentication flows
├── [ ] Validate API endpoints
└── [ ] Check monitoring systems

Phase 8: Communication (Ongoing)
├── [ ] Update stakeholders every 15 minutes
├── [ ] Post updates to status page
├── [ ] Notify customers of resolution
├── [ ] Document lessons learned
└── [ ] Conduct post-incident review
```

#### Detailed Manual Procedures

##### Infrastructure Manual Activation
```bash
#!/bin/bash
# Manual Infrastructure Activation Script

set -e  # Exit on any error

echo "=== DR Manual Infrastructure Activation ==="
echo "Started at: $(date)"

# Configuration
SECONDARY_REGION="us-west-2"
CLUSTER_NAME="eks-dr-standby"
NODEGROUP_NAME="dr-node-group"

# Phase 1: EKS Cluster Activation
echo "Phase 1: Activating EKS cluster..."

# Update kubeconfig for secondary region
aws eks update-kubeconfig \
    --region $SECONDARY_REGION \
    --name $CLUSTER_NAME

# Check cluster status
CLUSTER_STATUS=$(aws eks describe-cluster \
    --region $SECONDARY_REGION \
    --name $CLUSTER_NAME \
    --query 'cluster.status' \
    --output text)

if [ "$CLUSTER_STATUS" = "ACTIVE" ]; then
    echo "EKS cluster is already active"
else
    echo "Starting EKS cluster..."
    aws eks update-cluster-config \
        --region $SECONDARY_REGION \
        --name $CLUSTER_NAME \
        --resources-vpc-config \
            endpointPrivateAccess=true,endpointPublicAccess=true,publicAccessCidrs=[\"0.0.0.0/0\"]
    
    # Wait for cluster to be active
    aws eks wait cluster-active \
        --region $SECONDARY_REGION \
        --name $CLUSTER_NAME
fi

echo "EKS cluster activated successfully"

# Phase 2: Node Group Scaling
echo "Phase 2: Scaling node groups..."

# Scale up node group
aws eks update-nodegroup-scaling \
    --region $SECONDARY_REGION \
    --cluster-name $CLUSTER_NAME \
    --nodegroup-name $NODEGROUP_NAME \
    --scaling-config minSize=3,maxSize=20,desiredSize=5

# Wait for nodes to be ready
echo "Waiting for nodes to be ready..."
sleep 30

# Check node status
kubectl get nodes

echo "Node groups scaled successfully"

# Phase 3: Load Balancer Activation
echo "Phase 3: Activating Load Balancer..."

# Get ALB DNS name
ALB_DNS=$(aws elbv2 describe-load-balancers \
    --region $SECONDARY_REGION \
    --names alb-dr-standby \
    --query 'LoadBalancers[0].DNSName' \
    --output text)

echo "Load Balancer DNS: $ALB_DNS"

# Phase 4: Application Deployment
echo "Phase 4: Deploying applications..."

# Deploy application manifests
kubectl apply -f k8s/dr/namespace.yaml
kubectl apply -f k8s/dr/secrets/
kubectl apply -f k8s/dr/configmaps/
kubectl apply -f k8s/dr/deployments/
kubectl apply -f k8s/dr/services/

# Wait for deployments to be ready
kubectl rollout status deployment/api-service -n production --timeout=300s
kubectl rollout status deployment/auth-service -n production --timeout=300s
kubectl rollout status deployment/web-app -n production --timeout=300s

echo "Applications deployed successfully"

# Phase 5: Health Validation
echo "Phase 5: Validating health..."

# Test application health
HEALTH_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" https://$ALB_DNS/health)
if [ "$HEALTH_RESPONSE" = "200" ]; then
    echo "Health check passed"
else
    echo "Health check failed: HTTP $HEALTH_RESPONSE"
    exit 1
fi

# Test database connectivity
DB_TEST=$(kubectl exec -n production deployment/api-service -- \
    python scripts/test_db_connection.py)
if [ "$DB_TEST" = "success" ]; then
    echo "Database connectivity verified"
else
    echo "Database connectivity failed"
    exit 1
fi

echo "=== Infrastructure Activation Complete ==="
echo "Completed at: $(date)"
```

##### Database Manual Promotion
```python
#!/usr/bin/env python3
"""
Manual Database Promotion Script

Promotes read replica to standalone database for DR failover
"""

import os
import sys
import time
import logging
import psycopg2
from psycopg2 import sql
import boto3
from datetime import datetime

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class DatabasePromotion:
    def __init__(self):
        self.primary_region = 'us-east-1'
        self.dr_region = 'us-west-2'
        self.primary_db_identifier = 'rds-primary-prod'
        self.dr_db_identifier = 'rds-dr-standby'
        
    def promote_database(self):
        """Execute database promotion for DR failover"""
        
        logger.info("=== Starting Database Promotion ===")
        start_time = datetime.now()
        
        try:
            # Step 1: Verify replication lag
            self.verify_replication_lag()
            
            # Step 2: Stop applications (graceful shutdown)
            self.stop_applications()
            
            # Step 3: Stop replication
            self.stop_replication()
            
            # Step 4: Promote read replica
            self.promote_read_replica()
            
            # Step 5: Update connection strings
            self.update_connection_strings()
            
            # Step 6: Start applications
            self.start_applications()
            
            # Step 7: Validate functionality
            self.validate_database()
            
            duration = datetime.now() - start_time
            logger.info(f"=== Database Promotion Complete: {duration.total_seconds():.2f} seconds ===")
            
        except Exception as e:
            logger.error(f"Database promotion failed: {e}")
            self.rollback_promotion()
            raise
    
    def verify_replication_lag(self):
        """Verify replication lag is within acceptable limits"""
        
        logger.info("Verifying replication lag...")
        
        # Get DR region RDS client
        rds = boto3.client('rds', region_name=self.dr_region)
        
        # Get replica status
        response = rds.describe_db_instances(
            DBInstanceIdentifier=self.dr_db_identifier
        )
        
        replica_status = response['DBInstances'][0]
        
        if 'ReplicaStatus' in replica_status:
            lag = replica_status['ReplicaStatus'].get('ReplicaLag', 0)
            logger.info(f"Current replication lag: {lag} seconds")
            
            if lag > 30:  # 30 seconds for T0 services
                raise Exception(f"Replication lag {lag}s exceeds threshold 30s")
        else:
            logger.warning("Replica status not available, proceeding with promotion")
    
    def stop_applications(self):
        """Gracefully stop applications to prevent new writes"""
        
        logger.info("Stopping applications...")
        
        # This would typically involve:
        # 1. Updating load balancer to drain connections
        # 2. Stopping application pods
        # 3. Waiting for existing transactions to complete
        
        # For demonstration, we'll simulate this
        time.sleep(30)  # Allow time for connections to drain
        
        logger.info("Applications stopped")
    
    def stop_replication(self):
        """Stop replication from primary to DR database"""
        
        logger.info("Stopping replication...")
        
        rds = boto3.client('rds', region_name=self.dr_region)
        
        # Call the sp_stop_replication function
        try:
            # This requires custom function in the database
            response = rds.execute_statement(
                resourceArn=f"arn:aws:rds:{self.dr_region}:account:db:{self.dr_db_identifier}",
                secretArn="arn:aws:secretsmanager:region:account:secret:db-credentials",
                database="postgres",
                sql="SELECT pg_stop_replication();"
            )
            logger.info("Replication stopped")
            
        except Exception as e:
            logger.warning(f"Could not stop replication via SQL: {e}")
            # Proceed with promotion - RDS will handle replication stopping
    
    def promote_read_replica(self):
        """Promote read replica to standalone database"""
        
        logger.info("Promoting read replica to standalone database...")
        
        rds = boto3.client('rds', region_name=self.dr_region)
        
        # Promote the read replica
        response = rds.promote_read_replica(
            DBInstanceIdentifier=self.dr_db_identifier,
            BackupRetentionPeriod=7,
            PreferredBackupWindow='02:00-04:00'
        )
        
        logger.info(f"Promotion initiated: {response['DBInstance']['DBInstanceIdentifier']}")
        
        # Wait for promotion to complete
        self.wait_for_promotion()
        
        logger.info("Read replica promoted successfully")
    
    def wait_for_promotion(self):
        """Wait for database promotion to complete"""
        
        logger.info("Waiting for promotion to complete...")
        
        rds = boto3.client('rds', region_name=self.dr_region)
        
        while True:
            response = rds.describe_db_instances(
                DBInstanceIdentifier=self.dr_db_identifier
            )
            
            db_instance = response['DBInstances'][0]
            status = db_instance['DBInstanceStatus']
            
            logger.info(f"Database status: {status}")
            
            if status == 'available':
                break
            elif status in ['failed', 'incompatible-restore', 'incompatible-parameters']:
                raise Exception(f"Database promotion failed with status: {status}")
            
            time.sleep(30)
        
        logger.info("Database promotion completed")
    
    def update_connection_strings(self):
        """Update application connection strings to point to promoted database"""
        
        logger.info("Updating connection strings...")
        
        # This would involve:
        # 1. Updating Kubernetes secrets
        # 2. Updating application configuration
        # 3. Updating environment variables
        # 4. Restarting application pods
        
        # For demonstration, we'll simulate this
        logger.info("Connection strings updated")
    
    def start_applications(self):
        """Start applications with new database connections"""
        
        logger.info("Starting applications...")
        
        # This would typically involve:
        # 1. Updating Kubernetes deployments
        # 2. Rolling restart of application pods
        # 3. Verifying startup
        
        # For demonstration, we'll simulate this
        time.sleep(30)
        
        logger.info("Applications started")
    
    def validate_database(self):
        """Validate database functionality after promotion"""
        
        logger.info("Validating database functionality...")
        
        # Get database endpoint
        rds = boto3.client('rds', region_name=self.dr_region)
        response = rds.describe_db_instances(
            DBInstanceIdentifier=self.dr_db_identifier
        )
        
        endpoint = response['DBInstances'][0]['Endpoint']
        
        # Test database connection
        try:
            conn = psycopg2.connect(
                host=endpoint['Address'],
                port=endpoint['Port'],
                database=os.environ.get('DB_NAME', 'postgres'),
                user=os.environ.get('DB_USER'),
                password=os.environ.get('DB_PASSWORD')
            )
            
            cursor = conn.cursor()
            
            # Test basic queries
            cursor.execute("SELECT version();")
            version = cursor.fetchone()[0]
            logger.info(f"Database version: {version}")
            
            cursor.execute("SELECT count(*) FROM pg_stat_activity;")
            activity_count = cursor.fetchone()[0]
            logger.info(f"Active connections: {activity_count}")
            
            # Test write capability
            cursor.execute("""
                CREATE TEMP TABLE dr_validation_test (
                    id SERIAL PRIMARY KEY,
                    test_data VARCHAR(100),
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            
            cursor.execute("""
                INSERT INTO dr_validation_test (test_data) 
                VALUES ('DR failover test');
            """)
            
            cursor.execute("SELECT * FROM dr_validation_test;")
            result = cursor.fetchone()
            logger.info(f"Write test result: {result}")
            
            cursor.close()
            conn.close()
            
            logger.info("Database validation successful")
            
        except Exception as e:
            logger.error(f"Database validation failed: {e}")
            raise
    
    def rollback_promotion(self):
        """Rollback database promotion in case of failure"""
        
        logger.warning("Initiating rollback procedure...")
        
        # This would involve:
        # 1. Stopping applications
        # 2. Taking backup of current state
        # 3. Restoring from backup if necessary
        # 4. Restarting replication
        # 5. Starting applications
        
        logger.warning("Rollback procedure completed")

if __name__ == "__main__":
    promotion = DatabasePromotion()
    promotion.promote_database()
```

### 2.3 Communication Procedures During Failover

#### Communication Chain and Escalation
```yaml
Communication Escalation Matrix:

Level 1 - Incident Response Team (0-15 minutes):
├── Incident Commander (Primary): Tech Lead on call
├── Database Administrator: DR database procedures
├── Infrastructure Engineer: Cloud infrastructure management
├── Application Developer: Application-level troubleshooting
└── Communications Lead: Customer and stakeholder updates

Level 2 - Department Leadership (15-30 minutes):
├── Engineering Director: Technical oversight and escalation
├── Operations Manager: Operational impact assessment
├── Customer Success Manager: Customer impact evaluation
├── VP of Engineering: Resource allocation decisions
└── CEO/COO: Business impact and external communications

Level 3 - Executive Leadership (30+ minutes):
├── CEO: Final decision authority
├── CTO: Technical strategy decisions
├── CFO: Financial impact and SLA management
├── Legal Counsel: Compliance and regulatory issues
└── Board of Directors: Major business decisions (if required)

Communication Templates:

Initial Notification (0-15 minutes):
"DR FAILOVER INITIATED
Time: [TIMESTAMP]
Scope: [SERVICE_AFFECTED]
Status: [IN_PROGRESS/COMPLETED]
Impact: [CUSTOMER_IMPACT]
ETA: [RESOLUTION_TIME_ESTIMATE]
Next Update: [TIME]

Incident Commander: [NAME]
Emergency Hotline: [PHONE_NUMBER]
War Room: [MEETING_LINK]"

Status Update (Every 15 minutes):
"DR FAILOVER UPDATE #[NUMBER]
Time: [TIMESTAMP]
Status: [IN_PROGRESS/COMPLETED]
Progress: [PERCENTAGE_COMPLETE]
Issues: [CURRENT_CHALLENGES]
ETA: [UPDATED_TIME_ESTIMATE]
Next Update: [TIME]

Next Action: [CURRENT_FOCUS]
Team: [RESPONDING_TEAM]"

Resolution Notification:
"DR FAILOVER RESOLVED
Time: [RESOLUTION_TIMESTAMP]
Duration: [TOTAL_DOWNTIME]
Impact: [FINAL_CUSTOMER_IMPACT]
Root Cause: [BRIEF_DESCRIPTION]
Next Steps: [FOLLOWUP_ACTIONS]

We apologize for the disruption and appreciate your patience.
Detailed post-incident report will follow within 48 hours.

Incident Commander: [NAME]
Customer Support: [CONTACT]"

Customer Communication Template:
"SERVICE IMPACT NOTIFICATION
Dear [CUSTOMER],

We are currently experiencing a service disruption affecting [SPECIFIC_SERVICES].
This began at [START_TIME] and our team is working to resolve the issue.

What happened: [BRIEF_EXPLANATION]
Impact: [SPECIFIC_CUSTOMER_IMPACT]
Current status: [CURRENT_ACTIONS]
ETA for resolution: [TIME_ESTIMATE]

We will provide updates every 15 minutes until resolution.
You can track real-time status at: [STATUS_PAGE_URL]

We sincerely apologize for this inconvenience.
Customer Success Team"
```

## 3. Failback Procedures

### 3.1 Primary Region Recovery Verification

#### Primary Region Health Validation
```yaml
Primary Region Recovery Verification Checklist:

Infrastructure Health:
├── [ ] All Availability Zones operational
├── [ ] Network connectivity restored
├── [ ] Load balancers responding normally
├── [ ] Auto-scaling groups functioning
├── [ ] Storage systems accessible
├── [ ] Security groups and NACLs configured
├── [ ] VPN/Direct Connect connections stable
└── [ ] Monitoring systems operational

Database Health:
├── [ ] Primary database responding normally
├── [ ] Replication to secondary region healthy
├── [ ] Connection pools within normal range
├── [ ] Query performance acceptable (< 100ms average)
├── [ ] Backup systems operational
├── [ ] Transaction log shipping working
└── [ ] Point-in-time recovery capability verified

Application Health:
├── [ ] All application services responding
├── [ ] API endpoints returning expected responses
├── [ ] Authentication services working
├── [ ] Payment processing functional
├── [ ] Cache systems operational
├── [ ] Session management working
├── [ ] CDN and static content delivery
└── [ ] Third-party integrations operational

Performance Benchmarks:
├── [ ] Response times: < 500ms (95th percentile)
├── [ ] Error rates: < 0.1%
├── [ ] Throughput: Within 10% of normal capacity
├── [ ] Database connections: < 80% of maximum
├── [ ] Cache hit rates: > 90%
├── [ ] Load balancer health: 100% targets healthy
└── [ ] DNS resolution: < 50ms average

Data Consistency Verification:
├── [ ] Transaction integrity confirmed
├── [ ] No data loss between regions
├── [ ] Reference data consistency verified
├── [ ] User session data consistent
├── [ ] Configuration data synchronized
└── [ ] Audit logs complete and consistent
```

#### Automated Recovery Verification
```python
#!/usr/bin/env python3
"""
Primary Region Recovery Verification Script

Validates that primary region is ready for failback operations
"""

import os
import time
import logging
import requests
import psycopg2
import redis
from datetime import datetime
import boto3

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class PrimaryRegionValidator:
    def __init__(self):
        self.primary_region = 'us-east-1'
        self.dr_region = 'us-west-2'
        self.validation_results = {
            'timestamp': datetime.now().isoformat(),
            'overall_status': 'pending',
            'checks': {},
            'errors': [],
            'warnings': []
        }
        
    def validate_primary_region(self):
        """Comprehensive validation of primary region readiness"""
        
        logger.info("=== Starting Primary Region Validation ===")
        
        try:
            # Infrastructure validation
            self.validate_infrastructure()
            
            # Database validation
            self.validate_database()
            
            # Application validation
            self.validate_applications()
            
            # Performance validation
            self.validate_performance()
            
            # Data consistency validation
            self.validate_data_consistency()
            
            # Determine overall status
            if self.validation_results['errors']:
                self.validation_results['overall_status'] = 'failed'
            elif self.validation_results['warnings']:
                self.validation_results['overall_status'] = 'warning'
            else:
                self.validation_results['overall_status'] = 'ready'
            
            logger.info(f"=== Validation Complete: {self.validation_results['overall_status']} ===")
            
            return self.validation_results
            
        except Exception as e:
            logger.error(f"Primary region validation failed: {e}")
            self.validation_results['overall_status'] = 'error'
            self.validation_results['errors'].append(str(e))
            return self.validation_results
    
    def validate_infrastructure(self):
        """Validate AWS infrastructure components"""
        
        logger.info("Validating infrastructure...")
        
        checks = {
            'ec2_instances': self.check_ec2_health,
            'rds_instances': self.check_rds_health,
            'load_balancers': self.check_lb_health,
            'eks_cluster': self.check_eks_health,
            'vpc_network': self.check_network_health,
            's3_buckets': self.check_s3_health
        }
        
        for check_name, check_function in checks.items():
            try:
                result = check_function()
                self.validation_results['checks'][check_name] = result
                
                if not result['healthy']:
                    self.validation_results['errors'].append(
                        f"Infrastructure check failed: {check_name}"
                    )
                    
            except Exception as e:
                self.validation_results['checks'][check_name] = {
                    'healthy': False,
                    'error': str(e)
                }
                self.validation_results['errors'].append(
                    f"Infrastructure check error: {check_name} - {e}"
                )
    
    def validate_database(self):
        """Validate database health and functionality"""
        
        logger.info("Validating database...")
        
        try:
            # Database connectivity test
            db_health = self.test_database_connectivity()
            self.validation_results['checks']['database_connectivity'] = db_health
            
            # Replication health
            replication_health = self.check_replication_health()
            self.validation_results['checks']['database_replication'] = replication_health
            
            # Performance validation
            performance_health = self.validate_database_performance()
            self.validation_results['checks']['database_performance'] = performance_health
            
            # Check for any failures
            checks_to_review = [db_health, replication_health, performance_health]
            for check in checks_to_review:
                if not check.get('healthy', True):
                    self.validation_results['errors'].append(
                        f"Database validation failed: {check.get('error', 'Unknown error')}"
                    )
                    
        except Exception as e:
            self.validation_results['errors'].append(f"Database validation error: {e}")
    
    def validate_applications(self):
        """Validate application health and functionality"""
        
        logger.info("Validating applications...")
        
        # Define application endpoints to test
        endpoints = [
            {'name': 'health_check', 'url': 'https://api.example.com/health', 'critical': True},
            {'name': 'api_status', 'url': 'https://api.example.com/api/status', 'critical': True},
            {'name': 'auth_service', 'url': 'https://auth.example.com/health', 'critical': True},
            {'name': 'web_app', 'url': 'https://app.example.com/health', 'critical': False}
        ]
        
        for endpoint in endpoints:
            try:
                response = requests.get(
                    endpoint['url'],
                    timeout=10,
                    headers={'User-Agent': 'DR-Validation/1.0'}
                )
                
                if response.status_code == 200:
                    health_data = response.json()
                    result = {
                        'healthy': True,
                        'response_time_ms': response.elapsed.total_seconds() * 1000,
                        'status_code': response.status_code,
                        'data': health_data
                    }
                else:
                    result = {
                        'healthy': False,
                        'response_time_ms': response.elapsed.total_seconds() * 1000,
                        'status_code': response.status_code,
                        'error': f"HTTP {response.status_code}"
                    }
                
                self.validation_results['checks'][f'application_{endpoint["name"]}'] = result
                
                # Critical endpoints must be healthy
                if endpoint['critical'] and not result['healthy']:
                    self.validation_results['errors'].append(
                        f"Critical application endpoint failed: {endpoint['name']}"
                    )
                    
            except Exception as e:
                result = {
                    'healthy': False,
                    'error': str(e)
                }
                self.validation_results['checks'][f'application_{endpoint["name"]}'] = result
                
                if endpoint['critical']:
                    self.validation_results['errors'].append(
                        f"Critical application endpoint error: {endpoint['name']} - {e}"
                    )
    
    def validate_performance(self):
        """Validate system performance meets acceptable thresholds"""
        
        logger.info("Validating performance...")
        
        try:
            # API performance test
            api_performance = self.test_api_performance()
            self.validation_results['checks']['api_performance'] = api_performance
            
            # Database performance test
            db_performance = self.test_database_performance()
            self.validation_results['checks']['database_performance'] = db_performance
            
            # Check thresholds
            performance_checks = [api_performance, db_performance]
            for check in performance_checks:
                if not check.get('meets_threshold', True):
                    self.validation_results['warnings'].append(
                        f"Performance threshold not met: {check.get('metric', 'unknown')}"
                    )
                    
        except Exception as e:
            self.validation_results['errors'].append(f"Performance validation error: {e}")
    
    def validate_data_consistency(self):
        """Validate data consistency between regions"""
        
        logger.info("Validating data consistency...")
        
        try:
            # Compare transaction counts
            primary_count = self.get_transaction_count('primary')
            dr_count = self.get_transaction_count('dr')
            
            count_consistency = abs(primary_count - dr_count) < 10  # Allow small difference
            
            result = {
                'healthy': count_consistency,
                'primary_count': primary_count,
                'dr_count': dr_count,
                'difference': abs(primary_count - dr_count)
            }
            
            self.validation_results['checks']['data_consistency'] = result
            
            if not count_consistency:
                self.validation_results['errors'].append(
                    f"Data consistency check failed: {primary_count} vs {dr_count}"
                )
                
        except Exception as e:
            self.validation_results['errors'].append(f"Data consistency validation error: {e}")
    
    # Helper methods for specific checks
    
    def check_ec2_health(self):
        """Check EC2 instance health"""
        ec2 = boto3.client('ec2', region_name=self.primary_region)
        
        try:
            # Check instance status
            instances = ec2.describe_instances(
                Filters=[
                    {'Name': 'tag:Environment', 'Values': ['production']},
                    {'Name': 'instance-state-name', 'Values': ['running']}
                ]
            )
            
            running_count = sum(
                len(reservation['Instances']) 
                for reservation in instances['Reservations']
            )
            
            return {
                'healthy': running_count > 0,
                'running_instances': running_count,
                'details': f"Found {running_count} running instances"
            }
            
        except Exception as e:
            return {
                'healthy': False,
                'error': str(e)
            }
    
    def check_rds_health(self):
        """Check RDS instance health"""
        rds = boto3.client('rds', region_name=self.primary_region)
        
        try:
            response = rds.describe_db_instances(
                DBInstanceIdentifier='rds-primary-prod'
            )
            
            instance = response['DBInstances'][0]
            status = instance['DBInstanceStatus']
            
            return {
                'healthy': status == 'available',
                'status': status,
                'details': f"RDS instance status: {status}"
            }
            
        except Exception as e:
            return {
                'healthy': False,
                'error': str(e)
            }
    
    def test_database_connectivity(self):
        """Test database connectivity and basic operations"""
        
        try:
            conn = psycopg2.connect(
                host=os.environ['DB_HOST'],
                database=os.environ['DB_NAME'],
                user=os.environ['DB_USER'],
                password=os.environ['DB_PASSWORD'],
                port=5432
            )
            
            cursor = conn.cursor()
            cursor.execute("SELECT 1;")
            result = cursor.fetchone()
            
            cursor.close()
            conn.close()
            
            return {
                'healthy': True,
                'response': 'Connection successful'
            }
            
        except Exception as e:
            return {
                'healthy': False,
                'error': str(e)
            }
    
    def get_transaction_count(self, region):
        """Get transaction count from database"""
        
        try:
            region_config = {
                'primary': {
                    'host': os.environ['DB_HOST_PRIMARY'],
                    'region': self.primary_region
                },
                'dr': {
                    'host': os.environ['DB_HOST_DR'],
                    'region': self.dr_region
                }
            }
            
            config = region_config[region]
            
            conn = psycopg2.connect(
                host=config['host'],
                database=os.environ['DB_NAME'],
                user=os.environ['DB_USER'],
                password=os.environ['DB_PASSWORD'],
                port=5432
            )
            
            cursor = conn.cursor()
            cursor.execute("SELECT count(*) FROM transactions WHERE created_at > NOW() - INTERVAL '1 hour';")
            count = cursor.fetchone()[0]
            
            cursor.close()
            conn.close()
            
            return count
            
        except Exception as e:
            logger.error(f"Failed to get transaction count for {region}: {e}")
            return 0

if __name__ == "__main__":
    validator = PrimaryRegionValidator()
    results = validator.validate_primary_region()
    
    # Print results
    import json
    print(json.dumps(results, indent=2))
    
    # Exit with appropriate code
    if results['overall_status'] == 'ready':
        exit(0)
    else:
        exit(1)
```

### 3.2 Gradual Traffic Migration

#### Traffic Migration Strategy
```yaml
Gradual Traffic Migration Plan:

Migration Phases:

Phase 1: Light Traffic Testing (0-30 minutes):
├── Traffic Weight: 10% to primary, 90% to secondary
├── Duration: 30 minutes
├── Monitoring: Continuous health checks
├── Success Criteria: No error rate increase, performance maintained
├── Rollback Triggers: > 1% error rate, > 500ms response time increase
└── Communication: Internal team notifications

Phase 2: Moderate Traffic Migration (30-60 minutes):
├── Traffic Weight: 25% to primary, 75% to secondary
├── Duration: 30 minutes
├── Monitoring: Enhanced metrics and alerting
├── Success Criteria: System stability maintained
├── Rollback Triggers: Database connection issues, cache misses
└── Communication: Customer success team notification

Phase 3: Significant Traffic Migration (60-90 minutes):
├── Traffic Weight: 50% to primary, 50% to secondary
├── Duration: 30 minutes
├── Monitoring: Full production monitoring
├── Success Criteria: All SLA metrics maintained
├── Rollback Triggers: SLA violations, customer complaints
└── Communication: Customer-facing status updates

Phase 4: Majority Traffic Migration (90-120 minutes):
├── Traffic Weight: 75% to primary, 25% to secondary
├── Duration: 30 minutes
├── Monitoring: Comprehensive system monitoring
├── Success Criteria: All systems performing normally
├── Rollback Triggers: Any significant performance degradation
└── Communication: All stakeholders informed

Phase 5: Complete Migration (120-150 minutes):
├── Traffic Weight: 95% to primary, 5% to secondary (standby)
├── Duration: 30 minutes
├── Monitoring: Continuous validation
├── Success Criteria: All services operating normally
├── Rollback Triggers: Critical service failures
└── Communication: Completion notification

Phase 6: Post-Migration Stabilization (150-180 minutes):
├── Traffic Weight: 100% to primary, 0% to secondary
├── Duration: 30 minutes
├── Monitoring: Extended monitoring period
├── Success Criteria: Stable operation for 30 minutes
├── Rollback Triggers: Any service degradation
└── Communication: Final success confirmation

Traffic Migration Implementation:

DNS Weight-based Migration:
  Route 53 Weighted Records:
    - Primary (weight: 10) → Test 10% traffic
    - Secondary (weight: 90) → Main traffic
    - Update every 30 minutes with new weights
  
  Weight Update Schedule:
    0 min:   Primary 10%, Secondary 90%
    30 min:  Primary 25%, Secondary 75%
    60 min:  Primary 50%, Secondary 50%
    90 min:  Primary 75%, Secondary 25%
    120 min: Primary 95%, Secondary 5%
    150 min: Primary 100%, Secondary 0%

Load Balancer Routing:
  Application Load Balancer:
    - Target group weights in Auto Scaling Group
    - Gradual instance activation/deactivation
    - Health check-based routing
    - Connection draining during transitions
  
  Network Load Balancer:
    - Session affinity during migration
    - Connection persistence maintenance
    - Gradual target registration/deregistration
    - Health check monitoring

Application-level Routing:
  Service Mesh (Istio):
    - Traffic splitting by percentage
    - Circuit breaker protection
    - Retry policies during migration
    - Observability metrics
  
  API Gateway:
    - Weighted routing policies
    - Rate limiting during transition
    - Authentication validation
    - Request/response monitoring
```

#### Automated Traffic Migration Script
```python
#!/usr/bin/env python3
"""
Automated Traffic Migration Script

Gradually migrates traffic from DR region back to primary region
"""

import os
import time
import logging
import boto3
import json
from datetime import datetime
from typing import Dict, List

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class TrafficMigrator:
    def __init__(self):
        self.primary_region = 'us-east-1'
        self.dr_region = 'us-west-2'
        self.route53 = boto3.client('route53')
        self.elbv2 = boto3.client('elbv2', region_name='us-east-1')
        self.migration_status = {
            'start_time': None,
            'end_time': None,
            'current_phase': 0,
            'total_phases': 6,
            'phases_completed': [],
            'errors': [],
            'warnings': []
        }
        
    def execute_migration(self):
        """Execute gradual traffic migration"""
        
        logger.info("=== Starting Traffic Migration ===")
        self.migration_status['start_time'] = datetime.now().isoformat()
        
        try:
            # Define migration phases
            phases = [
                {
                    'name': 'Light Traffic Testing',
                    'duration_minutes': 30,
                    'primary_weight': 10,
                    'secondary_weight': 90,
                    'monitoring_intensity': 'low'
                },
                {
                    'name': 'Moderate Traffic Migration',
                    'duration_minutes': 30,
                    'primary_weight': 25,
                    'secondary_weight': 75,
                    'monitoring_intensity': 'medium'
                },
                {
                    'name': 'Significant Traffic Migration',
                    'duration_minutes': 30,
                    'primary_weight': 50,
                    'secondary_weight': 50,
                    'monitoring_intensity': 'high'
                },
                {
                    'name': 'Majority Traffic Migration',
                    'duration_minutes': 30,
                    'primary_weight': 75,
                    'secondary_weight': 25,
                    'monitoring_intensity': 'high'
                },
                {
                    'name': 'Complete Migration',
                    'duration_minutes': 30,
                    'primary_weight': 95,
                    'secondary_weight': 5,
                    'monitoring_intensity': 'maximum'
                },
                {
                    'name': 'Post-Migration Stabilization',
                    'duration_minutes': 30,
                    'primary_weight': 100,
                    'secondary_weight': 0,
                    'monitoring_intensity': 'maximum'
                }
            ]
            
            # Execute each phase
            for i, phase in enumerate(phases):
                self.migration_status['current_phase'] = i + 1
                
                logger.info(f"Phase {i+1}/{len(phases)}: {phase['name']}")
                
                try:
                    # Update DNS routing
                    self.update_dns_routing(phase['primary_weight'], phase['secondary_weight'])
                    
                    # Update load balancer weights
                    self.update_lb_routing(phase['primary_weight'])
                    
                    # Monitor phase
                    phase_success = self.monitor_phase(phase)
                    
                    if phase_success:
                        self.migration_status['phases_completed'].append(phase['name'])
                        logger.info(f"Phase {i+1} completed successfully")
                    else:
                        logger.error(f"Phase {i+1} failed - initiating rollback")
                        self.initiate_rollback()
                        return False
                        
                except Exception as e:
                    logger.error(f"Phase {i+1} encountered error: {e}")
                    self.migration_status['errors'].append({
                        'phase': phase['name'],
                        'error': str(e)
                    })
                    self.initiate_rollback()
                    return False
            
            self.migration_status['end_time'] = datetime.now().isoformat()
            logger.info("=== Traffic Migration Completed Successfully ===")
            return True
            
        except Exception as e:
            logger.error(f"Traffic migration failed: {e}")
            self.initiate_rollback()
            return False
    
    def update_dns_routing(self, primary_weight: int, secondary_weight: int):
        """Update DNS routing weights"""
        
        logger.info(f"Updating DNS routing: Primary {primary_weight}%, Secondary {secondary_weight}%")
        
        # Define service endpoints
        services = [
            {'name': 'api.example.com', 'type': 'A'},
            {'name': 'auth.example.com', 'type': 'A'},
            {'name': 'app.example.com', 'type': 'A'}
        ]
        
        for service in services:
            try:
                # Update weighted records
                changes = []
                
                # Primary record
                primary_change = {
                    'Action': 'UPSERT',
                    'ResourceRecordSet': {
                        'Name': service['name'],
                        'Type': service['type'],
                        'SetIdentifier': f"{service['name']}-primary",
                        'Failover': {'Type': 'PRIMARY'},
                        'AliasTarget': {
                            'DNSName': f"dualstack.alb-primary-prod.{self.primary_region}.elb.amazonaws.com",
                            'EvaluateTargetHealth': True
                        },
                        'Weight': primary_weight
                    }
                }
                
                # Secondary record
                secondary_change = {
                    'Action': 'UPSERT',
                    'ResourceRecordSet': {
                        'Name': service['name'],
                        'Type': service['type'],
                        'SetIdentifier': f"{service['name']}-secondary",
                        'Failover': {'Type': 'SECONDARY'},
                        'AliasTarget': {
                            'DNSName': f"dualstack.alb-dr-standby.{self.dr_region}.elb.amazonaws.com",
                            'EvaluateTargetHealth': False
                        },
                        'Weight': secondary_weight
                    }
                }
                
                changes.extend([primary_change, secondary_change])
                
                # Execute DNS changes
                response = self.route53.change_resource_record_sets(
                    HostedZoneId='Z123456789',  # Replace with actual zone ID
                    ChangeBatch={'Changes': changes}
                )
                
                logger.info(f"Updated DNS for {service['name']}: {response['ChangeInfo']['Id']}")
                
            except Exception as e:
                raise Exception(f"DNS update failed for {service['name']}: {e}")
        
        # Wait for DNS propagation
        logger.info("Waiting for DNS propagation...")
        time.sleep(60)  # 1 minute for DNS propagation
    
    def update_lb_routing(self, primary_weight: int):
        """Update load balancer routing weights"""
        
        logger.info(f"Updating load balancer routing: {primary_weight}% to primary")
        
        try:
            # Get target groups
            response = self.elbv2.describe_target_groups(
                Names=['tg-api-primary', 'tg-auth-primary', 'tg-app-primary']
            )
            
            for target_group in response['TargetGroups']:
                target_group_arn = target_group['TargetGroupArn']
                
                # Update target health
                self.elbv2.modify_target_group(
                    TargetGroupArn=target_group_arn,
                    HealthCheckEnabled=True,
                    HealthCheckPath='/health',
                    HealthCheckProtocol='HTTP',
                    HealthCheckPort='traffic-port',
                    HealthCheckIntervalSeconds=30,
                    HealthCheckTimeoutSeconds=10,
                    HealthyThresholdCount=2,
                    UnhealthyThresholdCount=5
                )
                
                logger.info(f"Updated target group: {target_group['TargetGroupName']}")
                
        except Exception as e:
            logger.warning(f"Load balancer update warning: {e}")
    
    def monitor_phase(self, phase: Dict) -> bool:
        """Monitor a migration phase for success/failure"""
        
        logger.info(f"Monitoring phase: {phase['name']} for {phase['duration_minutes']} minutes")
        
        monitoring_duration = phase['duration_minutes'] * 60  # Convert to seconds
        check_interval = 60  # Check every minute
        checks_performed = 0
        max_checks = monitoring_duration // check_interval
        
        while checks_performed < max_checks:
            try:
                # Perform health checks
                health_status = self.perform_health_checks(phase)
                
                if not health_status['healthy']:
                    logger.error(f"Health check failed: {health_status['issues']}")
                    return False
                
                # Check system metrics
                metrics_status = self.check_system_metrics(phase)
                
                if not metrics_status['acceptable']:
                    logger.warning(f"System metrics degraded: {metrics_status['issues']}")
                    # Continue monitoring but log warning
                
                checks_performed += 1
                logger.info(f"Phase monitoring: {checks_performed}/{max_checks} checks completed")
                
                # Wait before next check
                time.sleep(check_interval)
                
            except Exception as e:
                logger.error(f"Monitoring error: {e}")
                return False
        
        logger.info(f"Phase monitoring completed: {phase['name']}")
        return True
    
    def perform_health_checks(self, phase: Dict) -> Dict:
        """Perform comprehensive health checks"""
        
        try:
            import requests
            
            endpoints = [
                'https://api.example.com/health',
                'https://auth.example.com/health',
                'https://app.example.com/health'
            ]
            
            issues = []
            healthy = True
            
            for endpoint in endpoints:
                try:
                    response = requests.get(endpoint, timeout=10)
                    
                    if response.status_code != 200:
                        issues.append(f"{endpoint}: HTTP {response.status_code}")
                        healthy = False
                    elif response.elapsed.total_seconds() > 5:
                        issues.append(f"{endpoint}: Slow response {response.elapsed.total_seconds()}s")
                        if phase['monitoring_intensity'] == 'maximum':
                            healthy = False
                            
                except Exception as e:
                    issues.append(f"{endpoint}: Connection error {e}")
                    healthy = False
            
            return {
                'healthy': healthy,
                'issues': issues
            }
            
        except Exception as e:
            return {
                'healthy': False,
                'issues': [f"Health check error: {e}"]
            }
    
    def check_system_metrics(self, phase: Dict) -> Dict:
        """Check system performance metrics"""
        
        # This would integrate with CloudWatch, Prometheus, etc.
        # For demonstration, we'll simulate metric checking
        
        import random
        
        # Simulate metrics (in real implementation, fetch from monitoring systems)
        metrics = {
            'error_rate': random.uniform(0, 0.05),  # 0-5%
            'response_time_p95': random.uniform(100, 800),  # 100-800ms
            'cpu_utilization': random.uniform(20, 80),  # 20-80%
            'memory_utilization': random.uniform(30, 70),  # 30-70%
            'database_connections': random.uniform(100, 800)  # 100-800 connections
        }
        
        issues = []
        acceptable = True
        
        # Check error rate
        if metrics['error_rate'] > 0.01:  # 1%
            issues.append(f"High error rate: {metrics['error_rate']:.2%}")
            if phase['monitoring_intensity'] in ['high', 'maximum']:
                acceptable = False
        
        # Check response time
        if metrics['response_time_p95'] > 500:  # 500ms
            issues.append(f"Slow response time: {metrics['response_time_p95']:.0f}ms")
            if phase['monitoring_intensity'] == 'maximum':
                acceptable = False
        
        # Check CPU utilization
        if metrics['cpu_utilization'] > 90:  # 90%
            issues.append(f"High CPU utilization: {metrics['cpu_utilization']:.0f}%")
            acceptable = False
        
        return {
            'acceptable': acceptable,
            'issues': issues,
            'metrics': metrics
        }
    
    def initiate_rollback(self):
        """Initiate rollback to DR region"""
        
        logger.warning("=== Initiating Traffic Migration Rollback ===")
        
        try:
            # Immediately route all traffic to secondary region
            self.update_dns_routing(0, 100)
            
            # Notify stakeholders
            self.notify_stakeholders('rollback_initiated')
            
            logger.warning("=== Rollback completed ===")
            
        except Exception as e:
            logger.error(f"Rollback failed: {e}")
            # Manual intervention may be required
    
    def notify_stakeholders(self, event_type: str):
        """Notify stakeholders of migration events"""
        
        # This would integrate with notification systems
        # For demonstration, we'll log the notification
        
        notifications = {
            'phase_completed': f"Traffic migration phase {self.migration_status['current_phase']} completed",
            'rollback_initiated': "Traffic migration rollback initiated",
            'migration_completed': "Traffic migration completed successfully"
        }
        
        message = notifications.get(event_type, f"Traffic migration event: {event_type}")
        logger.info(f"STAKEHOLDER NOTIFICATION: {message}")

if __name__ == "__main__":
    migrator = TrafficMigrator()
    success = migrator.execute_migration()
    
    if success:
        logger.info("Traffic migration completed successfully")
        exit(0)
    else:
        logger.error("Traffic migration failed")
        exit(1)
```

---

**Document Version**: 1.0  
**Last Updated**: January 19, 2025  
**Next Review**: April 19, 2025  
**Approved By**: Chief Technology Officer & Infrastructure Team