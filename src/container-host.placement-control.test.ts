import { describe, expect, it, vi } from 'vitest';
import { collapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost, type PlacementChange } from './container-host/index.js';
import { createDragLog, dragResized, logPlacement, undoDrag } from './drag-log.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { pageStrategy } from './layout/page.js';
import { HAND_OFF_COMMITTED_PLACEMENT } from './layout/placement-proposal.js';
import { captureSeam, commitBury, coordinatedSeamWriter } from './layout/seam-bury.js';
import { stripStrategy } from './layout/strip/index.js';
import { bow, type Pass, swell, tilt, warp } from './layout/warp.js';
import { layoutItem, layoutRow, UNHOSTED } from './layout-node-adapter.js';
import type { LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { layoutTree } from './nuts/tree-scenarios/layout-tree.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';
import { captureTrialInputs, runTrial, trialInputsCurrent } from './store/trial.js';
import { FakeClock } from './test-utils/fake-clock.js';

const REGISTRY: StrategyRegistry = new Map([['stack', stripStrategy as never]]);
const Z = asNodeId('z');
const P1 = asNodeId('p1');
const P2 = asNodeId('p2');

function build(config: Record<string, unknown> = {}): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'stack',
        config: { axis: 'y', fill: true, resizable: true, ...config },
      },
      id: Z,
    }),
  );
  for (const id of ['p1', 'p2']) {
    const nid = asNodeId(id);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: Z }));
    s.showNode(nid);
  }
  return s;
}

function host(store: Store): ContainerHost {
  const h = new ContainerHost(store, Z, REGISTRY);
  h.setViewport({ w: 200, h: 400 });
  return h;
}

const sizeOf = (s: Store, id: NodeId): unknown =>
  (s.getNode(id)?.membership?.placement as { size?: { h?: number } } | undefined)?.size?.h;

/** Drag p1's bottom gutter down by `dy`. */
function drag(h: ContainerHost, dy: number): void {
  h.dispatchAffordance({ affordanceId: 'resize-y-p1', kind: 'drag', payload: { dx: 0, dy } });
}

