import { expect, it } from 'vitest';
import type { LayoutDropCell, LayoutPlacement } from './layout-types.js';

it('distinguishes reserving cells from flow drop targets', () => {
  const flow = { col: 0, row: 1, flowBefore: 'flowed' } satisfies LayoutDropCell;
  const reserved = { col: 0, row: 1, before: 'fixed', priority: 1 } satisfies LayoutDropCell;
  // @ts-expect-error flow insertions cannot be stored as placement
  const stored: LayoutPlacement = { cell: flow };
  // @ts-expect-error a drop cannot both reserve a cell and insert into flow
  const mixed: LayoutDropCell = { ...flow, before: 'fixed' };
  expect([flow, reserved, stored, mixed]).toHaveLength(4);
});
