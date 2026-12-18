import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode } from '../index.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { LayoutItem } from '../layout-types.js';
import { Store } from '../store/index.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { dispatchStrategyAffordance } from '../test-utils/dispatch-strategy-affordance.js';
import { stripStrategy } from './strip/index.js';

type Placement = NonNullable<LayoutItem['placement']>;

const shared = (id: string, share: number, hints?: LayoutItem['hints']): LayoutItem => ({
  id,
  placement: { share },
  ...(hints ? { hints } : {}),
});
const sized = (id: string, w: number): LayoutItem => ({ id, placement: { size: { w } } });
const min = (w: number) => ({ minSize: { w, h: 0 } });
const max = (w: number) => ({ maxSize: { w, h: 0 } });

function widths(items: LayoutItem[], w = 600, options: object = {}) {
  const r = stripStrategy.layout({
    items,
    container: { w, h: 50 },
    state: undefined as void,
    options: { ...options },
  });
  return Object.fromEntries([...r.placements].map(([id, rect]) => [id, rect.w]));
}

describe('stripStrategy placement.share', () => {
  it('splits the row in proportion to the shares', () => {
    const w = widths([shared('a', 0.25), shared('b', 0.5), shared('c', 0.25)]);
    expect(w).toEqual({ a: 150, b: 300, c: 150 });
  });

  it('keeps its proportions when the container shrinks', () => {
    const row = [shared('a', 0.2), shared('b', 0.5), shared('c', 0.3)];
    const big = widths(row, 3840);
    const small = widths(row, 960);
    for (const id of ['a', 'b', 'c']) expect(small[id]! / 960).toBeCloseTo(big[id]! / 3840, 9);
  });

  it('fills the row when there is no fill pane, whatever the shares sum to', () => {
    expect(widths([shared('a', 1), shared('b', 3)])).toEqual({ a: 150, b: 450 });
    expect(widths([shared('a', 0.1), shared('b', 0.2)])).toEqual({ a: 200, b: 400 });
  });

  it('gives a fill pane what the shares leave, so it survives a smaller container', () => {
    // The pixel equivalent, saved at 3840 and shown at 960, squeezes the two
    // stored sizes into the whole row and leaves the middle column nothing.
    const row = [shared('a', 0.25), { id: 'b' }, shared('c', 0.25)];
    expect(widths(row, 960)).toEqual({ a: 240, b: 480, c: 240 });
    expect(widths([sized('a', 960), { id: 'b' }, sized('c', 2880)], 960).b).toBe(0);
  });

  it('gives a fill pane the mean share when the shares leave it less', () => {
    // A pane moved in with no share for this axis, beside shares that fill the row.
    expect(widths([shared('a', 0.5), shared('b', 0.5), { id: 'c' }])).toEqual({
      a: 200,
      b: 200,
      c: 200,
    });
    const w = widths([shared('a', 0.4), shared('b', 0.4), { id: 'c' }]);
    expect(w.c).toBeCloseTo(200, 9);
  });

  it('leaves a fill pane what the shares leave when that is at least the mean', () => {
    expect(widths([shared('a', 0.25), shared('b', 0.25), { id: 'c' }])).toEqual({
      a: 150,
      b: 150,
      c: 300,
    });
  });

  it('splits fill panes equally in what the shares leave', () => {
    expect(widths([shared('a', 0.5), { id: 'b' }, { id: 'c' }])).toEqual({
      a: 300,
      b: 150,
      c: 150,
    });
  });

  it('shares over 1 beside a fill pane leave it the mean share, not its floor', () => {
    const w = widths([shared('a', 0.75), shared('b', 0.75), { id: 'c', hints: min(60) }]);
    expect(w).toEqual({ a: 200, b: 200, c: 200 });
  });

  it('takes pixel sizes out first and shares split the rest', () => {
    expect(widths([sized('a', 100), shared('b', 0.5), shared('c', 0.5)])).toEqual({
      a: 100,
      b: 250,
      c: 250,
    });
  });

  it('squeezes pixel sizes to keep share floors, then shares get the rest', () => {
    const w = widths([sized('a', 800), shared('b', 0.5, min(100))]);
    expect(w).toEqual({ a: 500, b: 100 });
  });

  it('floors a share at its min, taking the difference from the other shares', () => {
    const w = widths([shared('a', 0.1, min(100)), shared('b', 0.45), shared('c', 0.45)]);
    expect(w.a).toBe(100);
    expect(w.b).toBeCloseTo(250, 9);
    expect(w.c).toBeCloseTo(250, 9);
  });

  it('caps a share at its max, and a fill pane takes the excess', () => {
    expect(widths([shared('a', 0.5, max(100)), { id: 'b' }])).toEqual({ a: 100, b: 500 });
  });

  it('caps a share at its max in a row of shares, and the others take the excess', () => {
    expect(widths([shared('a', 0.5, max(100)), shared('b', 0.5)])).toEqual({ a: 100, b: 500 });
  });

  it("splits a capped share's excess in proportion to the shares left", () => {
    const w = widths([shared('a', 0.5, max(100)), shared('b', 0.3), shared('c', 0.2)]);
    expect(w.a).toBe(100);
    expect(w.b).toBeCloseTo(300, 9);
    expect(w.c).toBeCloseTo(200, 9);
  });

  it('leaves the row short when every share is capped', () => {
    expect(widths([shared('a', 0.5, max(100)), shared('b', 0.5, max(150))])).toEqual({
      a: 100,
      b: 150,
    });
  });

  it('lets a pixel size outrank a share on the same pane', () => {
    const both: LayoutItem = { id: 'a', placement: { size: { w: 100 }, share: 0.9 } };
    expect(widths([both, shared('b', 0.5)])).toEqual({ a: 100, b: 500 });
  });

  it('stops the row from being sized by preferredSize, like any stated size', () => {
    const pref: LayoutItem = { id: 'b', hints: { preferredSize: { w: 50, h: 0 } } };
    expect(widths([shared('a', 0.5), pref])).toEqual({ a: 300, b: 300 });
  });

  it('shares what gaps and padding leave', () => {
    const w = widths([shared('a', 0.5), shared('b', 0.5)], 620, { gap: 10, padding: 5 });
    expect(w).toEqual({ a: 300, b: 300 });
  });

  it('reads the height on a y strip', () => {
    const r = stripStrategy.layout({
      items: [shared('a', 0.25), shared('b', 0.75)],
      container: { w: 50, h: 400 },
      state: undefined as void,
      options: { axis: 'y' },
    });
    expect(r.placements.get('a')?.h).toBe(100);
    expect(r.placements.get('b')?.h).toBe(300);
  });

  it('reads its own axis of a share given per axis, as size is', () => {
    const row: LayoutItem[] = [
      { id: 'a', placement: { share: { w: 0.25, h: 0.9 } } },
      { id: 'b', placement: { share: { w: 0.75 } } },
    ];
    expect(widths(row)).toEqual({ a: 150, b: 450 });
    const r = stripStrategy.layout({
      items: [{ id: 'a', placement: { share: { w: 0.9, h: 0.25 } } }, { id: 'b' }],
      container: { w: 50, h: 400 },
      state: undefined as void,
      options: { axis: 'y' },
    });
    expect(r.placements.get('a')?.h).toBe(100);
  });

  it('treats a share with no value on its axis as absent, without a trace', () => {
    const cap = captureTrace('layout');
    const w = widths([{ id: 'a', placement: { share: { h: 0.2 } } }, shared('b', 0.5)]);
    expect(w).toEqual({ a: 300, b: 300 });
    expect(cap.matching(/ignoring placement\.share/)).toHaveLength(0);
  });

  it('traces a bad value on its axis', () => {
    const cap = captureTrace('layout');
    widths([{ id: 'a', placement: { share: { w: -1 } } }, shared('b', 0.5)]);
    expect(cap.matching(/ignoring placement\.share .* on a/)).not.toHaveLength(0);
  });

  it.each([
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['a negative', -0.5],
    ['zero', 0],
  ])('treats %s share as absent, and traces it', (_, bad) => {
    const cap = captureTrace('layout');
    const w = widths([shared('a', bad), shared('b', 0.5)]);
    expect(w).toEqual({ a: 300, b: 300 });
    expect(cap.matching(/ignoring placement\.share .* on a/)).not.toHaveLength(0);
  });

  it('reaches strategies through nodeToLayoutItem', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: asNodeId('z'), container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ id: asNodeId('p'), parentId: asNodeId('z') }));
    store.patchPlacement(asNodeId('p'), { share: 0.4 });
    expect(nodeToLayoutItem(store.getNode(asNodeId('p'))!).placement?.share).toBe(0.4);
  });

  it('is guarded by the resize lock, like size', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: asNodeId('z'), container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ id: asNodeId('p'), parentId: asNodeId('z') }));
    store.setLock(asNodeId('p'), { resize: true });
    expect(() => store.patchPlacement(asNodeId('p'), { share: 0.4 })).toThrow(/lock\.resize/);
  });
});

