environment = "production"
app_version = "1.0.0"
container_image = "public.ecr.aws/nginx/nginx:stable-alpine"

# Recommended: provide db_username via TF_VAR_db_username or a secure tfvars file not committed to git
# db_username = "CHANGE_ME"

db_multi_az = true
backup_retention_days = 30

desired_count_blue = 3
desired_count_green = 0

enable_deletion_protection = true
