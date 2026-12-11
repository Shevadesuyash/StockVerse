import { describe, expect, it } from 'vitest';
import { createDemoSeed } from '../demo/seed';
import { createInitialSimulation } from '../demo/simulator';
import { aggregateStoreHealth, interpolateRoute } from './network';

describe('network map helpers', () => {
  it('aggregates SKU stock health into a store summary', () => {
    const seed = createDemoSeed(9);
    const simulation = createInitialSimulation(seed);
    const storeId = seed.stores[0].id;
    const summary = aggregateStoreHealth(seed, simulation, storeId);
    expect(summary.skuCount).toBe(seed.skus.length);
    expect(summary.healthy + summary.low + summary.critical + summary.overstock).toBe(seed.skus.length);
    expect(summary.stockUnits).toBeGreaterThan(0);

    const criticalSku = seed.skus[0];
    simulation.inventory[`${storeId}:${criticalSku.id}`].onHand = 0;
    expect(aggregateStoreHealth(seed, simulation, storeId).critical).toBeGreaterThan(summary.critical);
  });

  it('interpolates route points and clamps progress to its endpoints', () => {
    const route: [number, number][] = [[-122, 47], [-123, 46], [-124, 45]];
    expect(interpolateRoute(route, 0.25)).toEqual([-122.5, 46.5]);
    expect(interpolateRoute(route, -1)).toEqual(route[0]);
    expect(interpolateRoute(route, 2)).toEqual(route[2]);
    expect(interpolateRoute([], 0.5)).toEqual([0, 0]);
  });
});
