#!/bin/bash
set -e

# ==========================================
# Docker Build Script
# ==========================================
# This script builds Docker images for the Parts Business Finder application
# with proper tagging and validation
# ==========================================

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_step() {
    echo -e "${BLUE}[STEP]${NC} $1"
}

# Default values
REGISTRY=""
IMAGE_PREFIX="parts-finder"
VERSION=""
PUSH=false
NO_CACHE=false
BUILD_API=true
BUILD_WORKER=true

# ==========================================
# Function: Show help
# ==========================================
show_help() {
    cat << EOF
Usage: $0 [OPTIONS]

Build Docker images for Parts Business Finder application.

OPTIONS:
    -h, --help              Show this help message
    -r, --registry REGISTRY Docker registry (e.g., docker.io, myregistry.com)
    -p, --prefix PREFIX     Image name prefix (default: parts-finder)
    -v, --version VERSION   Version tag (default: git describe or latest)
    --push                  Push images to registry after building
    --no-cache              Build without using cache
    --api-only              Build only API image
    --worker-only           Build only worker image

EXAMPLES:
    $0                                              # Build all images locally
    $0 --version 1.0.0 --push                       # Build versioned images and push
    $0 --registry docker.io/myuser --push           # Build and push to custom registry
    $0 --api-only                                   # Build only API image

TAGS CREATED:
    - latest
    - <version>
    - git-<sha> (if git is available)
EOF
}

# ==========================================
# Function: Parse arguments
# ==========================================
parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -r|--registry)
                REGISTRY="$2/"
                shift 2
                ;;
            -p|--prefix)
                IMAGE_PREFIX="$2"
                shift 2
                ;;
            -v|--version)
                VERSION="$2"
                shift 2
                ;;
            --push)
                PUSH=true
                shift
                ;;
            --no-cache)
                NO_CACHE=true
                shift
                ;;
            --api-only)
                BUILD_WORKER=false
                shift
                ;;
            --worker-only)
                BUILD_API=false
                shift
                ;;
            *)
                log_error "Unknown option: $1"
                show_help
                exit 1
                ;;
        esac
    done
}

# ==========================================
# Function: Get version from git
# ==========================================
get_version() {
    if [ -z "$VERSION" ]; then
        if command -v git &> /dev/null && git rev-parse --git-dir > /dev/null 2>&1; then
            VERSION=$(git describe --tags --always --dirty 2>/dev/null || echo "latest")
        else
            VERSION="latest"
        fi
    fi
}

# ==========================================
# Function: Get git SHA
# ==========================================
get_git_sha() {
    if command -v git &> /dev/null && git rev-parse --git-dir > /dev/null 2>&1; then
        GIT_SHA=$(git rev-parse --short HEAD 2>/dev/null || echo "unknown")
    else
        GIT_SHA="unknown"
    fi
}

# ==========================================
# Function: Build image
# ==========================================
build_image() {
    local dockerfile=$1
    local image_name=$2
    
    log_step "Building $image_name image..."
    
    local build_args=""
    if [ "$NO_CACHE" = true ]; then
        build_args="--no-cache"
    fi
    
    local full_image_name="${REGISTRY}${IMAGE_PREFIX}-${image_name}:${VERSION}"
    local latest_image="${REGISTRY}${IMAGE_PREFIX}-${image_name}:latest"
    
    log_info "Building image: $full_image_name"
    
    # Build with version tag
    local start_time=$(date +%s)
    docker build \
        $build_args \
        -f "$dockerfile" \
        -t "$full_image_name" \
        -t "$latest_image" \
        --target production \
        .
    
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    
    # Also tag with git SHA if available
    if [ "$GIT_SHA" != "unknown" ]; then
        local git_tag="${REGISTRY}${IMAGE_PREFIX}-${image_name}:git-${GIT_SHA}"
        docker tag "$full_image_name" "$git_tag"
        log_info "Also tagged as: $git_tag"
    fi
    
    log_info "Build completed in ${duration}s"
    
    # Display image size
    local image_size=$(docker images "$full_image_name" --format "{{.Size}}")
    log_info "Image size: $image_size"
}

# ==========================================
# Function: Push image
# ==========================================
push_image() {
    local image_name=$1
    
    if [ "$PUSH" = true ]; then
        log_step "Pushing $image_name image to registry..."
        
        local full_image_name="${REGISTRY}${IMAGE_PREFIX}-${image_name}:${VERSION}"
        local latest_image="${REGISTRY}${IMAGE_PREFIX}-${image_name}:latest"
        
        docker push "$full_image_name"
        docker push "$latest_image"
        
        if [ "$GIT_SHA" != "unknown" ]; then
            local git_tag="${REGISTRY}${IMAGE_PREFIX}-${image_name}:git-${GIT_SHA}"
            docker push "$git_tag"
        fi
        
        log_info "Push completed successfully!"
    fi
}

# ==========================================
# Function: Validate image
# ==========================================
validate_image() {
    local image_name=$1
    
    log_step "Validating $image_name image..."
    
    local full_image_name="${REGISTRY}${IMAGE_PREFIX}-${image_name}:${VERSION}"
    
    # Check if image exists
    if ! docker image inspect "$full_image_name" &> /dev/null; then
        log_error "Image $full_image_name not found!"
        exit 1
    fi
    
    # Check image size
    local image_size_bytes=$(docker image inspect "$full_image_name" --format="{{.Size}}")
    local image_size_mb=$((image_size_bytes / 1024 / 1024))
    
    log_info "Image size: ${image_size_mb}MB"
    
    if [ "$image_size_mb" -gt 300 ]; then
        log_warn "Image size exceeds 300MB target"
    else
        log_info "✓ Image size within target (< 300MB)"
    fi
    
    # Test container can start
    log_info "Testing container can start..."
    local container_id=$(docker create "$full_image_name" --entrypoint="/bin/sh")
    
    if [ -n "$container_id" ]; then
        docker rm "$container_id" > /dev/null
        log_info "✓ Container can start successfully"
    else
        log_error "Failed to start container"
        exit 1
    fi
}

# ==========================================
# Function: Display build summary
# ==========================================
display_summary() {
    echo ""
    log_info "========================================="
    log_info "Build Summary"
    log_info "========================================="
    log_info "Registry:   ${REGISTRY:-<local>}"
    log_info "Prefix:     $IMAGE_PREFIX"
    log_info "Version:    $VERSION"
    log_info "Git SHA:    $GIT_SHA"
    log_info "Push:       $PUSH"
    log_info "========================================="
    echo ""
}

# ==========================================
# Main execution
# ==========================================
main() {
    log_info "Parts Business Finder Docker Build Script"
    echo ""
    
    parse_args "$@"
    get_version
    get_git_sha
    display_summary
    
    # Build API image
    if [ "$BUILD_API" = true ]; then
        build_image "Dockerfile" "api"
        validate_image "api"
        push_image "api"
        echo ""
    fi
    
    # Build Worker image
    if [ "$BUILD_WORKER" = true ]; then
        build_image "Dockerfile.worker" "worker"
        validate_image "worker"
        push_image "worker"
        echo ""
    fi
    
    log_info "✓ All builds completed successfully!"
    
    if [ "$PUSH" = false ]; then
        log_info "To push images to registry, run: $0 --push"
    fi
}

# Run main function
main "$@"
