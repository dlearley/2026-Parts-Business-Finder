import Queue, { Job, QueueOptions } from 'bull';
import { config } from '../config';
import { logger } from '../utils/logger';
import { DocumentIndexer } from './document-indexer';
import { ReplicationMessage } from './replication-stream';

export interface IndexingJobData {
  type: 'insert' | 'update' | 'delete';
  table: string;
  data: any;
  oldData?: any;
  lsn: string;
  timestamp: Date;
  retryCount?: number;
}

export class IndexingQueue {
  private static instance: IndexingQueue;
  private queue: Queue<IndexingJobData> | null = null;
  private documentIndexer: DocumentIndexer;

  private constructor() {
    this.documentIndexer = DocumentIndexer.getInstance();
  }

  public static getInstance(): IndexingQueue {
    if (!IndexingQueue.instance) {
      IndexingQueue.instance = new IndexingQueue();
    }
    return IndexingQueue.instance;
  }

  public async initialize(): Promise<void> {
    if (this.queue) {
      return;
    }

    try {
      const queueOptions: QueueOptions = {
        connection: {
          host: config.redis.host,
          port: config.redis.port,
          password: config.redis.password || undefined,
          db: config.redis.db,
        },
        defaultJobOptions: {
          removeOnComplete: {
            age: 24 * 3600,
            count: 1000,
          },
          removeOnFail: {
            age: 7 * 24 * 3600,
          },
          attempts: 5,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
          timeout: 30000,
        },
      };

      this.queue = new Queue('search-indexing', queueOptions);

      this.queue.process(config.reindex.concurrency, async (job: Job<IndexingJobData>) => {
        return await this.processIndexingJob(job);
      });

      this.setupEventHandlers();

      logger.info('Indexing queue initialized');
    } catch (error) {
      logger.error('Error initializing indexing queue', { error });
      throw error;
    }
  }

  private setupEventHandlers(): void {
    if (!this.queue) return;

    this.queue.on('completed', (job) => {
      logger.debug('Indexing job completed', {
        id: job.id,
        table: job.data.table,
        type: job.data.type,
      });
    });

    this.queue.on('failed', (job, error) => {
      logger.error('Indexing job failed', {
        id: job?.id,
        table: job?.data.table,
        type: job?.data.type,
        error: error.message,
        attempts: job?.attemptsMade,
      });
    });

    this.queue.on('error', (error) => {
      logger.error('Indexing queue error', { error });
    });

    this.queue.on('stalled', (job) => {
      logger.warn('Indexing job stalled', { id: job.id });
    });
  }

  public async enqueue(message: ReplicationMessage): Promise<void> {
    if (!this.queue) {
      await this.initialize();
    }

    try {
      const jobData: IndexingJobData = {
        type: message.type,
        table: message.table,
        data: message.data,
        oldData: message.oldData,
        lsn: message.lsn,
        timestamp: message.timestamp,
      };

      await this.queue!.add(jobData, {
        priority: this.getPriority(message.table, message.type),
      });

      logger.debug('Indexing job enqueued', {
        table: message.table,
        type: message.type,
      });
    } catch (error) {
      logger.error('Error enqueuing indexing job', { error });
      throw error;
    }
  }

  public async enqueueBulk(messages: ReplicationMessage[]): Promise<void> {
    if (!this.queue) {
      await this.initialize();
    }

    try {
      const jobs = messages.map((message) => ({
        name: `${message.table}_${message.type}`,
        data: {
          type: message.type,
          table: message.table,
          data: message.data,
          oldData: message.oldData,
          lsn: message.lsn,
          timestamp: message.timestamp,
        } as IndexingJobData,
        opts: {
          priority: this.getPriority(message.table, message.type),
        },
      }));

      await this.queue!.addBulk(jobs);

      logger.info('Bulk indexing jobs enqueued', { count: jobs.length });
    } catch (error) {
      logger.error('Error enqueuing bulk indexing jobs', { error });
      throw error;
    }
  }

  private async processIndexingJob(job: Job<IndexingJobData>): Promise<void> {
    const { type, table, data, oldData } = job.data;

    try {
      switch (type) {
        case 'insert':
          await this.documentIndexer.indexDocument(table, data);
          break;

        case 'update':
          await this.documentIndexer.updateDocument(table, data.id || data._id, data);
          break;

        case 'delete':
          const deleteId = oldData?.id || data?.id || data?._id;
          if (deleteId) {
            await this.documentIndexer.deleteDocument(table, deleteId);
          }
          break;

        default:
          throw new Error(`Unknown message type: ${type}`);
      }

      logger.debug('Document processed', { table, type, id: data.id });
    } catch (error) {
      logger.error('Error processing indexing job', { table, type, error });
      throw error;
    }
  }

  private getPriority(table: string, type: string): number {
    const basePriorities: Record<string, number> = {
      parts: 1,
      businesses: 2,
      dealers: 3,
      documents: 4,
      articles: 5,
    };

    const typePriorities: Record<string, number> = {
      delete: 1,
      update: 2,
      insert: 3,
    };

    const base = basePriorities[table] || 10;
    const typeP = typePriorities[type] || 5;

    return base * 10 + typeP;
  }

  public async getQueueStats(): Promise<any> {
    if (!this.queue) {
      return null;
    }

    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
      this.queue.getDelayedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
    };
  }

  public async pause(): Promise<void> {
    if (!this.queue) {
      return;
    }
    await this.queue.pause();
    logger.info('Indexing queue paused');
  }

  public async resume(): Promise<void> {
    if (!this.queue) {
      return;
    }
    await this.queue.resume();
    logger.info('Indexing queue resumed');
  }

  public async close(): Promise<void> {
    if (!this.queue) {
      return;
    }
    await this.queue.close();
    this.queue = null;
    logger.info('Indexing queue closed');
  }

  public async retryFailedJobs(): Promise<number> {
    if (!this.queue) {
      throw new Error('Queue not initialized');
    }

    const failedJobs = await this.queue.getFailed();
    let retriedCount = 0;

    for (const job of failedJobs) {
      await job.retry();
      retriedCount++;
    }

    logger.info('Retried failed jobs', { count: retriedCount });
    return retriedCount;
  }

  public async cleanCompletedJobs(age: number = 24 * 3600): Promise<number> {
    if (!this.queue) {
      throw new Error('Queue not initialized');
    }

    const cleaned = await this.queue.clean(age, 1000, 'completed');
    logger.info('Cleaned completed jobs', { count: cleaned.length });
    return cleaned.length;
  }
}

export const indexingQueue = IndexingQueue.getInstance();
