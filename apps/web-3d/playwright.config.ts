import { defineConfig } from '@playwright/test';

const liveE2E = process.env.LIVE_E2E === '1';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  grepInvert: liveE2E ? undefined : /@live/,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] },
  },
  webServer: liveE2E ? undefined : {
    command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
