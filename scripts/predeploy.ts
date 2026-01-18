import { promises as fs } from 'node:fs';

import { getEnv } from '../src/config/env';

import { readState, resolveStatePath } from './db/state';

async function main(): Promise<void> {
  getEnv();

  const statePath = resolveStatePath();
  await readState(statePath);

  const raw = await fs.readFile(statePath, 'utf8');
  JSON.parse(raw);

  process.stdout.write('Pre-deployment checks passed.\n');
}

main().catch((err: unknown) => {
  process.stderr.write(`Pre-deployment checks failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
