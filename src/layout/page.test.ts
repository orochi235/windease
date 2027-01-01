import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import type { LayoutItem, LayoutStrategy } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { columnStrategy } from './column.js';
import { desktopStrategy } from './desktop/index.js';
import { floatingStrategy } from './floating.js';
import { gridStrategy } from './grid/index.js';
import { justifiedStrategy } from './justified.js';
import { packRuleOf, setPackRule } from './pack.js';
import { type PageState, pageStrategy } from './page.js';
import { shelfStrategy } from './shelf.js';
import { skylineStrategy } from './skyline.js';
import { stackStrategy } from './stack.js';
import { stripStrategy } from './strip/index.js';
import { tilt, warp } from './warp.js';

const container = { w: 100, h: 100 };

const win = (id: string, page?: unknown): LayoutItem =>
  page === undefined ? { id } : { id, placement: { page } };

const tiles = (n: number): LayoutItem[] => Array.from({ length: n }, (_, i) => ({ id: `t${i}` }));

/** 50×50 cells in a 100×100 box: four to a page. */
const FLOWED = { mode: 'flowed', inner: { cell: { w: 50, h: 50 } } };

function run<T>(
  inner: LayoutStrategy<T, string, unknown>,
  items: LayoutItem[],
  options: Record<string, unknown> = {},
  page = 0,
) {
  const s = pageStrategy(inner);
  const state = { ...s.initialState(items, options), page };
  return s.layout({ items, container, state, options });
}

const ctx = (items: LayoutItem[], options: Record<string, unknown> = {}) => ({
  container,
  options,
  items,
});

describe('pageStrategy — assigned', () => {
  it('shows only the current page, and withholds the rest', () => {
    const r = run(stripStrategy, [win('a', 0), win('b', 1), win('c', 0)]);
    expect([...r.placements.keys()]).toEqual(['a', 'c']);
    expect(r.unplaced).toEqual(['b']);
  });

  it('shows the page state names', () => {
    const r = run(gridStrategy, [win('a', 0), win('b', 1)], {}, 1);
    expect([...r.placements.keys()]).toEqual(['b']);
    expect(r.placements.get('b')).toMatchObject({ x: 0, y: 0, w: 100, h: 100 });
  });

  it('puts a child with no page on page 0, and traces an invalid one there', () => {
    const t = captureTrace('layout');
    const r = run(stripStrategy, [win('a'), win('b', -1), win('c', 1.5), win('d', 1)]);
    expect([...r.placements.keys()]).toEqual(['a', 'b', 'c']);
    expect(t.matching(/b has page -1, shown on page 0/)).toHaveLength(1);
  });

  it('counts max(pages, highest page + 1) pages', () => {
    const count = (items: LayoutItem[], options: Record<string, unknown>) =>
      (
        run(stripStrategy, items, { ...options, bar: 10 }).affordances[0]?.meta as
          | { count: number }
          | undefined
      )?.count;
    expect(count([win('a', 0)], {})).toBe(1);
    expect(count([win('a', 0)], { pages: 4 })).toBe(4);
    expect(count([win('a', 5)], { pages: 4 })).toBe(6);
  });

  it('shows the last page when the stored page is past it', () => {
    const r = run(stripStrategy, [win('a', 0), win('b', 1)], {}, 7);
    expect([...r.placements.keys()]).toEqual(['b']);
  });

  it('reports every child page as a channel, over the inner channels', () => {
    const r = run(stripStrategy, [win('a', 0), win('b', 2)]);
    expect(r.channels?.get('a')).toEqual({ page: 0 });
    expect(r.channels?.get('b')).toEqual({ page: 2 });
  });
});

