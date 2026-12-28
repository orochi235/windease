import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../../layout-types.js';
import { gridStrategy } from './index.js';

function run(items: LayoutItem[], options: Record<string, unknown>, w = 600, h = 400) {
  return gridStrategy.layout({ items, container: { w, h }, state: undefined, options });
}

const at = (id: string, col: number, row: number, extra: Partial<LayoutItem> = {}): LayoutItem => ({
  id,
  placement: { cell: { col, row } },
  ...extra,
});
const shut = (extent = 0) => ({ collapse: { extent } });

it.each(['cols', 'rows'] as const)(
  'excludes undersized headless %s while keeping usable spans',
  (axis) => {
    const across = axis === 'cols';
    const items = [
      at('zero', 0, 0),
      {
        id: 'span',
        placement: { cell: { col: across ? 0 : 1, row: across ? 1 : 0 }, span: { [axis]: 2 } },
      },
    ];
    const options = { cols: 2, tracks: { [axis]: [0, 100] } };
    expect(gridStrategy.shownChildren?.({ items, options, state: undefined })).toEqual(['span']);
  },
);

describe('gridStrategy and a collapsed child', () => {
  it('excludes a collapsed rail from headless focus order', () => {
    const items = [{ id: 'open' }, { id: 'rail', collapse: { extent: 0 } }];
    const options = { cols: 1 };
    expect(gridStrategy.shownChildren?.({ items, options, state: undefined })).toEqual(['open']);
  });

  it('gives back a column whose only child is collapsed to nothing', () => {
    const r = run([at('a', 0, 0), at('b', 1, 0, shut()), at('c', 2, 0)], { cols: 3, gap: 10 });
    expect(r.placements.get('a')).toMatchObject({ x: 0, w: 295 });
    expect(r.placements.get('b')).toMatchObject({ x: 305, w: 0, collapsed: true });
    expect(r.placements.get('c')).toMatchObject({ x: 305, w: 295 });
  });

  it('holds the column at a rail when the policy asks for one', () => {
    const r = run([at('a', 0, 0), at('b', 1, 0, shut(24))], { cols: 2, gap: 10 });
    expect(r.placements.get('a')).toMatchObject({ x: 0, w: 566 });
    expect(r.placements.get('b')).toMatchObject({ x: 576, w: 24, collapsed: true });
  });

  it('keeps a column that an open child still sits in', () => {
    const items = [at('a', 0, 0), at('b', 1, 0, shut()), at('c', 1, 1)];
    const r = run(items, { cols: 2, rows: 2 });
    expect(r.placements.get('b')).toEqual({ x: 300, y: 0, z: 0, w: 300, h: 200 });
  });

  it('gives back a row the same way', () => {
    const items = [at('a', 0, 0), at('b', 0, 1, shut()), at('c', 0, 2)];
    const r = run(items, { cols: 1, gap: 10 });
    expect(r.placements.get('a')).toMatchObject({ y: 0, h: 195 });
    expect(r.placements.get('b')).toMatchObject({ y: 205, h: 0, collapsed: true });
    expect(r.placements.get('c')).toMatchObject({ y: 205, h: 195 });
  });

  it('releases the gap before a fully collapsed final row', () => {
    const r = run(
      [at('a', 0, 0, { hints: { minSize: { w: 0, h: 100 } } }), at('rail', 0, 1, shut())],
      { cols: 1, gap: 10, overflowMode: 'scroll' },
      100,
      100,
    );
    expect(r.placements.get('a')?.h).toBe(100);
    expect(r.overflow).toBeUndefined();
  });

  it('retains a gap when the requested span extent equals the gap', () => {
    const rail = {
      id: 'rail',
      placement: { cell: { col: 0, row: 0 }, span: { cols: 2 } },
      collapse: { extent: 12 },
    };
    const options = { cols: 2, gap: 12 };
    expect(run([rail], options).placements.get('rail')?.w).toBe(12);
    expect(run([rail, at('other', 0, 1, shut(5))], options).placements.get('rail')?.w).toBe(17);
  });

  it('gives back the row of a flowed child left alone in it', () => {
    const r = run([{ id: 'a' }, { id: 'b' }, { id: 'c', ...shut() }], { cols: 2 });
    expect(r.placements.get('a')).toMatchObject({ h: 400 });
    expect(r.placements.get('c')).toMatchObject({ h: 0, collapsed: true });
  });

  it('gives the room to share tracks and leaves pixel tracks as stated', () => {
    const items = [at('a', 0, 0), at('b', 1, 0, shut()), at('c', 2, 0)];
    const r = run(items, { tracks: { cols: [100, { share: 1 }, { share: 1 }] } });
    expect(r.placements.get('a')).toMatchObject({ x: 0, w: 100 });
    expect(r.placements.get('c')).toMatchObject({ x: 100, w: 500 });
  });

  it('collapses every column a spanning child holds alone', () => {
    const b = at('b', 1, 0, {
      ...shut(),
      placement: { cell: { col: 1, row: 0 }, span: { cols: 2 } },
    });
    const r = run([at('a', 0, 0), b], { cols: 3 });
    expect(r.placements.get('a')).toMatchObject({ x: 0, w: 600 });
    expect(r.placements.get('b')).toMatchObject({ w: 0 });
  });

  it('does not size open rows from the pre-collapse floor of a rail', () => {
    const r = run(
      [
        { id: 'rail', collapse: { extent: 20 }, hints: { minSize: { w: 0, h: 400 } } },
        { id: 'open' },
      ],
      { cols: 1, overflowMode: 'scroll' },
      200,
      300,
    );
    expect(r.placements.get('rail')).toMatchObject({ y: 0, h: 20, collapsed: true });
    expect(r.placements.get('open')).toMatchObject({ y: 20, h: 280 });
    expect(r.overflow).toBeUndefined();
  });

  it('honors the floors of a collapse candidate when both tracks stay open', () => {
    const r = run(
      [
        at('candidate', 0, 0, { ...shut(), hints: { minSize: { w: 150, h: 150 } } }),
        at('beside', 1, 0),
        at('below', 0, 1),
      ],
      { cols: 2, overflowMode: 'scroll' },
      200,
      200,
    );
    expect(r.placements.get('candidate')).toEqual({ x: 0, y: 0, z: 0, w: 150, h: 150 });
    expect(r.overflow).toEqual({ w: 100, h: 100 });
  });

  it('marks a partial collapse when a later column in the span is held', () => {
    const items = [
      {
        id: 'rail',
        collapse: { extent: 40 },
        placement: { cell: { col: 0, row: 0 }, span: { cols: 2 } },
      },
      at('beside', 2, 0),
      at('below', 0, 1),
    ];
    const r = run(items, { cols: 3 });
    expect(r.placements.get('rail')?.collapsed).toBe(true);
  });

  it('spreads justified space after a held span without expanding its internal gap', () => {
    const r = run(
      [
        {
          id: 'rail',
          collapse: { extent: 40 },
          placement: { cell: { col: 0, row: 0 }, span: { cols: 2 } },
        },
        at('open', 2, 0),
      ],
      { tracks: { cols: [100, 100, 100] }, gap: 10, justify: 'between' },
      300,
      100,
    );
    expect(r.placements.get('rail')).toMatchObject({ x: 0, w: 40, collapsed: true });
    expect(r.placements.get('open')).toMatchObject({ x: 200, w: 100 });
  });

  it('only draws the boundary that can resize without changing a collapsed column', () => {
    const items = [at('a', 0, 0), at('b', 1, 0, shut()), at('c', 2, 0)];
    const r = run(items, { resizable: true, tracks: { cols: [100, 100, { share: 1 }] } });
    expect(r.affordances.filter((a) => a.id.startsWith('track-')).map((a) => a.id)).toEqual([
      'track-x-0',
    ]);
    const open = run([at('a', 0, 0), at('b', 1, 0), at('c', 2, 0)], {
      resizable: true,
      tracks: { cols: [100, 100, { share: 1 }] },
    });
    expect(open.affordances.filter((a) => a.id.startsWith('track-'))).toHaveLength(2);
  });

  it('is the layout it always was when nothing is collapsed', () => {
    const items = [at('a', 0, 0), at('b', 1, 0)];
    expect(run(items, { cols: 2, gap: 10 }).placements.get('b')).toEqual({
      x: 305,
      y: 0,
      z: 0,
      w: 295,
      h: 400,
    });
  });
});

it.each([0, 12])('keeps a collapsed overlapping span at %d pixels', (extent) => {
  const out = gridStrategy.layout({
    items: [
      {
        id: 'rail',
        collapse: { extent },
        placement: { cell: { col: 0, row: 0 }, span: { cols: 2 } },
      },
      { id: 'open', placement: { cell: { col: 2, row: 0 } } },
    ],
    container: { w: 200, h: 200 },
    state: undefined,
    options: { cols: 3, gap: -20 },
  });
  expect(out.placements.get('rail')).toMatchObject({ w: extent, collapsed: true });
  expect(out.placements.get('rail')?.x).toBe(0);
  if (extent === 0) expect(out.overflow?.left ?? 0).toBe(0);
});

it.each([
  { cell: { w: 100 }, maxRows: 1 },
  { orientation: 'fit', maxRows: 1 },
])('defers viewport-dependent visibility for %j', (options) => {
  const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const input = { items, options, state: undefined };
  expect(gridStrategy.shownChildren?.(input)).toBeUndefined();
  const container = { w: 200, h: 200 };
  expect(gridStrategy.shownChildren?.({ ...input, container })).toEqual([
    ...run(items, options, container.w, container.h).placements.keys(),
  ]);
});
