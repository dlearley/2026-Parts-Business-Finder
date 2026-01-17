# ==========================================
# Stage 1: Base - Install system dependencies
# ==========================================
FROM node:20-slim AS base

# Set environment variables
ENV NODE_ENV=production \
    PORT=3000 \
    PNPM_HOME="/pnpm" \
    PATH="$PNPM_HOME:$PATH"

# Create app directory
WORKDIR /app

# Install dumb-init for proper signal handling and postgresql-client for database operations
RUN apt-get update && apt-get install -y --no-install-recommends \
    dumb-init \
    postgresql-client \
    curl \
    && rm -rf /var/lib/apt/lists/*

# ==========================================
# Stage 2: Dependencies - Install npm packages
# ==========================================
FROM base AS dependencies

# Copy package files
COPY package.json pnpm-lock.yaml* ./

# Install pnpm if lock file exists
RUN if [ -f pnpm-lock.yaml ]; then \
        corepack enable pnpm && corepack prepare pnpm@latest --activate; \
    fi

# Install dependencies based on the preferred package manager
RUN if [ -f pnpm-lock.yaml ]; then \
        pnpm install --frozen-lockfile --prod=false; \
    elif [ -f package-lock.json ]; then \
        npm ci; \
    else \
        yarn install --frozen-lockfile --production=false; \
    fi

# ==========================================
# Stage 3: Build - Compile TypeScript
# ==========================================
FROM dependencies AS build

# Copy all source files
COPY . .

# Build the application
RUN if [ -f pnpm-lock.yaml ]; then \
        pnpm run build; \
    elif [ -f package-lock.json ]; then \
        npm run build; \
    else \
        yarn build; \
    fi

# ==========================================
# Stage 4: Production - Minimal runtime image
# ==========================================
FROM node:20-slim AS production

# Labels for metadata
LABEL maintainer="2026-Parts-Business-Finder Team" \
      version="1.0.0" \
      description="Parts Business Finder API Service" \
      org.opencontainers.image.title="parts-finder-api" \
      org.opencontainers.image.description="Parts Business Finder API" \
      org.opencontainers.image.version="1.0.0" \
      org.opencontainers.image.vendor="Parts Business Finder"

# Set environment variables
ENV NODE_ENV=production \
    PORT=3000

# Create non-root user
RUN groupadd -r appuser -g 1000 && \
    useradd -r -g appuser -u 1000 -m -s /sbin/nologin appuser

# Install dumb-init for signal handling
RUN apt-get update && apt-get install -y --no-install-recommends \
    dumb-init \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml* ./

# Install pnpm if lock file exists
RUN if [ -f pnpm-lock.yaml ]; then \
        corepack enable pnpm && corepack prepare pnpm@latest --activate; \
    fi

# Install production dependencies only
RUN if [ -f pnpm-lock.yaml ]; then \
        pnpm install --frozen-lockfile --prod; \
    elif [ -f package-lock.json ]; then \
        npm ci --only=production; \
    else \
        yarn install --frozen-lockfile --production; \
    fi

# Copy built artifacts from build stage
COPY --from=build --chown=appuser:appuser /app/dist ./dist
COPY --from=build --chown=appuser:appuser /app/node_modules/.prisma ./node_modules/.prisma 2>/dev/null || true

# Copy entrypoint script
COPY docker-entrypoint.sh /app/
RUN chmod +x /app/docker-entrypoint.sh

# Create necessary directories with proper permissions
RUN mkdir -p /app/logs /app/tmp && \
    chown -R appuser:appuser /app

# Switch to non-root user
USER appuser

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})" || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["/usr/bin/dumb-init", "--", "/app/docker-entrypoint.sh"]

# Default command: start API server
CMD ["api"]
