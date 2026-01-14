environment = "staging"
app_version = "staging"
container_image = "public.ecr.aws/nginx/nginx:stable-alpine"

db_username = "parts_finder_staging"

db_multi_az = false
backup_retention_days = 14

desired_count_blue = 2
desired_count_green = 0

enable_deletion_protection = false
