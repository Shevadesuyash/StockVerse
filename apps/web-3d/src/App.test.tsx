import { describe, expect, it } from 'vitest';

describe('web scaffold', () => {
  it('keeps demo mode enabled unless explicitly disabled', () => {
    expect(import.meta.env.VITE_DEMO_MODE).not.toBe('false');
  });
});
