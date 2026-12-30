import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { createDragLog, logPlacement } from '../drag-log.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { Affordance, HiddenItem, LayoutItem } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { Store } from '../store/index.js';
import { dispatchStrategyAffordance } from '../test-utils/dispatch-strategy-affordance.js';
import {
  captureSeam,
  commitBury,
  commitReveal,
  coordinatedSeamWriter,
  restorableSeam,
} from './seam-bury.js';
import { REVEAL_ANCHOR } from './strip/handles.js';
import { stripStrategy } from './strip/index.js';

const items: LayoutItem[] = [
  { id: 'a', hints: { minSize: { w: 80, h: 0 } } },
  { id: 'b', hints: { minSize: { w: 80, h: 0 } } },
  { id: 'c', hints: { minSize: { w: 80, h: 0 } } },
];

function seams(options: Record<string, unknown>): Affordance[] {
  return stripStrategy.layout({ items, container: { w: 600, h: 200 }, state: undefined, options })
    .affordances;
}

describe('strip overshoot declaration', () => {
  it("declares a bury that destroys under overshoot: 'destroy'", () => {
    const [first] = seams({ resizeMode: 'neighbor', overshoot: 'destroy' });
    expect(first?.bury).toEqual({ atMin: 'a', atMax: 'b', threshold: 24 });
  });

  it('arms past buryThreshold', () => {
    const [first] = seams({ resizeMode: 'neighbor', overshoot: 'destroy', buryThreshold: 40 });
    expect(first?.bury?.threshold).toBe(40);
  });

  it('declares nothing under the names removed in 3.0', () => {
    for (const old of [{ overshoot: 'join' }, { joinOnOvershoot: true }]) {
      for (const aff of seams({ resizeMode: 'neighbor', ...old })) expect(aff.bury).toBeUndefined();
    }
  });

  it("marks the bury as a hide under overshoot: 'hide'", () => {
    const [first] = seams({ resizeMode: 'neighbor', overshoot: 'hide' });
    expect(first?.bury).toEqual({ atMin: 'a', atMax: 'b', threshold: 24, action: 'hide' });
  });

  it('leaves a pane locked against hiding out of its end of the bury', () => {
    const locked = items.map((it) => (it.id === 'b' ? { ...it, lock: { hide: true } } : it));
    const [first, second] = stripStrategy.layout({
      items: locked,
      container: { w: 600, h: 200 },
      state: undefined,
      options: { resizeMode: 'neighbor', overshoot: 'hide' },
    }).affordances;
    expect(first?.bury).toEqual({ atMin: 'a', threshold: 24, action: 'hide' });
    expect(second?.bury).toEqual({ atMax: 'c', threshold: 24, action: 'hide' });
  });

  it('keeps a hide-locked pane in a bury that destroys', () => {
    const locked = items.map((it) => (it.id === 'b' ? { ...it, lock: { hide: true } } : it));
    const [first] = stripStrategy.layout({
      items: locked,
      container: { w: 600, h: 200 },
      state: undefined,
      options: { resizeMode: 'neighbor', overshoot: 'destroy' },
    }).affordances;
    expect(first?.bury).toEqual({ atMin: 'a', atMax: 'b', threshold: 24 });
  });

  it('declares nothing under redistribute, which has no single victim', () => {
    for (const aff of seams({ overshoot: 'hide' })) expect(aff.bury).toBeUndefined();
  });

  it('is in the config spec', () => {
    expect(stripStrategy.configSpec?.overshoot).toEqual(['destroy', 'hide']);
  });
});

const ROOT = asNodeId('root');

/** Three panes in a 600px neighbor strip: a sidebar at 200, the rest filling. */
function seed(overshoot: 'destroy' | 'hide', store = new Store()) {
  store.registerNode(
    createNode({
      id: ROOT,
      container: { strategyId: 'strip', config: { resizeMode: 'neighbor', fill: true, overshoot } },
    }),
  );
  for (const id of ['side', 'editor', 'panel']) {
    store.registerNode(
      createNode({
        id: asNodeId(id),
        parentId: ROOT,
        hints: { minSize: { w: 80, h: 0 } },
        ...(id === 'side' ? { placement: { size: { w: 200 } } } : {}),
      }),
    );
    store.showNode(asNodeId(id));
  }
  return store;
}

