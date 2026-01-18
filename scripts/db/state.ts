import { promises as fs } from 'node:fs';
import path from 'node:path';

export type SchemaState = {
  version: number;
  updatedAt: string;
};

const defaultState: SchemaState = {
  version: 0,
  updatedAt: new Date(0).toISOString(),
};

export function resolveStatePath(): string {
  return process.env.SCHEMA_STATE_PATH ?? path.join(process.cwd(), 'data', 'schema-version.json');
}

export async function readState(filePath: string = resolveStatePath()): Promise<SchemaState> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SchemaState>;

    return {
      version: typeof parsed.version === 'number' ? parsed.version : defaultState.version,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : defaultState.updatedAt,
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      await writeState(defaultState, filePath);
      return defaultState;
    }

    throw err;
  }
}

export async function writeState(state: SchemaState, filePath: string = resolveStatePath()): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}