describe('pageStrategy — flowed', () => {
  it('bounds a nested packer the same way as a flat packer', () => {
    const sized = ['first', 'second'].map((id) => ({ id, natural: { w: 200, h: 200 } }));
    const wrapper = floatingStrategy(shelfStrategy);
    const strategy = pageStrategy(wrapper);
    const container = { w: 300, h: 300 };
    for (const inner of [{ gap: 8 }, { inner: { gap: 8, overflowMode: 'scroll' } }]) {
      const options = { mode: 'flowed', inner };
      const state = strategy.initialState(sized, options);
      const result = strategy.layout({ items: sized, container, options, state });
      expect([...result.placements.keys()]).toEqual(['first']);
      expect(result.channels?.get('second')?.page).toBe(1);
      expect(result.overflow).toBeUndefined();
    }
  });

  it('fills a page with what inner places and spills the rest onto the next', () => {
    const r0 = run(gridStrategy, tiles(10), FLOWED);
    expect([...r0.placements.keys()]).toEqual(['t0', 't1', 't2', 't3']);
    const r2 = run(gridStrategy, tiles(10), FLOWED, 2);
    expect([...r2.placements.keys()]).toEqual(['t8', 't9']);
    expect(r2.channels?.get('t9')).toEqual({ page: 2 });
    expect(r2.channels?.get('t0')).toEqual({ page: 0 });
  });

  it('brackets capacity and stops at the first position beyond the settled page', () => {
    const calls: number[] = [];
    const inner = {
      ...gridStrategy,
      layout: (input: Parameters<typeof gridStrategy.layout>[0]) => {
        calls.push(input.items.length);
        return gridStrategy.layout(input);
      },
    };
    const result = run(inner, tiles(100), FLOWED);
    expect(result.channels?.get('t99')).toMatchObject({ page: 24 });
    expect(Math.max(...calls)).toBe(8);
    expect(calls).toContain(5);
    expect(calls.length).toBeLessThanOrEqual(151);
  });

  it('finds a fitting photo row after the short justified prefixes fail', () => {
    const items = tiles(4).map((item) => ({ ...item, natural: { w: 1, h: 1 } }));
    const strategy = pageStrategy(justifiedStrategy);
    const options = { mode: 'flowed' };
    const result = strategy.layout({
      items,
      container: { w: 600, h: 160 },
      state: strategy.initialState(items, options),
      options,
    });
    expect([...result.placements.keys()]).toEqual(items.map(({ id }) => id));
    expect(result.channels?.get('t3')?.page).toBe(0);
  });

  it('starts a page at the shortest photo row that fits, whatever its length', () => {
    const items = tiles(4).map((item) => ({ ...item, natural: { w: 1, h: 1 } }));
    for (const [inner, own] of [
      [justifiedStrategy, { rowHeight: 200, gap: 200 }],
      [floatingStrategy(justifiedStrategy), { inner: { rowHeight: 200, gap: 200 } }],
    ] as const) {
      const strategy = pageStrategy(inner as LayoutStrategy<unknown, string, unknown>);
      const options = { mode: 'flowed', inner: own };
      const result = strategy.layout({
        items,
        container: { w: 600, h: 100 },
        state: strategy.initialState(items, options),
        options,
      });
      expect([...result.placements.keys()]).toEqual(['t0', 't1', 't2']);
      expect(result.channels?.get('t3')?.page).toBe(1);
    }
  });

  it('measures an off-page card at the width its page gives it', () => {
    const items = tiles(3).map((item, i) => ({
      ...item,
      placement: { page: i === 2 ? 1 : 0 },
      hints: { preferredSize: { w: 140, h: 100 }, sizing: { h: 'content' as const } },
    }));
    const widthOf = (
      inner: LayoutStrategy<unknown, string, unknown>,
      options: Record<string, unknown>,
    ) => {
      const strategy = pageStrategy(inner);
      const state = strategy.initialState(items, options);
      const result = strategy.layout({ items, container: { w: 300, h: 100 }, state, options });
      expect(result.unplaced).toEqual(['t2']);
      return result.unplacedMeasureWidths?.get('t2');
    };
    for (const inner of [shelfStrategy, skylineStrategy, columnStrategy] as LayoutStrategy<
      unknown,
      string,
      unknown
    >[]) {
      expect(widthOf(inner, { mode: 'flowed' })).toBe(140);
      expect(widthOf(inner, { mode: 'assigned' })).toBe(140);
    }
    const grid = gridStrategy as LayoutStrategy<unknown, string, unknown>;
    expect(widthOf(grid, { mode: 'flowed', inner: { cell: { w: 120, h: 100 } } })).toBe(120);
  });

  it('lays out a full 900-tile page using logarithmically many prefix probes', () => {
    const calls: number[] = [];
    const inner = {
      ...gridStrategy,
      layout: (input: Parameters<typeof gridStrategy.layout>[0]) => {
        calls.push(input.items.length);
        return gridStrategy.layout(input);
      },
    };
    const items = tiles(900);
    const strategy = pageStrategy(inner);
    const options = { mode: 'flowed', inner: { cell: { w: 32, h: 32 } } };
    const result = strategy.layout({
      items,
      container: { w: 1000, h: 1000 },
      state: strategy.initialState(items, options),
      options,
    });
    expect(result.placements.size).toBe(900);
    expect(calls.length).toBeLessThanOrEqual(12);
  });

  it.each([
    ['shelf', shelfStrategy],
    ['skyline', skylineStrategy],
    ['column', columnStrategy],
    ['shelf', floatingStrategy(shelfStrategy)],
  ])('lays out each card too wide for a %s page only once', (name, inner) => {
    const items = tiles(300).map((item) => ({ ...item, natural: { w: 180, h: 40 } }));
    const t = captureTrace('layout');
    const result = run(inner as LayoutStrategy<unknown, string, unknown>, items, {
      mode: 'flowed',
    });
    expect(result.channels?.get('t299')).toEqual({ page: 299 });
    // One card per page, and the shown page laid out again for the result.
    const counts = t.matching(new RegExp(`${name}: 0 of 1 `)).length;
    expect(counts).toBe(301);
    expect(t.matching(new RegExp(`${name}: \\d+ of \\d+ `))).toHaveLength(counts);
  });

  it('finds the page boundary between exponential probes', () => {
    const inner: LayoutStrategy<void, string, unknown> = {
      name: 'two-per-page',
      layout: ({ items }) => {
        const laidOut = items.slice(0, 2);
        return {
          placements: new Map(laidOut.map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 1, h: 1 }])),
          affordances: [],
          unplaced: items.slice(laidOut.length).map(({ id }) => id),
        };
      },
    };
    const result = run(inner, [win('a'), win('b'), win('c'), win('d')], { mode: 'flowed' });
    expect([...result.placements.keys()]).toEqual(['a', 'b']);
    expect(result.channels?.get('c')).toMatchObject({ page: 1 });
    expect(result.channels?.get('d')).toMatchObject({ page: 1 });
  });

  it('ignores placement.page', () => {
    const r = run(gridStrategy, [win('a', 3), win('b', 1)], FLOWED);
    expect([...r.placements.keys()]).toEqual(['a', 'b']);
  });

  it('gives a child that fits no page a page of its own, so the loop ends', () => {
    // Places anything but 'huge', one child per pass.
    const oneAtATime: LayoutStrategy<void, string, unknown> = {
      name: 'one',
      layout: ({ items }) => {
        const first = items.find((i) => i.id !== 'huge');
        const placements = new Map(first ? [[first.id, { x: 0, y: 0, z: 0, w: 1, h: 1 }]] : []);
        return {
          placements,
          affordances: [],
          unplaced: items.filter((i) => i !== first).map((i) => i.id),
        };
      },
    };
    const t = captureTrace('layout');
    const s = pageStrategy(oneAtATime);
    const options = { mode: 'flowed' };
    const items = [{ id: 'huge' }, { id: 'b' }];
    const state = s.initialState(items, options);
    const r = s.layout({ items, container, state, options });
    expect(r.channels?.get('huge')).toEqual({ page: 0 });
    expect(r.channels?.get('b')).toEqual({ page: 1 });
    expect(t.matching(/huge fits no page/)).toHaveLength(1);
  });

  it('puts everything on one page when inner never reports anything unplaced', () => {
    const sized = tiles(3).map((t) => ({ ...t, hints: { preferredSize: { w: 500, h: 500 } } }));
    const r = run(desktopStrategy(), sized, { mode: 'flowed' });
    expect(r.channels?.get('t2')).toEqual({ page: 0 });
  });
});

