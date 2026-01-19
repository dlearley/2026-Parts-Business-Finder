#!/bin/bash

# Database Infrastructure Verification Script
# Tests all components of the PostgreSQL HA setup

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Test results
TESTS_PASSED=0
TESTS_FAILED=0

log_success() {
    echo -e "${GREEN}✓${NC} $1"
    ((TESTS_PASSED++))
}

log_failure() {
    echo -e "${RED}✗${NC} $1"
    ((TESTS_FAILED++))
}

log_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

# Test Docker Compose stack
test_docker_stack() {
    echo "Testing Docker Compose stack..."
    
    if docker-compose version >/dev/null 2>&1; then
        log_success "Docker Compose is installed"
    else
        log_failure "Docker Compose is not installed"
        return 1
    fi
    
    if [[ -f "${PROJECT_ROOT}/docker-compose.yml" ]]; then
        log_success "docker-compose.yml exists"
    else
        log_failure "docker-compose.yml not found"
        return 1
    fi
    
    # Try to parse the compose file
    if docker-compose -f "${PROJECT_ROOT}/docker-compose.yml" config >/dev/null 2>&1; then
        log_success "Docker Compose file is valid"
    else
        log_failure "Docker Compose file has errors"
        return 1
    fi
}

# Test configuration files
test_configuration_files() {
    echo "Testing configuration files..."
    
    local config_files=(
        "config/postgresql.conf"
        "config/postgresql.replica.conf"
        "config/pgbouncer.ini"
        "config/backup.env.template"
    )
    
    for config_file in "${config_files[@]}"; do
        if [[ -f "${PROJECT_ROOT}/${config_file}" ]]; then
            log_success "Configuration file exists: ${config_file}"
        else
            log_failure "Configuration file missing: ${config_file}"
        fi
    done
}

# Test script files
test_script_files() {
    echo "Testing deployment scripts..."
    
    local script_files=(
        "scripts/deploy.sh"
        "scripts/backup/automated-backups.sh"
        "scripts/recovery/pitr-recovery.sh"
        "scripts/recovery/failover-recovery.sh"
    )
    
    for script_file in "${script_files[@]}"; do
        if [[ -f "${PROJECT_ROOT}/${script_file}" ]]; then
            if [[ -x "${PROJECT_ROOT}/${script_file}" ]]; then
                log_success "Script is executable: ${script_file}"
            else
                log_warning "Script exists but is not executable: ${script_file}"
            fi
        else
            log_failure "Script not found: ${script_file}"
        fi
    done
}

# Test documentation
test_documentation() {
    echo "Testing documentation..."
    
    if [[ -f "${PROJECT_ROOT}/README.md" ]]; then
        log_success "README.md exists"
    else
        log_failure "README.md not found"
    fi
    
    if [[ -f "${PROJECT_ROOT}/docs/database-architecture.md" ]]; then
        log_success "Architecture documentation exists"
    else
        log_failure "Architecture documentation not found"
    fi
    
    if [[ -f "${PROJECT_ROOT}/docker-compose.yml" ]]; then
        # Check for key services
        if grep -q "postgres-primary" "${PROJECT_ROOT}/docker-compose.yml"; then
            log_success "Primary database service defined"
        else
            log_failure "Primary database service not defined"
        fi
        
        if grep -q "postgres-replica" "${PROJECT_ROOT}/docker-compose.yml"; then
            log_success "Replica database service defined"
        else
            log_failure "Replica database service not defined"
        fi
        
        if grep -q "pgbouncer" "${PROJECT_ROOT}/docker-compose.yml"; then
            log_success "PgBouncer service defined"
        else
            log_failure "PgBouncer service not defined"
        fi
        
        if grep -q "prometheus" "${PROJECT_ROOT}/docker-compose.yml"; then
            log_success "Prometheus service defined"
        else
            log_failure "Prometheus service not defined"
        fi
        
        if grep -q "grafana" "${PROJECT_ROOT}/docker-compose.yml"; then
            log_success "Grafana service defined"
        else
            log_failure "Grafana service not defined"
        fi
    fi
}

# Test monitoring configuration
test_monitoring_config() {
    echo "Testing monitoring configuration..."
    
    if [[ -f "${PROJECT_ROOT}/monitoring/prometheus-postgres-exporter.yml" ]]; then
        log_success "Prometheus exporter configuration exists"
    else
        log_failure "Prometheus exporter configuration not found"
    fi
    
    # Test for replication monitoring
    if grep -q "pg_replication" "${PROJECT_ROOT}/monitoring/prometheus-postgres-exporter.yml"; then
        log_success "Replication monitoring configured"
    else
        log_failure "Replication monitoring not configured"
    fi
    
    # Test for backup monitoring
    if grep -q "pg_backup" "${PROJECT_ROOT}/monitoring/prometheus-postgres-exporter.yml"; then
        log_success "Backup monitoring configured"
    else
        log_failure "Backup monitoring not configured"
    fi
}

