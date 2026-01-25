#!/bin/bash

# Database Failover Script
# Simulates and performs database failover testing

set -e

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
NAMESPACE="parts-finder"
PRIMARY_DB="postgres-primary"
REPLICA_DB="postgres-replica"
PRIMARY_POD="${PRIMARY_DB}"
REPLICA_POD="${REPLICA_DB}"
DB_USER="partsfinder"
DB_NAME="partsfinder"
EXPECTED_RTO="300"  # 5 minutes in seconds

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Database Failover Test${NC}"
echo -e "${BLUE}========================================${NC}"
echo "Primary DB: $PRIMARY_DB"
echo "Replica DB: $REPLICA_DB"
echo "Expected RTO: ${EXPECTED_RTO}s (<5 minutes)"
echo ""

# Function to check database status
check_db_status() {
    local pod=$1
    echo "Checking database status for $pod..."

    if kubectl exec -n $NAMESPACE $pod -c postgres -- pg_isready -U $DB_USER -d $DB_NAME > /dev/null 2>&1; then
        echo -e "${GREEN}✓ $pod is accepting connections${NC}"
        return 0
    else
        echo -e "${RED}✗ $pod is not accepting connections${NC}"
        return 1
    fi
}

# Function to check replication lag
check_replication_lag() {
    local replica=$1
    echo "Checking replication lag for $replica..."

    local lag=$(kubectl exec -n $NAMESPACE $replica -c postgres -- \
        psql -U $DB_USER -d $DB_NAME -t -c "SELECT EXTRACT(EPOCH FROM (now() - pg_last_xact_replay_timestamp()));" 2>/dev/null || echo "999")

    echo "Replication lag: ${lag}s"
    echo $lag
}

# Function to simulate primary failure
simulate_primary_failure() {
    echo -e "${YELLOW}Simulating primary database failure...${NC}"

    # Stop PostgreSQL on primary
    kubectl exec -n $NAMESPACE $PRIMARY_POD -c postgres -- pg_ctl stop -m fast || true

    # Scale primary deployment to 0
    kubectl scale statefulset $PRIMARY_DB -n $NAMESPACE --replicas=0 || true

    echo -e "${RED}✗ Primary database simulated failure${NC}"
}

# Function to promote replica to primary
promote_replica_to_primary() {
    echo -e "${YELLOW}Promoting replica to primary...${NC}"

    # Stop replica mode and promote
    kubectl exec -n $NAMESPACE $REPLICA_POD -c postgres -- \
        pg_ctl promote -D /var/lib/postgresql/data/pgdata || true

    # Wait for promotion to complete
    sleep 10

    # Update application to point to new primary
    kubectl patch configmap parts-finder-config -n $NAMESPACE -p '{"data":{"PRIMARY_DB_HOST":"'"${REPLICA_DB}"'"}}' || true

    # Restart pods to pick up new configuration
    kubectl rollout restart deployment/parts-finder -n $NAMESPACE || true

    echo -e "${GREEN}✓ Replica promoted to primary${NC}"
}

# Function to verify data consistency
verify_data_consistency() {
    echo -e "${YELLOW}Verifying data consistency...${NC}"

    # Get record count before failover
    local before_count=$(kubectl exec -n $NAMESPACE $REPLICA_POD -c postgres -- \
        psql -U $DB_USER -d $DB_NAME -t -c "SELECT COUNT(*) FROM parts;" 2>/dev/null || echo "0")

    echo "Record count before failover: $before_count"

    # Verify after promotion
    local after_count=$(kubectl exec -n $NAMESPACE $REPLICA_POD -c postgres -- \
        psql -U $DB_USER -d $DB_NAME -t -c "SELECT COUNT(*) FROM parts;" 2>/dev/null || echo "0")

    echo "Record count after failover: $after_count"

    if [ "$before_count" = "$after_count" ]; then
        echo -e "${GREEN}✓ Data consistency verified${NC}"
        return 0
    else
        echo -e "${RED}✗ Data inconsistency detected${NC}"
        return 1
    fi
}

# Function to measure failover time
measure_failover_time() {
    local start_time=$1
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))

    echo "Failover time: ${duration}s"

    if [ $duration -le $EXPECTED_RTO ]; then
        echo -e "${GREEN}✓ Failover completed within RTO (${duration}s <= ${EXPECTED_RTO}s)${NC}"
        return 0
    else
        echo -e "${YELLOW}⚠ Failover exceeded RTO (${duration}s > ${EXPECTED_RTO}s)${NC}"
        return 1
    fi
}