describe('pageStrategy — bar', () => {
  it('keeps trailing sticky panes and seams attached to the body edge', () => {
    const inner: LayoutStrategy = {
      name: 'bottom-sticky',
      layout({ container }) {
        const rect = { x: 0, y: container.h - 20, z: 0, w: 40, h: 20 };
        const sticky = { y: 0, trailingY: true };
        return {
          placements: new Map([['a', rect]]),
          sticky: new Map([['a', sticky]]),
          affordances: [{ id: 'seam', kind: 'resize-y', rect, sticky }],
        };
      },
    };
    const top = run(inner, [win('a')], { bar: 20, barSide: 'top' });
    expect(top.placements.get('a')?.y).toBe(80);
    expect(top.sticky?.get('a')).toEqual({ y: 0, trailingY: true });
    expect(top.affordances.find(({ id }) => id === 'seam')?.sticky).toEqual({
      y: 0,
      trailingY: true,
    });
    const bottom = run(inner, [win('a')], { bar: 20, barSide: 'bottom' });
    expect(bottom.placements.get('a')?.y).toBe(60);
    expect(bottom.sticky?.get('a')).toEqual({ y: 20, trailingY: true });
  });

  it('puts switchers above a window overlapping the bar', () => {
    const window = { id: 'a', natural: { w: 60, h: 40 }, placement: { x: 0, y: 70 } };
    const r = run(desktopStrategy(), [window], { bar: 20, pages: 2 });
    expect(r.placements.get('a')?.y).toBe(70);
    expect(r.affordances.find(({ id }) => id === 'page:0')!.rect.z).toBeGreaterThan(
      r.placements.get('a')!.z,
    );
  });

  it('clears leading overflow that a top bar absorbs', () => {
    const window = { id: 'a', natural: { w: 60, h: 40 }, placement: { x: 0, y: -10 } };
    const r = run(desktopStrategy(), [window], { bar: 20, barSide: 'top' });
    expect(r.placements.get('a')?.y).toBe(10);
    expect(r.overflow).toBeUndefined();
  });

  it('only reports bottom overflow that reaches beyond the viewport and its bar', () => {
    const window = { id: 'a', natural: { w: 60, h: 20 }, placement: { x: 0, y: 70 } };
    const options = { bar: 20, barSide: 'bottom' };
    expect(run(desktopStrategy(), [window], options).overflow).toBeUndefined();
    const taller = { ...window, natural: { w: 60, h: 40 } };
    expect(run(desktopStrategy(), [taller], options).overflow).toMatchObject({ h: 10 });
  });

  it('lays inner out in the area the bar leaves, below a top bar', () => {
    const r = run(gridStrategy, [win('a')], { bar: 20, barSide: 'top' });
    expect(r.placements.get('a')).toMatchObject({ x: 0, y: 20, w: 100, h: 80 });
  });

  it('emits one named click affordance per page, splitting the bar', () => {
    const r = run(stripStrategy, [win('a', 0), win('b', 1)], { bar: 20 }, 1);
    expect(r.placements.get('b')).toMatchObject({ y: 0, h: 80 });
    expect(r.affordances).toEqual([
      {
        id: 'page:0',
        kind: 'click',
        action: 'show-page',
        rect: { x: 0, y: 80, z: 0, w: 50, h: 20 },
        label: 'show',
        name: 'Page 1 of 2',
        meta: { page: 0, count: 2, current: false },
      },
      {
        id: 'page:1',
        kind: 'click',
        action: 'show-page',
        rect: { x: 50, y: 80, z: 0, w: 50, h: 20 },
        label: 'show',
        name: 'Page 2 of 2',
        current: 'page',
        meta: { page: 1, count: 2, current: true },
      },
    ]);
  });

  it('emits no switcher without a bar', () => {
    expect(run(stripStrategy, [win('a', 0), win('b', 1)]).affordances).toEqual([]);
  });
});

describe('pageStrategy — switching', () => {
  const s = pageStrategy(stripStrategy);
  const items = [win('a', 0), win('b', 1), win('c', 2)];
  const at = (page: number): PageState<void> => ({ page, inner: undefined });

  it('switches to a page when its affordance is clicked', () => {
    const next = s.reduce?.(
      at(0),
      { affordanceId: 'page:2', kind: 'click', payload: {} },
      ctx(items),
    );
    expect(next?.page).toBe(2);
  });

  it('returns the same state for a click on the page already shown', () => {
    const state = at(1);
    const next = s.reduce?.(
      state,
      { affordanceId: 'page:1', kind: 'click', payload: {} },
      ctx(items),
    );
    expect(next).toBe(state);
  });

  it('answers next, prev and page commands, stopping at either end', () => {
    const c = ctx(items);
    expect(s.command?.(at(0), { type: 'next' }, c).page).toBe(1);
    expect(s.command?.(at(2), { type: 'next' }, c).page).toBe(2);
    expect(s.command?.(at(0), { type: 'prev' }, c).page).toBe(0);
    expect(s.command?.(at(0), { type: 'page', to: 2 }, c).page).toBe(2);
    expect(s.command?.(at(0), { type: 'page', to: 9 }, c).page).toBe(2);
  });

  it('counts flowed pages for next', () => {
    const g = pageStrategy(gridStrategy);
    const c = ctx(tiles(10), FLOWED);
    expect(g.command?.({ page: 2, inner: undefined as never }, { type: 'next' }, c).page).toBe(2);
    expect(g.command?.({ page: 1, inner: undefined as never }, { type: 'next' }, c).page).toBe(2);
  });

  it('ignores a command it does not know, returning the same state', () => {
    const state = at(0);
    expect(s.command?.(state, { type: 'spin' }, ctx(items))).toBe(state);
  });
});

describe('pageStrategy — delegation', () => {
  it('forwards inner config from config.inner', () => {
    const r = run(gridStrategy, [win('a'), win('b')], { inner: { cols: 1 } });
    expect(r.placements.get('b')).toMatchObject({ x: 0, y: 50, w: 100, h: 50 });
  });

  it('routes an inner affordance to inner.reduce over the page shown', () => {
    const calls: string[][] = [];
    const inner: LayoutStrategy<number, string, unknown> = {
      name: 'probe',
      initialState: () => 0,
      layout: () => ({ placements: new Map(), affordances: [] }),
      reduce: (state, _event, context) => {
        calls.push(context.items.map((i) => i.id));
        return state + 1;
      },
    };
    const s = pageStrategy(inner);
    const items = [win('a', 0), win('b', 1)];
    const next = s.reduce?.(
      { page: 1, inner: 0 },
      { affordanceId: 'seam', kind: 'drag', payload: { dx: 1 } },
      ctx(items),
    );
    expect(next).toEqual({ page: 1, inner: 1 });
    expect(calls).toEqual([['b']]);
  });

  it('is named after the strategy it wraps', () => {
    expect(pageStrategy(gridStrategy).name).toBe('page(grid)');
  });
});

