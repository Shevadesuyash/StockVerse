import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const playwrightCli = path.join(appRoot, 'node_modules/@playwright/test/cli.js');
const result = spawnSync(process.execPath, [playwrightCli, 'test', '--grep', '@live'], {
  cwd: appRoot,
  env: { ...process.env, LIVE_E2E: '1' },
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
