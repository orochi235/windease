import { expect, it } from 'vitest';
import { sameConfig, snapshotConfig } from './same-config.js';

it('preserves a null-prototype dictionary in a snapshot', () => {
  const widths = Object.assign(Object.create(null), { pane: 120 });
  const copy = snapshotConfig({ widths }).widths as Record<string, number>;
  expect(copy).not.toBe(widths);
  expect(copy.pane).toBe(120);
  expect(copy.constructor).toBeUndefined();
});

it.each(['map', 'set'])('preserves descendants reached through a %s identity', (kind) => {
  const settings = { density: 1 };
  const key = { nested: { settings }, cycle: {} };
  key.cycle = key;
  const collection = kind === 'map' ? new Map([[key, { copied: true }]]) : new Set([key]);
  const copy = snapshotConfig({ key, settings, collection });
  expect(copy.settings).toBe(key.nested.settings);
  expect(copy.key).toBe(key);
  expect(
    sameConfig({ key, settings, collection }, { key, settings: { ...settings }, collection }),
  ).toBe(false);
});
