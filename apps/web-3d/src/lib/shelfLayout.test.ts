import { describe, expect, it } from 'vitest';
import { getProductPosition, getShelfPosition, PRODUCTS_PER_SLOT, SHELVES_PER_AISLE } from './shelfLayout';

describe('shelf layout', () => {
  it('maps each group of ten shelf slots into the next aisle', () => {
    expect(getShelfPosition(0).aisle).toBe(0);
    expect(getShelfPosition(SHELVES_PER_AISLE).aisle).toBe(1);
    expect(getShelfPosition(1).x).toBeGreaterThan(getShelfPosition(0).x);
  });

  it('allocates a bounded product grid per shelf slot', () => {
    expect(PRODUCTS_PER_SLOT).toBe(24);
    expect(getProductPosition(0, 0)).not.toEqual(getProductPosition(0, PRODUCTS_PER_SLOT - 1));
  });
});
