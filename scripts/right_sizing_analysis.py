#!/usr/bin/env python3
"""
Right-Sizing Analysis Tool
Analyzes resource usage patterns and provides optimization recommendations
"""

import requests
import json
import logging
from typing import Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime, timedelta
import argparse

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass
class ResourceRecommendation:
    """Resource optimization recommendation"""
    namespace: str
    pod_name: str
    current_cpu_request: str
    current_cpu_limit: str
    current_memory_request: str
    current_memory_limit: str
    current_cpu_usage_avg: str
    current_memory_usage_avg: str
    recommended_cpu_request: str
    recommended_cpu_limit: str
    recommended_memory_request: str
    recommended_memory_limit: str
    confidence: str
    potential_savings_monthly: float
    reason: str

class RightSizingAnalyzer:
    """Analyzes resource usage and provides right-sizing recommendations"""
    
    def __init__(self, prometheus_url: str = 'http://prometheus:9090'):
        self.prometheus_url = prometheus_url
    
    def query_prometheus(self, query: str, time_range: str = '1h') -> List[Dict]:
        """Query Prometheus for metrics"""
        try:
            response = requests.get(
                f"{self.prometheus_url}/api/v1/query_range",
                params={
                    'query': query,
                    'start': (datetime.now() - self.parse_time_range(time_range)).timestamp(),
                    'end': datetime.now().timestamp(),
                    'step': '60s'
                }
            )
            response.raise_for_status()
            return response.json()['data']['result']
        except Exception as e:
            logger.error(f"Error querying Prometheus: {e}")
            return []
    
    def parse_time_range(self, time_str: str) -> timedelta:
        """Parse time range string to timedelta"""
        if time_str.endswith('h'):
            return timedelta(hours=int(time_str[:-1]))
        elif time_str.endswith('d'):
            return timedelta(days=int(time_str[:-1]))
        elif time_str.endswith('m'):
            return timedelta(minutes=int(time_str[:-1]))
        else:
            return timedelta(hours=int(time_str))
    
    def get_pod_resource_usage(self) -> List[Dict]:
        """Get average pod resource usage over the last hour"""
        queries = {
            'cpu_usage': 'rate(container_cpu_usage_seconds_total{container!="POD",container!=""}[5m])',
            'memory_usage': 'container_memory_working_set_bytes{container!="POD",container!=""}'
        }
        
        results = []
        for metric_name, query in queries.items():
            data = self.query_prometheus(query)
            for result in data:
                pod_info = {
                    'namespace': result['metric'].get('namespace', 'unknown'),
                    'pod': result['metric'].get('pod', 'unknown'),
                    'container': result['metric'].get('container', 'unknown'),
                    'metric': metric_name,
                    'values': [float(v[1]) for v in result['values']]
                }
                results.append(pod_info)
        
        return results
    
    def get_pod_resource_limits(self) -> List[Dict]:
        """Get pod resource limits and requests"""
        queries = {
            'cpu_request': 'kube_pod_container_resource_requests{resource="cpu"}',
            'cpu_limit': 'kube_pod_container_resource_limits{resource="cpu"}',
            'memory_request': 'kube_pod_container_resource_requests{resource="memory"}',
            'memory_limit': 'kube_pod_container_resource_limits{resource="memory"}'
        }
        
        results = []
        for metric_name, query in queries.items():
            data = self.query_prometheus(query)
            for result in data:
                pod_info = {
                    'namespace': result['metric'].get('namespace', 'unknown'),
                    'pod': result['metric'].get('pod', 'unknown'),
                    'container': result['metric'].get('container', 'unknown'),
                    'metric': metric_name,
                    'value': float(result['value'][1]) if result['value'] else 0.0
                }
                results.append(pod_info)
        
        return results
    
    def calculate_percentile(self, values: List[float], percentile: float) -> float:
        """Calculate percentile from a list of values"""
        if not values:
            return 0.0
        sorted_values = sorted(values)
        index = int(len(sorted_values) * percentile / 100)
        return sorted_values[min(index, len(sorted_values) - 1)]
    
    def analyze_right_sizing_opportunities(self, confidence_threshold: float = 0.8) -> List[ResourceRecommendation]:
        """Analyze right-sizing opportunities"""
        logger.info("Starting right-sizing analysis...")
        
        # Get resource usage data
        usage_data = self.get_pod_resource_usage()
        limits_data = self.get_pod_resource_limits()
        
        # Group data by pod
        pod_data = {}
        
        # Process usage data
        for item in usage_data:
            key = f"{item['namespace']}/{item['pod']}/{item['container']}"
            if key not in pod_data:
                pod_data[key] = {
                    'namespace': item['namespace'],
                    'pod': item['pod'],
                    'container': item['container']
                }
            
            # Calculate percentiles
            values = item['values']
            if item['metric'] == 'cpu_usage':
                pod_data[key]['cpu_usage_p50'] = self.calculate_percentile(values, 50)
                pod_data[key]['cpu_usage_p95'] = self.calculate_percentile(values, 95)
                pod_data[key]['cpu_usage_p99'] = self.calculate_percentile(values, 99)
            elif item['metric'] == 'memory_usage':
                pod_data[key]['memory_usage_p50'] = self.calculate_percentile(values, 50)
                pod_data[key]['memory_usage_p95'] = self.calculate_percentile(values, 95)
                pod_data[key]['memory_usage_p99'] = self.calculate_percentile(values, 99)
        
        # Process limits data
        for item in limits_data:
            key = f"{item['namespace']}/{item['pod']}/{item['container']}"
            if key not in pod_data:
                continue
            pod_data[key][item['metric']] = item['value']
        
        recommendations = []
        
        # Analyze each pod
        for key, data in pod_data.items():
            # Skip monitoring and system pods
            if data['namespace'] in ['monitoring', 'kube-system', 'default']:
                continue
            
            # Calculate current usage vs requests
            cpu_usage = data.get('cpu_usage_p95', 0)
            cpu_request = data.get('cpu_request', 0)
            memory_usage = data.get('memory_usage_p95', 0)
            memory_request = data.get('memory_request', 0)
            
            # Skip if no usage data
            if cpu_usage == 0 and memory_usage == 0:
                continue
            
            # CPU analysis
            cpu_request_ratio = cpu_usage / max(cpu_request, 0.001)
            cpu_over_provisioned = cpu_request_ratio < 0.3
            cpu_under_provisioned = cpu_usage > cpu_request * 0.9
            
            # Memory analysis
            memory_request_ratio = memory_usage / max(memory_request, 0.001)
            memory_over_provisioned = memory_request_ratio < 0.4
            memory_under_provisioned = memory_usage > memory_request * 0.9
            
            # Generate recommendations
            recommendation = self.generate_recommendation(
                data, cpu_usage, memory_usage, cpu_request, memory_request,
                cpu_over_provisioned, cpu_under_provisioned,
                memory_over_provisioned, memory_under_provisioned
            )
            
            if recommendation:
                recommendations.append(recommendation)
        
        # Sort by potential savings
        recommendations.sort(key=lambda x: x.potential_savings_monthly, reverse=True)
        
        logger.info(f"Generated {len(recommendations)} recommendations")
        return recommendations
    
    def generate_recommendation(self, data: Dict, cpu_usage: float, memory_usage: float,
                             cpu_request: float, memory_request: float,
                             cpu_over: bool, cpu_under: bool,
                             memory_over: bool, memory_under: bool) -> Optional[ResourceRecommendation]:
        """Generate a specific recommendation for a pod"""
        
        recommendations = {
            'cpu_request': cpu_request,
            'cpu_limit': data.get('cpu_limit', cpu_request * 5),
            'memory_request': memory_request,
            'memory_limit': data.get('memory_limit', memory_request * 2)
        }
        
        confidence = 'low'
        reason_parts = []
        potential_savings = 0.0
        
        # CPU recommendations
        if cpu_over and not cpu_under:
            # CPU is over-provisioned
            new_cpu_request = max(cpu_usage * 1.2, 0.1)  # 20% buffer, minimum 100m
            recommendations['cpu_request'] = new_cpu_request
            potential_savings += (cpu_request - new_cpu_request) * 0.05 * 24 * 30  # $0.05 per core per hour
            confidence = 'high'
            reason_parts.append(f"CPU usage {cpu_usage:.3f} cores vs request {cpu_request:.3f} cores")
        
        elif cpu_under and not cpu_over:
            # CPU is under-provisioned
            new_cpu_request = max(cpu_usage * 1.2, cpu_request * 1.5)  # Ensure headroom
            recommendations['cpu_request'] = new_cpu_request
            confidence = 'medium'
            reason_parts.append(f"CPU usage approaching request limit: {cpu_usage:.3f} vs {cpu_request:.3f}")
        
        # Memory recommendations
        if memory_over and not memory_under:
            # Memory is over-provisioned
            new_memory_request = max(memory_usage * 1.2, 128 * 1024 * 1024)  # 20% buffer, minimum 128Mi
            recommendations['memory_request'] = new_memory_request
            potential_savings += (memory_request - new_memory_request) * 0.000001 * 24 * 30  # $0.000001 per byte per hour
            confidence = 'high' if confidence != 'low' else 'medium'
            reason_parts.append(f"Memory usage {memory_usage/1024/1024:.1f}Mi vs request {memory_request/1024/1024:.1f}Mi")
        
        elif memory_under and not memory_over:
            # Memory is under-provisioned
            new_memory_request = max(memory_usage * 1.2, memory_request * 1.5)  # Ensure headroom
            recommendations['memory_request'] = new_memory_request
            confidence = 'medium'
            reason_parts.append(f"Memory usage approaching request limit: {memory_usage/1024/1024:.1f}Mi vs {memory_request/1024/1024:.1f}Mi")
        
        # If no recommendations, return None
        if recommendations['cpu_request'] == cpu_request and recommendations['memory_request'] == memory_request:
            return None
        
        # Convert bytes to human readable format
        def format_bytes(bytes_val):
            if bytes_val >= 1024 * 1024 * 1024:
                return f"{bytes_val / 1024 / 1024 / 1024:.1f}Gi"
            elif bytes_val >= 1024 * 1024:
                return f"{bytes_val / 1024 / 1024:.0f}Mi"
            elif bytes_val >= 1024:
                return f"{bytes_val / 1024:.0f}Ki"
            else:
                return f"{bytes_val:.0f}B"
        
        # Format CPU cores
        def format_cpu(cpu_val):
            if cpu_val >= 1:
                return f"{cpu_val:.2f}"
            else:
                return f"{cpu_val * 1000:.0f}m"
        
        return ResourceRecommendation(
            namespace=data['namespace'],
            pod_name=data['pod'],
            current_cpu_request=format_cpu(cpu_request),
            current_cpu_limit=format_cpu(data.get('cpu_limit', cpu_request * 5)),
            current_memory_request=format_bytes(memory_request),
            current_memory_limit=format_bytes(data.get('memory_limit', memory_request * 2)),
            current_cpu_usage_avg=format_cpu(cpu_usage),
            current_memory_usage_avg=format_bytes(memory_usage),
            recommended_cpu_request=format_cpu(recommendations['cpu_request']),
            recommended_cpu_limit=format_cpu(recommendations['cpu_limit']),
            recommended_memory_request=format_bytes(recommendations['memory_request']),
            recommended_memory_limit=format_bytes(recommendations['memory_limit']),
            confidence=confidence,
            potential_savings_monthly=potential_savings,
            reason="; ".join(reason_parts)
        )
    
    def export_recommendations(self, recommendations: List[ResourceRecommendation], format: str = 'json') -> str:
        """Export recommendations in specified format"""
        if format == 'json':
            return json.dumps([{
                'namespace': r.namespace,
                'pod': r.pod_name,
                'current': {
                    'cpu_request': r.current_cpu_request,
                    'cpu_limit': r.current_cpu_limit,
                    'memory_request': r.current_memory_request,
                    'memory_limit': r.current_memory_limit
                },
                'recommended': {
                    'cpu_request': r.recommended_cpu_request,
                    'cpu_limit': r.recommended_cpu_limit,
                    'memory_request': r.recommended_memory_request,
                    'memory_limit': r.recommended_memory_limit
                },
                'usage': {
                    'cpu_avg': r.current_cpu_usage_avg,
                    'memory_avg': r.current_memory_usage_avg
                },
                'confidence': r.confidence,
                'potential_savings_monthly': r.potential_savings_monthly,
                'reason': r.reason
            } for r in recommendations], indent=2)
        
        elif format == 'yaml':
            yaml_content = []
            for r in recommendations:
                yaml_content.append(f"""
# {r.namespace}/{r.pod_name}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {r.pod_name}
  namespace: {r.namespace}
spec:
  template:
    spec:
      containers:
      - name: {r.pod_name}
        resources:
          requests:
            cpu: {r.recommended_cpu_request}
            memory: {r.recommended_memory_request}
          limits:
            cpu: {r.recommended_cpu_limit}
            memory: {r.recommended_memory_limit}
# Current usage: CPU {r.current_cpu_usage_avg}, Memory {r.current_memory_usage_avg}
# Confidence: {r.confidence} | Potential savings: ${r.potential_savings_monthly:.2f}/month
# Reason: {r.reason}
""")
            return "\n".join(yaml_content)
        
        elif format == 'markdown':
            md_content = ["# Right-Sizing Recommendations\n"]
            md_content.append(f"Generated on: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
            md_content.append(f"Total recommendations: {len(recommendations)}\n")
            md_content.append(f"Total potential savings: ${sum(r.potential_savings_monthly for r in recommendations):.2f}/month\n")
            md_content.append("\n## Recommendations\n\n")
            
            for r in recommendations:
                md_content.append(f"### {r.namespace}/{r.pod_name}\n")
                md_content.append(f"**Confidence:** {r.confidence}\n")
                md_content.append(f"**Potential Savings:** ${r.potential_savings_monthly:.2f}/month\n\n")
                
                md_content.append("**Current Resources:**\n")
                md_content.append(f"- CPU Request: {r.current_cpu_request}\n")
                md_content.append(f"- CPU Limit: {r.current_cpu_limit}\n")
                md_content.append(f"- Memory Request: {r.current_memory_request}\n")
                md_content.append(f"- Memory Limit: {r.current_memory_limit}\n\n")
                
                md_content.append("**Recommended Resources:**\n")
                md_content.append(f"- CPU Request: {r.recommended_cpu_request}\n")
                md_content.append(f"- CPU Limit: {r.recommended_cpu_limit}\n")
                md_content.append(f"- Memory Request: {r.recommended_memory_request}\n")
                md_content.append(f"- Memory Limit: {r.recommended_memory_limit}\n\n")
                
                md_content.append(f"**Current Usage:** CPU {r.current_cpu_usage_avg}, Memory {r.current_memory_usage_avg}\n")
                md_content.append(f"**Reason:** {r.reason}\n\n")
                md_content.append("---\n\n")
            
            return "".join(md_content)
        
        else:
            raise ValueError(f"Unsupported format: {format}")

def main():
    parser = argparse.ArgumentParser(description='Analyze Kubernetes resource usage and provide right-sizing recommendations')
    parser.add_argument('--prometheus-url', default='http://prometheus:9090', help='Prometheus server URL')
    parser.add_argument('--time-range', default='1h', help='Time range to analyze (e.g., 1h, 6h, 24h)')
    parser.add_argument('--confidence-threshold', type=float, default=0.8, help='Minimum confidence threshold for recommendations')
    parser.add_argument('--format', choices=['json', 'yaml', 'markdown'], default='markdown', help='Output format')
    parser.add_argument('--output', help='Output file (optional, defaults to stdout)')
    
    args = parser.parse_args()
    
    analyzer = RightSizingAnalyzer(args.prometheus_url)
    recommendations = analyzer.analyze_right_sizing_opportunities(args.confidence_threshold)
    
    if not recommendations:
        print("No recommendations found.")
        return
    
    output = analyzer.export_recommendations(recommendations, args.format)
    
    if args.output:
        with open(args.output, 'w') as f:
            f.write(output)
        print(f"Recommendations exported to {args.output}")
    else:
        print(output)

if __name__ == "__main__":
    main()