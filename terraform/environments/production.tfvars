environment          = "production"
cluster_min_size     = 3
cluster_max_size     = 20
cluster_desired_size = 5

database_instance_class      = "db.r6g.xlarge"
database_allocated_storage  = 100
redis_node_type              = "cache.r6g.xlarge"

enable_monitoring = true
