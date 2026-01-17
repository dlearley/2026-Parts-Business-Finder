resource "aws_s3_bucket" "state" {
  count    = var.bootstrap_state_backend ? 1 : 0
  provider = aws.state

  bucket = var.state_bucket_name

  tags = merge(local.tags, {
    Name = "${local.name_prefix}-tf-state"
  })
}

resource "aws_s3_bucket_ownership_controls" "state" {
  count    = var.bootstrap_state_backend ? 1 : 0
  provider = aws.state

  bucket = aws_s3_bucket.state[0].id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_public_access_block" "state" {
  count    = var.bootstrap_state_backend ? 1 : 0
  provider = aws.state

  bucket                  = aws_s3_bucket.state[0].id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "state" {
  count    = var.bootstrap_state_backend ? 1 : 0
  provider = aws.state

  bucket = aws_s3_bucket.state[0].id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  count    = var.bootstrap_state_backend ? 1 : 0
  provider = aws.state

  bucket = aws_s3_bucket.state[0].id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_dynamodb_table" "locks" {
  count    = var.bootstrap_state_backend ? 1 : 0
  provider = aws.state

  name         = var.state_lock_table
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "LockID"

  attribute {
    name = "LockID"
    type = "S"
  }

  tags = merge(local.tags, {
    Name = "${local.name_prefix}-tf-locks"
  })
}
