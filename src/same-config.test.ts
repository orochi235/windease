import { expect, it } from 'vitest';
import { snapshotConfig } from './same-config.js';

it('preserves a null-prototype dictionary in a snapshot', () => {
  const widths = Object.assign(Object.create(null), { pane: 120 });
  const copy = snapshotConfig({ widths }).widths as Record<string, number>;
  expect(copy).not.toBe(widths);
  expect(copy.pane).toBe(120);
  expect(copy.constructor).toBeUndefined();
});
