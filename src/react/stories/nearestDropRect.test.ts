import { describe, expect, it } from 'vitest';
import { asNodeId } from '../../index.js';
import { onScreen } from '../../space.js';
import type { DropIntentContext } from '../index.js';
import { dockInsertIntent, nearestInsertIntent } from './nearestDropRect.js';

describe('story tile insertion', () => {
  const context = (descending: boolean, x: number): DropIntentContext => ({
    axis: 'x',
    descending,
    rects: [
      { id: 'a', rect: onScreen({ x: descending ? 20 : 0, y: 0, z: 0, w: 20, h: 20 }) },
      { id: 'b', rect: onScreen({ x: descending ? 0 : 20, y: 0, z: 0, w: 20, h: 20 }) },
    ],
    point: onScreen({ x, y: 10 }),
    sourceId: asNodeId('dragged'),
    visibleIndex: (seam) => seam + 2,
    resolve: () => ({ kind: 'insert', index: 0 }),
    cell: null,
  });

  it.each([false, true])('maps both halves of a tile with descending=%s', (descending) => {
    const leading = context(descending, descending ? 35 : 5);
    const trailing = context(descending, descending ? 25 : 15);
    for (const resolve of [
      dockInsertIntent,
      (input: DropIntentContext) => nearestInsertIntent(input, 'x'),
    ]) {
      expect(resolve(leading).index).toBe(2);
      expect(resolve(trailing).index).toBe(3);
    }
  });

  it('uses the requested axis order when the container inferred another axis', () => {
    const leading = { ...context(true, 35), axis: 'y', descending: false } as const;
    const trailing = { ...leading, point: onScreen({ x: 25, y: 10 }) };
    expect(nearestInsertIntent(leading, 'x').index).toBe(2);
    expect(nearestInsertIntent(trailing, 'x').index).toBe(3);
  });
});

it('appends after the last column even above its midpoint', () => {
  const input: DropIntentContext = {
    axis: 'y',
    descending: false,
    rects: [
      { id: 'a', rect: onScreen({ x: 0, y: 0, z: 0, w: 20, h: 40 }) },
      { id: 'b', rect: onScreen({ x: 20, y: 0, z: 0, w: 10, h: 20 }) },
      { id: 'c', rect: onScreen({ x: 20, y: 20, z: 0, w: 10, h: 20 }) },
    ],
    point: onScreen({ x: 31, y: 2 }),
    sourceId: asNodeId('dragged'),
    visibleIndex: (seam) => seam + 2,
    resolve: () => ({ kind: 'insert', index: 0 }),
    cell: null,
  };
  expect(nearestInsertIntent(input, 'y', true).index).toBe(5);
});
