import { readState, writeState } from './state';

async function main(): Promise<void> {
  const current = await readState();

  const next = {
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
  };

  await writeState(next);

  process.stdout.write(`Migrated schema to version ${next.version}\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(`Migration failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
