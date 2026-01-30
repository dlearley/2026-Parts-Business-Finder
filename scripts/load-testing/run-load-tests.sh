#!/bin/bash

# Parts Business Finder - Load Test Runner
# Usage: ./run-load-tests.sh <test-type> [options]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RESULTS_DIR="${SCRIPT_DIR}/results"

# Default configuration
BASE_URL="${BASE_URL:-https://api.parts-finder.com}"
K6_PROMETHEUS_REMOTE_URL="${K6_PROMETHEUS_REMOTE_URL:-http://prometheus:9090/api/v1/write}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

usage() {
    echo "Usage: $0 <test-type> [options]"
    echo ""
    echo "Test types:"
    echo "  baseline    - Normal operating load (30 min, 500 users)"
    echo "  spike       - Traffic spike simulation (45 min)"
    echo "  stress      - Find breaking point (45+ min)"
    echo "  endurance   - 24-hour soak test"
    echo "  database    - Database performance tests"
    echo "  all         - Run all tests except endurance"
    echo ""
    echo "Options:"
    echo "  --url <url>     Override base URL"
    echo "  --output <dir>  Results output directory"
    echo "  --dry-run       Show what would run without executing"
    echo "  --help          Show this help"
    echo ""
    echo "Environment variables:"
    echo "  BASE_URL                    Target URL (default: https://api.parts-finder.com)"
    echo "  K6_PROMETHEUS_REMOTE_URL    Prometheus remote write URL"
    echo ""
    echo "Examples:"
    echo "  $0 baseline"
    echo "  $0 spike --url https://staging.parts-finder.com"
    echo "  $0 all --output ./test-results"
}

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

check_dependencies() {
    if ! command -v k6 &> /dev/null; then
        log_error "k6 is not installed. Please install from https://k6.io/docs/getting-started/installation/"
        exit 1
    fi
}

health_check() {
    log_info "Running health check against ${BASE_URL}"
    
    if curl -sf "${BASE_URL}/health" > /dev/null 2>&1; then
        log_info "Health check passed"
    else
        log_error "Health check failed. Is the target accessible?"
        exit 1
    fi
}

run_test() {
    local test_name=$1
    local script_file=$2
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local output_file="${RESULTS_DIR}/${test_name}_${timestamp}.json"
    
    mkdir -p "${RESULTS_DIR}"
    
    log_info "Starting ${test_name} test"
    log_info "Target: ${BASE_URL}"
    log_info "Results: ${output_file}"
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would execute: k6 run --out json=${output_file} ${script_file}"
        return 0
    fi
    
    # Run k6 with output to JSON and optionally Prometheus
    k6 run \
        --out json="${output_file}" \
        -e BASE_URL="${BASE_URL}" \
        "${script_file}"
    
    local exit_code=$?
    
    if [ $exit_code -eq 0 ]; then
        log_info "${test_name} test completed successfully"
    else
        log_error "${test_name} test failed with exit code ${exit_code}"
    fi
    
    return $exit_code
}

run_baseline() {
    run_test "baseline" "${SCRIPT_DIR}/k6-baseline.js"
}

run_spike() {
    run_test "spike" "${SCRIPT_DIR}/k6-spike.js"
}

run_stress() {
    log_warn "Stress test will push the system to failure. Continue? (y/n)"
    if [ "$DRY_RUN" != true ]; then
        read -r confirm
        if [ "$confirm" != "y" ]; then
            log_info "Stress test cancelled"
            return 0
        fi
    fi
    run_test "stress" "${SCRIPT_DIR}/k6-stress.js"
}

run_endurance() {
    log_warn "Endurance test runs for 24 hours. Continue? (y/n)"
    if [ "$DRY_RUN" != true ]; then
        read -r confirm
        if [ "$confirm" != "y" ]; then
            log_info "Endurance test cancelled"
            return 0
        fi
    fi
    run_test "endurance" "${SCRIPT_DIR}/k6-endurance.js"
}

run_database() {
    log_info "Database performance tests not yet implemented"
    # TODO: Add database-specific load tests
}

run_all() {
    log_info "Running all standard tests (excluding endurance)"
    
    run_baseline
    sleep 60  # Cool down between tests
    
    run_spike
    sleep 60
    
    run_stress
    
    log_info "All tests completed"
}

# Parse arguments
TEST_TYPE=""
DRY_RUN=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --url)
            BASE_URL="$2"
            shift 2
            ;;
        --output)
            RESULTS_DIR="$2"
            shift 2
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --help|-h)
            usage
            exit 0
            ;;
        baseline|spike|stress|endurance|database|all)
            TEST_TYPE="$1"
            shift
            ;;
        *)
            log_error "Unknown option: $1"
            usage
            exit 1
            ;;
    esac
done

if [ -z "$TEST_TYPE" ]; then
    log_error "Test type required"
    usage
    exit 1
fi

# Main execution
check_dependencies
health_check

case $TEST_TYPE in
    baseline)
        run_baseline
        ;;
    spike)
        run_spike
        ;;
    stress)
        run_stress
        ;;
    endurance)
        run_endurance
        ;;
    database)
        run_database
        ;;
    all)
        run_all
        ;;
esac

log_info "Load testing complete. Results available in ${RESULTS_DIR}"
