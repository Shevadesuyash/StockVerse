import { createRng } from '../lib/random';
import { DEMO_DAYS } from './seed';
import type { AdjustmentReason, ManualAdjustment, DemoEvent, DemoOrder, DemoSeed, ManualOrder, PendingReceipt, SimulationState, StockRecord } from './types';

const MAX_EVENTS = 500;

export function createInitialSimulation(seed: DemoSeed, manualOrders: ManualOrder[] = [], manualAdjustments: ManualAdjustment[] = []): SimulationState {
  const inventory = Object.fromEntries(seed.initialStock.map((stock) => [`${stock.storeId}:${stock.sku}`, { ...stock }]));
  const initial: SimulationState = { day: 0, inventory, events: [], pendingReceipts: [], manualOrders, manualAdjustments, orders: [] };
  return applyAdjustments(applyManualOrders(initial, 0));
}

export function advanceSimulation(seed: DemoSeed, state: SimulationState): SimulationState {
  if (state.day >= DEMO_DAYS - 1) return state;
  const day = state.day + 1;
  const inventory = Object.fromEntries(Object.entries(state.inventory).map(([key, stock]) => [key, { ...stock }]));
  let pendingReceipts = [...state.pendingReceipts];
  const arrivalEvents: DemoEvent[] = [];
  let orders: DemoOrder[] = state.orders.map((order) => ({
    ...order,
    status: day >= order.departDay ? 'in_transit' : order.status,
  }));

  for (const receipt of pendingReceipts.filter((item) => item.arrivalDay === day)) {
    const key = `${receipt.storeId}:${receipt.sku}`;
    const stock = inventory[key];
    if (stock) {
      stock.onHand = Math.max(stock.onHand, Math.min(stock.capacity, stock.onHand + receipt.qty));
      stock.available = stock.onHand - stock.reserved;
      arrivalEvents.push({ id: `${receipt.id}:arrived`, type: 'truck_arrived', day, storeId: receipt.storeId, sku: receipt.sku, qty: receipt.qty });
      orders = orders.map((order) => order.id === receipt.id ? { ...order, status: 'delivered' } : order);
    }
  }
  pendingReceipts = pendingReceipts.filter((item) => item.arrivalDay > day);

  const dayEvents: DemoEvent[] = [];
  let next: SimulationState = { ...state, day, inventory, events: [...state.events, ...arrivalEvents], pendingReceipts, orders };
  next = applyManualOrders(next, day);

  for (const store of seed.stores) {
    for (const sku of seed.skus) {
      const key = `${store.id}:${sku.id}`;
      const stock = next.inventory[key];
      if (!stock) continue;
      const rng = createRng(`${seed.seed}:${store.id}:${sku.id}:${day}`);
      const date = new Date(seed.startDate);
      date.setUTCDate(date.getUTCDate() + day);
      const weekly = [0.84, 0.88, 0.96, 1.02, 1.12, 1.28, 1.18][date.getUTCDay()];
      const promo = rng() < 0.055 ? 1.65 : 1;
      const noise = 0.82 + rng() * 0.36;
      const qty = Math.max(0, Math.round(sku.baseDailyDemand * weekly * promo * noise));
      if (qty > 0) {
        const sold = Math.min(stock.onHand, qty);
        stock.onHand -= sold;
        stock.available = stock.onHand - stock.reserved;
        if (sold > 0) dayEvents.push({ id: `sale:${day}:${key}`, type: 'sale', day, storeId: store.id, sku: sku.id, qty: sold });
        if (stock.onHand === 0 && sold < qty) {
          dayEvents.push({ id: `stockout:${day}:${key}`, type: 'stockout', day, storeId: store.id, sku: sku.id, qty: 0 });
        }
      }

      const hasReceipt = next.pendingReceipts.some((item) => item.storeId === store.id && item.sku === sku.id);
      const reorderPoint = Math.max(2, Math.ceil(sku.baseDailyDemand * 2));
      if (stock.onHand <= reorderPoint && !hasReceipt) {
        const qtyToOrder = Math.max(8, stock.capacity - stock.onHand);
        const id = `auto:${day}:${key}`;
        const truckId = `truck:${store.id}:${day}`;
        next.pendingReceipts.push({ id, truckId, arrivalDay: day + 2, storeId: store.id, sku: sku.id, qty: qtyToOrder });
        next.orders.push({ id, truckId, storeId: store.id, sku: sku.id, qty: qtyToOrder, createdDay: day, departDay: day + 1, arrivalDay: day + 2, status: 'pending', source: 'automatic' });
        dayEvents.push({ id, type: 'replenishment_created', day, storeId: store.id, sku: sku.id, qty: qtyToOrder });
      }
    }
  }

  return applyAdjustments({ ...next, events: [...next.events, ...dayEvents].slice(-MAX_EVENTS) });
}

