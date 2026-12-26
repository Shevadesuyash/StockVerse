import { create } from 'zustand';
import { adjustLocalStock, createLocalReplenishment, createInitialSimulation, replaySimulation, advanceSimulation } from '../demo/simulator';
import { DEMO_SEED, DEMO_DAYS } from '../demo/seed';
import type { AdjustmentReason, RetailCategory, SimulationState } from '../demo/types';

export type Role = 'viewer' | 'operator' | 'admin';

interface StockVerseState {
  role: Role;
  setRole: (role: Role) => void;
  adjustStock: (sku: string, target: number, reason: AdjustmentReason) => void;
  mode: 'network' | 'store';
  storeId: string;
  category: RetailCategory | 'All categories';
  atRiskOnly: boolean;
  heatmap: boolean;
  lowQuality: boolean;
  soundEnabled: boolean;
  cameraTourActive: boolean;
  selectedSku: string | null;
  hoveredSku: string | null;
  playing: boolean;
  speed: number;
  simulation: SimulationState;
  setStore: (storeId: string) => void;
  setMode: (mode: 'network' | 'store') => void;
  setCategory: (category: RetailCategory | 'All categories') => void;
  setAtRiskOnly: (enabled: boolean) => void;
  setHeatmap: (enabled: boolean) => void;
  setLowQuality: (enabled: boolean) => void;
  toggleSound: () => void;
  startCameraTour: () => void;
  stopCameraTour: () => void;
  selectSku: (sku: string | null) => void;
  hoverSku: (sku: string | null) => void;
  seek: (day: number) => void;
  togglePlaying: () => void;
  setSpeed: (speed: number) => void;
  tick: () => void;
  createReplenishment: (sku: string) => void;
}

export const useStockVerseStore = create<StockVerseState>((set) => ({
  role: 'viewer',
  setRole: (role) => set({ role }),
  adjustStock: (sku, target, reason) => set((state) => state.role !== 'admin' ? {} : ({ simulation: adjustLocalStock(DEMO_SEED, state.simulation, state.storeId, sku, target, reason) })),
  mode: import.meta.env.VITE_DEMO_MODE === 'false' ? 'network' : 'store',
  storeId: DEMO_SEED.stores[0].id,
  category: 'All categories',
  atRiskOnly: false,
  heatmap: false,
  lowQuality: false,
  soundEnabled: false,
  cameraTourActive: false,
  selectedSku: null,
  hoveredSku: null,
  playing: false,
  speed: 1,
  simulation: createInitialSimulation(DEMO_SEED),
  setStore: (storeId) => set({ storeId, selectedSku: null, hoveredSku: null }),
  setMode: (mode) => set({ mode }),
  setCategory: (category) => set({ category }),
  setAtRiskOnly: (atRiskOnly) => set({ atRiskOnly }),
  setHeatmap: (heatmap) => set({ heatmap }),
  setLowQuality: (lowQuality) => set({ lowQuality }),
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  startCameraTour: () => set({ cameraTourActive: true }),
  stopCameraTour: () => set({ cameraTourActive: false }),
  selectSku: (selectedSku) => set({ selectedSku }),
  hoverSku: (hoveredSku) => set({ hoveredSku }),
  seek: (day) => set((state) => ({ simulation: replaySimulation(DEMO_SEED, day, state.simulation.manualOrders, state.simulation.manualAdjustments) })),
  togglePlaying: () => set((state) => ({ playing: !state.playing })),
  setSpeed: (speed) => set({ speed }),
  tick: () => set((state) => {
    if (state.simulation.day >= DEMO_DAYS - 1) return { playing: false };
    return { simulation: advanceSimulation(DEMO_SEED, state.simulation) };
  }),
  createReplenishment: (sku) => set((state) => state.role === 'viewer' ? {} : ({
    simulation: createLocalReplenishment(DEMO_SEED, state.simulation, state.storeId, sku),
  })),
}));
