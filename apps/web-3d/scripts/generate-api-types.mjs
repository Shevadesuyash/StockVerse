import { astToString, default as openapiTS } from 'openapi-typescript';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(appRoot, '../..');
const outputRoot = path.join(appRoot, 'src/api/generated');
const check = process.argv.includes('--check');
const services = ['forecasting', 'inventory', 'routing'];

for (const service of services) {
  const contract = path.join(repoRoot, 'packages/contracts', `${service}.openapi.yaml`);
  const output = path.join(outputRoot, `${service}.ts`);
  const generated = astToString(await openapiTS(pathToFileURL(contract)));
  if (check) {
    let current;
    try {
      current = readFileSync(output, 'utf8');
    } catch {
      throw new Error(`Missing generated ${service} client types; run pnpm api:generate`);
    }
    const normalizeLineEndings = (value) => value.replace(/\r\n/g, '\n');
    if (normalizeLineEndings(current) !== normalizeLineEndings(generated)) {
      throw new Error(`Generated ${service} types are out of date; run pnpm api:generate`);
    }
  } else {
    mkdirSync(outputRoot, { recursive: true });
    writeFileSync(output, generated, 'utf8');
    process.stdout.write(`Generated ${path.relative(repoRoot, output)}\n`);
  }
}

if (check) process.stdout.write('Generated API types match OpenAPI contracts.\n');
