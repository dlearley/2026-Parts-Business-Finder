# cache module (AWS ElastiCache Redis)

Creates:
- ElastiCache Redis replication group with TLS and auth token
- Subnet group (private subnets)
- Parameter group (AOF enabled, allkeys-lru)
- Secrets Manager secret containing the auth token
- CloudWatch alarms for CPU, evictions, and network in

## Cluster mode
By default, cluster mode is enabled in production (1 shard with replicas), and disabled in dev/staging.
