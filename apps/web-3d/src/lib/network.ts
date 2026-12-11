import type { DemoSeed, SimulationState } from '../demo/types';
import { getStockStatus, type StockStatus } from './colors';
import { averageDemand } from './forecast';

export interface StoreHealthSummary {
  status: StockStatus;
  healthy: number;
  low: number;
  critical: number;
  overstock: number;
  skuCount: number;
  stockUnits: number;
}

const severity: Record<StockStatus, number> = { healthy: 0, overstock: 1, low: 2, critical: 3 };

export function aggregateStoreHealth(seed: DemoSeed, simulation: SimulationState, storeId: string): StoreHealthSummary {
  const summary: StoreHealthSummary = { status: 'healthy', healthy: 0, low: 0, critical: 0, overstock: 0, skuCount: 0, stockUnits: 0 };
  for (const sku of seed.skus) {
    const stock = simulation.inventory[`${storeId}:${sku.id}`];
    if (!stock) continue;
    const demand = averageDemand(seed, sku, storeId, simulation.day);
    const status = getStockStatus(stock.onHand, stock.capacity, demand);
    summary[status] += 1;
    summary.skuCount += 1;
    summary.stockUnits += stock.onHand;
    if (severity[status] > severity[summary.status]) summary.status = status;
  }
  return summary;
}

export type RouteCoordinate = [longitude: number, latitude: number];

export function interpolateRoute(coordinates: RouteCoordinate[], progress: number): RouteCoordinate {
  if (coordinates.length === 0) return [0, 0];
  if (coordinates.length === 1) return coordinates[0];
  const scaled = Math.max(0, Math.min(1, progress)) * (coordinates.length - 1);
  const index = Math.min(coordinates.length - 2, Math.floor(scaled));
  const segmentProgress = scaled - index;
  const from = coordinates[index];
  const to = coordinates[index + 1];
  return [from[0] + (to[0] - from[0]) * segmentProgress, from[1] + (to[1] - from[1]) * segmentProgress];
}