describe('pageStrategy — drops under assigned', () => {
  /** A 2×2 grid of 50×50 cells: four to a page. */
  const GRID = { inner: { cols: 2, rows: 2, maxItems: 4, cell: { w: 50, h: 50 } } };
  const s = pageStrategy(gridStrategy);
  const state = (page: number) => ({ ...s.initialState([], GRID), page });
  const full = [win('a', 1), win('b', 1), win('c', 1), win('d', 1)];

  it('refuses a drop onto a full page, and takes one onto a page with room', () => {
    const items = [...full, win('new')];
    expect(s.canAccept?.(items, GRID, { state: state(1), sourceId: 'new' })).toBe(false);
    expect(s.canAccept?.(items, GRID, { state: state(0), sourceId: 'new' })).toBe(true);
  });

  it('counts the dropped child on the shown page, whatever page it carries', () => {
    const items = [...full, win('new', 0)];
    expect(s.canAccept?.(items, GRID, { state: state(1), sourceId: 'new' })).toBe(false);
  });

  it('asks the wrapped policy about the prospective order on the shown page', () => {
    const strategy = pageStrategy({
      ...gridStrategy,
      canAccept: (items) => items.map(({ id }) => id).join(',') === 'header,body',
    });
    const items = [win('header', 3), win('offscreen'), win('body', 1)];
    expect(strategy.canAccept?.(items, GRID, { state: state(1), sourceId: 'header' })).toBe(true);
    expect(
      strategy.canAccept?.([...items.slice(1), items[0]!], GRID, {
        state: state(1),
        sourceId: 'header',
      }),
    ).toBe(false);
  });

  it('accepts everything under flowed, where a full page spills onto the next', () => {
    const flowed = { ...GRID, mode: 'flowed' };
    expect(s.canAccept?.([...full, win('new')], flowed, { state: state(0) })).toBe(true);
  });

  it("finds a free cell among the shown page's children only", () => {
    const items = [{ id: 'a', placement: { page: 1, cell: { col: 0, row: 0 } } }, win('new')];
    const at = { x: 10, y: 10 };
    const input = { items, container, options: GRID, point: at, sourceId: 'new' };
    expect(s.cellAt?.({ ...input, state: state(1) })).toBeUndefined();
    expect(s.cellAt?.({ ...input, state: state(0) })).toEqual({ col: 0, row: 0 });
  });

  it('refuses a free cell after switching away from the dragged child’s assigned page', () => {
    const items = [
      { id: 'moving', placement: { page: 0, cell: { col: 1, row: 0 } } },
      { id: 'blocked', placement: { page: 0, cell: { col: 0, row: 0 } } },
      { id: 'other', placement: { page: 1, cell: { col: 1, row: 0 } } },
    ];
    const input = { items, container, options: GRID, point: { x: 10, y: 10 }, state: state(1) };
    expect(s.cellAt?.({ ...input, sourceId: 'moving' })).toBeUndefined();
    expect(s.cellAt?.({ ...input, sourceId: 'incoming' })).toEqual({ col: 0, row: 0 });
    expect(
      s.cellAt?.({ ...input, sourceId: 'moving', state: state(0), point: { x: 60, y: 10 } }),
    ).toEqual({ col: 1, row: 0 });
  });

  it('uses the pager’s drop policy when hitting an occupied compact-grid cell', () => {
    const options = { ...GRID, inner: { ...GRID.inner, compact: 'up' } };
    const items = [{ id: 'occupied', placement: { page: 1, cell: { col: 0, row: 0 } } }];
    const input = {
      items,
      container,
      options,
      point: { x: 10, y: 10 },
      sourceId: 'incoming',
      state: state(1),
    };
    expect(s.cellAt?.(input)).toBeUndefined();
    expect(s.cellAt?.({ ...input, options: { ...options, drop: { cell: 'displace' } } })).toEqual({
      col: 0,
      row: 0,
      priority: 1,
    });
  });

  it('lays out a displacing drop above the occupant its hit-test displaced', () => {
    const options = { drop: { cell: 'displace' }, inner: { cols: 1, compact: 'up' } };
    const cell = { col: 0, row: 0 };
    const occupant = { id: 'a', placement: { cell } };
    const dropped = s.cellAt?.({
      items: [occupant, win('b')],
      container,
      options,
      point: { x: 10, y: 10 },
      sourceId: 'b',
      state: state(0),
    });
    if (!dropped || dropped.flowBefore !== undefined) throw new Error('expected a reserved cell');
    const items = [occupant, { id: 'b', placement: { cell: dropped } }];
    const { placements } = s.layout({ items, container, options, state: state(0) });
    expect(placements.get('b')?.y).toBe(0);
    expect(placements.get('a')?.y).toBeGreaterThan(0);
  });

  it('uses ordered insertion under flowed even when drops require a cell', () => {
    const input = { items: [win('new')], container, point: { x: 10, y: 10 } };
    expect(
      s.cellAt?.({
        ...input,
        options: { ...GRID, mode: 'flowed', drop: { cell: true, fit: 'refuse' } },
      }),
    ).toBeNull();
  });

  it.each(['top', 'bottom'])('refuses flowed drops on a %s page bar', (barSide) => {
    const options = {
      ...GRID,
      mode: 'flowed',
      bar: 20,
      barSide,
      drop: { cell: true, fit: 'refuse' },
    };
    const input = { items: [win('new')], container, options };
    const barY = barSide === 'top' ? 10 : 90;
    expect(s.cellAt?.({ ...input, point: { x: 90, y: barY } })).toBeUndefined();
    expect(s.cellAt?.({ ...input, point: { x: 90, y: 50 } })).toBeNull();
  });
});