describe('controlled placement', () => {
  it.each([0, -0])('ignores equivalent controlled placement proposals (height %s)', (hValue) => {
    const store = build();
    store.patchPlacement(P1, { size: { h: 0, w: 120 } });
    const strategy: LayoutStrategy = {
      name: 'equivalent size',
      layout: () => ({
        placements: new Map(),
        affordances: [{ id: 'resize', kind: 'click', rect: { x: 0, y: 0, z: 0, w: 2, h: 2 } }],
      }),
      dispatchAffordance: () => [{ id: P1, patch: { size: { w: 120, h: hValue } } }],
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    const commit = vi.fn();
    const written = new Set<NodeId>();
    h.registerPlacementControl(P1, commit);
    h.dispatchAffordance({ affordanceId: 'resize', kind: 'click', payload: {} }, written);
    expect(commit).not.toHaveBeenCalled();
    expect(written.size).toBe(0);
    h.destroy();
  });

  it.each([false, true])(
    'restores acknowledged answers and preserves independent edits (%s)',
    (acknowledged) => {
      const store = build();
      const h = host(store);
      const log = createDragLog();
      store.patchPlacement(P1, { size: { h: 100 } });
      const offers: PlacementChange[] = [];
      h.registerPlacementControl(P1, (_, change) => offers.push(change));
      for (const dy of [40, 60]) {
        h.dispatchAffordance(
          { affordanceId: 'resize-y-p1', kind: 'drag', payload: { dx: 0, dy } },
          undefined,
          undefined,
          undefined,
          undefined,
          log,
        );
      }
      expect(offers).toHaveLength(2);
      if (acknowledged) {
        for (const [index, height] of [130, 150].entries()) {
          const answer = { size: { h: height } };
          offers[index]!.acknowledge?.(answer);
          store.patchPlacement(P1, answer);
        }
      } else {
        store.patchPlacement(P1, { size: { h: 200 } });
      }
      expect(undoDrag(store, Z, log)).toBe(true);
      expect(store.getPlacement(P1).size).toEqual({ h: acknowledged ? 100 : 200 });
      h.destroy();
    },
  );

  it('ignores a queued direct write after the host is destroyed', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);

    h.destroy();
    h.writePlacement(P1, { size: { h: 50 } }, 'custom');

    expect(commit).not.toHaveBeenCalled();
    expect(s.getPlacement(P1)).toEqual({});
  });

  it('rolls back both uncontrolled writes and a placement owner’s writes on error', () => {
    const store = build({ resizeMode: 'neighbor' });
    const h = host(store);
    h.registerPlacementControl(P2, (placement) => {
      store.patchPlacement(P2, placement);
      throw new Error('declined the resize');
    });
    expect(() => drag(h, 10)).toThrow('declined the resize');
    expect(store.getPlacement(P1)).toEqual({});
    expect(store.getPlacement(P2)).toEqual({});
    h.destroy();
  });

  it('keeps a replacement pane’s placement owner and measurement', () => {
    const store = build();
    const h = host(store);
    h.registerPlacementControl(P1, vi.fn());
    h.setNaturalSize(P1, { w: 30, h: 30 });
    const replacement = vi.fn();
    store.events.on('node.unregistered', ({ id }) => {
      if (id !== P1) return;
      store.registerNode(createNode({ id, parentId: Z }));
      store.showNode(id);
      h.registerPlacementControl(id, replacement);
      h.setNaturalSize(id, { w: 60, h: 60 });
    });
    store.unregisterNode(P1);
    h.writePlacement(P1, { size: { h: 44 } }, 'replacement');
    expect(h.naturalSize(P1)).toEqual({ w: 60, h: 60 });
    expect(replacement).toHaveBeenCalledOnce();
    expect(store.getPlacement(P1)).toEqual({});
    h.destroy();
  });

  it('preserves JSON metadata keys in controlled placement patches', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);

    h.writePlacement(P1, { ['__proto__']: { label: 'metadata' } }, 'custom');

    expect(commit).toHaveBeenCalledWith(
      { ['__proto__']: { label: 'metadata' } },
      { affordanceId: 'custom', parentId: Z },
    );
    const next = commit.mock.calls[0]?.[0];
    expect(Object.hasOwn(next, '__proto__')).toBe(true);
    expect(Object.getPrototypeOf(next)).toBe(Object.prototype);
    h.destroy();
  });

  it('ignores writes through a retained host after the pane changes parents', async () => {
    const s = build();
    const h = host(s);
    const other = asNodeId('other');
    s.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);

    s.moveNode(P1, other);
    h.writePlacement(P1, { size: { h: 50 } }, 'custom');
    await Promise.resolve();
    h.writePlacement(P1, { size: { h: 60 } }, 'custom');

    expect(commit).not.toHaveBeenCalled();
    expect(sizeOf(s, P1)).toBeUndefined();
    h.destroy();
  });

  it('preserves a mounted placement owner when its pane makes a synchronous round trip', async () => {
    const s = build();
    const h = host(s);
    const other = asNodeId('other');
    s.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);

    s.moveNode(P1, other);
    s.moveNode(P1, Z, 0);
    await Promise.resolve();
    drag(h, 50);

    expect(commit).toHaveBeenCalledTimes(1);
    expect(sizeOf(s, P1)).toBeUndefined();
    h.destroy();
  });

  it('applies both validated sizes when the first write locks the second pane', () => {
    const s = build({ resizeMode: 'neighbor' });
    const h = host(s);
    s.events.on('node.placementChanged', ({ id }) => {
      if (id === P1) s.setLock(P2, { resize: true });
    });

    expect(() => drag(h, 50)).not.toThrow();
    expect(sizeOf(s, P1)).toBe(250);
    expect(sizeOf(s, P2)).toBe(150);
    expect(s.isLocked(P2, 'resize')).toBe(true);
    drag(h, 30);
    expect(sizeOf(s, P1)).toBe(250);
    expect(sizeOf(s, P2)).toBe(150);
    h.destroy();
  });

  it.each(['locking', 'moving', 'replacing'] as const)(
    'drops a queued proposal after an earlier placement owner changes its sibling by %s it',
    (change) => {
      const s = build({ resizeMode: 'neighbor' });
      const h = host(s);
      const other = asNodeId('other');
      s.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
      const commit = vi.fn();
      const replacement = vi.fn();
      h.registerPlacementControl(P2, commit);
      h.registerPlacementControl(P1, (placement) => {
        s.patchPlacement(P1, placement);
        if (change === 'locking') s.setLock(P2, { resize: true });
        else if (change === 'moving') s.moveNode(P2, other);
        else h.registerPlacementControl(P2, replacement);
      });
      const written = new Set<NodeId>();

      h.dispatchAffordance(
        { affordanceId: 'resize-y-p1', kind: 'drag', payload: { dy: 50 } },
        written,
      );

      expect(written).toEqual(new Set([P1]));
      expect(sizeOf(s, P1)).toBe(250);
      expect(commit).not.toHaveBeenCalled();
      expect(replacement).not.toHaveBeenCalled();
      h.destroy();
    },
  );
  it('validates controlled direct writes before calling their owner', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);
    expect(() => h.writePlacement(P1, { pinned: 0 }, 'custom')).toThrow(/pinned/);
    s.setLock(P1, { resize: true });
    expect(() => h.writePlacement(P1, { size: { h: 40 } }, 'custom')).toThrow();
    expect(commit).not.toHaveBeenCalled();
    h.destroy();
  });

  it('keeps the latest registration when an identical earlier one tears down', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    const old = h.registerPlacementControl(P1, commit);
    h.registerPlacementControl(P1, commit);
    old();

    drag(h, 50);

    expect(commit).toHaveBeenCalledTimes(1);
    expect(sizeOf(s, P1)).toBeUndefined();
    h.destroy();
  });

  it('does not call a removed placement owner after reusing a child ID', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);
    s.unregisterNode(P1);
    s.registerNode(createNode({ id: P1, parentId: Z }));
    s.showNode(P1);

    h.writePlacement(P1, { size: { h: 30 } }, 'custom');

    expect(commit).not.toHaveBeenCalled();
    expect(sizeOf(s, P1)).toBe(30);
    h.destroy();
  });

  it('hands the host the placement a gutter drag would have written', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);

    drag(h, 50);

    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]?.[0]).toEqual({ size: { h: 250 } });
    expect(commit.mock.calls[0]?.[1]).toEqual({ affordanceId: 'resize-y-p1', parentId: Z });
    h.destroy();
  });

  it('restores a controlled size before the host publishes its deferred seam resize', () => {
    const s = build({ resizeMode: 'neighbor', overshoot: 'hide' });
    s.patchPlacement(P1, { size: { h: 200 } });
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);
    const aff = h.layout().affordances.find((a) => a.id === 'resize-y-p1')!;
    const before = captureSeam(s, aff);
    const written = new Set<NodeId>();

    h.dispatchAffordance(
      { affordanceId: aff.id, kind: 'drag', payload: { dx: 0, dy: -50 } },
      written,
    );
    expect(sizeOf(s, P1)).toBe(200);
    expect(commit.mock.calls[0]?.[0]).toMatchObject({ size: { h: 150 } });

    commitBury(s, aff, P1, before, (id, patch) => h.writePlacement(id, patch, aff.id), written);
    expect(commit.mock.calls[1]?.[0]).toMatchObject({ size: { h: 200 } });
    expect(s.getNode(P1)?.lifecycle.state).toBe('hidden');
    h.destroy();
  });

  it('tells the first observer of both restorations and the hide, so the locks it adds undo neither', () => {
    const s = build({ resizeMode: 'neighbor', overshoot: 'hide' });
    s.patchPlacement(P1, { size: { h: 200 } });
    s.patchPlacement(P2, { size: { h: 200 } });
    const h = host(s);
    const aff = h.layout().affordances.find((item) => item.id === 'resize-y-p1')!;
    const before = captureSeam(s, aff);
    s.patchPlacement(P1, { size: { h: 100 } });
    s.patchPlacement(P2, { size: { h: 300 } });
    const seen = vi.fn();
    s.events.on('node.placementChanged', ({ id }) => {
      if (id !== P1) return;
      seen(s.truth.getNode(P1)?.lifecycle.state);
      s.setLock(P1, { hide: true });
      s.setLock(P2, { resize: true });
    });

    commitBury(s, aff, P1, before, undefined, new Set([P1, P2]));

    expect(seen).toHaveBeenCalledWith('hidden');
    expect([s.isLocked(P1, 'hide'), s.isLocked(P2, 'resize')]).toEqual([true, true]);
    expect(s.truth.getNode(P1)?.lifecycle.state).toBe('hidden');
    expect(s.getPlacement(P1).size).toEqual({ h: 200 });
    expect(s.getPlacement(P2).size).toEqual({ h: 200 });
    h.destroy();
  });

  it('does not write the store, so the host is the only writer', () => {
    const s = build();
    const h = host(s);
    h.registerPlacementControl(P1, () => {});
    const writes = vi.fn();
    s.events.on('node.placementChanged', writes);

    drag(h, 50);

    expect(sizeOf(s, P1)).toBeUndefined();
    expect(writes).not.toHaveBeenCalled();
    h.destroy();
  });

  it('keeps the pin in a controlled proposal without patching it in the store', () => {
    const s = build();
    s.setPinned(P1, 0);
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);
    drag(h, 50);
    expect(commit).toHaveBeenCalledWith(
      { pinned: true, size: { h: 250 } },
      { affordanceId: 'resize-y-p1', parentId: Z },
    );
    expect(s.getPlacement(P1)).toEqual({ pinned: true });
  });

  it('still commits normally for an uncontrolled child', () => {
    const s = build();
    const h = host(s);

    drag(h, 50);

    expect(sizeOf(s, P1)).toBe(250);
    h.destroy();
  });

  it('hands the host exactly what an uncontrolled store would have held', () => {
    // A controlled child that disagreed with an uncontrolled one would make the
    // clamped extent depend on who owns placement, which it must not.
    const controlled = build();
    const hc = host(controlled);
    let handed: unknown;
    hc.registerPlacementControl(P1, (next) => {
      handed = next;
    });
    drag(hc, 10_000);

    const uncontrolled = build();
    const hu = host(uncontrolled);
    drag(hu, 10_000);

    expect(handed).toEqual({ size: { h: sizeOf(uncontrolled, P1) } });
    hc.destroy();
    hu.destroy();
  });

  it('notifies both panes of a neighbor-mode drag and writes neither', () => {
    const s = build({ resizeMode: 'neighbor' });
    const h = host(s);
    const one = vi.fn();
    const two = vi.fn();
    h.registerPlacementControl(P1, one);
    h.registerPlacementControl(P2, two);

    drag(h, 50);

    expect(one).toHaveBeenCalledTimes(1);
    expect(two).toHaveBeenCalledTimes(1);
    expect(one.mock.calls[0]?.[0]).toEqual({ size: { h: 250 } });
    expect(two.mock.calls[0]?.[0]).toEqual({ size: { h: 150 } });
    expect(sizeOf(s, P1)).toBeUndefined();
    expect(sizeOf(s, P2)).toBeUndefined();
    h.destroy();
  });

  it('diverts the controlled pane and still writes its uncontrolled sibling', () => {
    const s = build({ resizeMode: 'neighbor' });
    const h = host(s);
    const one = vi.fn();
    h.registerPlacementControl(P1, one);

    drag(h, 50);

    expect(one.mock.calls[0]?.[0]).toEqual({ size: { h: 250 } });
    expect(sizeOf(s, P1)).toBeUndefined();
    expect(sizeOf(s, P2)).toBe(150);
    h.destroy();
  });

  it('holds the rendered size of a locked pane during a neighbor resize', () => {
    const s = build({ resizeMode: 'neighbor' });
    const p3 = asNodeId('p3');
    s.registerNode(createNode({ id: p3, parentId: Z, lock: { resize: true } }));
    s.showNode(p3);
    for (const id of [P1, P2, p3]) s.setHints(id, { preferredSize: { w: 200, h: 100 } });
    const h = host(s);
    const before = h.layout().placements;
    expect(h.layout().affordances.find((a) => a.id === 'resize-y-p1')?.affects).toEqual([P1, P2]);
    const writes = vi.fn();
    s.events.on('node.placementChanged', writes);
    drag(h, 10);
    expect(writes).toHaveBeenCalledTimes(3);
    expect(h.layout().placements.get(p3)?.h).toBe(before.get(p3)?.h);
    expect(sizeOf(s, p3)).toBe(100);
    expect(sizeOf(s, P1)).toBe(110);
    expect(sizeOf(s, P2)).toBe(90);
    h.destroy();
  });

  it('refuses a seam drag that needs a hold from a locked placement owner', () => {
    const s = build({ resizeMode: 'neighbor' });
    const locked = asNodeId('locked');
    s.registerNode(createNode({ id: locked, parentId: Z, lock: { resize: true } }));
    s.showNode(locked);
    for (const id of [P1, P2, locked]) s.setHints(id, { preferredSize: { w: 200, h: 100 } });
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(locked, commit);
    const before = h.layout().placements;

    drag(h, 10);

    expect(h.layout().placements).toEqual(before);
    for (const id of [P1, P2, locked]) expect(sizeOf(s, id)).toBeUndefined();
    expect(commit).not.toHaveBeenCalled();
    h.destroy();
  });

  it('redistributes a seam drag around a locked fill pane', () => {
    const s = build();
    const p3 = asNodeId('p3');
    s.registerNode(createNode({ id: p3, parentId: Z }));
    s.showNode(p3);
    s.patchPlacement(P1, { size: { h: 100 } });
    s.setLock(P2, { resize: true });
    const h = host(s);

    expect(h.layout().placements.get(P2)?.h).toBe(150);
    drag(h, 20);

    const after = h.layout().placements;
    expect(after.get(P1)?.h).toBe(120);
    expect(after.get(P2)?.h).toBe(150);
    expect(after.get(p3)?.h).toBe(130);
    h.destroy();
  });

  it('a drag that changes nothing notifies nobody', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P1, commit);

    drag(h, 0);

    expect(commit).not.toHaveBeenCalled();
    h.destroy();
  });

  it('unregistering restores uncontrolled commits', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    const off = h.registerPlacementControl(P1, commit);
    off();

    drag(h, 50);

    expect(commit).not.toHaveBeenCalled();
    expect(sizeOf(s, P1)).toBe(250);
    h.destroy();
  });

  it('reverts a key the gesture added rather than leaving it behind', () => {
    // `writeSize` adds `size` to a bag that had none. Restoring the prior bag
    // means deleting the key, not writing a stale value over it.
    const s = build();
    s.patchPlacement(P1, { tag: 'keep' });
    const h = host(s);
    h.registerPlacementControl(P1, () => {});

    drag(h, 50);

    expect(s.getNode(P1)?.membership?.placement).toEqual({ tag: 'keep' });
    h.destroy();
  });
});