# Test backup configuration
test_backup_config() {
    echo "Testing backup configuration..."
    
    if [[ -f "${PROJECT_ROOT}/config/backup.env.template" ]]; then
        log_success "Backup configuration template exists"
    else
        log_failure "Backup configuration template not found"
    fi
    
    # Check for essential backup variables
    if grep -q "DB_HOST" "${PROJECT_ROOT}/config/backup.env.template"; then
        log_success "Database host configuration present"
    else
        log_failure "Database host configuration missing"
    fi
    
    if grep -q "S3_BUCKET" "${PROJECT_ROOT}/config/backup.env.template"; then
        log_success "S3 configuration present"
    else
        log_failure "S3 configuration missing"
    fi
    
    if grep -q "BACKUP_RETENTION_DAYS" "${PROJECT_ROOT}/config/backup.env.template"; then
        log_success "Retention configuration present"
    else
        log_failure "Retention configuration missing"
    fi
}

# Test infrastructure as code
test_infrastructure_as_code() {
    echo "Testing infrastructure as code..."
    
    if [[ -f "${PROJECT_ROOT}/infrastructure/main.tf" ]]; then
        log_success "Terraform main configuration exists"
        
        # Check for essential AWS resources
        if grep -q "aws_rds_cluster" "${PROJECT_ROOT}/infrastructure/main.tf"; then
            log_success "RDS cluster configuration present"
        else
            log_failure "RDS cluster configuration missing"
        fi
        
        if grep -q "aws_s3_bucket" "${PROJECT_ROOT}/infrastructure/main.tf"; then
            log_success "S3 backup bucket configuration present"
        else
            log_failure "S3 backup bucket configuration missing"
        fi
    else
        log_failure "Terraform main configuration not found"
    fi
    
    if [[ -f "${PROJECT_ROOT}/infrastructure/variables.tf" ]]; then
        log_success "Terraform variables configuration exists"
    else
        log_failure "Terraform variables configuration not found"
    fi
}

# Test recovery scripts
test_recovery_scripts() {
    echo "Testing recovery script functionality..."
    
    # Test PITR script structure
    if [[ -f "${PROJECT_ROOT}/scripts/recovery/pitr-recovery.sh" ]]; then
        if grep -q "validate_recovery_time" "${PROJECT_ROOT}/scripts/recovery/pitr-recovery.sh"; then
            log_success "PITR script has validation logic"
        else
            log_failure "PITR script missing validation logic"
        fi
        
        if grep -q "restore_base_backup" "${PROJECT_ROOT}/scripts/recovery/pitr-recovery.sh"; then
            log_success "PITR script has restore functionality"
        else
            log_failure "PITR script missing restore functionality"
        fi
    fi
    
    # Test failover script structure
    if [[ -f "${PROJECT_ROOT}/scripts/recovery/failover-recovery.sh" ]]; then
        if grep -q "failover_primary" "${PROJECT_ROOT}/scripts/recovery/failover-recovery.sh"; then
            log_success "Failover script has primary failover logic"
        else
            log_failure "Failover script missing primary failover logic"
        fi
        
        if grep -q "failover_region" "${PROJECT_ROOT}/scripts/recovery/failover-recovery.sh"; then
            log_success "Failover script has regional failover logic"
        else
            log_failure "Failover script missing regional failover logic"
        fi
    fi
}

# Test high availability configuration
test_high_availability_config() {
    echo "Testing high availability configuration..."
    
    # Check for replication configuration
    if [[ -f "${PROJECT_ROOT}/config/postgresql.conf" ]]; then
        if grep -q "synchronous_standby_names" "${PROJECT_ROOT}/config/postgresql.conf"; then
            log_success "Synchronous replication configured"
        else
            log_warning "Synchronous replication not configured in primary"
        fi
    fi
    
    # Check for multiple replica definitions
    if grep -q "postgres-replica-1\|postgres-replica-2\|read replicas" "${PROJECT_ROOT}/docker-compose.yml"; then
        log_success "Multiple replica services defined"
    else
        log_warning "Only single replica or no replicas defined"
    fi
    
    # Check for connection pooling
    if [[ -f "${PROJECT_ROOT}/config/pgbouncer.ini" ]]; then
        if grep -q "pool_mode" "${PROJECT_ROOT}/config/pgbouncer.ini"; then
            log_success "Connection pooling configured"
        else
            log_failure "Connection pooling configuration incomplete"
        fi
    fi
}

# Show summary
show_summary() {
    echo ""
    echo "=================================="
    echo "Verification Summary"
    echo "=================================="
    echo "Tests Passed: ${TESTS_PASSED}"
    echo "Tests Failed: ${TESTS_FAILED}"
    echo ""
    
    if [[ ${TESTS_FAILED} -eq 0 ]]; then
        echo -e "${GREEN}All tests passed! Deployment is ready.${NC}"
        echo ""
        echo "Next steps:"
        echo "1. Review configuration files in config/"
        echo "2. Set environment variables (DB_PASSWORD, AWS credentials, etc.)"
        echo "3. Run deployment: ./scripts/deploy.sh [environment]"
        echo "4. Test connectivity to database"
        echo "5. Verify backup automation is working"
        exit 0
    else
        echo -e "${RED}Some tests failed. Please review the output above.${NC}"
        exit 1
    fi
}

# Main verification execution
main() {
    echo "PostgreSQL HA Infrastructure Verification"
    echo "========================================="
    echo ""
    
    test_docker_stack
    test_configuration_files
    test_script_files
    test_documentation
    test_monitoring_config
    test_backup_config
    test_infrastructure_as_code
    test_recovery_scripts
    test_high_availability_config
    
    show_summary
}

# Execute main function
main "$@"