describe('page layout and preview use matching geometry', () => {
  it('keeps a same-parent reorder on its original assigned page after a page switch', () => {
    const strategy = pageStrategy(gridStrategy);
    const items = [win('dragged'), win('shown', 1)];
    const options = { bar: 20, inner: { cols: 2 } };
    const initial = strategy.initialState(items, options);
    const context = { items, container, options };
    const state = strategy.command?.(initial, { type: 'next' }, context) ?? initial;
    const cursor = { x: 75, y: 30 };
    const reordered = [...items].reverse();
    const result = strategy.layout({
      ...context,
      items: reordered,
      state,
      preview: { insertId: 'dragged', insertIndex: 1, cursor, reorder: true },
    });
    const final = strategy.layout({ ...context, items: reordered, state });
    expect(result.isPreview).toBe(true);
    expect(result.placements).toEqual(final.placements);
    expect(result.channels?.get('dragged')).toEqual({ page: 0 });
    expect([...result.placements.keys()]).toEqual(['shown']);
  });

  it('accepts an oversized flowed arrival from any shown page', () => {
    const items = ['before', 'after'].map((id) => ({ id, natural: { w: 80, h: 80 } }));
    const insertItem = { id: 'oversized', natural: { w: 120, h: 60 } };
    const options = { mode: 'flowed' };
    const strategy = pageStrategy(shelfStrategy);
    const cursor = { x: 50, y: 50 };
    for (const page of [0, 1, 2]) {
      const state = { ...strategy.initialState(items, options), page };
      const input = { container, options, state };
      const draft = [items[0]!, insertItem, items[1]!];
      const slow = strategy.layout({
        ...input,
        items: draft,
        preview: { insertId: insertItem.id, insertIndex: 1, cursor, reorder: false },
      });
      const committed = strategy.layout({ ...input, items: draft });
      expect(slow.isPreview).toBe(true);
      expect(slow.placements).toEqual(committed.placements);
      expect(slow.channels?.get('oversized')).toEqual({ page: 1 });
      expect(slow.channels?.get('after')).toEqual({ page: 2 });
    }
  });

  it('keeps the inner strategy’s own preview channels beside its page', () => {
    const rect = { x: 0, y: 0, z: 0, w: 40, h: 40 };
    const inner: LayoutStrategy = {
      name: 'highlight',
      layout: ({ items, preview }) => ({
        placements: new Map(items.map(({ id }) => [id, rect])),
        affordances: [],
        ...(preview
          ? { channels: new Map([[preview.insertId, { highlight: preview.cursor.x }]]) }
          : {}),
      }),
    };
    const strategy = pageStrategy(inner);
    const options = { mode: 'flowed' };
    const items = [win('new')];
    // The host hands a strategy the drop's tree, and the arrival and cursor as its preview.
    const preview = strategy.layout({
      items,
      container,
      options,
      state: strategy.initialState(items, options),
      preview: { reorder: false, insertId: 'new', cursor: { x: 20, y: 10 } },
    });
    expect(preview.channels?.get('new')).toEqual({ page: 0, highlight: 20 });
  });

  it.each(['assigned', 'flowed'])(
    'previews the %s arrival its caller left out of the items',
    (mode) => {
      const strategy = pageStrategy(gridStrategy);
      const options = { mode, inner: { cell: { w: 50, h: 50 } } };
      const preview = {
        insertId: 'new',
        insertItem: { id: 'new' },
        insertIndex: 1,
        cursor: { x: 0, y: 0 },
        reorder: false,
      };
      const layout = (items: LayoutItem[], hidden?: { id: string; before: number }[]) =>
        strategy.layout({
          items,
          container,
          options,
          state: strategy.initialState(items, options),
          preview,
          ...(hidden ? { hidden } : {}),
        });
      expect(layout([])).toMatchObject({ isPreview: true });
      expect([...layout([]).placements.keys()]).toEqual(['new']);
      expect(layout([]).channels?.get('new')).toEqual({ page: 0 });
      const spliced = layout([win('a'), { id: 'new' }, win('b')], [{ id: 'h', before: 3 }]);
      expect(layout([win('a'), win('b')], [{ id: 'h', before: 2 }])).toEqual(spliced);
    },
  );

  it('rejects an unplaced arrival', () => {
    const strategy = pageStrategy(gridStrategy);
    const options = { inner: { cols: 1, maxItems: 1 } };
    const items = [win('incumbent')];
    const state = strategy.initialState(items, options);
    const cursor = { x: 50, y: 50 };
    const slow = strategy.layout({
      items: [...items, win('new')],
      container,
      state,
      options,
      preview: { insertId: 'new', insertIndex: 1, cursor, reorder: false },
    });
    expect(slow.isPreview).toBe(false);
    expect([...slow.placements.keys()]).toEqual(['incumbent']);
    expect(slow.channels?.has('new')).toBe(false);
  });

  it('keeps an incoming page number from changing the incumbent page selection', () => {
    const strategy = pageStrategy(gridStrategy);
    const items = [win('first', 0), win('shown', 1)];
    const options = { bar: 20, inner: { cols: 2 } };
    const state = { ...strategy.initialState(items, options), page: 4 };
    const preview = strategy.layout({
      items: [...items, win('incoming', 4)],
      container,
      state,
      options,
      preview: { insertId: 'incoming', cursor: { x: 80, y: 50 }, reorder: false },
    });
    expect(preview.isPreview).toBe(true);
    expect([...preview.placements.keys()]).toEqual(['shown', 'incoming']);
    expect(preview.channels?.get('incoming')).toMatchObject({ page: 1 });
    expect(preview.affordances.filter((a) => a.id.startsWith('page:'))).toHaveLength(2);
  });

  it('keeps the first fitting shelf group together when a later tall item sorts first', () => {
    const items = [
      { id: 'one', hints: { preferredSize: { w: 50, h: 60 } } },
      { id: 'two', hints: { preferredSize: { w: 40, h: 60 } } },
      { id: 'three', hints: { preferredSize: { w: 100, h: 100 } } },
    ];
    const result = run(shelfStrategy, items, { mode: 'flowed', inner: { sort: 'height' } });
    expect([...result.placements.keys()]).toEqual(['one', 'two']);
    expect(result.channels?.get('three')).toEqual({ page: 1 });
  });

  it('leaves a bottom page bar outside the cell drop area', () => {
    const strategy = pageStrategy(gridStrategy);
    const input = {
      items: [{ id: 'incumbent' }],
      container,
      options: { bar: 20, inner: { cols: 1, maxRows: 2, fill: false, cell: { h: 50 } } },
      point: { x: 50, y: 90 },
    };
    expect(strategy.cellAt?.(input)).toBeUndefined();
    expect(strategy.cellAt?.({ ...input, point: { x: 50, y: 79 } })).toEqual({ col: 0, row: 1 });
  });

  it('shifts stack band and tab channels into the body below a top page bar', () => {
    const options = { bar: 20, barSide: 'top', inner: { tabs: 'stacked', tabSize: 10 } };
    const result = run(stackStrategy, [win('one'), win('two')], options);
    expect(result.channels?.get('one')).toMatchObject({ bandY: 20, tabY: 20, page: 0 });
    expect(result.channels?.get('two')).toMatchObject({ bandY: 20, tabY: 30, page: 0 });
  });

  it('resizes a flowed track from the displayed constrained width', () => {
    const store = new Store();
    const zone = asNodeId('page');
    const strategy = pageStrategy(gridStrategy);
    const options = {
      mode: 'flowed',
      inner: { resizable: true, tracks: { cols: [{ share: 1 }, { share: 3 }] } },
    };
    store.registerNode(
      createNode({ id: zone, container: { strategyId: 'page', config: options } }),
    );
    for (const id of ['one', 'two'].map(asNodeId)) {
      store.registerNode(createNode({ id, parentId: zone, hints: { minSize: { w: 80, h: 0 } } }));
      store.showNode(id);
    }
    const host = new ContainerHost(store, zone, new Map([['page', strategy as never]]));
    host.setViewport({ w: 200, h: 100 });
    expect(host.layout().placements.get(asNodeId('one'))?.w).toBe(80);
    host.dispatchAffordance({ affordanceId: 'track-x-0', kind: 'drag', payload: { dx: 8 } });
    expect(host.layout().placements.get(asNodeId('one'))?.w).toBeCloseTo(88);
    host.destroy();
  });

  it('saves only the tracks when a seam drag passes through a flowed pager', () => {
    const store = new Store();
    const zone = asNodeId('page');
    const strategy = pageStrategy(floatingStrategy(gridStrategy));
    const grid = {
      cols: 2,
      resizable: true,
      overflowMode: 'scroll',
      tracks: { cols: [80, 80] },
    };
    const config = { mode: 'flowed', drop: { cell: 'displace' }, inner: { inner: grid } };
    store.registerNode(createNode({ id: zone, container: { strategyId: 'page', config } }));
    for (const id of ['one', 'two'].map(asNodeId)) {
      store.registerNode(createNode({ id, parentId: zone }));
      store.showNode(id);
    }
    const host = new ContainerHost(store, zone, new Map([['page', strategy as never]]));
    host.setViewport({ w: 200, h: 100 });
    const seam = host.layout().affordances.find(({ kind }) => kind === 'resize-x')!;
    host.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dx: 8 } });
    expect(store.truth.getNode(zone)?.container?.config).toEqual({
      ...config,
      inner: { inner: { ...grid, tracks: { cols: [88, 80] } } },
    });
    host.destroy();
  });

  it('saves only the tab when a flowed pager renames the active child', () => {
    const strategy = pageStrategy(floatingStrategy(pageStrategy(stackStrategy)));
    const options = { mode: 'flowed', inner: { inner: { inner: { activeId: 'old' } } } };
    const items = [win('old'), win('b')];
    const renamed = strategy.renameChild?.({
      from: 'old',
      to: 'new',
      items,
      options,
      state: strategy.initialState(items, options),
      hasChild: () => true,
    });
    expect(renamed?.options).toEqual({ inner: { inner: { inner: { activeId: 'new' } } } });
  });

  it('resizes a grid row by one pixel beneath the top page bar', () => {
    const store = new Store();
    const zone = asNodeId('page');
    const strategy = pageStrategy(gridStrategy);
    const options = {
      bar: 40,
      barSide: 'top',
      inner: { cols: 1, resizable: true, tracks: { rows: [80, 80] } },
    };
    store.registerNode(
      createNode({ id: zone, container: { strategyId: 'page', config: options } }),
    );
    for (const id of ['one', 'two'].map(asNodeId)) {
      store.registerNode(createNode({ id, parentId: zone }));
      store.showNode(id);
    }
    const host = new ContainerHost(store, zone, new Map([['page', strategy as never]]));
    try {
      host.setViewport({ w: 200, h: 300 });
      const seam = host.layout().affordances.find(({ id }) => id === 'track-y-0')!;
      const center = seam.rect.y + seam.rect.h / 2;
      expect(center).toBe(120);
      host.dispatchAffordance({
        affordanceId: seam.id,
        kind: 'drag',
        payload: { dy: 1, point: { x: 100, y: center + 1 }, grabOffset: { x: 0, y: 0 } },
      });
      expect(store.truth.getNode(zone)?.container?.config).toMatchObject({
        inner: { tracks: { rows: [81, 80] } },
      });
    } finally {
      host.destroy();
    }
  });

  it('passes preview context to a flowed grid so no displaced seam is interactive', () => {
    const strategy = pageStrategy(gridStrategy);
    const options = {
      ...FLOWED,
      inner: { ...FLOWED.inner, resizable: true, tracks: { cols: [50, 50] } },
    };
    const items = tiles(4);
    const state = strategy.initialState(items, options);
    const input = { items, options, container, state };
    expect(strategy.layout(input).affordances.some((a) => a.kind.startsWith('resize'))).toBe(true);
    const result = strategy.layout({
      ...input,
      items: [items[3]!, ...items.slice(0, 3)],
      preview: { insertId: 't3', insertIndex: 0, cursor: { x: 20, y: 20 }, reorder: true },
    });
    expect(result.isPreview).toBe(true);
    expect(result.affordances.some((a) => a.kind.startsWith('resize'))).toBe(false);
  });
});