it('asks a placement owner after the hide and restorations, and undoes them all if it throws', () => {
  const store = build({ axis: 'y', resizeMode: 'neighbor', overshoot: 'hide' });
  const third = asNodeId('third');
  const owner = asNodeId('controlled');
  for (const id of [owner, third]) {
    store.registerNode(createNode({ id, parentId: Z, focus: id === third }));
    store.showNode(id);
  }
  for (const [id, h] of [
    [P1, 200],
    [P2, 0],
    [owner, 0],
    [third, 100],
  ] as const) {
    store.patchPlacement(id, { size: { h } });
  }
  const h = host(store);
  const aff = h.layout().affordances.find((item) => item.id === 'resize-y-p1')!;
  const before = captureSeam(store, aff);
  store.focusNode(P1);
  store.patchPlacement(P1, { size: { h: 80 } });
  store.patchPlacement(P2, { size: { h: 120 } });
  store.patchPlacement(owner, { size: { h: 10 } });
  store.patchPlacement(third, { size: { h: 90 } });
  h.registerPlacementControl(owner, () => {
    expect(store.truth.getNode(P1)?.lifecycle.state).toBe('hidden');
    expect(store.getPlacement(third).size).toEqual({ h: 100 });
    throw new Error('owner rejected');
  });
  const write = coordinatedSeamWriter((id, patch, opts) =>
    h.writePlacement(id, patch, aff.id, opts),
  );
  expect(() => commitBury(store, aff, P1, before, write, new Set([P1, P2, owner, third]))).toThrow(
    'owner rejected',
  );
  expect(store.truth.getNode(P1)?.lifecycle.state).toBe('visible');
  expect([P1, P2, owner, third].map((id) => sizeOf(store, id))).toEqual([80, 120, 10, 90]);
  expect(store.focusedId).toBe(P1);
  h.destroy();
});

describe('placement transaction inputs', () => {
  it('blocks both direct writes and placement owners under an arrange lock', () => {
    const s = build();
    const h = host(s);
    const commit = vi.fn();
    h.registerPlacementControl(P2, commit);
    s.setLock(Z, { arrange: true });
    for (const id of [P1, P2]) h.writePlacement(id, { size: { h: 120 } }, 'custom');
    expect([sizeOf(s, P1), sizeOf(s, P2)]).toEqual([undefined, undefined]);
    expect(commit).not.toHaveBeenCalled();
    h.destroy();
  });

  it('holds the unwarped size of a locked neighbor during a tilted seam resize', () => {
    const s = build({ resizeMode: 'neighbor', tilt: 1 });
    const locked = asNodeId('locked');
    s.registerNode(createNode({ id: locked, parentId: Z, lock: { resize: true } }));
    s.showNode(locked);
    for (const id of [P1, P2, locked]) s.setHints(id, { preferredSize: { w: 200, h: 100 } });
    const h = new ContainerHost(s, Z, new Map([['stack', warp(stripStrategy, [tilt()]) as never]]));
    h.setViewport({ w: 200, h: 400 });
    const before = h.layout().placements.get(locked)?.h;
    expect(before).not.toBe(100);
    drag(h, 10);
    expect(sizeOf(s, P1)).toBeGreaterThan(100);
    expect(sizeOf(s, locked)).toBe(100);
    expect(h.layout().placements.get(locked)?.h).toBeCloseTo(before!);
    h.destroy();
  });

  it.each(['viewport', 'departure', 'order'] as const)(
    'commits the whole seam resize before a transaction observer changes the %s',
    (change) => {
      const s = build({ resizeMode: 'neighbor' });
      const h = host(s);
      const third = asNodeId('third');
      const other = asNodeId('other');
      s.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
      if (change === 'order') {
        s.registerNode(createNode({ id: third, parentId: Z }));
        s.showNode(third);
      }
      const off = s.events.on('transaction.begin', () => {
        off();
        if (change === 'viewport') h.setViewport({ w: 200, h: 600 });
        if (change === 'departure') s.moveNode(P2, other);
        if (change === 'order') s.setChildOrder(Z, [P1, third, P2]);
      });
      const before = h.layout().placements;
      const [first, second] = [before.get(P1)!.h, before.get(P2)!.h];
      drag(h, 20);
      expect(sizeOf(s, P1)).toBeCloseTo(first + 20);
      expect(sizeOf(s, P2)).toBeCloseTo(second - 20);
      expect(s.truth.getNode(Z)?.container?.childOrder).toEqual(
        { viewport: [P1, P2], departure: [P1], order: [P1, third, P2] }[change],
      );
      h.destroy();
    },
  );

  it('uses the placement owners a transaction observer installs from the next drag on', () => {
    const s = build({ resizeMode: 'neighbor' });
    const h = host(s);
    const owner = vi.fn();
    const release = h.registerPlacementControl(P1, owner);
    const replacement = vi.fn();
    const off = s.events.on('transaction.begin', () => {
      off();
      release();
      h.registerPlacementControl(P2, replacement);
    });
    const aff = { affordanceId: 'resize-y-p1', parentId: Z };

    drag(h, 50);
    expect([sizeOf(s, P1), sizeOf(s, P2)]).toEqual([undefined, 150]);
    expect(owner).toHaveBeenCalledExactlyOnceWith({ size: { h: 250 } }, aff);
    expect(replacement).not.toHaveBeenCalled();

    drag(h, 50);
    expect([sizeOf(s, P1), sizeOf(s, P2)]).toEqual([300, 150]);
    expect(owner).toHaveBeenCalledExactlyOnceWith({ size: { h: 250 } }, aff);
    expect(replacement).toHaveBeenCalledExactlyOnceWith({ size: { h: 100 } }, aff);
    h.destroy();
  });

  it.each(['reinstall', 'destroy', 'command'] as const)(
    'finishes placement and state writes before the first listener performs %s',
    (change) => {
      const s = build();
      const strategy: LayoutStrategy<number> = {
        name: 'batch',
        initialState: () => 0,
        layout: () => ({
          placements: new Map(),
          affordances: [
            {
              id: 'batch',
              kind: 'click',
              rect: { x: 0, y: 0, z: 0, w: 2, h: 2 },
            },
          ],
        }),
        dispatchAffordance: () => [
          { id: P1, patch: { size: { h: 210 } } },
          { id: P2, patch: { size: { h: 190 } } },
        ],
        reduce: (state) => state + 1,
        command: (state) => state + 10,
      };
      const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
      h.setViewport({ w: 200, h: 400 });
      s.events.on('node.placementChanged', ({ id }) => {
        if (id !== P1) return;
        if (change === 'reinstall') s.setStrategy(Z, 'other');
        if (change === 'destroy') h.destroy();
        if (change === 'command') h.command({ type: 'increment' });
      });
      h.dispatchAffordance({ affordanceId: 'batch', kind: 'click', payload: {} });
      expect([sizeOf(s, P1), sizeOf(s, P2)]).toEqual([210, 190]);
      expect(s.getContainerState(Z)).toBe(
        { reinstall: undefined, destroy: 1, command: 11 }[change],
      );
      h.destroy();
    },
  );

  it('finishes a desktop drag whose observer move locks the source, and refuses the next', () => {
    const s = build({ drag: true });
    for (const id of [P1, P2]) s.setHints(id, { preferredSize: { w: 80, h: 60 } });
    s.setLock(P2, { move: true });
    const h = new ContainerHost(s, Z, new Map([['stack', desktopStrategy() as never]]));
    h.setViewport({ w: 200, h: 400 });
    const off = s.events.on('transaction.begin', () => {
      off();
      s.setLock(P1, { move: true });
    });
    for (let drags = 0; drags < 2; drags++) {
      h.dispatchAffordance({
        affordanceId: 'desktop:drag:p1',
        kind: 'drag',
        payload: { dx: 40, dy: 10 },
      });
      expect(s.isLocked(P1, 'move')).toBe(true);
      expect(s.getPlacement(P1)).toMatchObject({ x: 40, y: 10 });
      expect(s.getPlacement(P2)).toEqual({});
      expect(h.layout().placements.get(P2)).toMatchObject({ x: 24, y: 24 });
    }
    h.destroy();
  });
});