function fakeStore(placements: Record<string, Record<string, unknown>> = {}) {
  const patchPlacement = vi.fn();
  return {
    patchPlacement,
    getNode: (id: string) => ({ membership: { placement: placements[id] ?? {} } }),
  } as never as { patchPlacement: ReturnType<typeof vi.fn> };
}

/** Drags `childId`'s seam by `d`, merges every patch it wrote into the items'
 *  placement, and lays the row out again. `at` lays the result out in another
 *  container, to show it survives a resize. */
function dragAndRelayout(
  rows: LayoutItem[],
  childId: string,
  d: number,
  options: { axis?: 'x' | 'y' } & Record<string, unknown>,
  main = 600,
) {
  const axis = options.axis ?? 'x';
  const container = axis === 'x' ? { w: main, h: 50 } : { w: 50, h: main };
  const layout = (list: LayoutItem[], c = container) =>
    stripStrategy.layout({ items: list, container: c, state: undefined as void, options });
  const extent = (list: LayoutItem[], c = container) =>
    Object.fromEntries(
      [...layout(list, c).placements].map(([id, r]) => [id, axis === 'x' ? r.w : r.h]),
    );
  const start = (list: LayoutItem[]) =>
    Object.fromEntries(
      [...layout(list).placements].map(([id, r]) => [id, axis === 'x' ? r.x : r.y]),
    );
  const store = fakeStore(
    Object.fromEntries(rows.map((it) => [it.id, (it.placement ?? {}) as Record<string, unknown>])),
  );
  const kind = axis === 'x' ? 'resize-x' : 'resize-y';
  dispatchStrategyAffordance(stripStrategy, {
    event: {
      affordanceId: `${kind}-${childId}`,
      kind: 'drag',
      payload: axis === 'x' ? { dx: d, dy: 0 } : { dx: 0, dy: d },
    },
    affordance: { id: `${kind}-${childId}`, kind, rect: { x: 0, y: 0, z: 0, w: 4, h: 4 }, childId },
    store: store as never,
    parentId: 'root' as never,
    container,
    options,
    items: rows,
  });
  const patches = new Map<string, Record<string, unknown>>(
    store.patchPlacement.mock.calls.map((c) => [c[0] as string, c[1] as Record<string, unknown>]),
  );
  const after = rows.map((it): LayoutItem => {
    const patch = patches.get(it.id);
    if (!patch) return it;
    const placement: Record<string, unknown> = { ...it.placement, ...patch };
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete placement[k];
    return { ...it, placement: placement as Placement };
  });
  return {
    patches,
    before: extent(rows),
    after: extent(after),
    afterStart: start(after),
    at: (c: number) => extent(after, axis === 'x' ? { w: c, h: 50 } : { w: 50, h: c }),
  };
}

