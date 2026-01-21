import { DataGovernanceService } from '../../../apps/data-service/src/services/data-governance.service';

interface RetentionCleanupResult {
  purged: number;
  skipped: number;
  errors: number;
  execution_time_ms: number;
  legal_holds_active: number;
}

export async function runRetentionCleanupJob(
  connectionString: string,
  dryRun: boolean = false
): Promise<RetentionCleanupResult> {
  const startTime = Date.now();
  
  console.log(`Starting retention cleanup job (dry run: ${dryRun})`);
  
  const governanceService = new DataGovernanceService(connectionString);
  
  try {
    await governanceService.initialize();

    const legalHolds = await governanceService.getLegalHolds();
    const activeHolds = legalHolds.filter(h => h.active);
    
    console.log(`Found ${activeHolds.length} active legal holds affecting data retention`);

    if (dryRun) {
      const assets = await governanceService.listAssets();
      const now = new Date();
      
      let wouldPurge = 0;
      let wouldSkip = 0;
      const heldAssetIds = activeHolds.flatMap(h => h.asset_ids);

      for (const asset of assets) {
        const assetAge = Math.floor((now.getTime() - asset.created_at.getTime()) / (1000 * 60 * 60 * 24));
        const isUnderHold = heldAssetIds.includes(asset.id);
        
        if (assetAge > asset.retention_days && !isUnderHold) {
          wouldPurge++;
        } else {
          wouldSkip++;
        }
      }

      const executionTime = Date.now() - startTime;

      const result: RetentionCleanupResult = {
        purged: wouldPurge,
        skipped: wouldSkip,
        errors: 0,
        execution_time_ms: executionTime,
        legal_holds_active: activeHolds.length
      };

      console.log('\n=== Retention Cleanup (Dry Run) Summary ===');
      console.log(`Would purge: ${result.purged} assets`);
      console.log(`Would skip: ${result.skipped} assets`);
      console.log(`Active legal holds: ${result.legal_holds_active}`);
      console.log(`Execution time: ${result.execution_time_ms}ms`);

      await governanceService.close();
      return result;
    }

    const cleanupResult = await governanceService.runRetentionCleanup();
    const executionTime = Date.now() - startTime;

    const result: RetentionCleanupResult = {
      purged: cleanupResult.purged,
      skipped: cleanupResult.skipped,
      errors: cleanupResult.errors,
      execution_time_ms: executionTime,
      legal_holds_active: activeHolds.length
    };

    console.log('\n=== Retention Cleanup Summary ===');
    console.log(`Purged: ${result.purged} assets`);
    console.log(`Skipped: ${result.skipped} assets`);
    console.log(`Errors: ${result.errors}`);
    console.log(`Active legal holds: ${result.legal_holds_active}`);
    console.log(`Execution time: ${result.execution_time_ms}ms`);

    await governanceService.close();
    
    return result;

  } catch (error) {
    console.error('Retention cleanup job failed:', error);
    await governanceService.close();
    throw error;
  }
}

export async function scheduleRetentionJob(
  connectionString: string,
  scheduleCron: string = '0 2 * * *'
): Promise<void> {
  console.log(`Retention cleanup job scheduled with cron: ${scheduleCron}`);
  console.log('Run this job via a scheduler like node-cron or a cloud scheduler');
}

export async function getRetentionReport(connectionString: string) {
  const governanceService = new DataGovernanceService(connectionString);
  
  try {
    await governanceService.initialize();

    const assets = await governanceService.listAssets();
    const now = new Date();
    const legalHolds = await governanceService.getLegalHolds();
    const activeHolds = legalHolds.filter(h => h.active);
    const heldAssetIds = activeHolds.flatMap(h => h.asset_ids);

    const assetsExpiringSoon: Array<{
      id: string;
      name: string;
      classification_level: string;
      days_until_expiry: number;
    }> = [];
    
    const assetsExpired: Array<{
      id: string;
      name: string;
      classification_level: string;
      days_expired: number;
    }> = [];

    for (const asset of assets) {
      const assetAge = Math.floor((now.getTime() - asset.created_at.getTime()) / (1000 * 60 * 60 * 24));
      const daysUntilExpiry = asset.retention_days - assetAge;
      const isUnderHold = heldAssetIds.includes(asset.id);

      if (!isUnderHold) {
        if (daysUntilExpiry < 0) {
          assetsExpired.push({
            id: asset.id,
            name: asset.name,
            classification_level: asset.classification_level,
            days_expired: Math.abs(daysUntilExpiry)
          });
        } else if (daysUntilExpiry <= 30) {
          assetsExpiringSoon.push({
            id: asset.id,
            name: asset.name,
            classification_level: asset.classification_level,
            days_until_expiry: daysUntilExpiry
          });
        }
      }
    }

    await governanceService.close();

    return {
      total_assets: assets.length,
      assets_expiring_soon: assetsExpiringSoon,
      assets_expired: assetsExpired,
      legal_holds: activeHolds.length,
      report_generated_at: now
    };

  } catch (error) {
    console.error('Failed to generate retention report:', error);
    await governanceService.close();
    throw error;
  }
}

if (require.main === module) {
  const connectionString = process.env.DATABASE_URL || 'postgresql://localhost:5432/parts_finder';
  const dryRun = process.env.DRY_RUN === 'true';

  runRetentionCleanupJob(connectionString, dryRun)
    .then(() => process.exit(0))
    .catch(error => {
      console.error('Job failed:', error);
      process.exit(1);
    });
}