describe('nested strip resize permissions', () => {
  const root = asNodeId('outer');
  const group = asNodeId('inner');
  const locked = asNodeId('locked');
  const other = asNodeId('other');
  const clear = asNodeId('clear');
  const viewport = { w: 400, h: 300 };
  const seam = {
    affordanceId: 'resize-x-inner',
    kind: 'drag',
    payload: { dx: 35, dy: 0 },
  } as const;
  const outer = { axis: 'x', fill: true, resizeMode: 'neighbor' };
  function nested(store = new Store(), extra: Record<string, unknown> = {}) {
    store.registerNode(
      createNode({ id: root, container: { strategyId: 'outer-strip', config: outer } }),
    );
    store.registerNode(
      createNode({
        id: group,
        parentId: root,
        container: { strategyId: 'inner-strip', config: { axis: 'y', fill: true, ...extra } },
      }),
    );
    for (const [id, parentId] of [
      [other, root],
      [locked, group],
      [clear, group],
    ] as const) {
      store.registerNode(createNode({ id, parentId }));
      store.showNode(id);
    }
    store.showNode(group);
    return store;
  }
  const registry: StrategyRegistry = new Map([
    ['outer-strip', stripStrategy as never],
    ['inner-strip', stripStrategy as never],
  ]);
  function outerHost(store: Store, strategies = registry) {
    const host = new ContainerHost(store, root, strategies);
    host.setViewport(viewport);
    return host;
  }
  it.each(['desktop', 'floating'])('projects strip locks only onto tiled %s panes', (wrapper) => {
    const store = nested();
    store.setLock(locked, { resize: true });
    store.updateContainerConfig(root, { resizable: true, minimize: 'icon' });
    const stacked = wrapper === 'desktop';
    store.patchPlacement(group, stacked ? { size: { w: 180, h: 140 } } : { floating: true });
    store.patchPlacement(other, { icon: true });
    const strategies = new Map(registry);
    strategies.set(
      'outer-strip',
      stacked ? desktopStrategy(stripStrategy) : floatingStrategy(stripStrategy),
    );
    const host = outerHost(store, strategies);
    const item = () =>
      layoutItem(store.published, store.published.getNode(group)!, {
        ...UNHOSTED,
        registry: strategies,
        strategy: strategies.get('outer-strip') as object,
      });
    expect(item().lock?.resize).toBeFalsy();
    if (stacked)
      expect(
        host.layout().affordances.some((a) => a.childId === group && a.kind.startsWith('resize-')),
      ).toBe(true);
    store.setLock(group, { resize: true });
    expect(item().lock?.resize).toBe(true);
    store.setLock(group, { resize: false });
    store.patchPlacement(group, stacked ? { minimized: true } : { floating: false });
    expect(item().lock?.resize).toBe(true);
    host.destroy();
  });

  it('uses the full assigned page when projecting a single strip pane', () => {
    const store = nested();
    store.setLock(locked, { resize: true });
    store.updateContainerConfig(root, { mode: 'assigned', inner: outer });
    store.patchPlacement(other, { page: 1 });
    store.setContainerState(root, { page: 1 });
    const strategy = pageStrategy(stripStrategy);
    const strategies = new Map(registry);
    strategies.set('outer-strip', strategy);
    const context = { ...UNHOSTED, registry: strategies, strategy };
    const item = () => layoutItem(store.published, store.published.getNode(group)!, context);
    const rowItem = () =>
      layoutRow(store.published, root, context).items.find(({ id }) => id === group);
    expect(item().lock?.resize).toBeFalsy();
    expect(rowItem()?.lock?.resize).toBeFalsy();
    store.setContainerState(root, { page: 0 });
    expect(item().lock?.resize).toBe(true);
    expect(rowItem()?.lock?.resize).toBe(true);
  });

  it.each([false, true])(
    'uses the outer strip strategy with grid attached first: %s',
    (gridFirst) => {
      const store = nested();
      store.setLock(locked, { resize: true });
      const grid = () => new ContainerHost(store, root, new Map([['outer-strip', gridStrategy]]));
      const first = gridFirst ? grid() : outerHost(store);
      const second = gridFirst ? outerHost(store) : grid();
      const host = gridFirst ? second : first;
      expect(host.dispatchAffordance(seam)).toBe(false);
      expect(store.getPlacement(group).size).toBeUndefined();
      second.destroy();
      first.destroy();
    },
  );

  it.each([false, true])(
    'applies capacity per filter with locking host first: %s',
    (lockedFirst) => {
      const store = nested(new Store(), { maxItems: 1 });
      store.setChildOrder(group, [clear, locked]);
      store.setLock(locked, { resize: true });
      const view = (only: NodeId) => {
        const host = new ContainerHost(store, group, registry, {
          includeChild: (node) => node.id === only,
        });
        host.setViewport(viewport);
        return host;
      };
      const first = view(lockedFirst ? locked : clear);
      const second = view(lockedFirst ? clear : locked);
      const locking = lockedFirst ? first : second;
      const nonlocking = lockedFirst ? second : first;
      const host = outerHost(store);
      expect([...locking.layout().placements.keys()]).toEqual([locked]);
      expect(host.dispatchAffordance(seam)).toBe(false);
      expect(store.getPlacement(group).size).toBeUndefined();
      locking.destroy();
      host.dispatchAffordance(seam);
      expect(store.getPlacement(group).size).toMatchObject({ w: 235 });
      nonlocking.destroy();
      host.destroy();
    },
  );

  it.each([false, true])('applies overflow per viewport with tall host first: %s', (tallFirst) => {
    const store = nested(new Store(), { overflowMode: 'unplaced' });
    store.setChildOrder(group, [clear, locked]);
    for (const pane of [clear, locked]) store.setHints(pane, { preferredSize: { w: 0, h: 75 } });
    store.setLock(locked, { resize: true });
    const view = (h: number) => {
      const host = new ContainerHost(store, group, registry);
      host.setViewport({ w: 200, h });
      return host;
    };
    const first = view(tallFirst ? 200 : 100);
    const second = view(tallFirst ? 100 : 200);
    const tall = tallFirst ? first : second;
    const short = tallFirst ? second : first;
    const host = outerHost(store);
    expect(tall.layout().placements.has(locked)).toBe(true);
    expect(short.layout().placements.has(locked)).toBe(false);
    expect(host.dispatchAffordance(seam)).toBe(false);
    expect(store.getPlacement(group).size).toBeUndefined();
    const range = () =>
      host.layout().affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
    expect(range()).toMatchObject({ valueMin: 200, valueMax: 200 });
    tall.setViewport({ w: 200, h: 100 });
    expect(range()?.valueMax).toBeGreaterThan(200);
    host.dispatchAffordance(seam);
    expect(store.getPlacement(group).size).toMatchObject({ w: 235 });
    first.destroy();
    second.destroy();
    host.destroy();
  });

  it.each([200, 350])('matches mounted seam bounds in headless overflow at height %s', (h) => {
    const store = nested(new Store(), { overflowMode: 'unplaced' });
    store.showNode(root);
    store.setChildOrder(group, [clear, locked]);
    for (const pane of [clear, locked]) store.setHints(pane, { preferredSize: { w: 0, h: 150 } });
    store.setLock(locked, { resize: true });
    const size = { w: 400, h };
    const inner = new ContainerHost(store, group, registry);
    inner.setViewport({ w: 200, h });
    const host = outerHost(store);
    host.setViewport(size);
    const bounds = host.layout().affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
    expect(bounds).toBeDefined();
    expect(bounds?.valueMin === bounds?.valueMax).toBe(h === 350);
    // The headless pass must get its measurement from the tree it lays out.
    inner.setViewport({ w: 200, h: h === 200 ? 350 : 200 });
    const { passes, rects } = layoutTree(store, root, size, {
      'outer-strip': stripStrategy,
      'inner-strip': stripStrategy,
    });
    expect(rects.has(locked)).toBe(h === 350);
    expect(
      passes[0]?.result.affordances.find(({ id }) => id === seam.affordanceId)?.bounds,
    ).toEqual(bounds);
    host.destroy();
    inner.destroy();
  });

  it('projects headless locks without mounted child filters', () => {
    const store = nested();
    store.showNode(root);
    store.setLock(locked, { resize: true });
    const filtered = new ContainerHost(store, group, registry, {
      includeChild: (node) => node.id !== locked,
    });
    const result = layoutTree(store, root, viewport, Object.fromEntries(registry));
    expect(result.rects.has(locked)).toBe(true);
    expect(
      result.passes[0]?.result.affordances.find(({ id }) => id === seam.affordanceId)?.bounds,
    ).toMatchObject({ valueMin: 200, valueMax: 200 });
    filtered.destroy();
  });

  it.each([
    { crossAlign: 'start', deep: false, upright: false, held: true },
    { crossAlign: 'stretch', deep: false, upright: false, held: false },
    { crossAlign: 'start', deep: false, upright: true, held: true },
    { crossAlign: 'start', deep: true, upright: false, held: true },
    { crossAlign: 'start', deep: true, upright: false, zoom: true, held: false },
    { crossAlign: 'start', deep: true, upright: true, zoom: true, held: true },
  ])(
    'checks cross-axis coupling with $crossAlign, deep=$deep, upright=$upright, zoom=$zoom',
    ({ crossAlign, deep, upright, zoom, held }) => {
      const store = nested(new Store(), { overflowMode: 'unplaced' });
      const nestedId = asNodeId('deeper');
      const sized = deep ? nestedId : group;
      store.setChildOrder(group, [clear, locked]);
      for (const pane of [clear, locked]) store.setHints(pane, { preferredSize: { w: 0, h: 60 } });
      store.setLock(locked, { resize: true });
      if (deep) {
        store.registerNode(
          createNode({
            id: nestedId,
            parentId: group,
            container: {
              strategyId: 'inner-strip',
              config: { axis: 'y', fill: true, overflowMode: 'unplaced' },
            },
          }),
        );
        store.showNode(nestedId);
        for (const pane of [clear, locked]) store.moveNode(pane, nestedId);
        store.updateContainerConfig(group, {
          axis: 'x',
          crossAlign,
          overflowMode: 'overflow',
          ...(zoom ? { zoom: nestedId } : {}),
        });
      } else {
        store.updateContainerConfig(root, { crossAlign });
      }
      store.setHints(
        sized,
        upright ? { turn: 0, preferredSize: { w: 140, h: 140 } } : { aspect: 1 },
      );
      const hosts = [new ContainerHost(store, sized, registry)];
      hosts[0]!.setViewport({ w: 100, h: 100 });
      if (deep) {
        const middle = new ContainerHost(store, group, registry);
        middle.setViewport({ w: 100, h: 300 });
        hosts.push(middle);
      }
      expect(hosts[0]!.layout().placements.has(locked)).toBe(false);
      const host = new ContainerHost(store, root, registry);
      host.setViewport({ w: 200, h: 300 });
      const range = host.layout().affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
      expect(range).toBeDefined();
      expect(range?.valueMin === range?.valueMax).toBe(held);
      host.destroy();
      for (const inner of hosts) inner.destroy();
    },
  );

  it.each([
    { extent: 0, maxItems: undefined },
    { extent: 0, maxItems: 2 },
    { extent: 24, maxItems: undefined },
  ])(
    'counts only participating collapsed panes: $extent, capacity=$maxItems',
    ({ extent, maxItems }) => {
      const store = nested(new Store({ collapsePolicy: collapse({ to: extent }) }), {
        axis: 'x',
        maxItems,
      });
      const extra = asNodeId('extra');
      store.registerNode(createNode({ id: extra, parentId: group }));
      store.showNode(extra);
      store.ensureContainer(locked, 'inner-strip', {});
      store.setLock(locked, { resize: true });
      const inner = new ContainerHost(store, group, registry);
      inner.setViewport(viewport);
      expect(inner.layout().placements.get(locked)?.w).toBe(extent);
      expect(inner.layout().placements.has(extra)).toBe(maxItems === undefined);
      const host = outerHost(store);
      const bounds = host.layout().affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
      expect(bounds).toBeDefined();
      expect(bounds?.valueMin === bounds?.valueMax).toBe(extent > 0);
      host.destroy();
      inner.destroy();
    },
  );

  it('applies new nested pane limits written by a seam permission callback', () => {
    const run = (inPermits: boolean) => {
      const store = nested();
      const h = outerHost(store);
      const tighten = () => store.setHints(locked, { minSize: { w: 225, h: 0 } });
      // Shrink the nested strip so the raised minimum constrains this sample.
      const shrink = { ...seam, payload: { dx: -35, dy: 0 } };
      if (!inPermits) tighten();
      h.dispatchAffordance(shrink, undefined, undefined, () => {
        if (inPermits) tighten();
        return true;
      });
      const result = store.getPlacement(group);
      h.destroy();
      return result;
    };
    expect(run(true)).toEqual(run(false));
  });

  it('protects a descendant of a Warp-wrapped strip', () => {
    const store = nested();
    store.setLock(locked, { resize: true });
    const strategies = new Map(registry);
    strategies.set('inner-strip', warp(stripStrategy, [bow()]) as never);
    const host = outerHost(store, strategies);
    expect(host.dispatchAffordance(seam)).toBe(false);
    expect(store.getPlacement(group).size).toBeUndefined();
    host.destroy();
  });

  it.each(['zoom', 'filter'] as const)(
    'allows the outer seam when %s withholds the locked leaf',
    (reason) => {
      const store = nested(new Store(), reason === 'zoom' ? { zoom: clear } : {});
      store.setLock(locked, { resize: true });
      const inner = new ContainerHost(
        store,
        group,
        registry,
        reason === 'filter' ? { includeChild: (node) => node.id !== locked } : undefined,
      );
      inner.setViewport(viewport);
      expect(inner.layout().placements.has(locked)).toBe(false);
      const host = outerHost(store);
      host.dispatchAffordance(seam);
      expect(store.getPlacement(group).size).toMatchObject({ w: 235 });
      host.destroy();
      inner.destroy();
    },
  );

  it('allows an outer resize when maxItems withholds its locked descendant', () => {
    const store = nested(new Store(), { maxItems: 1 });
    store.setLock(locked, { resize: true });
    store.setPinned(clear, 1);
    const inner = new ContainerHost(store, group, registry);
    inner.setViewport(viewport);
    expect([...inner.layout().placements.keys()]).toEqual([clear]);
    const host = outerHost(store);
    host.dispatchAffordance(seam);
    expect(store.getPlacement(group).size).toMatchObject({ w: 235 });
    inner.destroy();
    host.destroy();
  });

  it.each([
    { lock: clear, moves: false },
    { lock: locked, moves: true },
  ])('judges a zoomed strip over maxItems by its zoomed child: $lock', ({ lock, moves }) => {
    const store = nested(new Store(), { maxItems: 1, zoom: clear });
    store.setLock(lock, { resize: true });
    const inner = new ContainerHost(store, group, registry);
    inner.setViewport(viewport);
    expect([...inner.layout().placements.keys()]).toEqual([clear]);
    const host = outerHost(store);
    host.dispatchAffordance(seam);
    expect(store.getPlacement(group).size !== undefined).toBe(moves);
    inner.destroy();
    host.destroy();
  });

  it('refreshes the outer seam when a locked leaf leaves the active page', () => {
    const store = nested(new Store(), { mode: 'assigned', inner: { axis: 'y', fill: true } });
    store.setLock(locked, { resize: true });
    const strategies = new Map(registry);
    strategies.set('inner-strip', pageStrategy(stripStrategy) as never);
    const inner = new ContainerHost(store, group, strategies);
    inner.setViewport(viewport);
    const host = outerHost(store, strategies);
    const seamRect = () => host.layout().affordances.find(({ id }) => id === seam.affordanceId);
    expect(inner.layout().placements.has(locked)).toBe(true);
    expect(seamRect()?.bounds).toMatchObject({ valueMin: 200, valueMax: 200 });

    store.patchPlacement(locked, { page: 1 });
    expect(inner.layout().placements.has(locked)).toBe(false);
    expect(seamRect()?.bounds?.valueMax).toBeGreaterThan(200);
    inner.destroy();
    host.destroy();
  });

  it.each([
    { axis: 'x', pass: tilt({ tilt: 1 }), held: false },
    { axis: 'y', pass: tilt({ tilt: 1 }), held: true },
    { axis: 'x', pass: tilt({ tilt: 0 }), held: false },
    { axis: 'x', pass: swell({ gain: 2 }), held: true },
    { axis: 'y', pass: swell({ gain: 2 }), held: false },
    { axis: 'y', pass: swell({ gain: 2 }), options: { swellAxis: 'y' }, held: true },
    { axis: 'x', pass: swell({ gain: 1, lift: 10 }), held: false },
    {
      axis: 'x',
      pass: { name: 'custom', moves: true, apply: (r) => r, invert: (p) => p } satisfies Pass,
      held: true,
    },
  ] as const)(
    'holds the $axis seam for $pass.name when it can change cross size ($held)',
    ({ axis, pass, held, ...config }) => {
      const innerAxis = axis === 'x' ? 'y' : 'x';
      const store = nested(new Store(), { axis: innerAxis, overflowMode: 'unplaced' });
      store.updateContainerConfig(root, { axis, ...('options' in config ? config.options : {}) });
      store.setChildOrder(group, [clear, locked]);
      for (const pane of [clear, locked])
        store.setHints(pane, {
          preferredSize: innerAxis === 'y' ? { w: 0, h: 60 } : { w: 60, h: 0 },
        });
      store.setLock(locked, { resize: true });
      const inner = new ContainerHost(store, group, registry);
      inner.setViewport({ w: 100, h: 100 });
      expect(inner.layout().placements.has(locked)).toBe(false);
      const strategy = warp(stripStrategy, [pass]);
      const item = layoutItem(store.published, store.published.getNode(group)!, {
        ...UNHOSTED,
        registry,
        strategy,
      });
      expect(!!item.lock?.resize).toBe(held);
      inner.destroy();
    },
  );

  it.each([false, true])(
    'tracks only a nested drag the collapse policy can read (%s)',
    (withPolicy) => {
      const policy = vi.fn(() => undefined);
      const store = nested(new Store(withPolicy ? { collapsePolicy: policy } : {}));
      if (withPolicy) store.ensureContainer(clear, 'inner-strip', {});
      store.setLock(locked, { resize: true });
      const inner = new ContainerHost(store, group, registry);
      const context = { ...UNHOSTED, registry, strategy: stripStrategy };
      const { inputs } = captureTrialInputs(store, () => layoutRow(store.truth, root, context));
      expect(trialInputsCurrent(store, inputs)).toBe(true);
      if (withPolicy) expect(policy).toHaveBeenCalled();
      inner.setDrag({ ids: [other], accepts: () => true });
      expect(trialInputsCurrent(store, inputs)).toBe(!withPolicy);
      inner.destroy();
    },
  );

  it('uses live row options for lock coupling before publication', () => {
    const store = nested(new Store({ clock: new FakeClock(), throttle: { notifyMs: 120 } }), {
      overflowMode: 'unplaced',
    });
    store.setChildOrder(group, [clear, locked]);
    for (const pane of [clear, locked]) store.setHints(pane, { preferredSize: { w: 0, h: 60 } });
    store.setHints(group, { aspect: 1 });
    store.setLock(locked, { resize: true });
    store.updateContainerConfig(root, { crossAlign: 'stretch' });
    store.flushNow();
    const inner = new ContainerHost(store, group, registry);
    inner.setViewport({ w: 100, h: 100 });
    const host = outerHost(store);
    const bounds = () =>
      host.layout().affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
    expect(inner.layout().placements.has(locked)).toBe(false);
    expect(bounds()!.valueMax).toBeGreaterThan(bounds()!.valueMin);
    store.updateContainerConfig(root, { crossAlign: 'start' });
    expect(store.published.getNode(root)?.container?.config).toMatchObject({
      crossAlign: 'stretch',
    });
    expect(bounds()!.valueMax).toBe(bounds()!.valueMin);
    expect(host.dispatchAffordance(seam)).toBe(false);
    inner.destroy();
    host.destroy();
  });

  it('uses an icon’s projected shape for nested lock coupling', () => {
    const store = nested(new Store(), { overflowMode: 'unplaced' });
    store.setChildOrder(group, [clear, locked]);
    for (const pane of [clear, locked]) store.setHints(pane, { preferredSize: { w: 0, h: 60 } });
    store.setHints(group, { turn: 35 });
    store.setLock(locked, { resize: true });
    store.patchPlacement(group, { minimized: true });
    store.patchPlacement(other, { icon: true, size: { w: 120, h: 100 } });
    store.updateContainerConfig(root, {
      minimize: 'icon',
      iconWidth: 100,
      iconHeight: 100,
      inner: { resizable: true, resizeMode: 'neighbor' },
    });
    const wrapped = new Map([...registry, ['outer-strip', desktopStrategy(stripStrategy)]]);
    const inner = new ContainerHost(store, group, registry);
    inner.setViewport({ w: 100, h: 100 });
    expect(inner.layout().placements.has(locked)).toBe(false);
    const item = layoutItem(store.published, store.published.getNode(group)!, {
      ...UNHOSTED,
      registry: wrapped,
      strategy: wrapped.get('outer-strip'),
    });
    expect(item.lock?.resize).toBeFalsy();
    inner.destroy();
  });

  it.each([false, true])('draws desktop resize edges with live locks (%s)', (resize) => {
    const store = nested(new Store({ clock: new FakeClock(), throttle: { notifyMs: 120 } }));
    store.updateContainerConfig(root, { resizable: true });
    store.patchPlacement(other, { size: { w: 100, h: 80 } });
    store.setLock(other, { resize: !resize });
    store.flushNow();
    const host = outerHost(store, new Map([...registry, ['outer-strip', desktopStrategy()]]));
    host.layout();
    store.setLock(other, { resize });
    expect(!!store.published.getNode(other)?.lock?.resize).toBe(!resize);
    const layout = host.layout();
    expect(
      layout.affordances.some(
        ({ childId, kind }) => childId === other && kind.startsWith('resize'),
      ),
    ).toBe(!resize);
    host.destroy();
  });

  it.each([false, true])(
    'keeps floating geometry at the published size during a live lock change (%s)',
    (resize) => {
      const store = nested(new Store({ clock: new FakeClock(), throttle: { notifyMs: 120 } }));
      const strategy = floatingStrategy();
      store.patchPlacement(other, { floating: true, size: { w: 100, h: 80 } });
      store.setContainerState(root, {
        at: { [other]: { x: 10, y: 10, anchor: null, detachedSize: { w: 130, h: 90 } } },
      });
      store.setLock(other, { resize: !resize });
      store.flushNow();
      const host = outerHost(store, new Map([...registry, ['outer-strip', strategy]]));
      const before = host.layout().placements.get(other);
      expect(before?.w).toBe(resize ? 100 : 130);
      store.setLock(other, { resize });
      expect(host.layout().placements.get(other)).toEqual(before);
      expect(
        layoutRow(store.published, root, {
          ...UNHOSTED,
          strategy: gridStrategy,
        }).items.find(({ id }) => id === other)?.lock?.resize ?? false,
      ).toBe(resize);
      host.destroy();
    },
  );

  it.each([true, false])('draws direct pane resize locks before publication: %s', (lock) => {
    const store = nested(new Store({ clock: new FakeClock(), throttle: { notifyMs: 120 } }));
    if (lock) {
      store.updateContainerConfig(root, { resizeMode: 'redistribute' });
      store.patchPlacement(group, { size: { w: 200 } });
      store.patchPlacement(other, { fill: true });
    }
    store.setLock(other, { resize: !lock });
    store.flushNow();
    const host = outerHost(store);
    host.layout();
    store.setLock(other, { resize: lock });
    expect(!!store.published.getNode(other)?.lock?.resize).toBe(!lock);
    const affordance = host.layout().affordances.find(({ id }) => id === seam.affordanceId);
    if (lock) expect(affordance?.affects).toEqual([group]);
    const range = affordance?.bounds;
    expect(range).toBeDefined();
    expect(range?.valueMin === range?.valueMax).toBe(lock);
    const dx = range!.valueMax > range!.valueNow ? 35 : -35;
    host.dispatchAffordance({ ...seam, payload: { dx, dy: 0 } });
    expect(store.truth.getNode(group)?.membership?.placement.size).toEqual(
      lock ? { w: 200 } : { w: 235 },
    );
    host.destroy();
  });

  it.each([false, true])(
    'refreshes nested locks when a secondary view changes its filter: throttled=%s',
    (throttled) => {
      const store = nested(
        new Store(throttled ? { clock: new FakeClock(), throttle: { notifyMs: 120 } } : {}),
      );
      const unrelated = asNodeId('unrelated');
      store.registerNode(createNode({ id: unrelated }));
      store.setLock(locked, { resize: true });
      store.flushNow();
      let showLocked = true;
      const older = new ContainerHost(store, group, registry, {
        includeChild: (child) => child.id !== locked || showLocked,
      });
      const newer = new ContainerHost(store, group, registry, {
        includeChild: (child) => child.id !== locked,
      });
      const host = outerHost(store);
      const clamped = () => {
        const bounds = host.layout().affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
        expect(bounds).toBeDefined();
        return bounds?.valueMin === bounds?.valueMax;
      };
      expect(clamped()).toBe(true);
      showLocked = false;
      store.setMeta(unrelated, { title: 'hidden' });
      expect(clamped()).toBe(false);
      showLocked = true;
      store.setMeta(unrelated, { title: 'shown' });
      expect(clamped()).toBe(true);
      host.destroy();
      newer.destroy();
      older.destroy();
    },
  );

  it('uses the new truth lock before the descendant publishes', () => {
    const clock = new FakeClock();
    const store = nested(new Store({ clock, throttle: { notifyMs: 120 } }));
    store.flushNow();
    const host = outerHost(store);
    const range = () =>
      host.layout().affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
    expect(range()?.valueMax).toBeGreaterThan(range()!.valueMin);
    store.setLock(locked, { resize: true });
    expect(store.getNode(locked)?.lock?.resize).toBeFalsy();
    expect(range()?.valueMin).toBe(range()?.valueMax);
    expect(host.dispatchAffordance(seam)).toBe(false);
    expect(store.getPlacement(group).size).toBeUndefined();
    host.destroy();
  });

  it('recognizes previously drawn headless strip aliases through throttled machine views', () => {
    const clock = new FakeClock();
    const store = nested(new Store({ clock, throttle: { notifyMs: 120 } }));
    store.setLock(locked, { resize: true });
    store.flushNow();
    runStrategyForContainer(store, group, viewport, stripStrategy, undefined);
    const guarded = runStrategyForContainer(store, root, viewport, stripStrategy, undefined);
    store.setLock(locked, { resize: false });
    store.flushNow();
    const unlocked = runStrategyForContainer(store, root, viewport, stripStrategy, undefined);
    const frozen = guarded.affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
    const free = unlocked.affordances.find(({ id }) => id === seam.affordanceId)?.bounds;
    expect(frozen).toMatchObject({ valueMin: 200, valueNow: 200, valueMax: 200 });
    expect(free?.valueMin).toBeLessThan(200);
    expect(free?.valueMax).toBeGreaterThan(200);
  });
});

