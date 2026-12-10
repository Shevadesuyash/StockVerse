import { describe, expect, it } from 'vitest';
import { createRng } from './random';

describe('seeded PRNG', () => {
  it('repeats its sequence for the same seed', () => {
    const first = createRng('store-demo');
    const second = createRng('store-demo');
    expect(Array.from({ length: 12 }, first)).toEqual(Array.from({ length: 12 }, second));
  });

  it('produces different sequences for different seeds', () => {
    expect(createRng('north')()).not.toBe(createRng('south')());
  });
});
