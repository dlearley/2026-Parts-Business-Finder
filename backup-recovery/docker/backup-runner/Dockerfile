FROM python:3.11-slim

# Labels
LABEL maintainer="platform@parts-finder.com"
LABEL description="Backup Runner for Parts Business Finder"
LABEL version="1.0.0"

# Install required system packages
RUN apt-get update && apt-get install -y \
    postgresql-client \
    awscli \
    curl \
    vim \
    && rm -rf /var/lib/apt/lists/*

# Create app directory
WORKDIR /app

# Copy requirements
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY parts_finder_backup_recovery/ ./parts_finder_backup_recovery/
COPY backup-recovery/scripts/ ./scripts/
COPY backup-recovery/config/ ./config/

# Make scripts executable
RUN chmod +x scripts/backup/*.sh scripts/recovery/*.sh scripts/monitoring/*.sh scripts/maintenance/*.sh

# Set environment variables
ENV PYTHONUNBUFFERED=1
ENV AWS_REGION=us-east-1

# Health check
HEALTHCHECK --interval=60s --timeout=30s --start-period=10s --retries=3 \
    CMD python -c "import sys; sys.exit(0)" || exit 1

# Default command
CMD ["python", "-c", "print('Backup Runner started. Use volume mounts for scripts.')"]
