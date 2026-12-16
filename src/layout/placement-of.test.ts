import { describe, expect, it } from 'vitest';
import { onTopLayer } from './layer.js';
import { placementOf, withPlacement } from './placement-of.js';

describe('placementOf', () => {
  it('is the placement bag itself', () => {
    const placement = { pinned: 0 };
    expect(placementOf({ id: 'a', placement })).toBe(placement);
  });

  it("reads nothing from the node's own meta", () => {
    expect(placementOf({ id: 'a', meta: { floating: true } })).toEqual({});
    expect(onTopLayer({ id: 'a', meta: { layer: 'top' } })).toBe(false);
    expect(onTopLayer({ id: 'a', placement: { layer: 'top' } })).toBe(true);
  });
});

describe('withPlacement', () => {
  it('patches a copy of the placement and keeps meta', () => {
    const item = { id: 'a', placement: { size: { w: 10 }, pinned: 0 }, meta: { title: 'A' } };
    const next = withPlacement(item, { pinned: 1 });
    expect(next).toEqual({ ...item, placement: { size: { w: 10 }, pinned: 1 } });
    expect(item.placement.pinned).toBe(0);
  });
});