it.each([P1, P2])('dispatches a permitted seam against updated child limits on %s', (pane) => {
  const run = (inPermits: boolean) => {
    const store = build({ resizeMode: 'neighbor' });
    const h = host(store);
    const tighten = () => store.setHints(pane, { minSize: { w: 0, h: 190 } });
    if (!inPermits) tighten();
    h.dispatchAffordance(
      { affordanceId: 'resize-y-p1', kind: 'drag', payload: { dx: 0, dy: pane === P1 ? -60 : 60 } },
      undefined,
      undefined,
      () => {
        if (inPermits) tighten();
        return true;
      },
    );
    const sizes = [sizeOf(store, P1), sizeOf(store, P2)];
    h.destroy();
    return sizes;
  };
  expect(run(true)).toEqual(run(false));
});

it.each(['remove seam', 'unrelated write'] as const)(
  'rechecks the live seam after the permission callback performs %s',
  (action) => {
    const store = build({ resizeMode: 'neighbor' });
    const h = host(store);
    const permits = vi.fn(() => {
      if (action === 'remove seam') store.hideNode(P2);
      else store.setMeta(Z, { title: 'unrelated to geometry' });
      return true;
    });
    const callback = vi.fn();
    h.dispatchAffordance(
      { affordanceId: 'resize-y-p1', kind: 'drag', payload: { dx: 0, dy: 20 } },
      undefined,
      undefined,
      permits,
      callback,
    );
    expect(permits).toHaveBeenCalledOnce();
    expect(callback).toHaveBeenCalledTimes(action === 'remove seam' ? 0 : 1);
    expect(sizeOf(store, P1)).toBe(action === 'remove seam' ? undefined : 220);
    h.destroy();
  },
);

