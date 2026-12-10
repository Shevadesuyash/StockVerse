import { useMemo } from 'react';
import { getStockStatus } from '../lib/colors';
import { averageDemand } from '../lib/forecast';
import { DEMO_SEED } from '../demo/seed';
import { getStock } from '../demo/simulator';
import { useStockVerseStore } from '../state/store';

export function OverviewPanel() {
  const storeId = useStockVerseStore((state) => state.storeId);
  const simulation = useStockVerseStore((state) => state.simulation);
  const summary = useMemo(() => {
    const items = DEMO_SEED.skus.map((sku) => {
      const stock = getStock(DEMO_SEED, simulation, storeId, sku.id);
      const demand = averageDemand(DEMO_SEED, sku, storeId, simulation.day);
      return getStockStatus(stock.onHand, stock.capacity, demand);
    });
    return {
      healthy: items.filter((status) => status === 'healthy').length,
      low: items.filter((status) => status === 'low').length,
      critical: items.filter((status) => status === 'critical').length,
      sellThrough: Math.round((simulation.events.filter((event) => event.type === 'sale').length / Math.max(1, simulation.day + 1) / DEMO_SEED.skus.length) * 100),
    };
  }, [simulation, storeId]);
  return (
    <aside className="overview-panel glass-panel">
      <div className="panel-kicker"><span className="signal-icon">↗</span> STORE PULSE <span className="pulse-live">LIVE</span></div>
      <div className="overview-title"><h1>Inventory<br /><em>at a glance.</em></h1><p>Real-time shelf health<br />from your demo network.</p></div>
      <div className="stock-total"><div><strong>{DEMO_SEED.skus.length}</strong><span> ACTIVE SKUs</span></div><div className="stock-total-mark">↗</div></div>
      <div className="health-list">
        <div><span><i className="health-dot healthy-dot" />Healthy</span><strong>{summary.healthy}<small> SKUs</small></strong></div>
        <div><span><i className="health-dot low-dot" />Low cover</span><strong>{summary.low}<small> SKUs</small></strong></div>
        <div><span><i className="health-dot critical-dot" />At risk</span><strong>{summary.critical}<small> SKUs</small></strong></div>
      </div>
      <div className="overview-foot"><span>DEMAND PULSE</span><strong>{Math.min(99, summary.sellThrough)}<small>%</small></strong><div className="sparkline"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
    </aside>
  );
}
