import { describe, expect, it } from 'vitest';
import { axisFromRects, insertionIndexByMidpoint } from './insertionIndex.js';

describe('insertionIndexByMidpoint', () => {
  it('returns 0 when cursor is before the first child', () => {
    const rects = [
      { top: 100, bottom: 200 },
      { top: 200, bottom: 300 },
    ];
    expect(insertionIndexByMidpoint(rects, 50, 'y')).toBe(0);
  });

  it('returns N when cursor is after the last child', () => {
    const rects = [
      { top: 0, bottom: 100 },
      { top: 100, bottom: 200 },
    ];
    expect(insertionIndexByMidpoint(rects, 999, 'y')).toBe(2);
  });

  it('returns 1 when cursor is past the first child midpoint', () => {
    const rects = [
      { top: 0, bottom: 100 }, // midpoint y=50
      { top: 100, bottom: 200 }, // midpoint y=150
    ];
    expect(insertionIndexByMidpoint(rects, 51, 'y')).toBe(1);
    expect(insertionIndexByMidpoint(rects, 49, 'y')).toBe(0);
  });

  it('uses left/right when axis is x', () => {
    const rects = [
      { left: 0, right: 100 },
      { left: 100, right: 200 },
    ];
    expect(insertionIndexByMidpoint(rects, 51, 'x')).toBe(1);
  });

  it('returns 0 for an empty list', () => {
    expect(insertionIndexByMidpoint([], 100, 'y')).toBe(0);
  });
});

describe('axisFromRects', () => {
  const at = (x: number, y: number) => ({ rect: { x, y } as DOMRect });

  it('reads side-by-side children as a row', () => {
    expect(axisFromRects([at(0, 0), at(100, 0)])).toBe('x');
  });

  it('reads stacked children as a column', () => {
    expect(axisFromRects([at(0, 0), at(0, 100)])).toBe('y');
  });

  it('finds an inline row after a full-width heading', () => {
    const rects = [
      { rect: { x: 0, y: 0, width: 200, height: 40 } },
      { rect: { x: 0, y: 50, width: 95, height: 40 } },
      { rect: { x: 105, y: 50, width: 95, height: 40 } },
    ];
    expect(axisFromRects(rects)).toBe('x');
  });

  it('infers flow direction from proportional overlap on both axes', () => {
    const box = (x: number, y: number, h = 100) => ({ rect: { x, y, w: 100, h } });
    expect(axisFromRects([box(0, 0), box(80, 0)], 'x', true)).toBe('x');
    expect(axisFromRects([box(0, 0), box(80, 10, 60)], 'x', true)).toBe('x');
    expect(axisFromRects([box(0, 0), box(0, 80)], 'x', true)).toBe('y');
    expect(axisFromRects([box(0, 0), box(25, 80)], 'x', true)).toBe('y');
    expect(axisFromRects([box(0, 0), box(0, 80)], 'y', true)).toBe('y');
  });

  it('falls back to a column with nothing to compare', () => {
    expect(axisFromRects([])).toBe('y');
    expect(axisFromRects([at(0, 0)])).toBe('y');
  });
});

// Compile-time contract; Vitest's runtime suite does not execute invalid inputs.
void (() => {
  // @ts-expect-error Horizontal bounds cannot be used with a vertical axis.
  insertionIndexByMidpoint([{ left: 0, right: 100 }], 50, 'y');
  const axis: 'x' | 'y' = Math.random() > 0.5 ? 'x' : 'y';
  insertionIndexByMidpoint([{ left: 0, right: 100, top: 0, bottom: 100 }], 50, axis);
});

it('infers flow from measured children across collapsed slots', () => {
  const box = (x: number, y: number, w = 50) => ({ rect: { x, y, w, h: 50 } });
  const empty = box(200, 0, 0);
  expect(axisFromRects([empty, box(0, 0), box(0, 80)], 'x', true)).toBe('y');
  expect(axisFromRects([box(0, 0), empty, box(80, 0)], 'x', true)).toBe('x');
  expect(axisFromRects([empty, box(0, 0)], 'x', true)).toBe('y');
  expect(axisFromRects([empty, box(0, 0)], 'y', true)).toBe('x');
});

it('ignores hidden boxes when falling back to the visible origins', () => {
  const hidden = { rect: { x: 0, y: 0, w: 0, h: 0 } };
  const visible = { rect: { x: 300, y: 20, w: 200, h: 80 } };
  const next = { rect: { x: 500, y: 20, w: 200, h: 80 } };
  expect(axisFromRects([hidden, visible])).toBe('y');
  expect(axisFromRects([visible, hidden])).toBe('y');
  expect(axisFromRects([visible, hidden, next])).toBe('x');
});
