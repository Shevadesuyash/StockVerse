import { RETAIL_CATEGORIES } from '../demo/types';
import { useStockVerseStore } from '../state/store';

export function TopBar() {
  const mode = useStockVerseStore((state) => state.mode);
  const setMode = useStockVerseStore((state) => state.setMode);
  const storeId = useStockVerseStore((state) => state.storeId);
  const category = useStockVerseStore((state) => state.category);
  const atRiskOnly = useStockVerseStore((state) => state.atRiskOnly);
  const heatmap = useStockVerseStore((state) => state.heatmap);
  const lowQuality = useStockVerseStore((state) => state.lowQuality);
  const setStore = useStockVerseStore((state) => state.setStore);
  const setCategory = useStockVerseStore((state) => state.setCategory);
  const setAtRiskOnly = useStockVerseStore((state) => state.setAtRiskOnly);
  const setHeatmap = useStockVerseStore((state) => state.setHeatmap);
  const setLowQuality = useStockVerseStore((state) => state.setLowQuality);

  return (
    <header className="topbar glass-panel">
      <a className="brand-lockup" href="#home" aria-label="StockVerse home">
        <span className="brand-mark">S</span>
        <span><strong>stockverse</strong><small>RETAIL CONTROL TOWER</small></span>
      </a>
      <div className="topbar-divider" />
      <nav className="mode-tabs" aria-label="View mode">
        <button type="button" className={`mode-tab ${mode === 'network' ? 'active' : ''}`} aria-pressed={mode === 'network'} onClick={() => setMode('network')}>Network</button>
        <button type="button" className={`mode-tab ${mode === 'store' ? 'active' : ''}`} aria-pressed={mode === 'store'} onClick={() => setMode('store')}>Store</button>
        <button type="button" className="mode-tab disabled" disabled title="Coming soon">Warehouse</button>
        <button type="button" className="mode-tab disabled" disabled title="Coming soon">Truck</button>
      </nav>
      {mode === 'store' && <>
      <label className="select-control">
        <span>STORE</span>
        <select aria-label="Store" value={storeId} onChange={(event) => setStore(event.target.value)}>
          <option value="store-north">North Market</option>
          <option value="store-central">Central Market</option>
          <option value="store-south">South Market</option>
        </select>
      </label>
      <label className="select-control category-control">
        <span>CATEGORY</span>
        <select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>
          <option>All categories</option>
          {RETAIL_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <div className="topbar-toggles">
        <Toggle label="At risk" active={atRiskOnly} onChange={setAtRiskOnly} icon="!" />
        <Toggle label="Demand heat" active={heatmap} onChange={setHeatmap} icon="◉" />
        <Toggle label="Low quality" active={lowQuality} onChange={setLowQuality} icon="◌" />
      </div>
      </>}
      <div className="mode-pill"><span className="live-dot" /> DEMO MODE</div>
    </header>
  );
}

function Toggle({ label, active, onChange, icon }: { label: string; active: boolean; onChange: (active: boolean) => void; icon: string }) {
  return (
    <button className={`toggle-button ${active ? 'active' : ''}`} type="button" aria-pressed={active} onClick={() => onChange(!active)}>
      <span className="toggle-icon">{icon}</span>{label}
    </button>
  );
}
