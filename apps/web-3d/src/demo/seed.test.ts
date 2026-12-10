import { describe, expect, it } from 'vitest';
import { createDemoSeed, DEMO_DAYS, SKU_COUNT } from './seed';

describe('demo seed', () => {
  it('creates identical data for the same seed', () => {
    expect(createDemoSeed('repeatable')).toEqual(createDemoSeed('repeatable'));
  });

  it('contains three stores, one hub, 80 SKUs and 60 days of store-level sales', () => {
    const seed = createDemoSeed(23);
    expect(seed.stores).toHaveLength(3);
    expect(seed.hub).toBeDefined();
    expect(seed.skus).toHaveLength(SKU_COUNT);
    expect(seed.salesHistory).toHaveLength(3 * SKU_COUNT * DEMO_DAYS);
  });
});
