-- Backup metadata tracking table
-- Tracks all backup operations and validation results

CREATE TABLE IF NOT EXISTS backup_metadata (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_id VARCHAR(255) NOT NULL UNIQUE,
    backup_type VARCHAR(50) NOT NULL CHECK (backup_type IN ('full', 'incremental', 'wal', 'snapshot')),
    database_name VARCHAR(100) NOT NULL DEFAULT 'parts_finder',
    database_size_bytes BIGINT,
    backup_size_bytes BIGINT,
    compression_ratio NUMERIC(5, 2),
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE,
    duration_seconds INTEGER,
    status VARCHAR(50) NOT NULL CHECK (status IN ('in_progress', 'success', 'failed', 'timeout', 'validating')),
    s3_location VARCHAR(500),
    md5_checksum VARCHAR(32),
    sha256_checksum VARCHAR(64),
    encryption_algorithm VARCHAR(50),
    encryption_key_id VARCHAR(255),
    retention_days INTEGER DEFAULT 30,
    restoration_test_status VARCHAR(50) CHECK (restoration_test_status IN ('pending', 'passed', 'failed', 'not_required')),
    restoration_test_date TIMESTAMP WITH TIME ZONE,
    restoration_test_duration_seconds INTEGER,
    restoration_test_database VARCHAR(100),
    error_message TEXT,
    error_details JSONB,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for backup_metadata
CREATE INDEX IF NOT EXISTS idx_backup_metadata_backup_id ON backup_metadata(backup_id);
CREATE INDEX IF NOT EXISTS idx_backup_metadata_backup_type ON backup_metadata(backup_type);
CREATE INDEX IF NOT EXISTS idx_backup_metadata_status ON backup_metadata(status);
CREATE INDEX IF NOT EXISTS idx_backup_metadata_start_time ON backup_metadata(start_time DESC);
CREATE INDEX IF NOT EXISTS idx_backup_metadata_created_at ON backup_metadata(created_at DESC);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_backup_metadata_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS trigger_update_backup_metadata_timestamp ON backup_metadata;
CREATE TRIGGER trigger_update_backup_metadata_timestamp
    BEFORE UPDATE ON backup_metadata
    FOR EACH ROW
    EXECUTE FUNCTION update_backup_metadata_timestamp();
