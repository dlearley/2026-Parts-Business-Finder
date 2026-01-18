const baseUrl = process.argv[2];

if (!baseUrl) {
  process.stderr.write('Usage: tsx scripts/smoke-remote.ts <baseUrl>\n');
  process.exit(1);
}

async function expectOk(path: string): Promise<void> {
  const res = await fetch(`${baseUrl}${path}`);

  if (!res.ok) {
    throw new Error(`${path} returned ${res.status}`);
  }
}

async function main(): Promise<void> {
  const checks = Array.from({ length: 50 }, async () => {
    await Promise.all([expectOk('/healthz'), expectOk('/readyz')]);
  });

  await Promise.all(checks);

  process.stdout.write('Remote smoke tests passed.\n');
}

main().catch((err: unknown) => {
  process.stderr.write(`Remote smoke tests failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
