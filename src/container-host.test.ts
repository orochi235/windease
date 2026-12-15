import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';
import { FakeClock } from './test-utils/fake-clock.js';

const REGISTRY: StrategyRegistry = new Map([['stack', stripStrategy as never]]);
const Z = asNodeId('z');

function build(s = new Store()): Store {
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
      id: Z,
    }),
  );
  for (const id of ['p1', 'p2']) {
    const nid = asNodeId(id);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: nid,
        parentId: Z,
      }),
    );
    s.showNode(nid);
  }
  return s;
}

function host(store: Store): ContainerHost {
  const h = new ContainerHost(store, Z, REGISTRY);
  h.setViewport({ w: 200, h: 400 });
  return h;
}

describe('ContainerHost', () => {
  it('renders an intermediate turn in an unthrottled store', async () => {
    const s = build();
    const pane = asNodeId('p1');
    s.setHints(pane, { preferredSize: { w: 80, h: 40 } });
    const h = host(s);
    const initial = h.layout();
    expect(initial.placements.get(pane)?.turn).toBeUndefined();
    const frames: (number | undefined)[] = [];
    h.subscribe(() => frames.push(h.layout().placements.get(pane)?.turn?.deg));

    s.turnTo(pane, 90, { ms: 200 });
    s.tick(0);
    s.tick(100);
    await Promise.resolve();

    expect(h.layout()).not.toBe(initial);
    expect(h.layout().placements.get(pane)?.turn?.deg).toBe(45);
    s.tick(200);
    expect(h.layout().placements.get(pane)?.turn?.deg).toBe(90);
    expect(frames).toEqual([45, 90]);
    h.destroy();
  });

  it('initializes strategy state for cell hit-testing and then reads the persisted value', () => {
    const s = build();
    const strategy: LayoutStrategy<number> = {
      name: 'stateful cell',
      layout: () => ({ placements: new Map(), affordances: [] }),
      initialState: (items) => items.length,
      cellAt: ({ state }) => (state === undefined ? undefined : { col: state, row: 0 }),
    };
    const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });

    expect(h.cellAt({ x: 10, y: 10 })).toEqual({ col: 2, row: 0 });
    s.setContainerState(Z, 3);
    expect(h.cellAt({ x: 10, y: 10 })).toEqual({ col: 3, row: 0 });
    h.destroy();
  });

  it('validates reduction before committing placement and records both in one transaction', () => {
    const s = build();
    const child = asNodeId('p1');
    const strategy: LayoutStrategy<number> = {
      name: 'combined gesture',
      initialState: () => 0,
      layout: () => ({
        placements: new Map(),
        affordances: [{ id: 'resize', kind: 'gutter', rect: { x: 0, y: 0, z: 0, w: 1, h: 1 } }],
      }),
      dispatchAffordance: () => [{ id: child, patch: { size: { h: 100 } } }],
      reduce: (state, event) => {
        if (event.kind !== 'drag') throw new Error('expected drag');
        return state + 1;
      },
    };
    const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    const order: string[] = [];
    s.events.on('transaction.begin', () => order.push('begin'));
    s.events.on('node.placementChanged', () => order.push('placement'));
    s.events.on('container.stateChanged', () => order.push('state'));
    s.events.on('transaction.end', () => order.push('end'));

    expect(() =>
      h.dispatchAffordance({ affordanceId: 'resize', kind: 'click', payload: {} }),
    ).toThrow('expected drag');
    expect(s.getPlacement(child)).toEqual({});
    expect(order).toEqual([]);

    h.dispatchAffordance({ affordanceId: 'resize', kind: 'drag', payload: { dy: 20 } });
    expect(s.getPlacement(child)).toEqual({ size: { h: 100 } });
    expect(s.getNodeTruth(Z)?.container?.state).toBe(1);
    expect(order).toEqual(['begin', 'placement', 'state', 'end']);
    h.destroy();
  });

  it('hands a strategy one landing context for a group move', () => {
    const s = build();
    const source = asNodeId('source');
    const a = asNodeId('a');
    const b = asNodeId('b');
    s.registerNode(createNode({ id: source, container: { strategyId: 'stack', config: {} } }));
    for (const id of [a, b]) {
      s.registerNode(createNode({ id, parentId: source }));
      s.showNode(id);
    }
    const calls: { ids: readonly string[]; residents: readonly string[] }[] = [];
    const strategy: LayoutStrategy<undefined> = {
      name: 'group landing',
      layout: () => ({ placements: new Map(), affordances: [] }),
      land: ({ ids, items }) => {
        calls.push({ ids, residents: items.map(({ id }) => id) });
        return undefined;
      },
    };
    const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });

    s.moveNodes([a, b], Z);
    expect(calls).toEqual([{ ids: [a, b], residents: ['p1', 'p2'] }]);
    s.moveNode(a, source);
    s.moveNode(a, Z);
    expect(calls[1]).toEqual({ ids: [a], residents: ['p1', 'p2', b] });
    h.destroy();
  });

  it('invalidates a stationary incoming preview on a source lock change', () => {
    const s = build();
    const source = asNodeId('source');
    const other = asNodeId('other');
    s.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
    s.registerNode(createNode({ id: source, parentId: other }));
    s.showNode(source);
    const strategy: LayoutStrategy<undefined> = {
      name: 'incoming lock',
      layout: ({ preview }) => ({
        placements: new Map([
          [source, { x: 0, y: 0, z: 0, w: 200, h: preview?.insertItem?.lock?.resize ? 40 : 80 }],
        ]),
        affordances: [],
      }),
    };
    const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    h.setPreview({ insertId: source, insertIndex: 0, cursor: { x: 10, y: 10 } });

    expect(h.layout().placements.get(source)?.h).toBe(80);
    s.setLock(source, { resize: true });
    expect(h.layout().placements.get(source)?.h).toBe(40);
    h.destroy();
  });

  it('lays out a newly promoted container before publication notifies subscribers', () => {
    const s = new Store();
    s.registerNode(createNode({ id: Z }));
    const strategy: LayoutStrategy<undefined> = {
      name: 'promoted',
      layout: () => ({ placements: new Map(), affordances: [], overflow: { w: 20, h: 0 } }),
    };
    const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    expect(h.layout().overflow).toBeUndefined();

    s.ensureContainer(Z, 'stack', {});

    expect(h.layout().overflow?.w).toBe(20);
    h.destroy();
  });
  it('passes a persisted null to the strategy that owns it', () => {
    const s = build();
    let received: unknown;
    const strategy = {
      ...stripStrategy,
      initialState: () => 'default',
      layout: ({ state }: { state: unknown }) => {
        received = state;
        return { placements: new Map(), affordances: [] };
      },
    };
    const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    s.setContainerState(Z, null);

    h.layout();

    expect(received).toBeNull();
    h.destroy();
  });

  it('updates detached layout inputs without notifying', () => {
    const h = new ContainerHost(build(), Z, REGISTRY, { detached: true });
    const another = new ContainerHost(build(), Z, REGISTRY, { detached: true });
    let changes = 0;
    h.subscribe(() => {
      changes += 1;
    });
    const empty = h.layout();
    empty.placements.set(asNodeId('fallback'), { x: 0, y: 0, z: 0, w: 1, h: 1 });
    expect(another.layout().placements.size).toBe(0);

    h.setViewport({ w: 200, h: 400 });
    h.setScroll({ x: 0, y: 10 });
    expect(h.layout().viewport).toEqual({ w: 200, h: 400 });
    expect(h.layout().scroll).toEqual({ x: 0, y: 10 });
    expect(changes).toBe(0);
  });

  it('only notifies after a layout snapshot has been read', () => {
    const h = new ContainerHost(build(), Z, REGISTRY);
    let changes = 0;
    h.subscribe(() => {
      changes += 1;
    });
    h.setViewport({ w: 200, h: 400 });
    expect(changes).toBe(0);
    expect(h.layout().placements.size).toBe(2);
    h.setViewport({ w: 300, h: 400 });
    expect(changes).toBe(1);
    h.destroy();
  });

  it('lays out with no DOM — setViewport is the whole requirement', () => {
    const h = host(build());
    expect([...h.layout().placements.keys()]).toEqual(['p1', 'p2']);
    h.destroy();
  });

  it('keeps a pane laid out until its lifecycle change publishes', () => {
    const clock = new FakeClock();
    const s = build(new Store({ throttle: { notifyMs: 10, dwell: { lifecycle: 100 } }, clock }));
    s.flushNow();
    const h = host(s);
    expect([...h.layout().placements.keys()]).toEqual(['p1', 'p2']);

    s.hideNode(asNodeId('p2'));
    expect([...h.layout().placements.keys()]).toEqual(['p1', 'p2']);

    clock.advance(100);
    expect([...h.layout().placements.keys()]).toEqual(['p1']);
    h.destroy();
  });

  it('drops an unregistered child from the very next layout read', () => {
    const s = build();
    const h = host(s);
    expect([...h.layout().placements.keys()]).toEqual(['p1', 'p2']);
    s.unregisterNode(asNodeId('p2'));
    expect([...h.layout().placements.keys()]).toEqual(['p1']);
    h.destroy();
  });

  it('applies setChildOrder on the very next layout read', () => {
    const store = build();
    const container = host(store);
    const first = asNodeId('p1');
    const second = asNodeId('p2');
    expect(container.layout().placements.get(first)?.y).toBe(0);
    store.setChildOrder(Z, [second, first]);
    expect(container.layout().placements.get(second)?.y).toBe(0);
    container.destroy();
  });

  it('returns an identity-stable snapshot until something invalidates it', () => {
    const h = host(build());
    const a = h.layout();
    expect(h.layout()).toBe(a);
    h.setViewport({ w: 300, h: 400 });
    expect(h.layout()).not.toBe(a);
    h.destroy();
  });

  it('a repeated setViewport with equal dimensions does not invalidate', () => {
    const h = host(build());
    const a = h.layout();
    h.setViewport({ w: 200, h: 400 });
    expect(h.layout()).toBe(a);
    h.destroy();
  });

  it('snapshots each measurement from a reused viewport input', () => {
    const h = host(build());
    const measured = { w: 200, h: 400 };
    h.setViewport(measured);
    const first = h.layout();
    measured.w = 300;
    h.setViewport(measured);

    expect(first.viewport?.w).toBe(200);
    expect(first.placements.get(asNodeId('p1'))?.w).toBe(200);
    expect(h.layout().viewport?.w).toBe(300);
    expect(h.layout().placements.get(asNodeId('p1'))?.w).toBe(300);
  });

  it('sees a new child synchronously, with no tick in between', () => {
    const store = build();
    const h = host(store);
    h.layout();
    let calls = 0;
    h.subscribe(() => {
      calls += 1;
    });
    const p3 = asNodeId('p3');
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: p3,
        parentId: Z,
      }),
    );
    store.showNode(p3);
    // The value of the whole host: mutate, then read on the next line.
    expect(calls).toBeGreaterThan(0);
    expect([...h.layout().placements.keys()]).toContain('p3');
    h.destroy();
  });

  it('reflects a reorder synchronously', () => {
    const store = build();
    const h = host(store);
    expect([...h.layout().placements.keys()]).toEqual(['p1', 'p2']);
    store.reorderInParent(asNodeId('p2'), 0);
    expect([...h.layout().placements.keys()]).toEqual(['p2', 'p1']);
    h.destroy();
  });

  it('reflects a hidden child synchronously', () => {
    const store = build();
    const h = host(store);
    store.hideNode(asNodeId('p1'));
    expect([...h.layout().placements.keys()]).toEqual(['p2']);
    h.destroy();
  });

  it('notifies once per read however many events a mutation fires', () => {
    const store = build();
    const h = host(store);
    h.layout();
    let calls = 0;
    h.subscribe(() => {
      calls += 1;
    });
    const p3 = asNodeId('p3');
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: p3,
        parentId: Z,
      }),
    );
    store.showNode(p3);
    store.reorderInParent(p3, 0);
    // Several synchronous events plus the later catch-all, but nobody has
    // read since the first — one notification is all a listener needs.
    expect(calls).toBe(1);
    h.layout();
    store.hideNode(p3);
    expect(calls).toBe(2);
    h.destroy();
  });

  it('stops notifying after destroy', async () => {
    const store = build();
    const h = host(store);
    h.layout();
    let calls = 0;
    h.subscribe(() => {
      calls += 1;
    });
    h.destroy();
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p9'),
        parentId: Z,
      }),
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toBe(0);
  });

  it('re-runs when a *child* lock changes, which never alters the parent ref', () => {
    const store = build();
    const h = host(store);
    const before = h.layout();
    store.setLock(asNodeId('p1'), { resize: true });
    expect(h.layout()).not.toBe(before);
    h.destroy();
  });

  it('drops every affordance while the container is arrange-locked', () => {
    const store = build();
    const h = host(store);
    expect(h.layout().affordances.length).toBeGreaterThan(0);
    store.setLock(Z, { arrange: true });
    expect(h.layout().affordances).toEqual([]);
    h.destroy();
  });

  it('refuses dispatchAffordance under an arrange lock', () => {
    const store = build();
    const h = host(store);
    const aff = h.layout().affordances[0];
    if (!aff) throw new Error('fixture has no affordance to drag');
    store.setLock(Z, { arrange: true });
    h.dispatchAffordance({ affordanceId: aff.id, kind: 'drag', payload: { dx: 0, dy: 40 } });
    expect(store.getContainerState(Z)).toBeUndefined();
    h.destroy();
  });

  it('stops notifying on lock events after destroy', () => {
    const store = build();
    const h = host(store);
    let calls = 0;
    h.subscribe(() => {
      calls += 1;
    });
    h.destroy();
    store.setLock(asNodeId('p1'), { resize: true });
    expect(calls).toBe(0);
  });
});
