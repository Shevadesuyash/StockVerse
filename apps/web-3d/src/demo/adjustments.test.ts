import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_SEED } from './seed';
import { adjustLocalStock, createInitialSimulation, createLocalReplenishment, getStockHistory, replaySimulation } from './simulator';
import { useStockVerseStore } from '../state/store';

describe('manual stock adjustments', () => {
  const store = DEMO_SEED.stores[0].id;
  const sku = DEMO_SEED.skus[0].id;
  const key = `${store}:${sku}`;
  it('replays recounts at the correct day and preserves them through orders and scrubbing', () => {
    const before = replaySimulation(DEMO_SEED, 3);
    const adjusted = adjustLocalStock(DEMO_SEED, before, store, sku, 2, 'Manual Recount');
    expect(adjusted.inventory[key].onHand).toBe(2);
    expect(adjusted.events.at(-1)?.type).toBe('admin_adjustment');
    const ordered = createLocalReplenishment(DEMO_SEED, adjusted, store, sku);
    expect(ordered.inventory[key].onHand).toBe(2);
    expect(replaySimulation(DEMO_SEED, 2, [], adjusted.manualAdjustments).inventory).toEqual(replaySimulation(DEMO_SEED, 2).inventory);
    expect(replaySimulation(DEMO_SEED, 3, [], adjusted.manualAdjustments)).toEqual(adjusted);
    expect(getStockHistory(DEMO_SEED, adjusted, store, sku).at(-1)?.onHand).toBe(2);
    expect(replaySimulation(DEMO_SEED, 9, [], adjusted.manualAdjustments)).toEqual(replaySimulation(DEMO_SEED, 9, [], adjusted.manualAdjustments));
  });
  it('rejects negative and fractional counts', () => {
    for (const target of [-1, 0.5, Infinity]) expect(() => adjustLocalStock(DEMO_SEED, createInitialSimulation(DEMO_SEED), store, sku, target, 'Direct Sale')).toThrow();
  });
  beforeEach(() => useStockVerseStore.setState({ role: 'viewer', storeId: store, simulation: createInitialSimulation(DEMO_SEED) }));
  it('enforces viewer/operator/admin action guards and keeps adjustments when seeking', () => {
    const initial = useStockVerseStore.getState().simulation;
    useStockVerseStore.getState().createReplenishment(sku);
    useStockVerseStore.getState().adjustStock(sku, 0, 'Direct Sale');
    expect(useStockVerseStore.getState().simulation).toBe(initial);
    useStockVerseStore.getState().setRole('operator');
    useStockVerseStore.getState().createReplenishment(sku);
    expect(useStockVerseStore.getState().simulation.orders).toHaveLength(1);
    useStockVerseStore.getState().adjustStock(sku, 0, 'Direct Sale');
    expect(useStockVerseStore.getState().simulation.manualAdjustments).toHaveLength(0);
    useStockVerseStore.getState().setRole('admin');
    useStockVerseStore.getState().adjustStock(sku, 0, 'Direct Sale');
    useStockVerseStore.getState().seek(4);
    useStockVerseStore.getState().seek(0);
    expect(useStockVerseStore.getState().simulation.inventory[key].onHand).toBe(0);
  });
});
