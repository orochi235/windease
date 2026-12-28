import { expect, it } from 'vitest';
import { asNodeId } from './index.js';
import { placedPaint } from './paint-rank.js';

const at = (z: number) => ({ x: 0, y: 0, w: 10, h: 10, z });

it('keeps a shared seam over a z=1 pane when an unrelated pane has a fractional depth', () => {
  const pane = asNodeId('pane');
  const seam = { id: 'seam', kind: 'resize-x', rect: at(0), childId: 'a', affects: ['a', 'b'] };
  const own = { id: 'grip', kind: 'resize-x', rect: at(0), childId: 'a', affects: ['a'] };
  const paint = placedPaint(
    new Map([
      [pane, at(1)],
      [asNodeId('other'), at(0.5)],
    ]),
    [seam, own],
  )!;
  expect(paint.affordanceDepth(seam)).toBeGreaterThanOrEqual(paint.depths.get(pane)!);
  expect(paint.affordanceDepth(own)).toBeLessThan(paint.depths.get(pane)!);
});
