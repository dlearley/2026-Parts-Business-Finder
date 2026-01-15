import { Client as PGClient } from 'pg';
import * as logicalReplication from 'pg-logical-replication';
import { config } from '../config';
import { logger } from '../utils/logger';
import { IndexingQueue } from './indexing-queue';
import { v4 as uuidv4 } from 'uuid';

export interface ReplicationMessage {
  type: 'insert' | 'update' | 'delete';
  table: string;
  data: any;
  oldData?: any;
  lsn: string;
  timestamp: Date;
}

export class ReplicationStream {
  private static instance: ReplicationStream;
  private pgClient: PGClient | null = null;
  private replicationClient: logicalReplication.LogicalReplicationClient | null = null;
  private isRunning = false;
  private indexingQueue: IndexingQueue;

  private constructor() {
    this.indexingQueue = IndexingQueue.getInstance();
  }

  public static getInstance(): ReplicationStream {
    if (!ReplicationStream.instance) {
      ReplicationStream.instance = new ReplicationStream();
    }
    return ReplicationStream.instance;
  }

  public async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Replication stream already running');
      return;
    }

    try {
      await this.initializeReplication();
      this.isRunning = true;
      logger.info('Replication stream started successfully');
    } catch (error) {
      logger.error('Failed to start replication stream', { error });
      throw error;
    }
  }

  public async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    try {
      if (this.replicationClient) {
        await this.replicationClient.stop();
      }

      if (this.pgClient) {
        await this.pgClient.end();
      }

      this.isRunning = false;
      logger.info('Replication stream stopped');
    } catch (error) {
      logger.error('Error stopping replication stream', { error });
      throw error;
    }
  }

  private async initializeReplication(): Promise<void> {
    try {
      this.pgClient = new PGClient({
        host: config.postgres.host,
        port: config.postgres.port,
        database: config.postgres.database,
        user: config.postgres.user,
        password: config.postgres.password,
      });

      await this.pgClient.connect();

      await this.ensureReplicationSlot();

      await this.ensurePublication();

      this.replicationClient = new logicalReplication.LogicalReplicationClient(
        this.pgClient,
        {
          outputPlugin: 'pgoutput',
        }
      );

      await this.setupReplicationStream();
    } catch (error) {
      logger.error('Error initializing replication', { error });
      throw error;
    }
  }

  private async ensureReplicationSlot(): Promise<void> {
    try {
      const result = await this.pgClient!.query(
        `SELECT slot_name FROM pg_replication_slots WHERE slot_name = $1`,
        [config.postgres.replicationSlot]
      );

      if (result.rows.length === 0) {
        await this.pgClient!.query(
          `SELECT pg_create_logical_replication_slot($1, 'pgoutput')`,
          [config.postgres.replicationSlot]
        );
        logger.info('Replication slot created', { slot: config.postgres.replicationSlot });
      } else {
        logger.info('Replication slot already exists', { slot: config.postgres.replicationSlot });
      }
    } catch (error) {
      logger.error('Error ensuring replication slot', { error });
      throw error;
    }
  }

  private async ensurePublication(): Promise<void> {
    try {
      const result = await this.pgClient!.query(
        `SELECT pubname FROM pg_publication WHERE pubname = $1`,
        [config.postgres.publication]
      );

      if (result.rows.length === 0) {
        await this.pgClient!.query(
          `CREATE PUBLICATION ${config.postgres.publication} FOR TABLE parts, businesses, dealers, documents, articles`
        );
        logger.info('Publication created', { publication: config.postgres.publication });
      } else {
        logger.info('Publication already exists', { publication: config.postgres.publication });
      }
    } catch (error) {
      logger.error('Error ensuring publication', { error });
      throw error;
    }
  }

  private async setupReplicationStream(): Promise<void> {
    try {
      const slot = config.postgres.replicationSlot;
      const stream = await this.replicationClient!.start(slot, '0/0', {
        protoVersion: 1,
      });

      let transaction: ReplicationMessage[] = [];

      stream.on('data', async (data: logicalReplication.LsnData) => {
        try {
          if (data instanceof logicalReplication.Begin) {
            transaction = [];
          } else if (data instanceof logicalReplication.Commit) {
            await this.processTransaction(transaction);
            transaction = [];
          } else if (data instanceof logicalReplication.Insert) {
            const message = this.createInsertMessage(data);
            if (message) transaction.push(message);
          } else if (data instanceof logicalReplication.Update) {
            const message = this.createUpdateMessage(data);
            if (message) transaction.push(message);
          } else if (data instanceof logicalReplication.Delete) {
            const message = this.createDeleteMessage(data);
            if (message) transaction.push(message);
          }
        } catch (error) {
          logger.error('Error processing replication data', { error });
        }
      });

      stream.on('error', (error) => {
        logger.error('Replication stream error', { error });
        this.handleStreamError(error);
      });

      stream.on('close', () => {
        logger.warn('Replication stream closed');
        if (this.isRunning) {
          setTimeout(() => this.restart(), 5000);
        }
      });

      logger.info('Replication stream setup complete');
    } catch (error) {
      logger.error('Error setting up replication stream', { error });
      throw error;
    }
  }

  private createInsertMessage(data: logicalReplication.Insert): ReplicationMessage | null {
    const tableName = data.relation.relation;
    if (!this.isSearchableTable(tableName)) {
      return null;
    }

    return {
      type: 'insert',
      table: tableName,
      data: data.row,
      lsn: data.lsn.toString(),
      timestamp: new Date(),
    };
  }

  private createUpdateMessage(data: logicalReplication.Update): ReplicationMessage | null {
    const tableName = data.relation.relation;
    if (!this.isSearchableTable(tableName)) {
      return null;
    }

    return {
      type: 'update',
      table: tableName,
      data: data.row,
      oldData: data.oldKeys || {},
      lsn: data.lsn.toString(),
      timestamp: new Date(),
    };
  }

  private createDeleteMessage(data: logicalReplication.Delete): ReplicationMessage | null {
    const tableName = data.relation.relation;
    if (!this.isSearchableTable(tableName)) {
      return null;
    }

    return {
      type: 'delete',
      table: tableName,
      data: data.oldKeys || {},
      lsn: data.lsn.toString(),
      timestamp: new Date(),
    };
  }

  private isSearchableTable(tableName: string): boolean {
    const searchableTables = ['parts', 'businesses', 'dealers', 'documents', 'articles'];
    return searchableTables.includes(tableName);
  }

  private async processTransaction(messages: ReplicationMessage[]): Promise<void> {
    try {
      for (const message of messages) {
        await this.indexingQueue.enqueue(message);
      }
      logger.debug('Transaction processed and queued', { messageCount: messages.length });
    } catch (error) {
      logger.error('Error processing transaction', { error });
      throw error;
    }
  }

  private handleStreamError(error: Error): void {
    logger.error('Handling stream error', { error: error.message });
  }

  private async restart(): Promise<void> {
    logger.info('Attempting to restart replication stream...');
    try {
      await this.stop();
      await new Promise(resolve => setTimeout(resolve, 2000));
      await this.start();
    } catch (error) {
      logger.error('Failed to restart replication stream', { error });
      setTimeout(() => this.restart(), 10000);
    }
  }

  public getStatus(): { isRunning: boolean; slot?: string; publication?: string } {
    return {
      isRunning: this.isRunning,
      slot: config.postgres.replicationSlot,
      publication: config.postgres.publication,
    };
  }
}

export const replicationStream = ReplicationStream.getInstance();