export function replaySimulation(seed: DemoSeed, targetDay: number, manualOrders: ManualOrder[] = [], manualAdjustments: ManualAdjustment[] = []): SimulationState {
  const day = Math.max(0, Math.min(DEMO_DAYS - 1, Math.floor(targetDay)));
  let state = createInitialSimulation(seed, manualOrders, manualAdjustments);
  while (state.day < day) state = advanceSimulation(seed, state);
  return state;
}

export function createLocalReplenishment(
  seed: DemoSeed,
  state: SimulationState,
  storeId: string,
  sku: string,
): SimulationState {
  const order: ManualOrder = {
    id: `manual:${storeId}:${sku}:${state.day}:${state.manualOrders.length + 1}`,
    truckId: `truck:${storeId}:${state.day}`,
    createdDay: state.day,
    storeId,
    sku,
    qty: 12,
  };
  return replaySimulation(seed, state.day, [...state.manualOrders, order], state.manualAdjustments);
}

export function getStock(seed: DemoSeed, state: SimulationState, storeId: string, sku: string): StockRecord {
  return state.inventory[`${storeId}:${sku}`] ?? seed.initialStock.find((item) => item.storeId === storeId && item.sku === sku)!;
}

export function getStockHistory(seed: DemoSeed, state: SimulationState, storeId: string, sku: string, length = 14) {
  const firstDay = Math.max(0, state.day - length + 1);
  let snapshot = createInitialSimulation(seed, state.manualOrders, state.manualAdjustments);
  const history: { date: string; onHand: number }[] = [];
  for (let day = 0; day <= state.day; day += 1) {
    if (day >= firstDay) history.push({ date: getDayDate(seed, day).slice(5), onHand: getStock(seed, snapshot, storeId, sku).onHand });
    if (day < state.day) snapshot = advanceSimulation(seed, snapshot);
  }
  return history;
}

function applyManualOrders(state: SimulationState, day: number): SimulationState {
  const matching = state.manualOrders.filter((order) => order.createdDay === day);
  if (matching.length === 0) return state;
  const pendingReceipts: PendingReceipt[] = [...state.pendingReceipts];
  const events: DemoEvent[] = [...state.events];
  const orders: DemoOrder[] = [...state.orders];
  for (const order of matching) {
    const stock = state.inventory[`${order.storeId}:${order.sku}`];
    if (!stock) continue;
    const qty = Math.min(order.qty, Math.max(0, stock.capacity - stock.onHand));
    pendingReceipts.push({ id: order.id, truckId: order.truckId, arrivalDay: day + 2, storeId: order.storeId, sku: order.sku, qty });
    events.push({ id: order.id, type: 'replenishment_created', day, storeId: order.storeId, sku: order.sku, qty });
    orders.push({ id: order.id, truckId: order.truckId, storeId: order.storeId, sku: order.sku, qty, createdDay: day, departDay: day + 1, arrivalDay: day + 2, status: 'pending', source: 'manual' });
  }
  return { ...state, pendingReceipts, events: events.slice(-MAX_EVENTS), orders };
}

export function getDayDate(seed: DemoSeed, day: number): string {
  const date = new Date(`${seed.startDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + day);
  return date.toISOString().slice(0, 10);
}

/** Adjustments occur after daily sales. Absolute recounts make past timeline edits replay deterministically. */
function applyAdjustments(state: SimulationState): SimulationState {
  const inventory = { ...state.inventory };
  const events = [...state.events];
  for (const adjustment of state.manualAdjustments.filter((item) => item.day === state.day)) {
    const key = `${adjustment.storeId}:${adjustment.sku}`;
    const stock = inventory[key];
    if (!stock) continue;
    const target = Math.max(stock.reserved, adjustment.targetOnHand);
    inventory[key] = { ...stock, onHand: target, available: target - stock.reserved };
    events.push({ ...adjustment, type: 'admin_adjustment', qty: target - stock.onHand });
  }
  return { ...state, inventory, events: events.slice(-MAX_EVENTS) };
}

export function adjustLocalStock(seed: DemoSeed, state: SimulationState, storeId: string, sku: string, targetOnHand: number, reason: AdjustmentReason): SimulationState {
  const stock = state.inventory[`${storeId}:${sku}`];
  if (!stock || !Number.isSafeInteger(targetOnHand) || targetOnHand < stock.reserved || targetOnHand > 2147483647) throw new Error('Stock must be an integer at least equal to reserved stock.');
  const adjustment: ManualAdjustment = { id: `adjust:${state.manualAdjustments.length + 1}`, day: state.day, storeId, sku, targetOnHand, reason };
  return replaySimulation(seed, state.day, state.manualOrders, [...state.manualAdjustments, adjustment]);
}
