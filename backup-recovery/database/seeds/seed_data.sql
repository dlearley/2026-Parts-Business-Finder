# Seed data for backup & DR tables
# This provides reference data for compliance and tracking

-- Insert sample backup metadata
INSERT INTO backup_metadata (backup_id, backup_type, database_name, start_time, end_time, duration_seconds, status, s3_location, md5_checksum, restoration_test_status) VALUES
('BACKUP-FULL-20240115_020000-a1b2c3', 'full', 'parts_finder', '2024-01-15 02:00:00+00', '2024-01-15 02:08:32+00', 512, 'success', 's3://parts-finder-backups/full/BACKUP-FULL-20240115_020000-a1b2c3.sql.gz.enc', 'd41d8cd98f00b204e9800998ecf8427e', 'passed'),
('BACKUP-FULL-20240116_020000-d4e5f6', 'full', 'parts_finder', '2024-01-16 02:00:00+00', '2024-01-16 02:09:15+00', 555, 'success', 's3://parts-finder-backups/full/BACKUP-FULL-20240116_020000-d4e5f6.sql.gz.enc', 'd41d8cd98f00b204e9800998ecf8427e', 'pending'),
('BACKUP-INCR-20240116_060000-g7h8i9', 'incremental', 'parts_finder', '2024-01-16 06:00:00+00', '2024-01-16 06:02:45+00', 165, 'success', 's3://parts-finder-backups/incremental/BACKUP-INCR-20240116_060000-g7h8i9.sql.gz.enc', 'd41d8cd98f00b204e9800998ecf8427e', 'pending'),
('BACKUP-FULL-20240117_020000-j2k3l4', 'full', 'parts_finder', '2024-01-17 02:00:00+00', '2024-01-17 02:08:45+00', 525, 'success', 's3://parts-finder-backups/full/BACKUP-FULL-20240117_020000-j2k3l4.sql.gz.enc', 'd41d8cd98f00b204e9800998ecf8427e', 'pending');

-- Insert sample DR drill records
INSERT INTO dr_drills (drill_name, drill_type, drill_category, scheduled_date, rto_target_seconds, rpo_target_seconds, status, team_members) VALUES
('January 2024 - Database Failover', 'database_failover', 'single_component', '2024-01-08', 300, 0, 'passed', '["John Doe", "Jane Smith", "Bob Wilson"]'),
('January 2024 - Cache Failover', 'cache_failover', 'single_component', '2024-01-15', 300, 0, 'passed', '["John Doe", "Alice Brown"]'),
('January 2024 - API Instance Failure', 'api_failure', 'single_component', '2024-01-22', 120, 0, 'passed', '["Jane Smith", "Bob Wilson"]'),
('January 2024 - Region Failover', 'region_failover', 'region', '2024-01-29', 1800, 600, 'passed', '["John Doe", "Jane Smith", "Bob Wilson", "Alice Brown", "Charlie Davis"]');

-- Insert sample failover event
INSERT INTO failover_events (event_id, component, trigger_type, trigger_reason, incident_detected_time, failover_completed_time, success, impact_summary, data_integrity_verified) VALUES
('FO-20240110-143000-1a2b3c', 'database', 'automatic', 'Health check failed 3 consecutive times', '2024-01-10 14:30:00+00', '2024-01-10 14:32:15+00', true, 'Automatic failover completed. No data loss detected.', true);

-- Insert sample recovery procedure
INSERT INTO recovery_procedures (procedure_name, procedure_category, execution_id, execution_date, initiated_by_type, target_component, target_database, procedure_start_time, procedure_end_time, duration_seconds, status, validation_status, steps_executed, steps_succeeded) VALUES
('Point-in-Time Recovery', 'pitr', 'PITR-20240115-150000-abc123', '2024-01-15', 'manual', 'database', 'parts_finder_pitr', '2024-01-15 15:00:00+00', '2024-01-15 15:12:30+00', 750, 'success', 'passed', '["find_base_backup", "restore_full_backup", "apply_wal", "validate_recovery"]', '["find_base_backup", "restore_full_backup", "apply_wal", "validate_recovery"]');

-- Insert sample backup compliance record
INSERT INTO backup_compliance (audit_date, audit_period_start, audit_period_end, backup_count, backup_success_count, backup_failed_count, backup_success_rate, restore_test_completion_rate, rto_compliance, rpo_compliance, reviewed_by_name, review_status) VALUES
('2024-01-15', '2024-01-01', '2024-01-15', 45, 45, 0, 100.00, 100.00, true, true, 'John Doe', 'approved'),
('2024-01-08', '2023-12-25', '2024-01-08', 42, 41, 1, 97.62, 100.00, true, true, 'Jane Smith', 'approved');
