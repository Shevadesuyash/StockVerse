import { useEffect, useMemo, useRef, useState } from 'react';
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { forecastSku } from '../lib/forecast';
import { getStockStatus, STOCK_COLORS } from '../lib/colors';
import { DEMO_SEED } from '../demo/seed';
import { getStock, getStockHistory } from '../demo/simulator';
import { averageDemand } from '../lib/forecast';
import { useStockVerseStore } from '../state/store';
import { StockAdjustmentControls } from './StockAdjustmentControls';

export function SkuPanel() {
  const role = useStockVerseStore((state) => state.role);
  const adjustStock = useStockVerseStore((state) => state.adjustStock);
  const selectedSkuId = useStockVerseStore((state) => state.selectedSku);
  const storeId = useStockVerseStore((state) => state.storeId);
  const simulation = useStockVerseStore((state) => state.simulation);
  const selectSku = useStockVerseStore((state) => state.selectSku);
  const createReplenishment = useStockVerseStore((state) => state.createReplenishment);
  const sku = DEMO_SEED.skus.find((item) => item.id === selectedSkuId);
  const stock = sku ? getStock(DEMO_SEED, simulation, storeId, sku.id) : undefined;
  const displayStockRef = useRef(stock?.onHand ?? 0);
  const previousKey = useRef('');
  const [displayStock, setDisplayStock] = useState(displayStockRef.current);
  const forecast = useMemo(() => sku ? forecastSku(DEMO_SEED, sku, simulation.day, 14) : [], [sku, simulation.day]);
  const stockHistory = useMemo(() => sku ? getStockHistory(DEMO_SEED, simulation, storeId, sku.id) : [], [simulation, sku, storeId]);
  const event = simulation.events.filter((item) => item.type === 'replenishment_created' && item.storeId === storeId && item.sku === selectedSkuId).at(-1);

  useEffect(() => {
    if (!stock) return undefined;
    const key = `${storeId}:${selectedSkuId}`;
    if (previousKey.current !== key) {
      previousKey.current = key;
      displayStockRef.current = stock.onHand;
      setDisplayStock(stock.onHand);
      return undefined;
    }
    const start = displayStockRef.current;
    const target = stock.onHand;
    if (start === target) return undefined;
    const startedAt = performance.now();
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - startedAt) / 720));
      const eased = 1 - (1 - progress) * (1 - progress);
      const next = Math.round(start + (target - start) * eased);
      displayStockRef.current = next;
      setDisplayStock(next);
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [stock, storeId, selectedSkuId]);
  if (!sku || !stock) return null;
  const demand = averageDemand(DEMO_SEED, sku, storeId, simulation.day);
  const status = getStockStatus(stock.onHand, stock.capacity, demand);
  const daysOfCover = demand > 0 ? stock.onHand / demand : 0;
  return (
    <aside className="sku-panel glass-panel" aria-label="SKU details" data-testid="sku-detail-panel">
      <div className="sku-panel-head"><div><span className="eyebrow">SKU INSPECTOR · {sku.id}</span><h2>{sku.name}</h2><span className="sku-brand">{sku.brand} <i>·</i> {sku.category}</span></div><button type="button" aria-label="Close SKU details" className="icon-button" onClick={() => selectSku(null)}>×</button></div>
      <div className="stock-card">
        <div className="stock-card-top"><span>ON HAND</span><span className="status-pill" style={{ color: STOCK_COLORS[status], borderColor: `${STOCK_COLORS[status]}66` }}><i style={{ backgroundColor: STOCK_COLORS[status] }} />{status.toUpperCase()}</span></div>
        <div className="stock-card-value" aria-live="polite">{displayStock}<small> / {stock.capacity} units</small></div>
        <div className="stock-meter"><span style={{ width: `${Math.min(100, displayStock / stock.capacity * 100)}%`, backgroundColor: STOCK_COLORS[status] }} /></div>
        <div className="stock-card-bottom"><span>{daysOfCover.toFixed(1)} days of cover</span><span>{demand.toFixed(1)} units / day</span></div>
      </div>
      <div className="chart-title"><span>14-DAY DEMAND FORECAST</span><span className="chart-unit">UNITS</span></div>
      <div className="forecast-chart">
        <ResponsiveContainer width="100%" height={150}>
          <ComposedChart data={forecast} margin={{ top: 8, right: 2, bottom: 0, left: -22 }}>
            <CartesianGrid stroke="#ffffff17" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: '#9ba8a1', fontSize: 9 }} tickLine={false} axisLine={false} interval={3} />
            <YAxis tick={{ fill: '#9ba8a1', fontSize: 9 }} tickLine={false} axisLine={false} />
            <Tooltip itemStyle={{ color: '#f4f2ea' }} labelStyle={{ color: '#f4f2ea' }} contentStyle={{ background: '#182621', border: '1px solid #ffffff20', borderRadius: 9, color: '#f4f2ea' }} />
            <Area dataKey="high" stroke="none" fill="#85cbb044" />
            <Area dataKey="low" stroke="none" fill="#17251f" />
            <Bar dataKey="demand" fill="#75c9a4" radius={[3, 3, 0, 0]} maxBarSize={13} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-title history-title"><span>RECENT STOCK HISTORY</span><span className="chart-unit">ON HAND</span></div>
      <div className="history-chart">
        <ResponsiveContainer width="100%" height={80}>
          <AreaChart data={stockHistory} margin={{ top: 6, right: 2, bottom: 0, left: -22 }}>
            <defs><linearGradient id="historyFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffc857" stopOpacity={0.38} /><stop offset="100%" stopColor="#ffc857" stopOpacity={0} /></linearGradient></defs>
            <XAxis dataKey="date" hide /><YAxis hide />
            <Area dataKey="onHand" type="monotone" stroke="#ffc857" strokeWidth={2} fill="url(#historyFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <button className="replenish-button" type="button" disabled={role === 'viewer'} onClick={() => createReplenishment(sku.id)}><span>＋</span> Create replenishment</button>
      <StockAdjustmentControls key={`${storeId}:${sku.id}:${stock.onHand}:${role}`} onHand={stock.onHand} reserved={stock.reserved} onUpdate={(target, reason) => adjustStock(sku.id, target, reason)} />
      {event && <p className="replenish-feedback">Order logged · +{event.qty} units inbound</p>}
      <p className="local-only-note">Demo action · saved in this simulation</p>
    </aside>
  );
}