describe('page projections', () => {
  it('keeps desktop clipping while bounding its scrollable icon strategy', () => {
    const strategy = desktopStrategy(gridStrategy);
    const result = run(
      strategy,
      [
        { id: 'wide', hints: { preferredSize: { w: 200, h: 50 } } },
        { id: 'a', placement: { icon: true } },
        { id: 'b', placement: { icon: true } },
      ],
      {
        mode: 'flowed',
        inner: {
          overflowMode: 'clip',
          cols: 1,
          cell: { w: 100, h: 100 },
        },
      },
    );
    expect([...result.placements.keys()]).toEqual(['a', 'wide']);
    expect(result.channels?.get('b')).toMatchObject({ page: 1 });
    expect(result.overflow).toBeUndefined();
  });

  it('flows a nested assigned pager whose children carry high page assignments', () => {
    const result = run(pageStrategy(gridStrategy), [win('a', 2), win('b', 2)], {
      mode: 'flowed',
      inner: { mode: 'assigned', inner: { cols: 2 } },
    });
    expect([...result.placements.keys()]).toEqual(['a', 'b']);
  });

  it('keeps a flowed strip reveal on the page led by its hidden pane', () => {
    const strategy = pageStrategy(stripStrategy);
    const options = {
      mode: 'flowed',
      inner: { axis: 'x', maxItems: 2, resizeMode: 'neighbor', overshoot: 'hide' },
    };
    const items = ['a', 'b', 'd'].map((id) => win(id));
    const hidden = [{ id: 'c', before: 2 }];
    const state = strategy.initialState(items, options);
    const first = strategy.layout({ items, options, state, container, hidden });
    const next = strategy.layout({
      items,
      options,
      state: { ...state, page: 1 },
      container,
      hidden,
    });
    expect(first.affordances.some((a) => a.reveal?.id === 'c')).toBe(false);
    expect(next.affordances.some((a) => a.reveal?.id === 'c')).toBe(true);
  });

  it('keeps a wrapped float predicate selective', () => {
    const strategy = pageStrategy(floatingStrategy(gridStrategy));
    expect(strategy.float?.floats?.({ id: 'tile', placement: { page: 1 } }, {})).toBe(false);
    expect(
      strategy.float?.floats?.({ id: 'window', placement: { page: 1, floating: true } }, {}),
    ).toBe(true);
  });

  it.each([columnStrategy, shelfStrategy])(
    'queries actual $name placements for measured assigned-page visibility',
    (inner) => {
      const strategy = pageStrategy(inner);
      const options = { inner: { overflowMode: 'unplaced', cols: 1 } };
      const items = [
        { id: 'fits', hints: { preferredSize: { w: 100, h: 100 } } },
        { id: 'withheld', hints: { preferredSize: { w: 140, h: 100 } } },
      ];
      const state = strategy.initialState(items, options);
      expect(strategy.shownChildren?.({ items, options, state, container })).toEqual(['fits']);
    },
  );

  it('floats an arrival into a warped page where it was dropped', () => {
    const strategy = pageStrategy(warp(desktopStrategy(), [tilt({ tilt: 0.5 })]));
    const options = { bar: 20, barSide: 'top' };
    const incoming = { id: 'new', hints: { preferredSize: { w: 80, h: 60 } } };
    const at = { x: 60, y: 50 };
    const size = { w: 400, h: 320 };
    const { placement } = strategy.float!.place({
      id: 'new',
      at,
      state: strategy.initialState([], options),
      options,
      container: size,
      items: [],
      incoming,
    });
    const items = [{ ...incoming, placement }];
    const state = strategy.initialState(items, options);
    const shown = strategy.layout({ items, container: size, state, options }).placements.get('new');
    expect(shown?.x).toBeCloseTo(at.x, 3);
    expect(shown?.y).toBeCloseTo(at.y, 3);
  });

  it('counts a reorder on its origin page even when another page is active', () => {
    const strategy = pageStrategy(gridStrategy);
    const options = { inner: { maxItems: 1 } };
    const items = [win('full', 0), win('moving', 1)];
    const initial = strategy.initialState(items, options);
    expect(
      strategy.canAccept?.(items, options, { state: initial, sourceId: 'moving', reorder: true }),
    ).toBe(true);
    expect(
      strategy.canAccept?.(items, options, {
        state: { ...initial, page: 1 },
        sourceId: 'moving',
        reorder: true,
      }),
    ).toBe(true);
    expect(
      strategy.canAccept?.(items, options, { state: initial, sourceId: 'moving', reorder: false }),
    ).toBe(false);
  });

  it('allows hits on scrolled grid cells below a top-bar page body', () => {
    const strategy = pageStrategy(gridStrategy);
    const items = ['a', 'b', 'c'].map((id) => win(id));
    const options = {
      bar: 20,
      barSide: 'top',
      inner: {
        cols: 1,
        fill: false,
        cell: { h: 50 },
        overflowMode: 'scroll',
      },
    };
    const input = { items, container, options, point: { x: 25, y: 130 }, sourceId: 'c' };
    expect(strategy.cellAt?.(input)).toEqual({ col: 0, row: 2 });
    expect(strategy.cellAt?.({ ...input, point: { x: 25, y: 15 } })).toBeUndefined();
  });
});

