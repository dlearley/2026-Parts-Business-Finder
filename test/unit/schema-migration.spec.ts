import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { readState, writeState } from '../../scripts/db/state';

describe('schema state migration helpers', () => {
  const originalPath = process.env.SCHEMA_STATE_PATH;

  afterEach(() => {
    if (originalPath === undefined) {
      delete process.env.SCHEMA_STATE_PATH;
    } else {
      process.env.SCHEMA_STATE_PATH = originalPath;
    }
  });

  it('creates a default state if the file does not exist', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'schema-state-'));
    const statePath = path.join(tmpDir, 'schema.json');

    process.env.SCHEMA_STATE_PATH = statePath;

    const state = await readState();

    expect(state.version).toBe(0);
  });

  it('round-trips state via writeState/readState', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'schema-state-'));
    const statePath = path.join(tmpDir, 'schema.json');

    process.env.SCHEMA_STATE_PATH = statePath;

    await writeState({ version: 3, updatedAt: new Date().toISOString() });

    const state = await readState();
    expect(state.version).toBe(3);
  });
});
