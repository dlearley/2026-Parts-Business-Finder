output "hosted_zone_id" {
  value = local.zone_id
}

output "name_servers" {
  value = try(aws_route53_zone.this[0].name_servers, null)
}

output "certificate_arn" {
  value = try(aws_acm_certificate_validation.wildcard[0].certificate_arn, null)
}