describe('a redistribute drag beside a resize-locked pane', () => {
  const rows: LayoutItem[] = [sized('a', 100), { id: 'b', lock: { resize: true } }, { id: 'c' }];

  it('routes the whole delta through unlocked panes even when the seam lands', () => {
    const { after, patches } = dragAndRelayout(rows, 'a', 20, {}, 300);
    expect(after).toEqual({ a: 120, b: 100, c: 80 });
    expect(patches.get('c')).toEqual({ size: { w: 80 } });
  });

  it('stops growing at the space left by the locked pane and the other floor', () => {
    const limited = [rows[0]!, rows[1]!, { id: 'c', hints: min(60) }];
    expect(dragAndRelayout(limited, 'a', 90, {}, 300).after).toEqual({ a: 140, b: 100, c: 60 });
  });
});

describe('neighbor seam travel', () => {
  it('uses the movement of the seam, including the overlap shift', () => {
    const rows = ['a', 'b', 'c'].map((id) => sized(id, 160));
    const options = { resizeMode: 'neighbor', overflowMode: 'overlap' };
    const { before, after, afterStart } = dragAndRelayout(rows, 'b', -80, options, 300);
    expect(before).toEqual({ a: 160, b: 160, c: 160 });
    expect(afterStart.b! + after.b!).toBeCloseTo(150, 5);
    expect(after.b! + after.c!).toBeCloseTo(320);
  });

  it('keeps a shared pane admitted without charging its preferred hint', () => {
    const rows = [
      sized('a', 20),
      shared('b', 0.5, { preferredSize: { w: 150, h: 0 } }),
      shared('c', 0.5, { preferredSize: { w: 30, h: 0 } }),
    ];
    const options = { resizeMode: 'neighbor', overflowMode: 'unplaced' };
    const { before, after, patches } = dragAndRelayout(rows, 'a', 20, options, 200);
    expect(before).toEqual({ a: 20, b: 90, c: 90 });
    expect(after).toEqual({ a: 40, b: 70, c: 90 });
    expect(patches.has('c')).toBe(false);
  });

  it.each([undefined, 10])(
    'clamps before a withheld pane can displace the neighbor (step %s)',
    (step) => {
      const rows = [sized('a', 100), sized('b', 250), sized('c', 100)];
      const options = { resizeMode: 'neighbor', overflowMode: 'unplaced', step };
      const { before, after } = dragAndRelayout(rows, 'a', -50, options, 300);
      expect(before).toEqual({ a: 100, c: 100 });
      expect(after.a).toBeGreaterThan(50);
      expect(after.a).toBeCloseTo(step === undefined ? 50 : 60);
      expect(after.c).toBeCloseTo(200 - after.a!);
      expect(after.b).toBeUndefined();
    },
  );
});

