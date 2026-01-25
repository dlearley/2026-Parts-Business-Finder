#!/bin/bash

# Performance Test Runner Script
# Executes all performance tests in sequence

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
BASE_URL="${BASE_URL:-http://localhost:8080}"
RESULTS_DIR="./performance-testing/reports"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

echo -e "${GREEN}======================================${NC}"
echo -e "${GREEN}Performance Testing Suite${NC}"
echo -e "${GREEN}======================================${NC}"
echo "Base URL: $BASE_URL"
echo "Results Directory: $RESULTS_DIR"
echo "Timestamp: $TIMESTAMP"
echo ""

# Create results directory
mkdir -p "$RESULTS_DIR"

# Function to run a test
run_test() {
    local test_name=$1
    local test_file=$2
    local test_type=$3

    echo -e "${YELLOW}Running: $test_name${NC}"
    echo "Type: $test_type"

    if [ ! -f "$test_file" ]; then
        echo -e "${RED}Test file not found: $test_file${NC}"
        return 1
    fi

    local output_file="$RESULTS_DIR/${test_type}_${test_name}_${TIMESTAMP}.json"

    if k6 run --out json="$output_file" "$test_file"; then
        echo -e "${GREEN}✓ $test_name passed${NC}"
        return 0
    else
        echo -e "${RED}✗ $test_name failed${NC}"
        return 1
    fi
}

# Counters
TOTAL=0
PASSED=0
FAILED=0

# ============================================
# LOAD TESTS
# ============================================
echo -e "\n${GREEN}=== LOAD TESTS ===${NC}"

run_test "smoke" "./performance-testing/load-tests/smoke-test.js" "load" && ((PASSED++)) || ((FAILED++))
((TOTAL++))

run_test "baseline" "./performance-testing/load-tests/baseline-load.js" "load" && ((PASSED++)) || ((FAILED++))
((TOTAL++))

run_test "incremental" "./performance-testing/load-tests/incremental-load.js" "load" && ((PASSED++)) || ((FAILED++))
((TOTAL++))

# ============================================
# STRESS TESTS
# ============================================
echo -e "\n${GREEN}=== STRESS TESTS ===${NC}"

run_test "extreme-load" "./performance-testing/stress-tests/extreme-load.js" "stress" && ((PASSED++)) || ((FAILED++))
((TOTAL++))

run_test "connection-pool" "./performance-testing/stress-tests/connection-pool-exhaustion.js" "stress" && ((PASSED++)) || ((FAILED++))
((TOTAL++))

# ============================================
# ENDURANCE TESTS
# ============================================
echo -e "\n${GREEN}=== ENDURANCE TESTS ===${NC}"

run_test "sustained-load" "./performance-testing/endurance-tests/sustained-load.js" "endurance" && ((PASSED++)) || ((FAILED++))
((TOTAL++))

# ============================================
# SPIKE TESTS
# ============================================
echo -e "\n${GREEN}=== SPIKE TESTS ===${NC}"

run_test "traffic-spike" "./performance-testing/spike-tests/traffic-spike.js" "spike" && ((PASSED++)) || ((FAILED++))
((TOTAL++))

# ============================================
# SUMMARY
# ============================================
echo -e "\n${GREEN}======================================${NC}"
echo -e "${GREEN}TEST SUMMARY${NC}"
echo -e "${GREEN}======================================${NC}"
echo "Total Tests: $TOTAL"
echo -e "${GREEN}Passed: $PASSED${NC}"
echo -e "${RED}Failed: $FAILED${NC}"
echo "Results saved to: $RESULTS_DIR"

if [ $FAILED -eq 0 ]; then
    echo -e "\n${GREEN}✓ All tests passed!${NC}"
    exit 0
else
    echo -e "\n${RED}✗ Some tests failed. Review results above.${NC}"
    exit 1
fi
