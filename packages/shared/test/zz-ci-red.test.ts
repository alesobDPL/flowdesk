import { expect, it } from 'vitest';

// Deliberate failure to check that a red job blocks ci-ok. Reverted next.
it('fails on purpose', () => {
  expect(true).toBe(false);
});
