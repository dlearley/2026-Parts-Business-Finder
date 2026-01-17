# monitoring module (AWS CloudWatch + SNS)

Creates (when `enable_monitoring = true`):
- SNS topic for alerts
- CloudWatch log groups for application, RDS, and Redis
- CloudWatch dashboard with RDS/Redis metrics
- Example custom-metric alarm under the `PartsFinderApp` namespace

For full Kubernetes node/pod metrics, enable Container Insights and emit custom application metrics from pods.
