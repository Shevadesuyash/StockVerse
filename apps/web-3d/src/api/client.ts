import createClient from 'openapi-fetch';
import type { paths as ForecastingPaths } from './generated/forecasting';
import type { paths as InventoryPaths } from './generated/inventory';
import type { paths as RoutingPaths } from './generated/routing';

// The browser stays same-origin: Vite and the Compose Nginx gateway proxy these prefixes.
export const forecastingApi = createClient<ForecastingPaths>({ baseUrl: '/api/forecasting' });
export const inventoryApi = createClient<InventoryPaths>({ baseUrl: '/api/inventory' });
export const routingApi = createClient<RoutingPaths>({ baseUrl: '/api/routing' });

export function describeApiError(error: unknown): string {
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && error !== null) {
    const details = error as { detail?: unknown; title?: unknown; message?: unknown };
    for (const value of [details.detail, details.title, details.message]) {
      if (typeof value === 'string') return value;
    }
  }
  return 'The service request failed.';
}
