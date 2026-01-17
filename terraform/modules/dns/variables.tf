variable "environment" {
  type        = string
  description = "Environment"
}

variable "region" {
  type        = string
  description = "AWS region"
}

variable "domain_name" {
  type        = string
  description = "Base domain (e.g. parts-finder.com)"
}

variable "create_hosted_zone" {
  type        = bool
  description = "Create Route53 hosted zone"
  default     = false
}

variable "hosted_zone_id" {
  type        = string
  description = "Existing hosted zone id"
  default     = null
}

variable "alb_dns_name" {
  type        = string
  description = "ALB DNS name"
  default     = null
}

variable "alb_zone_id" {
  type        = string
  description = "ALB hosted zone id"
  default     = null
}

variable "create_dns_records" {
  type        = bool
  description = "Create Route53 records pointing to ALB"
  default     = false
}

variable "tags" {
  type        = map(string)
  description = "Tags"
  default     = {}
}
