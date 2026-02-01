# Docker Configuration for AI-Powered Parts Search System

## Dockerfile for Backend (Python/FastAPI)

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create uploads directory
RUN mkdir -p uploads

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=30s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8000/health || exit 1

# Run the application
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## Dockerfile for Frontend (React)

```dockerfile
# Build stage
FROM node:18-alpine as builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Build the app
RUN npm run build

# Production stage
FROM nginx:alpine

# Copy built app to nginx
COPY --from=builder /app/build /usr/share/nginx/html

# Copy nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
```

## Dockerfile for Celery Worker

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create ml-models directory
RUN mkdir -p ml-models

# Run celery worker
CMD ["celery", "-A", "app.core.celery", "worker", "-l", "info"]
```

## Environment Configuration (.env)

```env
# Application
APP_NAME=AI-Powered Parts Search System
APP_VERSION=1.0.0
DEBUG=false

# Database
DATABASE_URL=postgresql://ai_user:ai_password@postgres:5432/parts_ai
DATABASE_POOL_SIZE=10
DATABASE_MAX_OVERFLOW=20

# Redis
REDIS_URL=redis://:redis_password@redis:6379/0
REDIS_PASSWORD=redis_password

# Elasticsearch
ELASTICSEARCH_URL=http://elasticsearch:9200
ELASTICSEARCH_INDEX_PREFIX=parts_ai

# Security
SECRET_KEY=ai-super-secret-key-production-change-me
ACCESS_TOKEN_EXPIRE_MINUTES=30

# AI/ML Configuration
NLQ_MODEL_NAME=all-MiniLM-L6-v2
IMAGE_SEARCH_MODEL_NAME=google/vit-base-patch16-224
RECOMMENDATION_MODEL_PATH=./ml-models/recommendation_model.pt
CHATBOT_MODEL_NAME=microsoft/DialoGPT-medium

# Performance Targets
NLQ_LATENCY_TARGET_MS=1000
IMAGE_SEARCH_LATENCY_TARGET_MS=3000
RECOMMENDATION_LATENCY_TARGET_MS=200
CHATBOT_LATENCY_TARGET_MS=2000

# Quality Targets
NLQ_ACCURACY_TARGET=0.85
IMAGE_SEARCH_PRECISION_TARGET=0.90
IMAGE_SEARCH_RECALL_TARGET=0.85
RECOMMENDATION_CTR_TARGET=0.25
RECOMMENDATION_CONVERSION_TARGET=0.05
CHATBOT_RESOLUTION_TARGET=0.70
CHATBOT_SATISFACTION_TARGET=4.0

# External APIs (optional)
OPENAI_API_KEY=your-openai-key
HUGGINGFACE_API_KEY=your-huggingface-key

# Monitoring
MONITORING_ENABLED=true
ANALYTICS_RETENTION_DAYS=90

# Feature Flags
FEATURE_IMAGE_SEARCH=true
FEATURE_CHATBOT=true
FEATURE_RECOMMENDATIONS=true
FEATURE_SIMILARITY=true

# Rate Limiting
RATE_LIMIT_ENABLED=true
RATE_LIMIT_REQUESTS_PER_MINUTE=60
```

## Nginx Configuration (frontend/nginx.conf)

```nginx
server {
    listen 3000;
    server_name localhost;
    
    root /usr/share/nginx/html;
    index index.html index.htm;
    
    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied expired no-cache no-store private must-revalidate auth;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;
    
    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # Handle React Router
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;
    
    # Health check
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }
}
```

## Prometheus Configuration (docker/prometheus.yml)

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - "alert_rules.yml"

scrape_configs:
  - job_name: 'ai-parts-backend'
    static_configs:
      - targets: ['backend:8000']
    metrics_path: '/metrics'
    scrape_interval: 10s

  - job_name: 'ai-parts-redis'
    static_configs:
      - targets: ['redis:6379']

  - job_name: 'ai-parts-postgres'
    static_configs:
      - targets: ['postgres:5432']

alerting:
  alertmanagers:
    - static_configs:
        - targets:
          - alertmanager:9093
```

