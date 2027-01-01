import { expect, it } from 'vitest';
import { sameCell } from './layout/same-cell.js';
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

it('compares flow drops by their anchor independently of pointer coordinates', () => {
  const first = { col: 0, row: 0, flowBefore: 'editor' };
  expect(sameCell(first, { col: 1, row: 0, flowBefore: 'editor' })).toBe(true);
  expect(sameCell(first, { flowBefore: 'editor' })).toBe(true);
  expect(sameCell(first, { flowBefore: 'other' })).toBe(false);
  expect(sameCell(first, { col: 0, row: 0 })).toBe(false);
  expect(sameCell({ col: 0, row: 0 }, { col: 1, row: 0 })).toBe(false);
});
