import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const viteEnv = loadEnv(mode, process.cwd(), 'VITE_');
  const env = process.env.VITE_DEMO_MODE ?? viteEnv.VITE_DEMO_MODE ?? 'true';
  const base = process.env.VITE_BASE_PATH ?? viteEnv.VITE_BASE_PATH ?? '/';
  return {
    base,
    plugins: [react()],
    define: { 'import.meta.env.VITE_DEMO_MODE': JSON.stringify(env) },
    optimizeDeps: {
      exclude: ['maplibre-gl'],
    },
    server: {
      proxy: {
        '/api/forecasting': { target: 'http://127.0.0.1:8000', rewrite: (path) => path.replace(/^\/api\/forecasting/, '') },
        '/api/inventory': { target: 'http://127.0.0.1:8080', rewrite: (path) => path.replace(/^\/api\/inventory/, '') },
        '/api/routing': { target: 'http://127.0.0.1:8001', rewrite: (path) => path.replace(/^\/api\/routing/, '') },
      },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}'],
    },
  };
});
