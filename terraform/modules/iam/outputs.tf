output "node_role_arn" {
  value = var.node_role_arn
}

output "irsa_role_arns" {
  value = { for k, r in aws_iam_role.irsa : k => r.arn }
}

output "admin_role_arn" {
  value = aws_iam_role.admin.arn
}
