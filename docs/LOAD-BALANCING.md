# Load Balancing Guide

## Overview

This guide covers the load balancing strategies and configurations for the Parts Finder 2026 platform. The system uses multiple layers of load balancing to distribute traffic efficiently and ensure high availability.

## Load Balancing Layers

### 1. Global Layer - CDN
- **Provider**: CloudFlare or AWS CloudFront
- **Purpose**: Distribute static assets and cache responses globally
- **Benefits**: 
  - Reduced latency for global users
  - Reduced load on origin servers
  - DDoS protection

### 2. Regional Layer - AWS Load Balancer
- **Types**: ALB (Layer 7) and NLB (Layer 4)
- **Purpose**: Distribute traffic across Kubernetes pods
- **Benefits**:
  - Health checking and auto-failover
  - SSL/TLS termination
  - Path-based routing

### 3. Service Layer - Kubernetes Service
- **Type**: ClusterIP/LoadBalancer
- **Purpose**: Internal traffic distribution within cluster
- **Benefits**:
  - Service discovery
  - Load balancing across pods
  - Zero-downtime deployments

## Load Balancing Algorithms

### Round Robin
**Use Case**: Default algorithm for uniform traffic distribution

**Configuration**:
```json
{
  "roundRobin": {
    "enabled": true,
    "healthCheckInterval": 10,
    "healthyThreshold": 3,
    "unhealthyThreshold": 2
  }
}
```

**Pros**:
- Simple and predictable
- Uniform distribution
- No state required

**Cons**:
- Doesn't account for server load
- May send requests to busy servers

### Least Connections
**Use Case**: When connections have varying durations

**Configuration**:
```json
{
  "leastConnections": {
    "enabled": true,
    "maxConnections": 10000
  }
}
```

**Pros**:
- Better for long-lived connections
- Accounts for server load
- More efficient resource usage

**Cons**:
- Requires tracking connection state
- Slightly more complex

### Weighted Distribution
**Use Case**: When servers have different capacities

**Configuration**:
```json
{
  "weighted": {
    "enabled": true,
    "weights": {
      "server-1": 50,
      "server-2": 30,
      "server-3": 20
    }
  }
}
```

**Pros**:
- Can account for different server capacities
- Useful during canary deployments
- Flexible traffic distribution

**Cons**:
- Requires manual configuration
- Needs updates when capacity changes

### Sticky Sessions
**Use Case**: When session state must be maintained (not recommended for stateless apps)

**Configuration**:
```json
{
  "stickySessions": {
    "enabled": false,
    "duration": 3600
  }
}
```

**Note**: We keep sticky sessions disabled to maintain statelessness and enable better scaling.

## Health Checks

### HTTP Health Check
**Endpoint**: `/health`
**Method**: GET
**Expected Status**: 200
**Response Time**: < 100ms

**Health Check Parameters**:
```yaml
healthCheck:
  interval: 5              # seconds between checks
  timeout: 2               # timeout for each check
  healthyThreshold: 2      # consecutive successes to mark healthy
  unhealthyThreshold: 2    # consecutive failures to mark unhealthy
  path: /health
  port: 3000
```

### Health Check Response Format
```json
{
  "status": "healthy",
  "timestamp": "2026-01-22T10:30:00Z",
  "services": {
    "database": "connected",
    "cache": "connected",
    "queue": "connected"
  },
  "metrics": {
    "uptime": 3600,
    "activeConnections": 45,
    "memoryUsage": "65%"
  }
}
```

## Traffic Splitting Strategies

### Canary Deployment
**Purpose**: Gradually roll out new versions

```yaml
trafficSplitting:
  canary:
    enabled: true
    newVersionPercentage: 5
    oldVersionPercentage: 95
```

**Rollout Strategy**:
1. Deploy new version to 5% of traffic
2. Monitor error rates and performance
3. If stable, increase to 25%
4. Continue increasing: 50% → 75% → 100%
5. Remove old version

### Blue-Green Deployment
**Purpose**: Zero-downtime deployments with instant rollback

```yaml
trafficSplitting:
  blueGreen:
    enabled: true
    activeEnvironment: "blue"
```

**Deployment Process**:
1. Deploy to "green" environment
2. Test green environment
3. Switch traffic 100% to green
4. Keep blue as instant rollback option
5. After stability, update blue for next deployment

### A/B Testing
**Purpose**: Test different features with real users

