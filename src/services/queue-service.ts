import { Queue, Worker, QueueScheduler, Job } from 'bullmq';
import Redis from 'ioredis';
import { QueueMetrics, Priority } from '../types';

export interface QueueConfig {
  redis: {
    host: string;
    port: number;
    password?: string;
  };
  defaultJobOptions: {
    attempts: number;
    backoff: {
      type: 'exponential';
      delay: number;
    };
    removeOnComplete: boolean | number;
    removeOnFail: boolean | number;
  };
}

export class QueueService {
  private queues: Map<string, Queue>;
  private workers: Map<string, Worker>;
  private schedulers: Map<string, QueueScheduler>;
  private connection: Redis;
  private metrics: Map<string, QueueMetrics>;

  constructor(private config: QueueConfig) {
    this.queues = new Map();
    this.workers = new Map();
    this.schedulers = new Map();
    this.metrics = new Map();
    
    this.connection = new Redis(config.redis);
  }

  createQueue(name: string, priority: Priority = Priority.NORMAL): Queue {
    if (this.queues.has(name)) {
      return this.queues.get(name)!;
    }

    const queue = new Queue(name, {
      connection: this.connection,
      defaultJobOptions: this.config.defaultJobOptions
    });

    const scheduler = new QueueScheduler(name, {
      connection: this.connection
    });

    this.queues.set(name, queue);
    this.schedulers.set(name, scheduler);
    this.initializeMetrics(name);

    return queue;
  }

  createWorker(
    queueName: string,
    processor: (job: Job) => Promise<any>,
    options: {
      concurrency?: number;
      limiter?: {
        max: number;
        duration: number;
      };
    } = {}
  ): Worker {
    if (this.workers.has(queueName)) {
      return this.workers.get(queueName)!;
    }

    const worker = new Worker(queueName, processor, {
      connection: this.connection,
      concurrency: options.concurrency || 10,
      limiter: options.limiter
    });

    worker.on('completed', (job) => {
      this.updateMetrics(queueName, 'completed', job);
    });

    worker.on('failed', (job, err) => {
      console.error(`Job ${job?.id} failed:`, err);
      this.updateMetrics(queueName, 'failed', job);
    });

    worker.on('active', (job) => {
      this.updateMetrics(queueName, 'active', job);
    });

    this.workers.set(queueName, worker);
    return worker;
  }

  async addJob(
    queueName: string,
    data: any,
    options: {
      priority?: number;
      delay?: number;
      attempts?: number;
    } = {}
  ): Promise<Job> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    return queue.add(queueName, data, {
      priority: options.priority,
      delay: options.delay,
      attempts: options.attempts || this.config.defaultJobOptions.attempts
    });
  }

  async addBulkJobs(
    queueName: string,
    jobs: Array<{ data: any; opts?: any }>
  ): Promise<Job[]> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    return queue.addBulk(
      jobs.map(job => ({
        name: queueName,
        data: job.data,
        opts: job.opts || {}
      }))
    );
  }

  async getJobCounts(queueName: string): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  }> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    return queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
  }

  async getMetrics(queueName: string): Promise<QueueMetrics | null> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      return null;
    }

    const counts = await this.getJobCounts(queueName);
    const metrics = this.metrics.get(queueName);

    if (!metrics) {
      return null;
    }

    return {
      totalJobs: counts.waiting + counts.active + counts.completed + counts.failed,
      waitingJobs: counts.waiting,
      activeJobs: counts.active,
      completedJobs: counts.completed,
      failedJobs: counts.failed,
      averageProcessTime: metrics.averageProcessTime,
      averageWaitTime: metrics.averageWaitTime,
      throughput: metrics.throughput
    };
  }

  async pauseQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    if (queue) {
      await queue.pause();
    }
  }

  async resumeQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    if (queue) {
      await queue.resume();
    }
  }

  async drainQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    if (queue) {
      await queue.drain();
    }
  }

  async cleanQueue(
    queueName: string,
    grace: number,
    status: 'completed' | 'failed'
  ): Promise<void> {
    const queue = this.queues.get(queueName);
    if (queue) {
      await queue.clean(grace, 1000, status);
    }
  }

  private initializeMetrics(queueName: string): void {
    this.metrics.set(queueName, {
      totalJobs: 0,
      waitingJobs: 0,
      activeJobs: 0,
      completedJobs: 0,
      failedJobs: 0,
      averageProcessTime: 0,
      averageWaitTime: 0,
      throughput: 0
    });
  }

  private updateMetrics(queueName: string, event: string, job?: Job): void {
    const metrics = this.metrics.get(queueName);
    if (!metrics) return;

    if (event === 'completed' && job) {
      metrics.completedJobs++;
      const processTime = job.finishedOn! - job.processedOn!;
      metrics.averageProcessTime = 
        (metrics.averageProcessTime * (metrics.completedJobs - 1) + processTime) / 
        metrics.completedJobs;
    } else if (event === 'failed') {
      metrics.failedJobs++;
    } else if (event === 'active' && job) {
      metrics.activeJobs++;
      const waitTime = job.processedOn! - job.timestamp;
      metrics.averageWaitTime = 
        (metrics.averageWaitTime * (metrics.activeJobs - 1) + waitTime) / 
        metrics.activeJobs;
    }

    this.metrics.set(queueName, metrics);
  }

  async close(): Promise<void> {
    for (const worker of this.workers.values()) {
      await worker.close();
    }
    for (const queue of this.queues.values()) {
      await queue.close();
    }
    for (const scheduler of this.schedulers.values()) {
      await scheduler.close();
    }
    await this.connection.quit();
  }
}

export const createQueueWorkers = (queueService: QueueService): void => {
  queueService.createQueue('email', Priority.HIGH);
  queueService.createWorker(
    'email',
    async (job) => {
      console.log(`Processing email job ${job.id}:`, job.data);
      await new Promise(resolve => setTimeout(resolve, 100));
      return { sent: true };
    },
    { concurrency: 5 }
  );

  queueService.createQueue('reports', Priority.NORMAL);
  queueService.createWorker(
    'reports',
    async (job) => {
      console.log(`Processing report job ${job.id}:`, job.data);
      await new Promise(resolve => setTimeout(resolve, 500));
      return { generated: true };
    },
    { concurrency: 10 }
  );

  queueService.createQueue('sync', Priority.LOW);
  queueService.createWorker(
    'sync',
    async (job) => {
      console.log(`Processing sync job ${job.id}:`, job.data);
      await new Promise(resolve => setTimeout(resolve, 1000));
      return { synced: true };
    },
    { concurrency: 5 }
  );

  queueService.createQueue('cleanup', Priority.LOW);
  queueService.createWorker(
    'cleanup',
    async (job) => {
      console.log(`Processing cleanup job ${job.id}:`, job.data);
      await new Promise(resolve => setTimeout(resolve, 2000));
      return { cleaned: true };
    },
    { concurrency: 3 }
  );
};

export default QueueService;
