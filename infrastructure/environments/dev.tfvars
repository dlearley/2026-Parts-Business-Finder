environment = "dev"
app_version = "dev"
container_image = "public.ecr.aws/nginx/nginx:stable-alpine"

db_username = "parts_finder_dev"

db_multi_az = false
backup_retention_days = 7

desired_count_blue = 1
desired_count_green = 0

enable_deletion_protection = false
