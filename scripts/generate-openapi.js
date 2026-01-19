import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../src/server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const app = await build({ logger: false, inMemory: true });

  const json = app.swagger();
  const yaml = app.swagger({ yaml: true });

  const outDir = path.join(__dirname, '..', 'docs');
  await fs.mkdir(outDir, { recursive: true });

  await fs.writeFile(path.join(outDir, 'openapi.json'), JSON.stringify(json, null, 2));
  await fs.writeFile(path.join(outDir, 'openapi.yaml'), yaml);

  // eslint-disable-next-line no-console
  console.log('OpenAPI spec generated at docs/openapi.json and docs/openapi.yaml');

  await app.close();
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
