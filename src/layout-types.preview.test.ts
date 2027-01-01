import { expect, it } from 'vitest';
import type { HostPreview, LayoutPreview } from './layout-types.js';

it('accepts a split request at the host boundary', () => {
  const request = { insertId: 'incoming', cursor: { x: 200, y: 20 } };
  const split = { ontoId: 'right', edge: 'end', axis: 'x', config: { gap: 12 } } as const;
  const host: HostPreview = { ...request, split };
  // @ts-expect-error a strategy receives the prepared row
  const direct: LayoutPreview = { ...request, split };
  expect(host.split?.config).toEqual({ gap: 12 });
  expect(direct.insertId).toBe('incoming');
});
