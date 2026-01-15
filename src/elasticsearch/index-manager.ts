import { elasticsearchClient } from './client';
import { indexConfigurations } from './mappings';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';

export interface IndexInfo {
  name: string;
  alias: string;
  isActive: boolean;
  health?: string;
  docsCount?: number;
  sizeInBytes?: number;
}

export class IndexManager {
  private static instance: IndexManager;

  private constructor() {}

  public static getInstance(): IndexManager {
    if (!IndexManager.instance) {
      IndexManager.instance = new IndexManager();
    }
    return IndexManager.instance;
  }

  public async initializeAllIndexes(): Promise<boolean> {
    try {
      logger.info('Initializing all search indexes...');

      const indexNames = Object.keys(indexConfigurations);
      let successCount = 0;

      for (const indexName of indexNames) {
        const success = await this.ensureIndex(indexName);
        if (success) {
          successCount++;
        }
      }

      logger.info('Index initialization complete', {
        total: indexNames.length,
        successful: successCount,
        failed: indexNames.length - successCount,
      });

      return successCount === indexNames.length;
    } catch (error) {
      logger.error('Error initializing indexes', { error });
      return false;
    }
  }

  public async ensureIndex(indexName: string): Promise<boolean> {
    try {
      const config = indexConfigurations[indexName as keyof typeof indexConfigurations];
      if (!config) {
        logger.error('Unknown index configuration', { indexName });
        return false;
      }

      const actualIndexName = `${indexName}_v1`;
      const esClient = elasticsearchClient.getClient();

      const exists = await elasticsearchClient.getIndexExists(actualIndexName);

      if (!exists) {
        await elasticsearchClient.createIndex(actualIndexName, config.mappings, config.settings);
        await elasticsearchClient.createAlias(actualIndexName, config.alias);
      } else {
        logger.info('Index already exists', { index: actualIndexName });
      }

      return true;
    } catch (error) {
      logger.error('Error ensuring index', { indexName, error });
      return false;
    }
  }

  public async reindexWithZeroDowntime(indexName: string): Promise<string> {
    try {
      const config = indexConfigurations[indexName as keyof typeof indexConfigurations];
      if (!config) {
        throw new Error(`Unknown index configuration: ${indexName}`);
      }

      const esClient = elasticsearchClient.getClient();
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const newIndexName = `${indexName}_${timestamp}`;
      const oldIndexName = `${indexName}_v1`;

      logger.info('Starting zero-downtime reindex', { indexName, newIndexName });

      await elasticsearchClient.createIndex(newIndexName, config.mappings, config.settings);

      await elasticsearchClient.reindex(oldIndexName, newIndexName, true);

      await elasticsearchClient.refreshIndex(newIndexName);

      const aliasExists = await esClient.indices.existsAlias({
        name: config.alias,
      });

      if (aliasExists) {
        await elasticsearchClient.switchAlias(oldIndexName, newIndexName, config.alias);
      } else {
        await elasticsearchClient.createAlias(newIndexName, config.alias);
      }

      logger.info('Zero-downtime reindex complete', {
        indexName,
        oldIndex: oldIndexName,
        newIndex: newIndexName,
        alias: config.alias,
      });

      return newIndexName;
    } catch (error) {
      logger.error('Error during zero-downtime reindex', { indexName, error });
      throw error;
    }
  }

  public async updateIndexSettings(indexName: string, settings: any): Promise<boolean> {
    try {
      const esClient = elasticsearchClient.getClient();
      await esClient.indices.putSettings({
        index: indexName,
        body: settings,
      });
      logger.info('Index settings updated', { indexName });
      return true;
    } catch (error) {
      logger.error('Error updating index settings', { indexName, error });
      return false;
    }
  }

  public async getIndexInfo(indexName: string): Promise<IndexInfo | null> {
    try {
      const config = indexConfigurations[indexName as keyof typeof indexConfigurations];
      if (!config) {
        return null;
      }

      const esClient = elasticsearchClient.getClient();
      const actualIndexName = `${indexName}_v1`;

      const [stats, aliasData] = await Promise.all([
        esClient.indices.stats({ index: actualIndexName }),
        esClient.indices.getAlias({ name: config.alias }),
      ]);

      const indices = Object.keys(stats.body.indices);
      const indexStats = indices.length > 0 ? stats.body.indices[indices[0]] : null;

      return {
        name: actualIndexName,
        alias: config.alias,
        isActive: true,
        health: 'green',
        docsCount: indexStats?.primaries?.docs?.count,
        sizeInBytes: indexStats?.primaries?.store?.size_in_bytes,
      };
    } catch (error) {
      logger.error('Error getting index info', { indexName, error });
      return null;
    }
  }

  public async getAllIndexesInfo(): Promise<IndexInfo[]> {
    const infos: IndexInfo[] = [];

    for (const indexName of Object.keys(indexConfigurations)) {
      const info = await this.getIndexInfo(indexName);
      if (info) {
        infos.push(info);
      }
    }

    return infos;
  }

  public async optimizeIndex(indexName: string, maxNumSegments: number = 1): Promise<boolean> {
    try {
      const actualIndexName = `${indexName}_v1`;
      await elasticsearchClient.forceMergeIndex(actualIndexName, maxNumSegments);
      logger.info('Index optimized', { indexName, maxNumSegments });
      return true;
    } catch (error) {
      logger.error('Error optimizing index', { indexName, error });
      return false;
    }
  }

  public async optimizeAllIndexes(): Promise<void> {
    logger.info('Starting index optimization for all indexes...');

    for (const indexName of Object.keys(indexConfigurations)) {
      try {
        await this.optimizeIndex(indexName);
      } catch (error) {
        logger.error('Failed to optimize index', { indexName, error });
      }
    }

    logger.info('All indexes optimization complete');
  }

  public async deleteOldIndexes(retentionDays: number = 30): Promise<string[]> {
    try {
      const esClient = elasticsearchClient.getClient();
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      const pattern = 'parts_catalog_|businesses_|dealers_|documents_|articles_';
      const { body } = await esClient.indices.get({
        index: `${pattern}*`,
      });

      const indexesToDelete: string[] = [];

      for (const indexName of Object.keys(body)) {
        if (indexName.endsWith('_v1')) continue;

        const indexDateStr = indexName.replace(/^(.*?)_/, '').split('_').slice(0, 3).join('-');
        const indexDate = new Date(indexDateStr);

        if (indexDate < cutoffDate) {
          indexesToDelete.push(indexName);
        }
      }

      for (const indexName of indexesToDelete) {
        await elasticsearchClient.deleteIndex(indexName);
        logger.info('Old index deleted', { indexName });
      }

      logger.info('Old indexes cleanup complete', {
        deletedCount: indexesToDelete.length,
        retentionDays,
      });

      return indexesToDelete;
    } catch (error) {
      logger.error('Error deleting old indexes', { error });
      return [];
    }
  }

  public async getClusterHealth(): Promise<any> {
    try {
      const esClient = elasticsearchClient.getClient();
      const health = await esClient.cluster.health();
      return health.body;
    } catch (error) {
      logger.error('Error getting cluster health', { error });
      return null;
    }
  }

  public async getIndicesStats(): Promise<any> {
    try {
      const esClient = elasticsearchClient.getClient();
      const stats = await esClient.indices.stats();
      return stats.body;
    } catch (error) {
      logger.error('Error getting indices stats', { error });
      return null;
    }
  }
}

export const indexManager = IndexManager.getInstance();