it('keeps every card on a fitting page when sorting breaks the prefix rule', () => {
  const items = [
    [55, 10],
    [40, 70],
    [40, 70],
    [10, 10],
    [45, 10],
  ].map(([w, h], i) => ({
    id: `card-${i}`,
    hints: { preferredSize: { w: w!, h: h! } },
  }));
  const inner = { sort: 'width', overflowMode: 'unplaced' };
  const shelf = (prefix: LayoutItem[]) =>
    shelfStrategy.layout({ items: prefix, options: inner, container, state: undefined });
  expect(shelf(items.slice(0, 4)).unplaced).toHaveLength(1);
  expect(shelf(items).placements.size).toBe(5);
  const options = { mode: 'flowed', inner };
  const pages = [0, 1].map((page) => run(shelfStrategy, items, options, page));
  expect(pages.map(({ placements }) => placements.size)).toEqual([2, 3]);
  expect(pages.flatMap(({ placements }) => [...placements.keys()])).toEqual(
    items.map(({ id }) => id),
  );
  for (const page of pages) expect(page.overflow).toBeUndefined();
});

it('previews a direct arrival on its destination page even with a stale page pin', () => {
  const strategy = pageStrategy(gridStrategy);
  const items = [win('a')];
  const options = { bar: 10 };
  const input = { items, container, options, state: strategy.initialState(items, options) };
  const preview = strategy.layout({
    ...input,
    preview: { reorder: false, insertId: 'new', insertItem: win('new', 4), cursor: { x: 0, y: 0 } },
  });
  const committed = strategy.layout({ ...input, items: [...items, win('new', 0)] });
  expect(preview.channels).toEqual(committed.channels);
  expect(preview.affordances).toEqual(committed.affordances);
});