const layoutOf = (store: Store) =>
  runStrategyForContainer(store, ROOT, { w: 600, h: 100 }, stripStrategy, undefined);
const widths = (store: Store) =>
  Object.fromEntries([...layoutOf(store).placements].map(([id, r]) => [id, r.w]));
const seamAfter = (store: Store, id: string) =>
  layoutOf(store).affordances.find((a) => a.childId === id) as Affordance;

/** Drags `side`'s seam left to its floor, the way the gesture leaves the row
 *  when it arms. */
function dragToFloor(store: Store): void {
  const aff = seamAfter(store, 'side');
  dispatchStrategyAffordance(stripStrategy, {
    event: { affordanceId: aff.id, kind: 'drag', payload: { dx: -500, dy: 0 } },
    affordance: aff,
    store,
    parentId: ROOT,
    container: { w: 600, h: 100 },
    options: store.getNode(ROOT)?.container?.config as Record<string, unknown>,
    items: store
      .getChildren(ROOT)
      .filter((n) => n.lifecycle.state === 'visible')
      .map(nodeToLayoutItem),
  });
}

describe('commitBury', () => {
  it('refuses a fresh seam without an overshoot action', () => {
    const store = seed('destroy');
    const side = asNodeId('side');
    store.updateContainerConfig(ROOT, { overshoot: undefined });

    expect(commitBury(store, seamAfter(store, 'side'), side)).toBe(false);
    expect(store.truth.getNode(side)?.lifecycle.state).toBe('visible');
  });

  it.each(['destroy', 'hide'] as const)(
    'refuses a stale %s action after the victim leaves the strip',
    (action) => {
      const store = seed(action);
      const side = asNodeId('side');
      const next = asNodeId('next');
      const aff = seamAfter(store, 'side');
      store.registerNode(createNode({ id: next, container: { strategyId: 'strip', config: {} } }));
      store.moveNode(side, next);

      expect(commitBury(store, aff, side)).toBe(false);
      expect(store.truth.getNode(side)?.membership?.parentId).toBe(next);
      expect(store.truth.getNode(side)?.lifecycle.state).toBe('visible');
    },
  );

  it.each(['root', 'side', 'leaf'])('refuses destroy when %s acquires a relevant lock', (name) => {
    const store = seed('destroy');
    const side = asNodeId('side');
    store.ensureContainer(side, 'strip', {});
    store.registerNode(createNode({ id: asNodeId('leaf'), parentId: side }));
    const aff = seamAfter(store, 'side');
    store.setLock(asNodeId(name), name === 'root' ? { arrange: true } : { destroy: true });

    expect(commitBury(store, aff, side)).toBe(false);
    expect(store.truth.getNode(side)?.lifecycle.state).toBe('visible');
    expect(store.truth.getNode(asNodeId('leaf'))?.membership?.parentId).toBe(side);
  });

  it('restores only the drag axis and keeps unchanged scalar shares scalar', () => {
    const store = seed('hide');
    const side = asNodeId('side');
    const editor = asNodeId('editor');
    const panel = asNodeId('panel');
    store.patchPlacement(side, { size: { w: 200, h: 80 }, share: 2 });
    store.patchPlacement(editor, { share: 4 });
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);
    store.patchPlacement(side, { size: { w: 80, h: 120 }, share: { w: 1, h: 2 } });
    store.patchPlacement(editor, { share: { w: 3, h: 5 } });
    store.patchPlacement(panel, { size: { w: 300, h: 32 } });

    expect(
      commitBury(store, aff, side, before, undefined, new Set([side, editor]), new Set([panel])),
    ).toBe(true);
    expect(store.getPlacement(side)).toMatchObject({ size: { w: 200, h: 120 }, share: 2 });
    expect(store.getPlacement(editor).share).toEqual({ w: 4, h: 5 });
    expect(store.getPlacement(panel).size).toEqual({ h: 32 });
  });

  it('does not restore a replacement pane sharing a captured ID', () => {
    const store = seed('hide');
    const side = asNodeId('side');
    const panel = asNodeId('panel');
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);
    store.unregisterNode(panel);
    store.registerNode(createNode({ id: panel, parentId: ROOT, placement: { size: { w: 45 } } }));
    store.showNode(panel);

    expect(commitBury(store, aff, side, before, undefined, new Set([panel]))).toBe(true);
    expect(store.getPlacement(panel).size).toEqual({ w: 45 });
  });

  it.each([
    [200, false],
    [300, false],
    [200, true],
    [300, true],
  ] as const)(
    'honors the preceding owner’s width of %i during a seam hide with drag logs %s',
    (width, tracked) => {
      const store = seed('hide');
      const side = asNodeId('side');
      const editor = asNodeId('editor');
      const panel = asNodeId('panel');
      const host = new ContainerHost(store, ROOT, new Map([['strip', stripStrategy as never]]));
      store.patchPlacement(editor, { size: { w: 150, h: 70 } });
      store.patchPlacement(panel, { size: { w: 250, h: 70 }, share: { w: 2 }, marker: 'old' });
      const aff = seamAfter(store, 'side');
      const before = captureSeam(store, aff);
      const log = createDragLog();
      for (const [id, patch] of [
        [editor, { size: { w: 200, h: 70 } }],
        [panel, { size: { w: 200, h: 70 }, share: { w: 1 } }],
      ] as const) {
        logPlacement(log, id, store.truth.getNode(id)!.lifecycle, store.getPlacement(id), patch, {
          hold: false,
        });
        store.patchPlacement(id, patch);
      }
      host.registerPlacementControl(editor, (bag) => {
        store.patchPlacement(editor, bag);
        store.patchPlacement(panel, { size: { w: width, h: 100 }, share: { w: 3 }, marker: 'new' });
      });
      host.registerPlacementControl(panel, (bag) => store.patchPlacement(panel, bag));
      const write = coordinatedSeamWriter((id, patch, opts) =>
        host.writePlacement(id, patch, aff.id, opts),
      );

      const restore = tracked ? restorableSeam(store, aff, before, [log]) : before;
      expect(commitBury(store, aff, side, restore, write, new Set([editor, panel]))).toBe(true);
      expect(store.getPlacement(panel)).toMatchObject({
        size: { w: width === 200 ? 250 : width, h: 100 },
        share: { w: 3 },
        marker: 'new',
      });
      host.destroy();
    },
  );

  it('destroys the victim of a bury', () => {
    const store = seed('destroy');
    const aff = seamAfter(store, 'side');
    commitBury(store, aff, asNodeId('side'));
    expect(store.getNode(asNodeId('side'))).toBeUndefined();
  });

  it('hides the victim of a hide and lets the rest take its space', () => {
    const store = seed('hide');
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);
    dragToFloor(store);
    expect(widths(store).side).toBe(80);
    commitBury(store, aff, asNodeId('side'), before);
    expect(store.getNode(asNodeId('side'))?.lifecycle.state).toBe('hidden');
    expect(widths(store)).toEqual({ editor: 300, panel: 300 });
  });

  it('remembers the size the pane had before the gesture, for showNode', () => {
    const store = seed('hide');
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);
    dragToFloor(store);
    commitBury(store, aff, asNodeId('side'), before);
    store.showNode(asNodeId('side'));
    expect(widths(store)).toEqual({ side: 200, editor: 200, panel: 200 });
  });

  it('hides without restoring anything when nothing was captured', () => {
    const store = seed('hide');
    const aff = seamAfter(store, 'side');
    dragToFloor(store);
    commitBury(store, aff, asNodeId('side'));
    store.showNode(asNodeId('side'));
    expect(widths(store).side).toBe(80);
  });

  it('restores live sizes when publication is delayed', () => {
    const store = seed('hide', new Store({ throttle: { notifyMs: 32 } }));
    const side = asNodeId('side');
    store.flushNow();
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);

    store.patchPlacement(side, { size: { w: 80 } });
    expect(store.getNode(side)?.membership?.placement.size).toEqual({ w: 200 });
    expect(store.truth.getNode(side)?.membership?.placement.size).toEqual({ w: 80 });

    commitBury(store, aff, side, before);
    expect(store.truth.getNode(side)?.membership?.placement.size).toEqual({ w: 200 });
    expect(store.truth.getNode(side)?.lifecycle.state).toBe('hidden');
  });

  it('leaves every pane alone when a later restoration is locked', () => {
    const store = seed('hide');
    const side = asNodeId('side');
    const panel = asNodeId('panel');
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);
    store.patchPlacement(side, { size: { w: 80 } });
    store.patchPlacement(panel, { size: { w: 280 } });
    store.setLock(panel, { resize: true });

    commitBury(store, aff, side, before);
    expect(store.getPlacement(side)?.size).toEqual({ w: 80 });
    expect(store.getPlacement(panel)?.size).toEqual({ w: 280 });
    expect(store.getNode(side)?.lifecycle.state).toBe('visible');
  });

  it('leaves an independently edited hidden sibling alone', () => {
    const store = seed('hide');
    const side = asNodeId('side');
    const panel = asNodeId('panel');
    store.hideNode(panel);
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);
    store.patchPlacement(side, { size: { w: 80 } });
    store.patchPlacement(panel, { size: { w: 400 } });

    commitBury(store, aff, side, before, undefined, new Set([side]));
    expect(store.getPlacement(side)?.size).toEqual({ w: 200 });
    expect(store.getPlacement(panel)?.size).toEqual({ w: 400 });
  });

  it('is one transaction', () => {
    const store = seed('hide');
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);
    dragToFloor(store);
    let begins = 0;
    store.events.on('transaction.begin', () => begins++);
    commitBury(store, aff, asNodeId('side'), before);
    expect(begins).toBe(1);
  });

  it('hides a destroy-locked pane, since nothing is destroyed', () => {
    const store = seed('hide');
    store.setLock(asNodeId('side'), { destroy: true });
    commitBury(store, seamAfter(store, 'side'), asNodeId('side'));
    expect(store.getNode(asNodeId('side'))?.lifecycle.state).toBe('hidden');
  });
});

