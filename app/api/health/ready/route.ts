import * as net from 'node:net';

export const runtime = 'nodejs';

type CheckResult = {
  status: 'healthy' | 'unhealthy' | 'skipped';
  latencyMs?: number;
  message?: string;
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

    socket.setTimeout(250);
    socket.on('connect', () => finalize('healthy'));
    socket.on('timeout', () => finalize('unhealthy', 'Connection timed out'));
    socket.on('error', (err) => finalize('unhealthy', err.message));
  });
}

export async function GET() {
  const dbUrl = process.env.DATABASE_URL;
  const redisUrl = process.env.REDIS_URL;

  const checks: Record<string, CheckResult> = {
    database: dbUrl ? await checkTcp(dbUrl, 5432) : { status: 'skipped', message: 'DATABASE_URL not configured' },
    cache: redisUrl ? await checkTcp(redisUrl, 6379) : { status: 'skipped', message: 'REDIS_URL not configured' }
  };

  const unhealthy = Object.values(checks).some((c) => c.status === 'unhealthy');

  return Response.json(
    {
      status: unhealthy ? 'unhealthy' : 'healthy',
      timestamp: new Date().toISOString(),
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
