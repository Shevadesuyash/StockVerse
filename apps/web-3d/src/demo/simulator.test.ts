import { describe, expect, it } from 'vitest';
import { createDemoSeed } from './seed';
import { advanceSimulation, createInitialSimulation, createLocalReplenishment, replaySimulation } from './simulator';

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

  it('moves a manual order from pending to in_transit to delivered with a truck event', () => {
    const seed = createDemoSeed(42);
    const pending = createLocalReplenishment(seed, createInitialSimulation(seed), seed.stores[0].id, seed.skus[0].id);
    const orderId = pending.orders.at(-1)!.id;
    expect(pending.orders.at(-1)?.status).toBe('pending');
    const inTransit = advanceSimulation(seed, pending);
    expect(inTransit.orders.find((order) => order.id === orderId)?.status).toBe('in_transit');
    expect(replaySimulation(seed, 1, pending.manualOrders).orders.find((order) => order.id === orderId)?.status).toBe('in_transit');
    const delivered = advanceSimulation(seed, inTransit);
    expect(delivered.orders.find((order) => order.id === orderId)?.status).toBe('delivered');
    expect(delivered.events.some((event) => event.type === 'truck_arrived' && event.id === `${orderId}:arrived`)).toBe(true);
  });

  it('advances automatic orders through the same truck lifecycle', () => {
    const seed = createDemoSeed(42);
    const state = replaySimulation(seed, 30);
    const arrival = state.events.find((event) => event.type === 'truck_arrived');
    expect(state.orders.some((order) => order.source === 'automatic')).toBe(true);
    expect(arrival).toBeDefined();
    expect(state.orders.some((order) => order.id === arrival?.id.replace(/:arrived$/, '') && order.status === 'delivered')).toBe(true);
  });
});