/** `a` and `c` filling 600px, with whatever is hidden around them. */
function withHidden(hidden: HiddenItem[], options: Record<string, unknown> = {}) {
  return stripStrategy.layout({
    items: [items[0]!, items[2]!],
    container: { w: 600, h: 200 },
    state: undefined,
    options: { resizeMode: 'neighbor', fill: true, overshoot: 'hide', ...options },
    hidden,
  });
}

const handles = (affordances: Affordance[]) => affordances.filter((a) => a.reveal);

describe('strip reveal handles', () => {
  it('puts a handle where a hidden middle pane would open, beside the seam before it', () => {
    const { affordances, placements } = withHidden([{ id: 'b', before: 1 }]);
    expect(handles(affordances)).toEqual([
      {
        id: 'reveal-x-b',
        kind: 'resize-x',
        rect: { x: placements.get('c')!.x + 2, y: 0, z: 0, w: 4, h: 200 },
        cursor: 'ew-resize',
        label: 'show',
        childId: 'b',
        [REVEAL_ANCHOR]: 'a',
        reveal: { id: 'b', threshold: 24, direction: 1 },
      },
    ]);
  });

  it('starts a hidden first pane at the head of the row', () => {
    const [handle] = handles(withHidden([{ id: 'z', before: 0 }]).affordances);
    expect(handle?.rect.x).toBe(0);
    expect(handle?.reveal?.direction).toBe(1);
  });

  it('opens a hidden last pane back from the end of a full row', () => {
    const [handle] = handles(withHidden([{ id: 'z', before: 2 }]).affordances);
    expect(handle?.rect.x).toBe(596);
    expect(handle?.reveal?.direction).toBe(-1);
  });

  it.each([
    ['squeeze', 300],
    ['scroll', 400],
  ])('fits trailing reveal handles to the reachable %s edge', (overflowMode, edge) => {
    const result = stripStrategy.layout({
      items: ['a', 'b'].map((id) => ({ id, hints: { minSize: { w: 200, h: 0 } } })),
      container: { w: 300, h: 100 },
      state: undefined,
      options: { fill: true, resizeMode: 'neighbor', overshoot: 'hide', overflowMode },
      hidden: [{ id: 'trailing', before: 2 }],
    });
    expect(result.placements.get('b')).toMatchObject({ x: 200, w: 200 });
    const [handle] = handles(result.affordances);
    expect(handle?.rect).toMatchObject({ x: edge - 4, w: 4 });
    expect(handle?.reveal?.direction).toBe(-1);
  });

  it('keeps hidden slot order around a narrow trailing pane', () => {
    const result = stripStrategy.layout({
      items: [100, 4].map((w, id) => ({ id: String(id), placement: { size: { w } } })),
      container: { w: 104, h: 100 },
      state: undefined,
      options: { resizeMode: 'neighbor', overshoot: 'hide' },
      hidden: [
        { id: 'middle', before: 1 },
        { id: 'trailing', before: 2 },
      ],
    });
    expect(handles(result.affordances).map(({ childId, rect }) => [childId, rect.x])).toEqual([
      ['middle', 90],
      ['trailing', 94],
    ]);
  });

  it('opens a hidden last pane forward when the row stops short of the container', () => {
    const { affordances, placements } = withHidden([{ id: 'z', before: 2 }], {
      fill: false,
      defaultItemSize: 100,
    });
    const c = placements.get('c')!;
    const [handle] = handles(affordances);
    expect(handle?.rect.x).toBe(c.x + c.w);
    expect(handle?.reveal?.direction).toBe(1);
  });

  it('sets two panes hidden in the same slot side by side', () => {
    const { affordances, placements } = withHidden([
      { id: 'b1', before: 1 },
      { id: 'b2', before: 1 },
    ]);
    const at = placements.get('c')!.x;
    expect(handles(affordances).map((a) => [a.id, a.rect.x])).toEqual([
      ['reveal-x-b1', at + 2],
      ['reveal-x-b2', at + 6],
    ]);
  });

  it('keeps neighboring hidden slots independently reachable', () => {
    const result = stripStrategy.layout({
      items: [100, 4, 100].map((w, id) => ({ id: String(id), placement: { size: { w } } })),
      container: { w: 204, h: 100 },
      state: undefined,
      options: { resizeMode: 'neighbor', overshoot: 'hide' },
      hidden: [
        { id: 'one', before: 1 },
        { id: 'two', before: 1 },
        { id: 'three', before: 2 },
      ],
    });
    const rects = handles(result.affordances).map((a) => a.rect);
    expect(rects).toHaveLength(3);
    expect(rects[0]!.x + rects[0]!.w).toBeLessThanOrEqual(rects[1]!.x);
    expect(rects[1]!.x + rects[1]!.w).toBeLessThanOrEqual(rects[2]!.x);
  });

  it('runs down a column as reveal-y', () => {
    const { affordances, placements } = withHidden([{ id: 'b', before: 1 }], { axis: 'y' });
    const [handle] = handles(affordances);
    expect(handle?.id).toBe('reveal-y-b');
    expect(handle?.kind).toBe('resize-y');
    expect(handle?.cursor).toBe('ns-resize');
    expect(handle?.rect).toEqual({ x: 0, y: placements.get('c')!.y + 2, z: 0, w: 600, h: 4 });
  });

  it('uses the bury threshold', () => {
    const [handle] = handles(
      withHidden([{ id: 'b', before: 1 }], { buryThreshold: 40 }).affordances,
    );
    expect(handle?.reveal?.threshold).toBe(40);
  });

  it('offers a way back when every pane is hidden', () => {
    const result = stripStrategy.layout({
      items: [],
      container: { w: 600, h: 200 },
      state: undefined,
      options: { resizeMode: 'neighbor', overshoot: 'hide' },
      hidden: [{ id: 'b', before: 0 }],
    });
    expect(handles(result.affordances).map((a) => [a.rect.x, a.reveal?.direction])).toEqual([
      [0, 1],
    ]);
  });

  it('leaves the seams between visible panes as they were', () => {
    const plain = withHidden([]).affordances;
    const seamsOnly = withHidden([{ id: 'b', before: 1 }]).affordances.filter((a) => !a.reveal);
    expect(seamsOnly).toEqual(plain);
  });

  it.each([
    ['a bury that destroys', { overshoot: 'destroy' }],
    ['no overshoot at all', { overshoot: undefined }],
    ['redistribute', { resizeMode: 'redistribute' }],
    ['resizable: false', { resizable: false }],
  ])('emits none under %s', (_, options) => {
    expect(handles(withHidden([{ id: 'b', before: 1 }], options).affordances)).toEqual([]);
  });
});

