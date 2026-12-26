import { useState } from 'react';
import { ADJUSTMENT_REASONS, type AdjustmentReason } from '../demo/types';
import { useStockVerseStore } from '../state/store';

export function StockAdjustmentControls({ onHand, reserved, onUpdate, pending = false }: { onHand: number; reserved: number; onUpdate: (target: number, reason: AdjustmentReason) => void | Promise<void>; pending?: boolean }) {
  const role = useStockVerseStore((state) => state.role);
  const [target, setTarget] = useState(String(onHand));
  const [reason, setReason] = useState<AdjustmentReason>('Manual Recount');
  const [error, setError] = useState('');
  if (role !== 'admin') return <p className="local-only-note">{role === 'viewer' ? 'Viewer: read-only. Select Operator to replenish or reserve.' : 'Operator: select Admin for direct stock edits.'}</p>;
  const value = Number(target);
  const valid = target !== '' && Number.isInteger(value) && value >= reserved && value <= 2147483647;
  return <fieldset className="stock-adjustment" disabled={pending}>
    <legend>Admin stock adjustment</legend>
    <div className="adjustment-deltas">{[-5, -1, 1, 5].map((delta) => <button type="button" key={delta} onClick={() => setTarget(String(Math.max(reserved, (Number(target) || 0) + delta)))}>{delta > 0 ? '+' : ''}{delta}</button>)}</div>
    <label>Target on hand<input aria-label="Target on hand" type="number" min={reserved} max={2147483647} step="1" value={target} onChange={(event) => setTarget(event.target.value)} /></label>
    <label>Reason<select aria-label="Adjustment reason" value={reason} onChange={(event) => setReason(event.target.value as AdjustmentReason)}>{ADJUSTMENT_REASONS.map((item) => <option key={item}>{item}</option>)}</select></label>
    <button type="button" disabled={!valid} onClick={() => { setError(''); void Promise.resolve().then(() => onUpdate(value, reason)).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Adjustment failed')); }}>Update Stock</button>
    {!valid && <p role="status">Use a whole number at least {reserved}.</p>}
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}
