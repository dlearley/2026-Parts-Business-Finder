# GCP setup (scaffold)

GCP provider configuration is present (`providers.tf`), but AWS is the current reference implementation.

To extend this for GCP:
- Add GKE module(s)
- Add CloudSQL (Postgres) module
- Add Memorystore (Redis) module
- Add VPC/subnets + Cloud NAT
- Add Cloud Logging/Monitoring
