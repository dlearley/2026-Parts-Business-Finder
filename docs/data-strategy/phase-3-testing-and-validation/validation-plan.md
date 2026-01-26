# Phase 3: Testing & Validation

## Data Validation Test Plan

### 1. Completeness Testing
- **Record Counts:** Compare `SELECT COUNT(*)` between source and target for all major tables.
- **Checksums:** Validate numeric column sums (e.g., total order amounts) match.
- **Null Checks:** Ensure required fields are not null in target.

### 2. Accuracy Testing
- **Spot Checks:** Manually verify 5% of records for exact field-level matches.
- **Date/Time Validation:** Ensure timestamps are correctly converted to UTC and within reasonable ranges.
- **Precision Check:** Verify decimal values for prices and taxes are preserved.

### 3. Consistency Testing
- **Referential Integrity:** Ensure all Foreign Keys point to existing records.
- **Uniqueness:** Confirm unique constraints (Emails, SKUs) are not violated.
- **Orphaned Records:** Run queries to find any records without parents (e.g., OrderItems without Orders).

### 4. Business Logic Validation
- **Status Transitions:** Verify order statuses transitioned correctly according to business rules.
- **Calculated Fields:** Re-calculate derived fields in target and compare with migrated values.

## Performance Testing
- **Query Latency:** Measure index performance with full production data volume.
- **Load Time:** Measure how long it takes to load the full dataset into the production environment.
- **Backup/Restore Time:** Measure time to perform a full backup and restore cycle.
