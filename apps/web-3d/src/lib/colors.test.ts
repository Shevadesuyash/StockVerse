import { describe, expect, it } from 'vitest';
import { getDemandHeatColor, getStockStatus, STOCK_COLORS } from './colors';

describe('stock palette', () => {
  it('uses the requested status thresholds and fixed palette', () => {
    expect(getStockStatus(0, 24, 3)).toBe('critical');
    expect(getStockStatus(12, 24, 3)).toBe('low');
    expect(getStockStatus(22, 24, 1)).toBe('overstock');
    expect(getStockStatus(10, 24, 1)).toBe('healthy');
    expect(STOCK_COLORS).toEqual({ healthy: '#3DDC97', low: '#FFC857', critical: '#FF5A5F', overstock: '#4EA8DE' });
  });

  it('clamps demand heat to deterministic colors', () => {
    expect(getDemandHeatColor(-1)).toBe(getDemandHeatColor(0));
    expect(getDemandHeatColor(2)).toBe(getDemandHeatColor(1));
  });
});