it.each(['config', 'state'] as const)('rolls back a refused gutter’s %s write', (kind) => {
  const store = build();
  store.setLock(P2, { resize: true });
  const strategy: LayoutStrategy = {
    name: 'indirect resize',
    layout: () => ({
      placements: new Map(),
      affordances: [
        { id: 'resize', kind: 'gutter', affects: [P1], rect: { x: 0, y: 0, z: 0, w: 10, h: 10 } },
      ],
    }),
    dispatchAffordance: () => {
      if (kind === 'config') store.updateContainerConfig(Z, { marker: true });
      else store.setContainerState(Z, { marker: true });
      return [{ id: P2, patch: { size: { h: 30 } } }];
    },
  };
  const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
  h.setViewport({ w: 200, h: 400 });
  const before = store.truth.getNode(Z)?.container;
  const delivered = vi.fn();
  const configChanged = vi.fn();
  store.events.on('container.configChanged', configChanged);
  const dispatch = () =>
    h.dispatchAffordance(
      { affordanceId: 'resize', kind: 'drag', payload: { dx: 0, dy: 10 } },
      undefined,
      undefined,
      undefined,
      delivered,
    );
  expect(dispatch()).toBe(false);
  store.transact(() => {
    expect(dispatch()).toBe(false);
    store.setMeta(P1, { title: 'outer write' });
  });
  expect(store.truth.getNode(Z)?.container).toBe(before);
  expect(store.truth.getNode(P1)?.meta?.title).toBe('outer write');
  expect(delivered).not.toHaveBeenCalled();
  expect(configChanged).not.toHaveBeenCalled();
  h.destroy();
});

it.each(['outer rollback', 'inner rollback', 'commit'] as const)(
  'reports dispatched steps after transaction settlement (%s)',
  (outcome) => {
    const store = build({ resizeMode: 'neighbor' });
    const h = host(store);
    const written = new Set<NodeId>([P1]);
    const delivered = vi.fn();
    const log = createDragLog();
    const step = () => {
      h.dispatchAffordance(
        { affordanceId: 'resize-y-p1', kind: 'drag', payload: { dx: 0, dy: 10 } },
        written,
        undefined,
        undefined,
        delivered,
        log,
      );
      expect(written.has(P2)).toBe(true);
      expect(delivered).not.toHaveBeenCalled();
    };
    const fail = () => {
      step();
      throw new Error('rollback');
    };
    if (outcome === 'outer rollback') expect(() => store.transact(fail)).toThrow('rollback');
    else
      store.transact(() => {
        if (outcome === 'inner rollback') expect(() => store.transact(fail)).toThrow('rollback');
        else {
          step();
          step();
        }
      });
    expect(delivered).toHaveBeenCalledTimes(outcome === 'commit' ? 2 : 0);
    expect([...written]).toEqual(outcome === 'commit' ? [P1, P2] : [P1]);
    expect([...log[dragResized]]).toEqual(outcome === 'commit' ? [P1, P2] : []);
    h.destroy();
  },
);