it.each([false, true])(
  'restores hidden seam slots after a refused arrival (already spliced: %s)',
  (spliced) => {
    const strategy = pageStrategy(stripStrategy);
    const pinned = (id: string) => ({ id, placement: { size: { w: 50 }, pinned: true } });
    const items = ['a', 'b'].map(pinned);
    const options = {
      inner: { resizeMode: 'neighbor', maxItems: 2, overshoot: 'hide' },
    };
    const input = { items, container, options, state: strategy.initialState(items, options) };
    const baseline = strategy.layout({ ...input, hidden: [{ id: 'hidden', before: 1 }] });
    const insertItem = win('incoming');
    const preview = strategy.layout({
      ...input,
      items: spliced ? [insertItem, ...items] : items,
      hidden: [{ id: 'hidden', before: spliced ? 2 : 1 }],
      preview: {
        insertItem,
        insertId: insertItem.id,
        insertIndex: 0,
        reorder: false,
        cursor: { x: 0, y: 0 },
      },
    });
    expect(preview.isPreview).toBe(false);
    expect(preview.affordances).toEqual(baseline.affordances);
  },
);

it('puts page switchers above an overlapping control’s effective depth', () => {
  const inner: LayoutStrategy<void, string> = {
    name: 'overlapping control',
    initialState: () => undefined,
    layout: () => ({
      placements: new Map(),
      affordances: [
        { id: 'control', kind: 'click', rect: { x: 0, y: 90, z: 0, w: 100, h: 10 }, paintDepth: 5 },
      ],
    }),
  };
  const result = run(inner, [], { bar: 10 });
  expect(result.affordances.find(({ id }) => id === 'page:0')?.rect.z).toBeGreaterThan(5);
});

it.each([false, true])('stops at each unsized justified photo (wrapped: %s)', (wrapped) => {
  const inner = wrapped ? floatingStrategy(justifiedStrategy) : justifiedStrategy;
  const probe = vi.fn(inner.layout as LayoutStrategy<unknown, string>['layout']);
  const strategy = { ...inner, layout: probe } as LayoutStrategy<unknown, string>;
  if (!wrapped) setPackRule(strategy as typeof justifiedStrategy, packRuleOf(inner)!);
  const items = tiles(300);
  const result = run(strategy, items, { mode: 'flowed' });
  expect(result.channels?.get('t299')?.page).toBe(299);
  expect(probe.mock.calls.reduce((sum, [input]) => sum + input.items.length, 0)).toBe(301);
});

it('finds a custom strategy’s first fitting prefix between gallop probes', () => {
  const inner: LayoutStrategy<void, string> = {
    name: 'three per page',
    initialState: () => undefined,
    layout: ({ items }) => ({
      placements: new Map(
        items.length === 3 ? items.map(({ id }, x) => [id, { x, y: 0, z: 0, w: 1, h: 1 }]) : [],
      ),
      affordances: [],
      ...(items.length !== 3 ? { unplaced: items.map(({ id }) => id) } : {}),
    }),
  };
  expect([...run(inner, tiles(4), { mode: 'flowed' }).placements.keys()]).toEqual([
    't0',
    't1',
    't2',
  ]);
});

it('measures assigned cards at the width their page’s wrapper or grid places them', () => {
  for (const [inner, config, placement] of [
    [desktopStrategy(shelfStrategy), {}, { size: { w: 80, h: 60 } }],
    [floatingStrategy(shelfStrategy), {}, { floating: true, size: { w: 80, h: 60 } }],
    [gridStrategy, { cell: { w: 60, h: 60 } }, {}],
  ] as const) {
    const strategy = inner as LayoutStrategy<unknown, string>;
    const items: LayoutItem[] = [
      {
        id: 'text',
        placement: { ...placement, page: 1 },
        hints: { preferredSize: { w: 90, h: 60 }, sizing: { h: 'content' } },
      },
    ];
    const options = { inner: config };
    const width = run(strategy, items, options, 1).placements.get('text')?.w;
    expect(width).toBeDefined();
    expect(run(strategy, items, options).unplacedMeasureWidths?.get('text')).toBe(width);
  }
});

it.each([false, true])(
  'delegates flowed navigation with the source page’s inputs (wrapped: %s)',
  (wrapped) => {
    const grid = {
      ...gridStrategy,
      navigate: ({
        items,
        container,
        pointer,
      }: Parameters<NonNullable<LayoutStrategy['navigate']>>[0]) => {
        expect(container).toEqual({ w: 100, h: 100 });
        expect(pointer).toEqual({ x: 10, y: 10 });
        return items.length === 4 ? (items[0]?.id === 't0' ? items[1]?.id : null) : undefined;
      },
    };
    const pager = pageStrategy(grid);
    const strategy = (wrapped ? floatingStrategy(pager) : pager) as LayoutStrategy<unknown, string>;
    const options = wrapped
      ? { inner: { ...FLOWED, bar: 10, barSide: 'top' } }
      : { ...FLOWED, bar: 10, barSide: 'top' };
    const items = tiles(8);
    const input = {
      items,
      options,
      state: strategy.initialState?.(items, options),
      container: { w: 100, h: 110 },
      pointer: { x: 10, y: 20 },
      direction: 'up' as const,
    };
    expect(strategy.navigate?.({ ...input, from: 't0' })).toBe('t1');
    expect(strategy.navigate?.({ ...input, from: 't4' })).toBeNull();
  },
);

it('finds a longer fitting prefix when justified photos use a pocket', () => {
  const items = tiles(4).map((item) => ({ ...item, natural: { w: 10, h: 10 } }));
  const strategy = pageStrategy(justifiedStrategy);
  const options = {
    mode: 'flowed',
    inner: { justifyLast: true, gap: 40, pocket: { w: 20, h: 20 } },
  };
  const result = strategy.layout({
    items,
    options,
    state: strategy.initialState(items, options),
    container: { w: 100, h: 10 },
  });
  expect([...result.placements.keys()]).toEqual(['t0', 't1', 't2']);
  expect(result.channels?.get('t0')?.pocket).toBe(1);
});

it('copies only singleton slices when a flowed shelf refuses oversized cards', () => {
  const items = tiles(200).map((item) => ({ ...item, natural: { w: 200, h: 200 } }));
  const slice = vi.spyOn(items, 'slice');
  const result = run(shelfStrategy, items, { mode: 'flowed' });
  expect(result.channels?.get('t199')?.page).toBe(199);
  expect(slice.mock.calls.every(([start, end]) => end === (start ?? 0) + 1)).toBe(true);
});