describe('a hidden pane in a store', () => {
  it('reaches the strip through the adapter, in child order', () => {
    const store = seed('hide');
    store.hideNode(asNodeId('editor'));
    const [handle] = handles(layoutOf(store).affordances);
    expect(handle?.reveal).toEqual({ id: 'editor', threshold: 24, direction: 1 });
    expect(handle?.rect.x).toBe(layoutOf(store).placements.get(asNodeId('panel'))!.x + 2);
  });

  it('publishes a visibility-only reveal handle for a resize-locked pane', () => {
    const store = seed('hide');
    const side = asNodeId('side');
    store.setLock(side, { resize: true });
    store.hideNode(side);
    const host = new ContainerHost(store, ROOT, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 600, h: 200 });
    const handle = host.layout().affordances.find((a) => a.reveal?.id === side);
    expect(handle).toBeDefined();
    commitReveal(store, handle!);
    expect(store.getNode(side)?.lifecycle.state).toBe('visible');
    host.destroy();
  });

  it('comes back at the size it had when a committed reveal shows it', () => {
    const store = seed('hide');
    const aff = seamAfter(store, 'side');
    const before = captureSeam(store, aff);
    dragToFloor(store);
    commitBury(store, aff, asNodeId('side'), before);
    const [handle] = handles(layoutOf(store).affordances);
    commitReveal(store, handle!);
    expect(store.getNode(asNodeId('side'))?.lifecycle.state).toBe('visible');
    expect(widths(store).side).toBe(200);
    expect(handles(layoutOf(store).affordances)).toEqual([]);
  });

  it('shows nothing for a seam that reveals nothing', () => {
    const store = seed('hide');
    store.hideNode(asNodeId('side'));
    commitReveal(store, seamAfter(store, 'editor'));
    expect(store.getNode(asNodeId('side'))?.lifecycle.state).toBe('hidden');
  });
});

it('opens a trailing reveal back from the longest pane of an overlapped scrolling row', () => {
  const { affordances, overflow } = stripStrategy.layout({
    items: [
      { id: 'long', placement: { size: { w: 120 } } },
      { id: 'short', placement: { size: { w: 10 } } },
    ],
    container: { w: 100, h: 100 },
    state: undefined,
    options: { overflowMode: 'scroll', gap: -40, resizeMode: 'neighbor', overshoot: 'hide' },
    hidden: [{ id: 'side', before: 2 }],
  });
  const { rect, reveal } = affordances.find((a) => a.reveal)!;
  expect(reveal?.direction).toBe(-1);
  expect(rect.x + rect.w).toBeLessThanOrEqual(100 + overflow!.w);
});
