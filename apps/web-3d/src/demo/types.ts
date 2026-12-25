export const RETAIL_CATEGORIES = [
  'Produce',
  'Dairy',
  'Bakery',
  'Pantry',
  'Beverages',
  'Household',
  'Snacks',
  'Personal Care',
] as const;

export type RetailCategory = (typeof RETAIL_CATEGORIES)[number];
export type ProductShape = 'box' | 'can' | 'bottle';

export interface DemoStore {
  id: string;
  name: string;
  city: string;
  position: [number, number];
}

export interface DemoHub {
  id: string;
  name: string;
  position: [number, number];
}

export interface DemoSku {
  id: string;
  name: string;
  brand: string;
  category: RetailCategory;
  shape: ProductShape;
  unitPrice: number;
  baseDailyDemand: number;
  capacity: number;
  color: string;
}

/** Long-format history aligns with the forecasting contract's unique_id/ds/y shape. */
export interface SalesRecord {
  unique_id: string;
  storeId: string;
  sku: string;
  ds: string;
  y: number;
  promo: boolean;
}

/** Inventory fields mirror the stock contract concepts used by the live service later. */
export interface StockRecord {
  storeId: string;
  sku: string;
  onHand: number;
  reserved: number;
  available: number;
  capacity: number;
}

export interface DemoSeed {
  seed: number | string;
  startDate: string;
  hub: DemoHub;
  stores: DemoStore[];
  skus: DemoSku[];
  salesHistory: SalesRecord[];
  initialStock: StockRecord[];
}

export type DemoEvent =
  | { id: string; type: 'admin_adjustment'; day: number; storeId: string; sku: string; qty: number; reason: string }
  | { id: string; type: 'sale'; day: number; storeId: string; sku: string; qty: number }
  | { id: string; type: 'stockout'; day: number; storeId: string; sku: string; qty: 0 }
  | { id: string; type: 'replenishment_created'; day: number; storeId: string; sku: string; qty: number }
  | { id: string; type: 'truck_arrived'; day: number; storeId: string; sku: string; qty: number };

export interface ManualOrder {
  id: string;
  truckId: string;
  createdDay: number;
  storeId: string;
  sku: string;
  qty: number;
}

export interface PendingReceipt {
  id: string;
  truckId: string;
  arrivalDay: number;
  storeId: string;
  sku: string;
  qty: number;
}

export type OrderStatus = 'pending' | 'in_transit' | 'delivered';

export interface DemoOrder {
  id: string;
  truckId: string;
  storeId: string;
  sku: string;
  qty: number;
  createdDay: number;
  departDay: number;
  arrivalDay: number;
  status: OrderStatus;
  source: 'manual' | 'automatic';
}

export interface SimulationState {
  manualAdjustments: ManualAdjustment[];
  day: number;
  inventory: Record<string, StockRecord>;
  events: DemoEvent[];
  pendingReceipts: PendingReceipt[];
  manualOrders: ManualOrder[];
  orders: DemoOrder[];
}

export const ADJUSTMENT_REASONS = ['Manual Recount', 'Damaged / Shrink', 'Direct Sale', 'Admin Restock'] as const;
export type AdjustmentReason = typeof ADJUSTMENT_REASONS[number];
export interface ManualAdjustment {
  id: string;
  day: number;
  storeId: string;
  sku: string;
  targetOnHand: number;
  reason: AdjustmentReason;
}
