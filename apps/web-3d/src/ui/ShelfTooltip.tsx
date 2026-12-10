import { getStock } from '../demo/simulator';
import { DEMO_SEED } from '../demo/seed';
import { averageDemand } from '../lib/forecast';
import { useStockVerseStore } from '../state/store';

export function ShelfTooltip() {
  const skuId = useStockVerseStore((state) => state.hoveredSku);
  const storeId = useStockVerseStore((state) => state.storeId);
  const simulation = useStockVerseStore((state) => state.simulation);
  const sku = DEMO_SEED.skus.find((item) => item.id === skuId);
  if (!sku) return null;
  const stock = getStock(DEMO_SEED, simulation, storeId, sku.id);
  const demand = averageDemand(DEMO_SEED, sku, storeId, simulation.day);
  const cover = demand > 0 ? stock.onHand / demand : Number.POSITIVE_INFINITY;
  return (
    <div className="shelf-tooltip glass-panel" role="status" aria-live="polite">
      <span className="tooltip-swatch" style={{ background: sku.color }} />
      <span><strong>{sku.name}</strong><small>{sku.id} · {sku.category}</small></span>
      <span className="tooltip-stock"><strong>{stock.onHand}</strong><small>units</small></span>
      <span className="tooltip-cover"><strong>{Number.isFinite(cover) ? `${cover.toFixed(1)}d` : '∞'}</strong><small>cover</small></span>
    </div>
  );
}