/** The width share a drag wrote, from the per-axis form it writes. */
const shareOf = (p: Record<string, unknown> | undefined) =>
  (p?.share as { w?: number } | undefined)?.w;

describe('a seam drag on a row of shares writes shares', () => {
  const three = () => [shared('a', 0.2), shared('b', 0.3), shared('c', 0.5)];

  it('by default, moving the seam by exactly the drag', () => {
    const { before, after, patches } = dragAndRelayout(three(), 'a', 40, {});
    expect(after.a).toBeCloseTo(before.a! + 40, 9);
    expect(after.b! + after.c!).toBeCloseTo(before.b! + before.c! - 40, 9);
    for (const p of patches.values()) expect(p).not.toHaveProperty('size');
    const sum = [...patches.values()].reduce((s, p) => s + shareOf(p)!, 0);
    expect(sum).toBeCloseTo(1, 9);
  });

  it('so the dragged row keeps its proportions in a smaller container', () => {
    const { after, at } = dragAndRelayout(three(), 'a', 40, {});
    const small = at(300);
    for (const id of ['a', 'b', 'c']) expect(small[id]! / 300).toBeCloseTo(after[id]! / 600, 9);
  });

  it("under resizeMode 'neighbor', writing the pair and leaving the rest", () => {
    const { before, after, patches } = dragAndRelayout(three(), 'a', 30, {
      resizeMode: 'neighbor',
    });
    expect([...patches.keys()].sort()).toEqual(['a', 'b']);
    expect(shareOf(patches.get('a'))).toBeCloseTo(0.25, 9);
    expect(shareOf(patches.get('b'))).toBeCloseTo(0.25, 9);
    expect(after.a).toBeCloseTo(before.a! + 30, 9);
    expect(after.b).toBeCloseTo(before.b! - 30, 9);
    expect(after.c).toBeCloseTo(before.c!, 9);
  });

  it('solves simultaneous share edits without storing pixels', () => {
    const rows = ['a', 'b', 'c'].map((id) => shared(id, 0.5));
    const { after, at, patches } = dragAndRelayout(rows, 'a', 20, { resizeMode: 'neighbor' }, 300);
    expect(after.a).toBeCloseTo(120);
    expect(after.b).toBeCloseTo(80);
    expect(after.c).toBeCloseTo(100);
    expect(at(600).a).toBeCloseTo(240);
    expect(at(600).b).toBeCloseTo(160);
    expect(at(600).c).toBeCloseTo(200);
    expect(patches.get('a')).toEqual({ share: { w: 0.6, h: 0.5 } });
    expect(patches.get('b')).toEqual({ share: { w: 0.4, h: 0.5 } });
    expect(patches.has('c')).toBe(false);
  });

  it('turns a fill pane it resizes into a share, so the whole row stays proportional', () => {
    const rows = [shared('a', 0.5), { id: 'b' }];
    const { after, patches, at } = dragAndRelayout(rows, 'a', 60, { resizeMode: 'neighbor' });
    expect(shareOf(patches.get('b'))).toBeCloseTo(0.4, 9);
    expect(after).toEqual({ a: 360, b: 240 });
    expect(at(1200)).toEqual({ a: 720, b: 480 });
  });

  it('stays proportional beside a fill pane when its neighbor is dragged shut', () => {
    const rows = [shared('a', 1), shared('b', 1), { id: 'c' }];
    const options = { resizeMode: 'neighbor' };
    const { after, at, patches } = dragAndRelayout(rows, 'a', 100, options, 300);
    expect(after).toEqual({ a: 200, b: 0, c: 100 });
    expect(patches.get('a')).not.toHaveProperty('size');
    expect(at(600).a).toBeCloseTo(400, 9);
    expect(at(600).c).toBeCloseTo(200, 9);
  });

  it('leaves a fill pane to absorb the drag by default, writing only the dragged share', () => {
    const rows = [shared('a', 0.25), { id: 'b' }, shared('c', 0.25)];
    const { before, after, patches } = dragAndRelayout(rows, 'a', 30, {});
    expect([...patches.keys()]).toEqual(['a']);
    expect(shareOf(patches.get('a'))).toBeCloseTo(0.3, 9);
    expect(after.a).toBeCloseTo(before.a! + 30, 9);
    expect(after.c).toBeCloseTo(before.c!, 9);
  });

  it('keeps writing pixels to a pane that holds a pixel size', () => {
    const rows = [sized('a', 100), shared('b', 0.5), shared('c', 0.5)];
    const { before, after, afterStart, patches } = dragAndRelayout(rows, 'a', 50, {
      resizeMode: 'neighbor',
    });
    expect(patches.get('a')).toEqual({ size: { w: 150 } });
    expect(patches.get('b')).not.toHaveProperty('size');
    expect(after.a).toBeCloseTo(before.a! + 50, 9);
    expect(after.b).toBeCloseTo(before.b! - 50, 9);
    expect(after.c).toBeCloseTo(before.c!, 9);
    expect(afterStart.c).toBeCloseTo(350, 9);
  });

  it('moves the seam of a pixel pane by the drag in the default mode too', () => {
    const rows = [sized('a', 100), shared('b', 0.5), shared('c', 0.5)];
    const { before, after } = dragAndRelayout(rows, 'a', 50, {});
    expect(after.a).toBeCloseTo(before.a! + 50, 9);
    expect(after.b! + after.c!).toBeCloseTo(before.b! + before.c! - 50, 9);
  });

  it('stops at a floor rather than writing past it', () => {
    const rows = [shared('a', 0.5), shared('b', 0.5, min(250))];
    const { after } = dragAndRelayout(rows, 'a', 200, { resizeMode: 'neighbor' });
    expect(after).toEqual({ a: 350, b: 250 });
  });

  it('stores 0px for a pane dragged to nothing, so it stays shut', () => {
    const rows = [shared('a', 0.5), shared('b', 0.5)];
    const { after, patches } = dragAndRelayout(rows, 'a', -400, { resizeMode: 'neighbor' });
    expect(patches.get('a')).toEqual({ size: { w: 0 } });
    expect(shareOf(patches.get('b'))).toBeCloseTo(1, 9);
    expect(after).toEqual({ a: 0, b: 600 });
  });

  it('works on a y strip, writing the height share', () => {
    const rows = [shared('a', 0.5), shared('b', 0.5)];
    const { before, after, patches } = dragAndRelayout(rows, 'a', 40, { axis: 'y' }, 400);
    expect(after.a).toBeCloseTo(before.a! + 40, 9);
    expect(after.b).toBeCloseTo(before.b! - 40, 9);
    expect(patches.get('a')?.share).toEqual({ w: 0.5, h: 0.6 });
  });

  it('writes its own axis and keeps the other, so a pane moved across axes keeps both', () => {
    const rows: LayoutItem[] = [
      { id: 'a', placement: { share: { w: 0.5, h: 0.3 } } },
      { id: 'b', placement: { share: { w: 0.5 } } },
    ];
    const { patches } = dragAndRelayout(rows, 'a', 60, { resizeMode: 'neighbor' });
    const a = patches.get('a')?.share as { w: number; h: number };
    expect(a.w).toBeCloseTo(0.6, 9);
    expect(a.h).toBe(0.3);
  });

  it('preserves a bare-number share on the perpendicular axis', () => {
    const { patches } = dragAndRelayout([shared('a', 0.5), shared('b', 0.5)], 'a', 60, {
      resizeMode: 'neighbor',
    });
    expect(patches.get('a')?.share).toEqual({ w: 0.6, h: 0.5 });
  });

  it('leaves the share of a pane dragged to nothing, under the 0px that outranks it', () => {
    const rows: LayoutItem[] = [
      { id: 'a', placement: { share: { w: 0.5, h: 0.3 } } },
      shared('b', 0.5),
    ];
    const { patches } = dragAndRelayout(rows, 'a', -400, { resizeMode: 'neighbor' });
    expect(patches.get('a')).toEqual({ size: { w: 0 } });
  });
});
