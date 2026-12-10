import type { StockStatus } from '../lib/colors';
import { STOCK_COLORS } from '../lib/colors';

const labels: [StockStatus, string][] = [
  ['healthy', 'Healthy'], ['low', 'Low'], ['critical', 'Critical'], ['overstock', 'Overstock'],
];

export function Legend() {
  return (
    <div className="legend glass-panel" aria-label="Stock health legend">
      <span className="eyebrow">STOCK HEALTH</span>
      {labels.map(([status, label]) => <span className="legend-item" key={status}><i style={{ backgroundColor: STOCK_COLORS[status] }} />{label}</span>)}
    </div>
  );
}