```yaml
trafficSplitting:
  abTesting:
    enabled: true
    variants:
      A: 50
      B: 50
```

## AWS ALB Configuration

### Target Group Configuration
```yaml
TargetGroup:
  Protocol: HTTP
  Port: 3000
  HealthCheckProtocol: HTTP
  HealthCheckPath: /health
  HealthCheckIntervalSeconds: 10
  HealthCheckTimeoutSeconds: 5
  HealthyThresholdCount: 2
  UnhealthyThresholdCount: 2
  Matcher:
    HttpCode: 200
  TargetType: ip
  DeregistrationDelay: 30
```

### Listener Rules
```yaml
Listeners:
  - Port: 443
    Protocol: HTTPS
    DefaultActions:
      - Type: forward
        TargetGroupArn: !Ref APITargetGroup
    Certificates:
      - CertificateArn: !Ref SSLCertificate
    Rules:
      - Priority: 1
        Conditions:
          - Field: path-pattern
            Values: ["/api/*"]
        Actions:
          - Type: forward
            TargetGroupArn: !Ref APITargetGroup
      - Priority: 2
        Conditions:
          - Field: path-pattern
            Values: ["/health"]
        Actions:
          - Type: forward
            TargetGroupArn: !Ref HealthTargetGroup
```

## Connection Settings

### Keep-Alive
```json
{
  "keepAlive": true,
  "keepAliveTimeout": 60,
  "maxConnections": 10000
}
```

**Benefits**:
- Reduces connection overhead
- Improves throughput
- Lowers latency

### Timeouts
```json
{
  "connectionTimeout": 5,
  "requestTimeout": 30,
  "idleTimeout": 60
}
```

### Backlog
```json
{
  "backlog": 1024
}
```

**Note**: Increase backlog for high-concurrency scenarios.

## Monitoring Load Balancer

### Key Metrics
- **Request Count**: Total requests per second
- **Target Response Time**: Average response time from targets
- **Healthy/Unhealthy Targets**: Number of healthy vs unhealthy targets
- **HTTP 4xx/5xx**: Error rates
- **Active Connections**: Current active connections
- **New Connections**: New connections per second

### CloudWatch Alarms
```yaml
Alarms:
  - Name: HighResponseTime
    Metric: TargetResponseTime
    Threshold: 500ms
    EvaluationPeriods: 2
    Period: 60
  
  - Name: UnhealthyTargets
    Metric: UnHealthyHostCount
    Threshold: 1
    EvaluationPeriods: 2
    Period: 60
  
  - Name: High5xxErrors
    Metric: HTTPCode_Target_5XX_Count
    Threshold: 10
    EvaluationPeriods: 1
    Period: 60
```

## Troubleshooting

### Problem: Uneven Traffic Distribution
**Symptoms**: Some pods receiving significantly more traffic than others
**Causes**:
- Long-lived connections with least-connections algorithm
- Sticky sessions enabled
- Pod readiness issues

**Solutions**:
1. Switch to round-robin algorithm
2. Disable sticky sessions
3. Check pod readiness probes
4. Verify connection draining settings

### Problem: High Latency
**Symptoms**: Increased response times
**Causes**:
- Health check failures
- Unhealthy targets
- Network congestion
- Backend slowness

**Solutions**:
1. Check target health status
2. Review backend performance metrics
3. Increase target capacity
4. Verify network configuration

### Problem: Connection Timeouts
**Symptoms**: Clients timing out
**Causes**:
- Backend not responding
- Timeout values too low
- Network issues

**Solutions**:
1. Increase timeout values
2. Check backend logs
3. Verify network connectivity
4. Scale up backend capacity

## Best Practices

1. **Always use health checks**: Ensure unhealthy targets are removed quickly
2. **Set appropriate timeouts**: Balance between responsiveness and stability
3. **Monitor continuously**: Track metrics and set up alerts
4. **Test failover**: Regularly test failure scenarios
5. **Use connection draining**: Prevent connection drops during deployments
6. **Enable access logs**: Essential for debugging and analysis
7. **Implement rate limiting**: Protect backends from overload
8. **Use TLS termination**: Offload SSL processing from backends

## Related Documentation
- [Scaling Architecture](./SCALING-ARCHITECTURE.md)
- [Auto-scaling Configuration](./AUTOSCALING.md)
- [Performance Tuning](./PERFORMANCE-TUNING.md)
