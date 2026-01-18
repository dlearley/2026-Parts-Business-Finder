import { readState, writeState } from './state';

async function main(): Promise<void> {
  const current = await readState();

  const nextVersion = Math.max(0, current.version - 1);
  const next = {
    version: nextVersion,
    updatedAt: new Date().toISOString(),
  };

  await writeState(next);

  process.stdout.write(`Rolled back schema to version ${next.version}\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(`Rollback failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