## Docker Compose Development Override

```yaml
# docker-compose.dev.yml
version: '3.8'

services:
  backend:
    build:
      context: .
      dockerfile: docker/Dockerfile.backend
    environment:
      - DEBUG=true
      - LOG_LEVEL=DEBUG
    volumes:
      - ./backend:/app
      - ./uploads:/app/uploads
      - ./ml-models:/app/ml-models
    command: uvicorn main:app --reload --host 0.0.0.0 --port 8000

  frontend:
    build:
      context: ./frontend
      dockerfile: ../docker/Dockerfile.frontend
    environment:
      - REACT_APP_API_URL=http://localhost:8000
    volumes:
      - ./frontend/src:/app/src
      - ./frontend/public:/app/public
    command: npm start

  celery-worker:
    build:
      context: .
      dockerfile: docker/Dockerfile.celery
    environment:
      - DEBUG=true
      - LOG_LEVEL=DEBUG
    volumes:
      - ./backend:/app
      - ./ml-models:/app/ml-models
    command: celery -A app.core.celery worker --loglevel=debug

  celery-beat:
    build:
      context: .
      dockerfile: docker/Dockerfile.celery
    environment:
      - DEBUG=true
      - LOG_LEVEL=DEBUG
    volumes:
      - ./backend:/app
      - ./ml-models:/app/ml-models
    command: celery -A app.core.celery beat --loglevel=debug
```

## Production Deployment Script

```bash
#!/bin/bash
# deploy.sh

set -e

echo "🚀 Deploying AI-Powered Parts Search System..."

# Create necessary directories
mkdir -p uploads ml-models logs

# Build and start services
docker-compose -f docker-compose.yml up -d --build

# Wait for services to be healthy
echo "⏳ Waiting for services to start..."
sleep 30

# Run database migrations
docker-compose exec backend python scripts/init_db.py

# Check service health
echo "🔍 Checking service health..."
curl -f http://localhost:8000/health || exit 1

echo "✅ Deployment completed successfully!"
echo "📊 Frontend: http://localhost:3000"
echo "🔧 Backend API: http://localhost:8000"
echo "📈 Grafana: http://localhost:3001"
echo "📊 Prometheus: http://localhost:9090"
```

## Kubernetes Deployment (k8s/)

```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: ai-parts-search

---
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: ai-parts-config
  namespace: ai-parts-search
data:
  DATABASE_URL: "postgresql://user:pass@postgres-service:5432/parts_ai"
  REDIS_URL: "redis://redis-service:6379/0"
  ELASTICSEARCH_URL: "http://elasticsearch-service:9200"
  DEBUG: "false"

---
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ai-parts-backend
  namespace: ai-parts-search
spec:
  replicas: 3
  selector:
    matchLabels:
      app: ai-parts-backend
  template:
    metadata:
      labels:
        app: ai-parts-backend
    spec:
      containers:
      - name: backend
        image: ai-parts-search:latest
        ports:
        - containerPort: 8000
        envFrom:
        - configMapRef:
            name: ai-parts-config
        resources:
          requests:
            memory: "1Gi"
            cpu: "500m"
          limits:
            memory: "2Gi"
            cpu: "1000m"
        livenessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 5
          periodSeconds: 5

---
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: ai-parts-backend-service
  namespace: ai-parts-search
spec:
  selector:
    app: ai-parts-backend
  ports:
  - protocol: TCP
    port: 80
    targetPort: 8000
  type: ClusterIP

---
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: ai-parts-ingress
  namespace: ai-parts-search
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
spec:
  rules:
  - host: ai-parts-search.yourdomain.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: ai-parts-backend-service
            port:
              number: 80
```