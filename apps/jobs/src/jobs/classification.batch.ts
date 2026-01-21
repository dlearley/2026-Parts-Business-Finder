import { Pool } from 'pg';
import { DataGovernanceService } from '../../../apps/data-service/src/services/data-governance.service';
import { ClassificationService } from '../../../apps/data-service/src/services/classification.service';

interface TableInfo {
  table_name: string;
  column_name: string;
  data_type: string;
}

interface ClassificationJobResult {
  total_tables_processed: number;
  total_columns_analyzed: number;
  classifications_created: number;
  requires_manual_review: number;
  errors: Array<{ table: string; error: string }>;
  execution_time_ms: number;
}

export async function runBatchClassificationJob(
  connectionString: string,
  schemaName: string = 'public'
): Promise<ClassificationJobResult> {
  const startTime = Date.now();
  const pool = new Pool({ connectionString });
  
  let totalTablesProcessed = 0;
  let totalColumnsAnalyzed = 0;
  let classificationsCreated = 0;
  let requiresManualReview = 0;
  const errors: Array<{ table: string; error: string }> = [];

  try {
    const governanceService = new DataGovernanceService(connectionString);
    const classificationService = new ClassificationService(governanceService);
    
    await governanceService.initialize();

    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = $1 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `, [schemaName]);

    const tables = tablesResult.rows.map((row: any) => row.table_name);

    console.log(`Found ${tables.length} tables to analyze in schema '${schemaName}'`);

    for (const tableName of tables) {
      try {
        totalTablesProcessed++;

        const columnsResult = await pool.query(`
          SELECT column_name, data_type 
          FROM information_schema.columns 
          WHERE table_schema = $1 AND table_name = $2
          ORDER BY ordinal_position
        `, [schemaName, tableName]);

        const columns: Array<{ name: string; type: string }> = columnsResult.rows.map((row: any) => ({
          name: row.column_name,
          type: row.data_type
        }));

        totalColumnsAnalyzed += columns.length;

        const tableClassification = await classificationService.classifyDatabaseTable(tableName, columns);

        let assetId: string | null = null;
        
        const existingAssets = await governanceService.listAssets({
          category: 'technical' as any
        });
        const existingAsset = existingAssets.find(a => a.name === `${schemaName}.${tableName}`);

        if (existingAsset) {
          assetId = existingAsset.id;
          await governanceService.updateAsset(existingAsset.id, {
            classification_level: tableClassification.classification as any
          });
        } else {
          const newAsset = await governanceService.createAsset({
            name: `${schemaName}.${tableName}`,
            description: `Database table: ${tableName}`,
            category: 'technical' as any,
            owner_id: 'system',
            classification_level: tableClassification.classification as any,
            sensitivity_score: Math.round(
              tableClassification.columnClassifications.reduce((acc, col) => acc + col.confidence, 0) / 
              tableClassification.columnClassifications.length * 100
            ),
            retention_days: 1825,
            encryption_required: tableClassification.classification === 'restricted'
          });
          assetId = newAsset.id;
        }

        if (assetId) {
          const sampleRowsResult = await pool.query(`
            SELECT * FROM ${schemaName}."${tableName}" LIMIT 10
          `);
          
          if (sampleRowsResult.rows.length > 0) {
            const sampleData = JSON.stringify(sampleRowsResult.rows);
            try {
              const classification = await classificationService.classifyAsset(
                assetId,
                sampleData,
                'system'
              );
              classificationsCreated++;
              if (classification.manual_review_required) {
                requiresManualReview++;
              }
            } catch (error) {
              console.warn(`Could not classify table ${tableName}:`, error);
            }
          }
        }

        console.log(`Classified table ${tableName}: ${tableClassification.classification}`);

      } catch (error) {
        const errorMsg = (error as Error).message;
        errors.push({ table: tableName, error: errorMsg });
        console.error(`Error processing table ${tableName}:`, errorMsg);
      }
    }

    const executionTime = Date.now() - startTime;

    const result: ClassificationJobResult = {
      total_tables_processed: totalTablesProcessed,
      total_columns_analyzed: totalColumnsAnalyzed,
      classifications_created: classificationsCreated,
      requires_manual_review: requiresManualReview,
      errors,
      execution_time_ms: executionTime
    };

    console.log('\n=== Batch Classification Summary ===');
    console.log(`Total tables processed: ${result.total_tables_processed}`);
    console.log(`Total columns analyzed: ${result.total_columns_analyzed}`);
    console.log(`Classifications created: ${result.classifications_created}`);
    console.log(`Requires manual review: ${result.requires_manual_review}`);
    console.log(`Errors encountered: ${result.errors.length}`);
    console.log(`Execution time: ${result.execution_time_ms}ms`);

    if (result.errors.length > 0) {
      console.log('\nErrors:');
      result.errors.forEach(err => console.log(`  - ${err.table}: ${err.error}`));
    }

    await governanceService.close();
    await pool.end();

    return result;

  } catch (error) {
    console.error('Batch classification job failed:', error);
    await pool.end();
    throw error;
  }
}

export async function runManualClassificationJob(
  connectionString: string,
  records: Array<{ id: string; data: string | Record<string, unknown> }>
) {
  const governanceService = new DataGovernanceService(connectionString);
  
  try {
    await governanceService.initialize();

    const result = await governanceService.batchClassify(
      records.map(r => ({
        assetId: r.id,
        request: { data: r.data }
      })),
      'system'
    );

    await governanceService.close();

    return result;
  } catch (error) {
    await governanceService.close();
    throw error;
  }
}

if (require.main === module) {
  const connectionString = process.env.DATABASE_URL || 'postgresql://localhost:5432/parts_finder';
  const schemaName = process.env.SCHEMA_NAME || 'public';

  runBatchClassificationJob(connectionString, schemaName)
    .then(() => process.exit(0))
    .catch(error => {
      console.error('Job failed:', error);
      process.exit(1);
    });
}