it('reports no seam travel while a required hold belongs to a resize-locked controller', () => {
  const store = build({ resizeMode: 'neighbor', fill: false });
  const third = asNodeId('third');
  store.registerNode(createNode({ id: third, parentId: Z, lock: { resize: true } }));
  store.showNode(third);
  for (const id of [P1, P2, third]) store.patchPlacement(id, { size: { h: 240 } }, { force: true });
  const h = host(store);
  h.setViewport({ w: 200, h: 600 });
  const bounds = () => h.layout().affordances.find(({ id }) => id === 'resize-y-p1')!.bounds!;
  expect(bounds().atMax).toBe(false);

  const commit = vi.fn();
  const release = h.registerPlacementControl(third, commit);
  expect(bounds()).toMatchObject({ atMin: true, atMax: true });
  drag(h, 10);
  expect([P1, P2, third].map((id) => sizeOf(store, id))).toEqual([240, 240, 240]);
  expect(commit).not.toHaveBeenCalled();

  release();
  expect(bounds().atMax).toBe(false);
  drag(h, 10);
  expect([P1, P2, third].map((id) => sizeOf(store, id))).toEqual([210, 190, 200]);
  h.destroy();
});

it.each([
  { controlled: false, locksHeld: true },
  { controlled: true, locksHeld: true },
  { controlled: false, locksHeld: false },
])(
  'cancels a seam only when its lock is on a held pane ($controlled, $locksHeld)',
  ({ controlled, locksHeld }) => {
    const store = build({ resizeMode: 'neighbor', overflowMode: 'scroll', fill: false });
    const third = asNodeId('third');
    store.registerNode(createNode({ id: third, parentId: Z }));
    store.showNode(third);
    store.setHints(P1, { preferredSize: { w: 200, h: 80 } });
    store.setHints(P2, { preferredSize: { w: 200, h: 85 } });
    store.setHints(third, { preferredSize: { w: 200, h: 90 } });
    const h = host(store);
    if (controlled)
      h.registerPlacementControl(third, (placement) => store.patchPlacement(third, placement));
    const log = createDragLog();
    const before = h.layout().placements.get(third)?.h;
    h.dispatchAffordance(
      { affordanceId: 'resize-y-p1', kind: 'drag', payload: { dx: 0, dy: 15 } },
      undefined,
      undefined,
      undefined,
      undefined,
      log,
    );
    expect(sizeOf(store, third)).toBeCloseTo(before!);
    expect(sizeOf(store, P1)).toBe(95);
    expect(sizeOf(store, P2)).toBe(70);
    store.setLock(locksHeld ? third : P1, { resize: true });
    expect(undoDrag(store, Z, log)).toBe(locksHeld);
    expect([P1, P2, third].map((id) => sizeOf(store, id))).toEqual(
      locksHeld ? [undefined, undefined, undefined] : [95, 70, 90],
    );
    h.destroy();
  },
);

it.each([0, 0.3])('keeps the replacement’s measurement within the deadband (%s px)', (offset) => {
  const store = build();
  const h = host(store);
  h.setNaturalSize(P1, { w: 30, h: 30 });
  store.events.on('node.unregistered', ({ id }) => {
    if (id !== P1) return;
    store.registerNode(createNode({ id, parentId: Z }));
    h.setNaturalSize(id, { w: 30 + offset, h: 30 });
  });
  store.unregisterNode(P1);
  expect(h.naturalSize(P1)).toEqual({ w: 30, h: 30 });
  h.destroy();
});

it.each([{ w: 160, h: 80 }, { w: 80.25, h: 80 }, null])(
  'restores the displaced natural measurement after a nested replacement rolls back (%j)',
  (sample) => {
    const store = build();
    const h = host(store);
    h.setNaturalSize(P1, { w: 80, h: 80 });
    store.transact(() => {
      expect(() =>
        store.transact(() => {
          store.unregisterNode(P1);
          store.registerNode(createNode({ id: P1, parentId: Z }));
          h.setNaturalSize(P1, sample);
          throw new Error('undo replacement');
        }),
      ).toThrow('undo replacement');
      expect(h.naturalSize(P1)).toEqual({ w: 80, h: 80 });
    });
    store.unregisterNode(P1);
    expect(h.naturalSize(P1)).toBeUndefined();
    h.destroy();
  },
);

it('keeps a natural observation of the surviving pane after rollback', () => {
  const store = build();
  const h = host(store);
  h.setNaturalSize(P1, { w: 80, h: 80 });
  expect(() =>
    store.transact(() => {
      h.setNaturalSize(P1, { w: 160, h: 80 });
      throw new Error('undo operation');
    }),
  ).toThrow('undo operation');
  expect(h.naturalSize(P1)).toEqual({ w: 160, h: 80 });
  h.destroy();
});

it('keeps a replacement measurement reported inside the removal transaction', () => {
  const store = build();
  const h = host(store);
  h.setNaturalSize(P1, { w: 30, h: 30 });
  store.transact(() => {
    store.unregisterNode(P1);
    store.registerNode(createNode({ id: P1, parentId: Z }));
    h.setNaturalSize(P1, { w: 30, h: 30 });
  });
  expect(h.naturalSize(P1)).toEqual({ w: 30, h: 30 });
  store.unregisterNode(P1);
  expect(h.naturalSize(P1)).toBeUndefined();
  h.destroy();
});

it('refreshes a controlled cancel patch after another pane’s restore event', () => {
  const store = build({ resizeMode: 'neighbor' });
  const h = host(store);
  for (const id of [P1, P2]) store.patchPlacement(id, { size: { w: 100, h: 80 } });
  const log = createDragLog();
  h.registerPlacementControl(P1, (placement) => store.patchPlacement(P1, placement));
  for (const id of [P1, P2]) {
    const node = store.truth.getNode(id)!;
    const patch = { size: { w: 100, h: 90 } };
    logPlacement(log, id, node.lifecycle, node.membership!.placement, patch, { hold: false });
    store.patchPlacement(id, patch);
  }
  const off = store.events.on('node.placementChanged', ({ id }) => {
    if (id === P2) store.patchPlacement(P1, { size: { w: 125, h: 90 } });
  });
  expect(
    undoDrag(store, Z, log, (id, patch, opts) => h.writePlacement(id, patch, 'resize-y-p1', opts)),
  ).toBe(true);
  expect(store.truth.getPlacement(P1).size).toEqual({ w: 125, h: 80 });
  expect(store.truth.getPlacement(P2).size).toEqual({ w: 100, h: 80 });
  off();
  h.destroy();
});

it('leaves a replacement container’s matching config alone on cancel', () => {
  const store = build({});
  const strategy: LayoutStrategy = {
    ...stripStrategy,
    layout: () => ({
      placements: new Map(),
      affordances: [{ id: 'resize', kind: 'resize-x', rect: { x: 0, y: 0, z: 0, w: 10, h: 10 } }],
    }),
    dispatchAffordance: ({ store, parentId }) => {
      store.updateContainerConfig(parentId, { track: 120 });
    },
  };
  const h = new ContainerHost(store, Z, new Map([['stack', strategy]]));
  h.setViewport({ w: 200, h: 400 });
  store.updateContainerConfig(Z, { track: 100 });
  const log = createDragLog();
  h.dispatchAffordance(
    { affordanceId: 'resize', kind: 'drag', payload: { dx: 20, dy: 0 } },
    undefined,
    undefined,
    undefined,
    undefined,
    log,
  );
  expect(store.truth.getNode(Z)?.container?.config).toMatchObject({ track: 120 });
  store.unregisterNode(Z);
  store.registerNode(
    createNode({ id: Z, container: { strategyId: 'stack', config: { track: 120 } } }),
  );
  store.setLock(Z, { arrange: true });
  expect(undoDrag(store, Z, log)).toBe(true);
  expect(store.truth.getNode(Z)?.container?.config).toMatchObject({ track: 120 });
  h.destroy();
});
it('rolls back a direct placement owner that throws after writing', () => {
  const store = build();
  const h = host(store);
  const error = new Error('owner failed');
  const changed = vi.fn();
  store.events.on('node.placementChanged', changed);
  h.registerPlacementControl(P1, (placement) => {
    store.patchPlacement(P1, placement);
    throw error;
  });
  try {
    expect(() => h.writePlacement(P1, { size: { h: 125 } }, 'resize')).toThrow(error);
    expect(sizeOf(store, P1)).toBeUndefined();
    expect(changed).not.toHaveBeenCalled();
  } finally {
    h.destroy();
  }
});
it('finishes an admitted controlled seam when the first owner locks the arrangement', () => {
  const store = build({ resizeMode: 'neighbor' });
  const h = host(store);
  const first = vi.fn((placement) => {
    store.patchPlacement(P1, placement);
    store.setLock(Z, { arrange: true });
  });
  const second = vi.fn((placement) => store.patchPlacement(P2, placement));
  h.registerPlacementControl(P1, first);
  h.registerPlacementControl(P2, second);
  try {
    drag(h, 20);
    expect(second).toHaveBeenCalledOnce();
    expect([sizeOf(store, P1), sizeOf(store, P2)]).toEqual([220, 180]);
    drag(h, 20);
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  } finally {
    h.destroy();
  }
});
it('logs an admitted seam before a placement listener dispatches another step', () => {
  const store = build({ resizeMode: 'neighbor' });
  const h = host(store);
  const log = createDragLog();
  for (const id of [P1, P2]) store.patchPlacement(id, { size: { h: 100 } });
  const step = () =>
    h.dispatchAffordance(
      { affordanceId: 'resize-y-p1', kind: 'drag', payload: { dx: 0, dy: 10 } },
      undefined,
      undefined,
      undefined,
      undefined,
      log,
    );
  const off = store.events.on('node.placementChanged', () => {
    off();
    step();
  });
  try {
    step();
    expect(sizeOf(store, P1)).toBe(120);
    undoDrag(store, Z, log);
    expect(sizeOf(store, P1)).toBe(100);
  } finally {
    h.destroy();
  }
});

