import { lazy, Suspense, useEffect, useMemo } from 'react';
import { DEMO_SEED } from '../demo/seed';
import { getStock } from '../demo/simulator';
import { getStockStatus } from '../lib/colors';
import { averageDemand } from '../lib/forecast';
import { useStockVerseStore } from '../state/store';
import { EventFeed } from '../ui/EventFeed';
import { Legend } from '../ui/Legend';
import { OverviewPanel } from '../ui/OverviewPanel';
import { OrderTimeline } from '../ui/OrderTimeline';
import { SkuPanel } from '../ui/SkuPanel';
import { ShelfTooltip } from '../ui/ShelfTooltip';
import { TimeControls } from '../ui/TimeControls';
import { TopBar } from '../ui/TopBar';
import './app.css';

const StoreCanvas = lazy(() => import('../modes/store/StoreCanvas').then((module) => ({ default: module.StoreCanvas })));
const NetworkMap = lazy(() => import('../modes/network/NetworkMap').then((module) => ({ default: module.NetworkMap })));

export default function App() {
  const mode = useStockVerseStore((state) => state.mode);
  const storeId = useStockVerseStore((state) => state.storeId);
  const category = useStockVerseStore((state) => state.category);
  const atRiskOnly = useStockVerseStore((state) => state.atRiskOnly);
  const simulation = useStockVerseStore((state) => state.simulation);
  const hoveredSku = useStockVerseStore((state) => state.hoveredSku);
  const lowQuality = useStockVerseStore((state) => state.lowQuality);
  const heatmap = useStockVerseStore((state) => state.heatmap);
  const playing = useStockVerseStore((state) => state.playing);
  const speed = useStockVerseStore((state) => state.speed);
  const hoverSku = useStockVerseStore((state) => state.hoverSku);
  const selectSku = useStockVerseStore((state) => state.selectSku);
  const tick = useStockVerseStore((state) => state.tick);
  const store = DEMO_SEED.stores.find((item) => item.id === storeId) ?? DEMO_SEED.stores[0];
  const visibleSkuIds = useMemo(() => {
    const ids = new Set<string>();
    for (const sku of DEMO_SEED.skus) {
      if (category !== 'All categories' && sku.category !== category) continue;
      if (atRiskOnly) {
        const stock = getStock(DEMO_SEED, simulation, storeId, sku.id);
        const demand = averageDemand(DEMO_SEED, sku, storeId, simulation.day);
        const status = getStockStatus(stock.onHand, stock.capacity, demand);
        if (status !== 'critical' && status !== 'low') continue;
      }
      ids.add(sku.id);
    }
    return ids;
  }, [atRiskOnly, category, simulation, storeId]);

  useEffect(() => {
    if (!playing) return undefined;
    const interval = window.setInterval(tick, Math.max(100, 1000 / speed));
    return () => window.clearInterval(interval);
  }, [playing, speed, tick]);

  if (mode === 'network') {
    return <main className="app-shell" data-demo-mode={import.meta.env.VITE_DEMO_MODE}>
      <div className="scene-backdrop" />
      <Suspense fallback={<div className="canvas-loading">Plotting demo routes…</div>}>
        <NetworkMap />
      </Suspense>
      <div className="interface-layer network-interface-layer"><TopBar /><TimeControls /></div>
    </main>;
  }

  return (
    <main className="app-shell" data-demo-mode={import.meta.env.VITE_DEMO_MODE}>
      <div className="scene-backdrop" />
      <Suspense fallback={<div className="canvas-loading">Setting the shelves…</div>}>
        <div className="canvas-layer" data-testid="store-scene">
          <StoreCanvas
            seed={DEMO_SEED}
            store={store}
            simulation={simulation}
            visibleSkuIds={visibleSkuIds}
            heatmap={heatmap}
            lowQuality={lowQuality}
            speed={speed}
            hoveredSku={hoveredSku}
            onHover={hoverSku}
            onSelect={selectSku}
          />
        </div>
      </Suspense>
      <div className="interface-layer">
        <TopBar />
        <OverviewPanel />
        <Legend />
        <EventFeed />
        <OrderTimeline />
        <SkuPanel />
        <ShelfTooltip />
        <TimeControls />
        <div className="footer-note"><span>✦</span> CLIENT-SIDE RETAIL SIMULATION <i /> OSM ATTRIBUTION REQUIRED FOR MAP DATA</div>
      </div>
    </main>
  );
}

