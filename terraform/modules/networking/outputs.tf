output "vpc_id" {
  value = aws_vpc.this.id
}

output "vpc_cidr" {
  value = aws_vpc.this.cidr_block
}

output "public_subnet_ids" {
  value = [for s in aws_subnet.public : s.id]
}

output "private_subnet_ids" {
  value = [for s in aws_subnet.private : s.id]
}

output "database_subnet_ids" {
  value = [for s in aws_subnet.database : s.id]
}

output "nat_gateway_public_ips" {
  value = [for e in aws_eip.nat : e.public_ip]
}

output "kubernetes_nodes_security_group_id" {
  value = aws_security_group.kubernetes_nodes.id
}

output "rds_security_group_id" {
  value = aws_security_group.rds.id
}

output "redis_security_group_id" {
  value = aws_security_group.redis.id
}

output "alb_security_group_id" {
  value = aws_security_group.alb.id
}
