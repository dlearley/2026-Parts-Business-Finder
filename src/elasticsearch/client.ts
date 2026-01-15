import { Client as ElasticClient, ClientOptions } from '@elastic/elasticsearch';
import { config } from '../config';
import { logger } from '../utils/logger';

class ElasticsearchClient {
  private static instance: ElasticsearchClient;
  private client: ElasticClient;

  private constructor() {
    const clientOptions: ClientOptions = {
      node: config.elasticsearch.node,
      auth: {
        username: config.elasticsearch.username,
        password: config.elasticsearch.password,
      },
      maxRetries: config.elasticsearch.maxRetries,
      requestTimeout: config.elasticsearch.requestTimeout,
      sniffOnStart: false,
      sniffInterval: false,
    };

    this.client = new ElasticClient(clientOptions);

    this.client.on('response', (error, response) => {
      if (error) {
        logger.error('Elasticsearch request error', {
          error: error.message,
          statusCode: response?.statusCode,
          path: response?.meta?.request?.path,
        });
      }
    });

    logger.info('Elasticsearch client initialized', {
      node: config.elasticsearch.node,
      maxRetries: config.elasticsearch.maxRetries,
    });
  }

  public static getInstance(): ElasticsearchClient {
    if (!ElasticsearchClient.instance) {
      ElasticsearchClient.instance = new ElasticsearchClient();
    }
    return ElasticsearchClient.instance;
  }

  public getClient(): ElasticClient {
    return this.client;
  }

  public async checkConnection(): Promise<boolean> {
    try {
      const health = await this.client.cluster.health();
      logger.info('Elasticsearch connection check', {
        status: health.status,
        name: health.cluster_name,
        nodes: health.number_of_nodes,
      });
      return true;
    } catch (error) {
      logger.error('Elasticsearch connection failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }

  public async getIndexExists(index: string): Promise<boolean> {
    try {
      return await this.client.indices.exists({ index });
    } catch (error) {
      logger.error('Error checking index existence', { index, error });
      return false;
    }
  }

  public async createIndex(index: string, mappings: any, settings: any): Promise<boolean> {
    try {
      await this.client.indices.create({
        index,
        body: {
          settings,
          mappings,
        },
      });
      logger.info('Index created successfully', { index });
      return true;
    } catch (error: any) {
      if (error.meta?.statusCode === 400 && error.message?.includes('resource_already_exists_exception')) {
        logger.warn('Index already exists', { index });
        return true;
      }
      logger.error('Error creating index', { index, error });
      return false;
    }
  }

  public async deleteIndex(index: string): Promise<boolean> {
    try {
      await this.client.indices.delete({ index });
      logger.info('Index deleted successfully', { index });
      return true;
    } catch (error: any) {
      if (error.meta?.statusCode === 404) {
        logger.warn('Index does not exist', { index });
        return true;
      }
      logger.error('Error deleting index', { index, error });
      return false;
    }
  }

  public async reindex(sourceIndex: string, targetIndex: string, waitForCompletion: boolean = false): Promise<any> {
    try {
      const response = await this.client.reindex({
        body: {
          source: { index: sourceIndex },
          dest: { index: targetIndex },
        },
        refresh: true,
        waitForCompletion,
      });
      logger.info('Reindex operation completed', {
        sourceIndex,
        targetIndex,
        total: response.body?.total,
        created: response.body?.created,
        updated: response.body?.updated,
        deleted: response.body?.deleted,
      });
      return response.body;
    } catch (error) {
      logger.error('Error during reindex', { sourceIndex, targetIndex, error });
      throw error;
    }
  }

  public async createAlias(index: string, alias: string): Promise<boolean> {
    try {
      await this.client.indices.putAlias({
        index,
        name: alias,
      });
      logger.info('Alias created successfully', { index, alias });
      return true;
    } catch (error) {
      logger.error('Error creating alias', { index, alias, error });
      return false;
    }
  }

  public async switchAlias(oldIndex: string, newIndex: string, alias: string): Promise<boolean> {
    try {
      await this.client.indices.updateAliases({
        body: {
          actions: [
            { remove: { index: oldIndex, alias } },
            { add: { index: newIndex, alias } },
          ],
        },
      });
      logger.info('Alias switched successfully', { oldIndex, newIndex, alias });
      return true;
    } catch (error) {
      logger.error('Error switching alias', { oldIndex, newIndex, alias, error });
      return false;
    }
  }

  public async refreshIndex(index: string): Promise<void> {
    try {
      await this.client.indices.refresh({ index });
    } catch (error) {
      logger.error('Error refreshing index', { index, error });
    }
  }

  public async forceMergeIndex(index: string, maxNumSegments: number = 1): Promise<void> {
    try {
      await this.client.indices.forcemerge({
        index,
        max_num_segments: maxNumSegments,
      });
      logger.info('Index force merged', { index, maxNumSegments });
    } catch (error) {
      logger.error('Error force merging index', { index, error });
    }
  }

  public async close(): Promise<void> {
    await this.client.close();
    logger.info('Elasticsearch client closed');
  }
}

export const elasticsearchClient = ElasticsearchClient.getInstance();
