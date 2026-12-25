import { useMemo, useState } from 'react';
import { RoleSwitcher } from '../ui/RoleSwitcher';
import { StockAdjustmentControls } from '../ui/StockAdjustmentControls';
import { useAdjustStock } from '../api/hooks';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useQueries } from '@tanstack/react-query';
import { DEMO_SEED } from '../demo/seed';
import type { SimulationState } from '../demo/types';
import { NetworkMap, type LiveStoreHealth, type LiveTruckRoute } from '../modes/network/NetworkMap';
import type { RouteCoordinate } from '../lib/network';
import { StoreCanvas } from '../modes/store/StoreCanvas';
import { loadStock, stockKey, useCreateOrder, useCreateReservation, usePlanDelivery, useReceiveOrder, useSkuForecast, useStock, useSuggestions } from '../api/hooks';
import { useStockVerseStore } from '../state/store';
import { OnboardingTour } from '../ui/OnboardingTour';
import { playUiTone } from '../lib/audio';
import { describeApiError } from '../api/client';
import './live.css';

export function LiveApp() {
  const role = useStockVerseStore((state) => state.role);
  const adjustStock = useAdjustStock();
  const storeId = useStockVerseStore((state) => state.storeId);
  const setStore = useStockVerseStore((state) => state.setStore);
  const mode = useStockVerseStore((state) => state.mode);
  const setMode = useStockVerseStore((state) => state.setMode);
  const soundEnabled = useStockVerseStore((state) => state.soundEnabled);
  const toggleSound = useStockVerseStore((state) => state.toggleSound);
  const cameraTourActive = useStockVerseStore((state) => state.cameraTourActive);
  const startCameraTour = useStockVerseStore((state) => state.startCameraTour);
  const stopCameraTour = useStockVerseStore((state) => state.stopCameraTour);
  const simulation = useStockVerseStore((state) => state.simulation);
  const hoverSku = useStockVerseStore((state) => state.hoverSku);
  const selectedSku = useStockVerseStore((state) => state.selectedSku);
  const selectSku = useStockVerseStore((state) => state.selectSku);
  const [skuId, setSkuId] = useState('SKU-001');
  const [liveRoutes, setLiveRoutes] = useState<LiveTruckRoute[]>([]);
  const [notice, setNotice] = useState('Live services connected');
  const [problem, setProblem] = useState<string | null>(null);
  const [adjustmentEvents, setAdjustmentEvents] = useState<string[]>([]);
  const stores = DEMO_SEED.stores;
  const store = stores.find((item) => item.id === storeId) ?? stores[0];
  const sku = DEMO_SEED.skus.find((item) => item.id === skuId) ?? DEMO_SEED.skus[0];
  const stockQuery = useStock(store.id);
  const forecastQuery = useSkuForecast(store.id, sku.id);
  const suggestionsQuery = useSuggestions(store.id);
  const storeHealthQueries = useQueries({
    queries: stores.map((item) => ({ queryKey: stockKey(item.id), queryFn: () => loadStock(item.id), staleTime: 5_000 })),
  });
  const createOrder = useCreateOrder();
  const createReservation = useCreateReservation();
  const planDelivery = usePlanDelivery();
  const receiveOrder = useReceiveOrder();
  const [lastOrder, setLastOrder] = useState<{ id: string; sku: string; qty: number; status: string } | null>(null);

  const liveStoreHealth = useMemo(() => {
    const entries: [string, LiveStoreHealth][] = [];
    storeHealthQueries.forEach((query, index) => {
      const data = query.data;
      if (!data) return;
      const items = data.items;
      const critical = items.filter((item) => item.status === 'critical').length;
      const low = items.filter((item) => item.status === 'low').length;
      const status = critical > 0 ? 'critical' : low > 0 ? 'low' : 'healthy';
      entries.push([stores[index].id, {
        status,
        critical,
        low,
        stockUnits: items.reduce((total, item) => total + item.onHand, 0),
      }]);
    });
    return Object.fromEntries(entries);
  }, [storeHealthQueries, stores]);

  const liveSimulation = useMemo<SimulationState>(() => {
    const inventory = { ...simulation.inventory };
    for (const item of stockQuery.data?.items ?? []) {
      const key = `${store.id}:${item.sku}`;
      const baseline = inventory[key] ?? DEMO_SEED.initialStock.find((stock) => stock.storeId === store.id && stock.sku === item.sku);
      if (baseline) inventory[key] = { ...baseline, onHand: item.onHand, reserved: item.reserved, available: item.available };
    }
    return { ...simulation, inventory };
  }, [simulation, stockQuery.data, store.id]);

  const visibleSkuIds = useMemo(() => new Set(DEMO_SEED.skus.map((item) => item.id)), []);
  const selectedStock = stockQuery.data?.items.find((item) => item.sku === sku.id);
  const suggestion = suggestionsQuery.data?.items.find((item) => item.sku === sku.id);
  const forecast = forecastQuery.data?.forecasts.map((point) => ({ date: point.ds.slice(5), demand: point.yhat, low: point.yhat_lo, high: point.yhat_hi })) ?? [];
  const errorText = problem
    ?? (stockQuery.error ? describeApiError(stockQuery.error) : null)
    ?? (forecastQuery.error ? describeApiError(forecastQuery.error) : null)
    ?? (suggestionsQuery.error ? describeApiError(suggestionsQuery.error) : null);

  const onRouteArrived = async (routeId: string) => {
    try {
      const order = await receiveOrder.mutateAsync({ id: routeId, storeId: store.id });
      setLiveRoutes((routes) => routes.map((route) => route.id === routeId ? { ...route, status: 'delivered' } : route));
      setLastOrder((current) => current?.id === routeId ? { ...current, status: order.status } : current);
      setNotice(`Delivery received · ${order.qty} units added to ${order.sku}`);
    } catch (error) {
      setProblem(describeApiError(error));
    }
  };

  const submitReplenishment = async () => {
    if (role === 'viewer') return;
    setProblem(null);
    try {
      const qty = Math.max(1, suggestion?.suggestedQty ?? 8);
      const order = await createOrder.mutateAsync({ storeId: store.id, sku: sku.id, qty });
      const plan = await planDelivery.mutateAsync({
        storePosition: store.position,
        hubPosition: DEMO_SEED.hub.position,
        orderId: order.id,
        qty,
      });
      const route = plan.routes[0];
      if (!route) throw new Error('The route planner returned no assigned vehicle route.');
      setLiveRoutes((routes) => [...routes, {
        id: order.id,
        storeId: store.id,
        coordinates: route.geometry.coordinates.map((point) => [point[0], point[1]] as RouteCoordinate),
        status: 'in_transit',
      }]);
      setLastOrder({ id: order.id, sku: order.sku, qty: order.qty, status: order.status });
      setNotice(`Order planned · ${route.vehicleId} · ${route.totalKm.toFixed(1)} km`);
      setMode('network');
    } catch (error) {
      setProblem(describeApiError(error));
    }
  };

  const reserveOne = async () => {
    if (role === 'viewer') return;
    setProblem(null);
    try {
      const reservation = await createReservation.mutateAsync({ storeId: store.id, sku: sku.id, qty: 1 });
      setNotice(`1 unit reserved · ${reservation.id.slice(0, 8)}`);
    } catch (error) {
      setProblem(describeApiError(error));
    }
  };

  return <main className="app-shell live-app" data-demo-mode="false">
    <div className="scene-backdrop" />
    {mode === 'network'
      ? <NetworkMap liveMode storeHealth={liveStoreHealth} liveRoutes={liveRoutes} onLiveRouteArrived={onRouteArrived} />
      : <div className="canvas-layer live-store-canvas" data-testid="store-scene">
          <StoreCanvas
            seed={DEMO_SEED}
            store={store}
            simulation={liveSimulation}
            visibleSkuIds={visibleSkuIds}
            heatmap={false}
            lowQuality={false}
            speed={1}
            paused={false}
            hoveredSku={selectedSku}
            onHover={hoverSku}
            onSelect={(nextSku) => { setSkuId(nextSku); selectSku(nextSku); }}
          />
        </div>}
    <header className="live-topbar glass-panel">
      <RoleSwitcher />
      <div className="live-brand"><span>SV</span><div><strong>StockVerse</strong><small>LIVE OPERATIONS</small></div></div>
      <nav aria-label="Modes"><button type="button" className={mode === 'network' ? 'active' : ''} onClick={() => setMode('network')}>Network</button><button type="button" className={mode === 'store' ? 'active' : ''} onClick={() => setMode('store')}>Store</button></nav>
      <label>Store<select aria-label="Store selector" value={store.id} onChange={(event) => setStore(event.target.value)}>{stores.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      {mode === 'store' && <button type="button" aria-label={cameraTourActive ? 'Stop story tour' : 'Start story tour'} aria-pressed={cameraTourActive} onClick={() => cameraTourActive ? stopCameraTour() : startCameraTour()}>{cameraTourActive ? 'Stop story' : 'Story tour'}</button>}
      <button type="button" aria-label="Sound effects" aria-pressed={soundEnabled} onClick={() => { toggleSound(); playUiTone(!soundEnabled, 'toggle'); }}>{soundEnabled ? 'Sound on' : 'Sound off'}</button>
      <span className="live-connection"><i />LIVE SERVICES</span>
    </header>
    <OnboardingTour />
    {mode === 'store' && <aside className="live-overview glass-panel" aria-label="Live inventory overview">
      <strong>{store.name} overview</strong>
      <p>{liveStoreHealth[store.id]?.stockUnits ?? '—'} units on hand</p>
      <p>{liveStoreHealth[store.id]?.critical ?? 0} critical · {liveStoreHealth[store.id]?.low ?? 0} low</p>
      <div aria-label="Activity feed" aria-live="polite">{adjustmentEvents.slice(-3).reverse().map((message, index) => <p key={`${index}:${message}`}>{message}</p>)}</div>
    </aside>}
    {mode === 'store' && <aside className="live-sku-panel glass-panel" aria-label="Live SKU details" data-testid="live-sku-detail-panel">
      <div className="live-panel-head"><div><span className="eyebrow">LIVE SKU · {sku.id}</span><h2>{sku.name}</h2><small>{store.name} · {sku.category}</small></div><select aria-label="SKU selector" value={sku.id} onChange={(event) => setSkuId(event.target.value)}>{DEMO_SEED.skus.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}</select></div>
      {stockQuery.isLoading ? <p>Loading inventory…</p> : stockQuery.isError ? <p className="live-error">Inventory service unavailable</p> : <div className="live-stock-stats"><span><small>ON HAND</small><strong data-testid="live-on-hand">{selectedStock?.onHand ?? '—'}</strong></span><span><small>AVAILABLE</small><strong>{selectedStock?.available ?? '—'}</strong></span><span><small>DAYS COVER</small><strong>{selectedStock?.daysOfCover.toFixed(1) ?? '—'}</strong></span></div>}
      <div className="chart-title"><span>14-DAY FORECAST</span><span className="chart-unit">UNITS</span></div>
      <div className="forecast-chart live-forecast-chart" data-testid="live-forecast-chart">
        {forecastQuery.isLoading ? <p>Forecasting demand…</p> : forecast.length ? <ResponsiveContainer width="100%" height={145}><AreaChart data={forecast} margin={{ top: 8, right: 4, bottom: 0, left: -22 }}><defs><linearGradient id="liveForecast" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7ee2b8" stopOpacity={0.42} /><stop offset="100%" stopColor="#7ee2b8" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#ffffff17" vertical={false} /><XAxis dataKey="date" tick={{ fill: '#9ba8a1', fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: '#9ba8a1', fontSize: 9 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: '#12211b', border: '1px solid #ffffff22', borderRadius: 8 }} /><Area dataKey="high" stroke="none" fill="#7ee2b8" fillOpacity={0.08} /><Area dataKey="demand" stroke="#7ee2b8" strokeWidth={2} fill="url(#liveForecast)" /><Area dataKey="low" stroke="#7ee2b8" strokeOpacity={0.42} strokeDasharray="3 3" fill="none" /></AreaChart></ResponsiveContainer> : <p className="live-error">No forecast available</p>}
      </div>
      <div className="live-suggestion"><span>TPOP SUGGESTION</span><strong>{suggestionsQuery.isLoading ? '…' : suggestion?.suggestedQty ?? 0} units</strong></div>
      <div className="live-actions"><button type="button" data-testid="create-live-replenishment" disabled={role === 'viewer' || createOrder.isPending || planDelivery.isPending || receiveOrder.isPending} onClick={() => void submitReplenishment()}>{createOrder.isPending || planDelivery.isPending ? 'Planning delivery…' : 'Create replenishment'}</button><button type="button" className="secondary" onClick={() => void reserveOne()} disabled={role === 'viewer' || createReservation.isPending}>Reserve 1 unit</button></div>
      {selectedStock && <StockAdjustmentControls key={`${store.id}:${sku.id}:${selectedStock.onHand}:${role}`} onHand={selectedStock.onHand} reserved={selectedStock.reserved} pending={adjustStock.isPending} onUpdate={async (targetOnHand, reason) => {
        if (role !== 'admin') return;
        const result = await adjustStock.mutateAsync({ storeId: store.id, sku: sku.id, targetOnHand, reason, idempotencyKey: crypto.randomUUID() });
        setNotice(`Admin stock adjustment · ${result.sku} · ${result.onHand} units · ${reason}`);
        setAdjustmentEvents((events) => [...events, `${store.name} · Admin stock adjustment · ${result.sku} · ${result.onHand} units · ${reason}`]);
      }} />}
      {lastOrder && <div className="live-order-status" data-testid="live-order-status"><span>ORDER {lastOrder.id.slice(0, 8)}</span><strong>{lastOrder.qty} × {lastOrder.sku} · {lastOrder.status}</strong></div>}
    </aside>}
    <div className="live-toast" role="status" aria-live="polite">{errorText ? <span className="live-error">{errorText}</span> : notice}</div>
  </main>;
}
