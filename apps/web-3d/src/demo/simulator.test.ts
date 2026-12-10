import { describe, expect, it } from 'vitest';
import { createDemoSeed } from './seed';
import { createInitialSimulation, createLocalReplenishment, replaySimulation } from './simulator';

describe('demo simulator', () => {
  it('replays deterministically and depletes stock as days advance', () => {
    const seed = createDemoSeed(42);
    const initial = createInitialSimulation(seed);
    const later = replaySimulation(seed, 12);
    expect(later).toEqual(replaySimulation(seed, 12));
    expect(Object.values(later.inventory).some((stock, index) => stock.onHand !== Object.values(initial.inventory)[index].onHand)).toBe(true);
  });

  it('emits sales, stockout, replenishment and truck arrival events', () => {
    const state = replaySimulation(createDemoSeed(42), 30);
    const types = new Set(state.events.map((event) => event.type));
    expect(types).toEqual(new Set(['sale', 'stockout', 'replenishment_created', 'truck_arrived']));
  });

  it('records a local replenishment command that survives timeline replay', () => {
    const seed = createDemoSeed(42);
    const state = createLocalReplenishment(seed, replaySimulation(seed, 5), seed.stores[0].id, seed.skus[0].id);
    const replayed = replaySimulation(seed, 5, state.manualOrders);
    expect(replayed.events).toEqual(state.events);
    expect(replayed.manualOrders).toHaveLength(1);
  });
});