it.each(['measure', 'replace'] as const)(
  'revalidates a permitted affordance after %s',
  (change) => {
    const store = build({ fill: false });
    const strategy: LayoutStrategy = {
      name: 'permitted handle',
      layout: ({ items }) => ({
        placements: new Map(),
        affordances: items.slice(0, 1).map((item) => ({
          id: 'handle',
          kind: 'gutter',
          childId: item.id,
          affects: [item.id],
          rect: { x: 0, y: 0, z: 0, w: 2, h: 2 },
        })),
      }),
      dispatchAffordance: ({ affordance, items }) => [
        { id: affordance!.childId as NodeId, patch: { size: { h: items[0]!.natural?.h } } },
      ],
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    store.setHints(P1, { sizing: { h: 'content' } });
    h.setNaturalSize(P1, { w: 100, h: 100 });
    const permit = vi.fn(() => {
      if (change === 'measure') h.setNaturalSize(P1, { w: 100, h: 160 });
      else store.hideNode(P1);
      return true;
    });
    const dispatched = vi.fn();
    try {
      h.dispatchAffordance(
        { affordanceId: 'handle', kind: 'drag', payload: { dx: 0, dy: 20 } },
        undefined,
        undefined,
        permit,
        dispatched,
      );
      expect(permit).toHaveBeenCalledOnce();
      expect(dispatched).toHaveBeenCalledTimes(change === 'measure' ? 1 : 0);
      expect(sizeOf(store, P1)).toBe(change === 'measure' ? 160 : undefined);
    } finally {
      h.destroy();
    }
  },
);

it.each(['lock', 'replace', 'lock only'] as const)(
  'settles an affordance hook that can %s',
  (kind) => {
    const store = build();
    const strategy: LayoutStrategy = {
      name: 'settled handle',
      layout: () => ({
        placements: new Map(),
        affordances: [{ id: 'handle', kind: 'click', rect: { x: 0, y: 0, z: 0, w: 2, h: 2 } }],
      }),
      dispatchAffordance: () => {
        if (kind === 'replace') store.setStrategy(Z, 'other');
        else store.setLock(Z, { arrange: true });
        return kind === 'lock only' ? [] : [{ id: P1, patch: { size: { h: 125 } } }];
      },
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    const dispatched = vi.fn();
    try {
      store.transact(() => {
        h.dispatchAffordance(
          { affordanceId: 'handle', kind: 'click', payload: {} },
          undefined,
          undefined,
          undefined,
          dispatched,
        );
        expect(dispatched).not.toHaveBeenCalled();
      });
      expect(dispatched).toHaveBeenCalledTimes(kind === 'lock only' ? 1 : 0);
      expect(store.isLocked(Z, 'arrange')).toBe(kind === 'lock only');
      expect(store.truth.getNode(Z)?.container?.strategyId).toBe(
        kind === 'replace' ? 'other' : 'stack',
      );
      expect(sizeOf(store, P1)).toBeUndefined();
    } finally {
      h.destroy();
    }
  },
);

it('projects controlled writes in a trial without calling the owner', () => {
  const store = build();
  const h = host(store);
  const commit = vi.fn();
  h.registerPlacementControl(P1, commit);
  try {
    const trial = runTrial(store, () => h.writePlacement(P1, { size: { h: 125 } }, 'trial'));
    expect(trial.reader.getPlacement(P1).size).toEqual({ h: 125 });
    expect(sizeOf(store, P1)).toBeUndefined();
    expect(commit).not.toHaveBeenCalled();
  } finally {
    h.destroy();
  }
});

it.each([false, true])(
  'reports an unlocked size hold separately (controlled: %s)',
  (controlled) => {
    const store = build();
    const h = host(store);
    const rendered = h.layout().placements.get(P2)!.h;
    const strategy: LayoutStrategy = {
      name: 'size hold',
      layout: () => ({
        placements: new Map([[P2, { x: 0, y: 0, z: 0, w: 200, h: rendered }]]),
        affordances: [{ id: 'hold', kind: 'click', rect: { x: 0, y: 0, z: 0, w: 2, h: 2 } }],
      }),
      dispatchAffordance: () => [
        { id: P1, patch: { size: { h: rendered + 20 } } },
        { id: P2, patch: { size: { h: rendered } } },
      ],
    };
    h.destroy();
    const custom = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    custom.setViewport({ w: 200, h: 400 });
    if (controlled) custom.registerPlacementControl(P2, (patch) => store.patchPlacement(P2, patch));
    const written = new Set<NodeId>();
    const held = new Set<NodeId>();
    try {
      custom.dispatchAffordance(
        { affordanceId: 'hold', kind: 'click', payload: {} },
        written,
        held,
      );
      expect(written).toEqual(new Set([P1]));
      expect(held).toEqual(new Set([P2]));
    } finally {
      custom.destroy();
    }
  },
);

it.each([false, true])(
  'cancels a partly synchronous offer after explicit acknowledgement (repeat: %s)',
  (repeat) => {
    const store = build();
    store.patchPlacement(P1, { x: 0, size: { h: 100 } });
    const strategy: LayoutStrategy = {
      name: 'split answer',
      layout: () => ({
        placements: new Map(),
        affordances: [{ id: 'resize', kind: 'click', rect: { x: 0, y: 0, z: 0, w: 2, h: 2 } }],
      }),
      dispatchAffordance: () => [{ id: P1, patch: { x: 20, size: { h: 125 } } }],
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    const log = createDragLog();
    const offers: PlacementChange[] = [];
    h.registerPlacementControl(P1, (patch, offer) => {
      offers.push(offer);
      if (offers.length === 1) store.patchPlacement(P1, { x: patch.x });
    });
    const step = () =>
      h.dispatchAffordance(
        { affordanceId: 'resize', kind: 'click', payload: {} },
        undefined,
        undefined,
        undefined,
        undefined,
        log,
      );
    try {
      step();
      if (repeat) step();
      store.patchPlacement(P1, { x: 25, size: { h: 115 } });
      offers.at(-1)!.acknowledge?.(store.getPlacement(P1));
      undoDrag(store, Z, log);
      expect(store.getPlacement(P1)).toMatchObject({ x: 0, size: { h: 100 } });
    } finally {
      h.destroy();
    }
  },
);

it('does not draw a replacement pane with its predecessor’s measurement during removal delivery', () => {
  const store = build({ fill: false });
  const h = host(store);
  store.setHints(P1, { sizing: { h: 'content' } });
  h.setNaturalSize(P1, { w: 100, h: 120 });
  const height = () => h.layout().placements.get(P1)?.h;
  expect(height()).toBe(120);
  const during: (number | undefined)[] = [];
  store.events.on('node.unregistered', ({ id }) => {
    if (id === P1) during.push(height());
  });
  try {
    store.transact(() => {
      store.unregisterNode(P1);
      store.registerNode(createNode({ id: P1, parentId: Z, hints: { sizing: { h: 'content' } } }));
      store.showNode(P1);
    });
    expect(during).toEqual([height()]);
    expect(height()).not.toBe(120);
  } finally {
    h.destroy();
  }
});

it('hands a committed placement to the owner installed by an observer that locks arrange', () => {
  const store = build();
  const strategy: LayoutStrategy = {
    name: 'committed hold',
    layout: () => ({
      placements: new Map(),
      affordances: [{ id: 'hold', kind: 'click', rect: { x: 0, y: 0, z: 0, w: 2, h: 2 } }],
    }),
    dispatchAffordance: () =>
      Object.assign([{ id: P1, patch: { x: 15 } }], { [HAND_OFF_COMMITTED_PLACEMENT]: true }),
  };
  const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
  h.setViewport({ w: 200, h: 400 });
  const owner = vi.fn();
  const off = store.events.on('node.placementChanged', ({ id }) => {
    if (id !== P1) return;
    off();
    h.registerPlacementControl(P1, owner);
    store.setLock(Z, { arrange: true });
  });
  try {
    h.dispatchAffordance({ affordanceId: 'hold', kind: 'click', payload: {} });
    expect(owner).toHaveBeenCalledExactlyOnceWith({ x: 15 }, { affordanceId: 'hold', parentId: Z });
  } finally {
    off();
    h.destroy();
  }
});

it('rolls back a deferred placement owner’s writes when it throws during drag cancel', () => {
  const store = build();
  const h = host(store);
  const log = createDragLog();
  const node = store.truth.getNode(P1)!;
  const patch = { size: { h: 125 } };
  logPlacement(log, P1, node.lifecycle, node.membership!.placement, patch, { hold: false });
  store.patchPlacement(P1, patch);
  const error = new Error('deferred owner failed');
  const changed = vi.fn();
  store.events.on('node.placementChanged', changed);
  h.registerPlacementControl(P1, (placement) => {
    store.patchPlacement(P1, { ...placement, size: placement.size });
    throw error;
  });
  try {
    expect(() =>
      undoDrag(store, Z, log, (id, next, opts) => h.writePlacement(id, next, 'cancel', opts)),
    ).toThrow(error);
    expect(sizeOf(store, P1)).toBe(125);
    expect(changed).not.toHaveBeenCalled();
  } finally {
    h.destroy();
  }
});

it('invalidates a read of an unmeasured replacement after a same-size report', () => {
  const store = build({ fill: false });
  const h = host(store);
  store.setHints(P1, { sizing: { h: 'content' } });
  h.setNaturalSize(P1, { w: 100, h: 120 });
  const height = () => h.layout().placements.get(P1)?.h;
  try {
    store.transact(() => {
      store.unregisterNode(P1);
      store.registerNode(createNode({ id: P1, parentId: Z, hints: { sizing: { h: 'content' } } }));
      store.showNode(P1);
      expect(height()).toBe(0);
      h.setNaturalSize(P1, { w: 100, h: 120 });
      expect(height()).toBe(120);
    });
  } finally {
    h.destroy();
  }
});
