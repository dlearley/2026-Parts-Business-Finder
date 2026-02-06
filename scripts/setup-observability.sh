#!/bin/bash

# Setup Observability Stack

echo "Creating necessary directories..."
mkdir -p ops/dashboards
mkdir -p docs/observability

echo "Starting observability infrastructure..."
docker-compose up -d jaeger prometheus grafana

echo "Waiting for services to be ready..."
sleep 10

echo "Observability stack is up!"
echo "Jaeger UI: http://localhost:16686"
echo "Prometheus UI: http://localhost:9090"
echo "Grafana UI: http://localhost:3001 (default login: admin/admin)"
