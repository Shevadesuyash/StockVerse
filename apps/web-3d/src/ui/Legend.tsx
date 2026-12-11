import type { StockStatus } from '../lib/colors';
import { STOCK_COLORS } from '../lib/colors';

const labels: [StockStatus, string, string][] = [
  ['healthy', 'Healthy', '✓'], ['low', 'Low', '!'], ['critical', 'Critical', '▲'], ['overstock', 'Overstock', '◆'],
];

export function Legend() {
  return (
    <div className="legend glass-panel" role="group" aria-label="Stock health legend">
      <span className="eyebrow">STOCK HEALTH</span>
      {labels.map(([status, label, symbol]) => <span className="legend-item" key={status}><i className="status-symbol" style={{ color: STOCK_COLORS[status], borderColor: STOCK_COLORS[status] }} aria-hidden="true">{symbol}</i>{label}</span>)}
    </div>
  );
}