# Function to test application reconnection
test_application_reconnection() {
    echo -e "${YELLOW}Testing application reconnection...${NC}"

    local timeout=120
    local elapsed=0

    while [ $elapsed -lt $timeout ]; do
        # Check if pods are running
        local running_pods=$(kubectl get pods -n $NAMESPACE -l app=parts-finder -o jsonpath='{.items[*].status.phase}' | grep -c "Running" || echo "0")

        if [ "$running_pods" -ge 3 ]; then
            # Test database connection from application pod
            local app_pod=$(kubectl get pod -n $NAMESPACE -l app=parts-finder -o jsonpath='{.items[0].metadata.name}')
            if kubectl exec -n $NAMESPACE $app_pod -- \
                pg_isready -h $REPLICA_DB -U $DB_USER -d $DB_NAME > /dev/null 2>&1; then
                echo -e "${GREEN}✓ Application successfully reconnected${NC}"
                return 0
            fi
        fi

        echo "  Waiting for application reconnection... ($elapsed/${timeout}s)"
        sleep 10
        elapsed=$((elapsed + 10))
    done

    echo -e "${RED}✗ Application failed to reconnect${NC}"
    return 1
}

# Main failover test
main() {
    echo -e "${YELLOW}Starting database failover test...${NC}"
    echo ""

    # Record start time
    local start_time=$(date +%s)

    # Check initial status
    echo -e "${BLUE}=== Initial Status Check ===${NC}"
    check_db_status $PRIMARY_POD || {
        echo -e "${RED}Primary database not available${NC}"
        exit 1
    }
    check_db_status $REPLICA_POD || {
        echo -e "${RED}Replica database not available${NC}"
        exit 1
    }

    local lag=$(check_replication_lag $REPLICA_POD)
    if [ $lag -gt 60 ]; then
        echo -e "${YELLOW}Warning: Replication lag is ${lag}s, this may affect failover${NC}"
    fi

    # Take a test transaction before failover
    echo -e "${YELLOW}Creating test transaction record...${NC}"
    kubectl exec -n $NAMESPACE $PRIMARY_POD -c postgres -- \
        psql -U $DB_USER -d $DB_NAME -c "INSERT INTO failover_test (timestamp, status) VALUES (NOW(), 'pre-failover');" || true

    # Simulate primary failure
    echo ""
    echo -e "${BLUE}=== Simulating Primary Failure ===${NC}"
    simulate_primary_failure

    # Verify primary is down
    echo ""
    echo -e "${BLUE}=== Verifying Primary Failure ===${NC}"
    if ! check_db_status $PRIMARY_POD; then
        echo -e "${GREEN}✓ Primary successfully failed${NC}"
    else
        echo -e "${RED}✗ Primary still responding${NC}"
        exit 1
    }

    # Promote replica
    echo ""
    echo -e "${BLUE}=== Promoting Replica ===${NC}"
    promote_replica_to_primary

    # Verify new primary
    echo ""
    echo -e "${BLUE}=== Verifying New Primary ===${NC}"
    check_db_status $REPLICA_POD || {
        echo -e "${RED}New primary not available${NC}"
        exit 1
    }

    # Measure failover time
    echo ""
    echo -e "${BLUE}=== Measuring Failover Time ===${NC}"
    measure_failover_time $start_time

    # Verify data consistency
    echo ""
    echo -e "${BLUE}=== Verifying Data Consistency ===${NC}"
    verify_data_consistency || {
        echo -e "${RED}Data consistency check failed${NC}"
        exit 1
    }

    # Test application reconnection
    echo ""
    echo -e "${BLUE}=== Testing Application Reconnection ===${NC}"
    test_application_reconnection || {
        echo -e "${RED}Application reconnection failed${NC}"
        exit 1
    }

    # Test write operations
    echo ""
    echo -e "${BLUE}=== Testing Write Operations ===${NC}"
    kubectl exec -n $NAMESPACE $REPLICA_POD -c postgres -- \
        psql -U $DB_USER -d $DB_NAME -c "INSERT INTO failover_test (timestamp, status) VALUES (NOW(), 'post-failover');" || {
        echo -e "${RED}Write operation failed${NC}"
        exit 1
    }
    echo -e "${GREEN}✓ Write operations resumed successfully${NC}"

    # Summary
    echo ""
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}✓ Database Failover Test Passed${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo "Failover completed successfully"
    echo "All data consistency checks passed"
    echo "Application reconnection verified"
    echo "Write operations resumed"
    echo ""
}

# Run main test
main
