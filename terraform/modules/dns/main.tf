locals {
  name_prefix = "parts-finder-${var.environment}"
}

resource "aws_route53_zone" "this" {
  count = var.create_hosted_zone && var.hosted_zone_id == null ? 1 : 0

  name = var.domain_name

  tags = var.tags
}

locals {
  zone_id = coalesce(var.hosted_zone_id, try(aws_route53_zone.this[0].zone_id, null))
}

resource "aws_acm_certificate" "wildcard" {
  count = local.zone_id != null ? 1 : 0

  domain_name       = "*.${var.domain_name}"
  validation_method = "DNS"

  tags = var.tags
}

resource "aws_route53_record" "cert_validation" {
  for_each = local.zone_id != null ? {
    for dvo in aws_acm_certificate.wildcard[0].domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  } : {}

  zone_id = local.zone_id
  name    = each.value.name
  type    = each.value.type
  ttl     = 60
  records = [each.value.record]
}

resource "aws_acm_certificate_validation" "wildcard" {
  count = local.zone_id != null ? 1 : 0

  certificate_arn         = aws_acm_certificate.wildcard[0].arn
  validation_record_fqdns = [for r in aws_route53_record.cert_validation : r.fqdn]
}

resource "aws_route53_record" "api" {
  count = var.create_dns_records && local.zone_id != null && var.alb_dns_name != null && var.alb_zone_id != null ? 1 : 0

  zone_id = local.zone_id
  name    = "api.${var.domain_name}"
  type    = "A"

  alias {
    name                   = var.alb_dns_name
    zone_id                = var.alb_zone_id
    evaluate_target_health = true
  }
}

resource "aws_route53_record" "api_env" {
  count = var.create_dns_records && local.zone_id != null && var.alb_dns_name != null && var.alb_zone_id != null ? 1 : 0

  zone_id = local.zone_id
  name    = "api-${var.environment}.${var.domain_name}"
  type    = "A"

  alias {
    name                   = var.alb_dns_name
    zone_id                = var.alb_zone_id
    evaluate_target_health = true
  }
}
