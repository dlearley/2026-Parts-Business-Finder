import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import * as net from 'node:net';

export const runtime = 'nodejs';

type CheckResult = {
  status: 'healthy' | 'unhealthy' | 'skipped';
  latencyMs?: number;
  message?: string;
  details?: Record<string, unknown>;
};

async function checkTcp(urlString: string, defaultPort: number): Promise<CheckResult> {
  let url: URL;
  try {
    url = new URL(urlString);
  } catch {
    return { status: 'unhealthy', message: 'Invalid URL' };
  }

  const host = url.hostname;
  const port = Number(url.port || defaultPort);

  const start = Date.now();

  return await new Promise((resolve) => {
    const socket = net.createConnection({ host, port });

    const finalize = (status: CheckResult['status'], message?: string) => {
      socket.destroy();
      resolve({ status, latencyMs: Date.now() - start, message });
    };

    socket.setTimeout(500);
    socket.on('connect', () => finalize('healthy'));
    socket.on('timeout', () => finalize('unhealthy', 'Connection timed out'));
    socket.on('error', (err) => finalize('unhealthy', err.message));
  });
}

function getMemoryUsage() {
  const mem = process.memoryUsage();
  return {
    rss: mem.rss,
    heapTotal: mem.heapTotal,
    heapUsed: mem.heapUsed,
    external: mem.external
  };
}

async function getDiskUsage(): Promise<CheckResult> {
  try {
    const stat = await fs.statfs(path.resolve(process.cwd()));
    const total = stat.blocks * stat.bsize;
    const free = stat.bfree * stat.bsize;
    const used = total - free;

    return {
      status: 'healthy',
      details: {
        totalBytes: total,
        freeBytes: free,
        usedBytes: used
      }
    };
  } catch (error) {
    return {
      status: 'skipped',
      message: (error as Error).message
    };
  }
}

export async function GET() {
  const dbUrl = process.env.DATABASE_URL;
  const redisUrl = process.env.REDIS_URL;

  const checks: Record<string, CheckResult> = {
    database: dbUrl ? await checkTcp(dbUrl, 5432) : { status: 'skipped', message: 'DATABASE_URL not configured' },
    cache: redisUrl ? await checkTcp(redisUrl, 6379) : { status: 'skipped', message: 'REDIS_URL not configured' },
    memory: { status: 'healthy', details: getMemoryUsage() },
    disk: await getDiskUsage()
  };

  const unhealthy = Object.values(checks).some((c) => c.status === 'unhealthy');

  return Response.json(
    {
      status: unhealthy ? 'unhealthy' : 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.APP_VERSION,
      uptime: process.uptime(),
      host: {
        hostname: os.hostname(),
        platform: os.platform(),
        arch: os.arch()
      },
      checks
    },
    {
      status: unhealthy ? 503 : 200,
      headers: {
        'cache-control': 'no-store'
      }
    }
  );
}
