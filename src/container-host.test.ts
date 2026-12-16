import { describe, expect, it } from 'vitest';
import { collapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { gridStrategy } from './layout/grid/index.js';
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
  it('shows the new layout to a store listener registered before the host', () => {
    const s = build();
    const pane = asNodeId('p1');
    let h: ContainerHost | undefined;
    const heights: (number | undefined)[] = [];
    s.events.on('node.placementChanged', () => {
      heights.push(h?.layout().placements.get(pane)?.h);
    });
    h = host(s);
    const before = h.layout().placements.get(pane)?.h;

    s.patchPlacement(pane, { size: { h: 60 } });

    expect(before).not.toBe(60);
    expect(heights).toEqual([60]);
  });

  it('tells its subscribers once, after the store listeners', () => {
    const s = build();
    const h = host(s);
    h.layout();
    const order: string[] = [];
    h.subscribe(() => order.push('host'));
    s.events.on('node.metaChanged', () => order.push('store'));

    s.setMeta(asNodeId('p1'), { title: 'new' });

    expect(order).toEqual(['store', 'host']);
  });

  it('tells its subscribers nothing once a store listener destroys it', () => {
    const s = build();
    const h = host(s);
    h.layout();
    let notices = 0;
    h.subscribe(() => notices++);
    s.events.on('node.metaChanged', () => h.destroy());

    s.setMeta(asNodeId('p1'), { title: 'new' });

    expect(notices).toBe(0);
  });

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

  it('exposes an immutable default scroll without sharing writable state', () => {
    const a = host(build());
    const b = host(build());
    const original = a.layout().scroll;
    expect(Object.isFrozen(original)).toBe(true);
    a.setScroll({ x: 50, y: 0 });
    expect(a.layout().scroll).toEqual({ x: 50, y: 0 });
    expect(b.layout().scroll).toEqual({ x: 0, y: 0 });
    a.destroy();
    b.destroy();
  });

  it('dispatches a seam against the live configuration before it publishes', () => {
    const clock = new FakeClock();
    const store = build(new Store({ clock, throttle: { notifyMs: 100 } }));
    const h = host(store);
    h.setViewport({ w: 400, h: 400 });
    store.flushNow();
    const seam = h.layout().affordances[0]!;
    expect(seam.bounds?.orientation).toBe('vertical');

    store.updateContainerConfig(Z, { axis: 'x', resizeMode: 'neighbor' });
    expect(store.getNode(Z)?.container?.config).toMatchObject({ axis: 'y' });
    h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dy: 30 } });
    expect(store.getNodeTruth(asNodeId('p1'))?.membership?.placement).toEqual({});
    h.dispatchAffordance({ affordanceId: 'resize-x-p1', kind: 'drag', payload: { dx: 30 } });

    expect(store.getNodeTruth(asNodeId('p1'))?.membership?.placement.size).toEqual({ w: 230 });
    expect(store.getNodeTruth(asNodeId('p2'))?.membership?.placement.size).toEqual({ w: 170 });
    h.destroy();
  });

  it('discards outgoing seam patches when transaction begin installs a different strategy', () => {
    const store = build();
    store.updateContainerConfig(Z, { axis: 'x', resizeMode: 'neighbor' });
    const registry = new Map([...REGISTRY, ['grid', gridStrategy as never]]);
    const h = new ContainerHost(store, Z, registry);
    h.setViewport({ w: 400, h: 400 });
    const seam = h.layout().affordances[0]!;
    const off = store.events.on('transaction.begin', () => store.setStrategy(Z, 'grid'));

    h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dx: 30 } });

    expect(store.getNodeTruth(Z)?.container?.strategyId).toBe('grid');
    expect(store.getPlacement(asNodeId('p1'))).toEqual({});
    expect(store.getPlacement(asNodeId('p2'))).toEqual({});
    off();
    h.destroy();
  });

  it.each(['reinstall', 'config'] as const)(
    'discards outgoing seam patches after a transaction begin %s change',
    (change) => {
      const store = build();
      const config = { axis: 'x', resizeMode: 'neighbor' };
      store.updateContainerConfig(Z, config);
      const registry = new Map([...REGISTRY, ['grid', gridStrategy as never]]);
      const h = new ContainerHost(store, Z, registry);
      h.setViewport({ w: 400, h: 400 });
      const seam = h.layout().affordances[0]!;
      const off = store.events.on('transaction.begin', () => {
        if (change === 'reinstall') {
          store.setStrategy(Z, 'grid');
          store.setStrategy(Z, 'stack');
          store.updateContainerConfig(Z, config);
        } else {
          store.updateContainerConfig(Z, { axis: 'y' });
        }
      });

      h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dx: 30 } });

      expect(store.getPlacement(asNodeId('p1'))).toEqual({});
      expect(store.getPlacement(asNodeId('p2'))).toEqual({});
      off();
      h.destroy();
    },
  );

  it('initializes strategy state for cell hit-testing and then reads the persisted value', () => {
    const s = build();
    const strategy: LayoutStrategy<number> = {
      name: 'stateful cell',
      layout: () => ({ placements: new Map(), affordances: [] }),
      initialState: (items) => items.length,
      cellAt: ({ state }) =>
        state === undefined ? undefined : { col: state, row: 0, priority: 3 },
    };
    const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });

    expect(h.cellAt({ x: 10, y: 10 })).toEqual({ col: 2, row: 0, priority: 3 });
    expect(h.cellAt({ x: 10, y: 10 })?.priority).toBe(3);
    s.setContainerState(Z, 3);
    expect(h.cellAt({ x: 10, y: 10 })).toEqual({ col: 3, row: 0, priority: 3 });
    h.destroy();
  });

  it('validates reduction before committing placement and records both in one transaction', () => {
    const s = build();
    const child = asNodeId('p1');
    const strategy: LayoutStrategy<number, string, { side: 'start' | 'end' }> = {
      name: 'combined gesture',
      initialState: () => 0,
      layout: () => ({
        placements: new Map(),
        affordances: [
          {
            id: 'resize',
            kind: 'gutter',
            rect: { x: 0, y: 0, z: 0, w: 1, h: 1 },
            meta: { side: 'start' },
          },
        ],
      }),
      dispatchAffordance: () => [{ id: child, patch: { size: { h: 100 } } }],
      reduce: (state, event, context) => {
        if (event.kind !== 'drag') throw new Error('expected drag');
        return state + (context.affordance?.meta?.side === 'start' ? 1 : -1);
      },
    };
    const h = new ContainerHost(s, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    const order: string[] = [];
    s.events.on('transaction.begin', () => order.push('begin'));
    s.events.on('node.placementChanged', () => {
      order.push('placement');
      s.setLock(Z, { arrange: true });
    });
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

  it.each(['parent', 'pane'] as const)('rechecks the %s lock after transaction begin', (lock) => {
    const s = build();
    s.updateContainerConfig(Z, { resizeMode: 'neighbor' });
    const h = host(s);
    const seam = h.layout().affordances[0]!;
    const off = s.events.on('transaction.begin', () => {
      off();
      if (lock === 'parent') s.setLock(Z, { arrange: true });
      else s.setLock(asNodeId('p2'), { resize: true });
    });

    h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dy: 30 } });

    expect(s.getPlacement(asNodeId('p1'))).toEqual({});
    expect(s.getPlacement(asNodeId('p2'))).toEqual({});
    h.destroy();
  });

  it('uses a placement owner installed at transaction begin during a seam resize', () => {
    const s = build();
    s.updateContainerConfig(Z, { resizeMode: 'neighbor' });
    const h = host(s);
    const seam = h.layout().affordances[0]!;
    const a = asNodeId('p1');
    const b = asNodeId('p2');
    const sizes: unknown[] = [];
    const off = s.events.on('transaction.begin', () => {
      off();
      h.registerPlacementControl(b, (placement) => sizes.push(placement.size));
    });

    h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dy: 30 } });

    expect(sizes).toEqual([{ h: 170 }]);
    expect(s.getPlacement(a).size).toEqual({ h: 230 });
    expect(s.getPlacement(b)).toEqual({});
    h.destroy();
  });

  it('departs once, before a move listener that destroys the host', () => {
    const store = build();
    const destination = asNodeId('destination');
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'stack', config: {} } }),
    );
    store.setContainerState(Z, 1);
    const heard: unknown[] = [];
    store.events.on('node.moved', () => {
      heard.push(store.getContainerState(Z));
      h.destroy();
    });
    const strategy: LayoutStrategy<number> = {
      name: 'depart',
      layout: () => ({ placements: new Map(), affordances: [] }),
      depart: (_id, state) => state + 1,
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    store.moveNode(asNodeId('p1'), destination);
    store.moveNode(asNodeId('p2'), destination);

    expect(heard).toEqual([2, 2]);
    expect(store.getContainerState(Z)).toBe(2);
  });

  it('rebuilds a cell preview when only its displacement priority changes', () => {
    const store = build();
    const source = asNodeId('p1');
    const strategy: LayoutStrategy<void> = {
      name: 'cell priority',
      layout: () => ({ placements: new Map(), affordances: [] }),
      getDropPreview: ({ cell }) => ({
        accepted: true,
        placements: new Map([[source, { x: cell?.priority ?? 0, y: 0, z: 0, w: 10, h: 10 }]]),
      }),
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 100, h: 100 });
    const base = { insertId: source, cursor: { x: 20, y: 20 } };
    h.setPreview({ ...base, cell: { col: 0, row: 0, priority: 1 } });
    expect(h.layout().placements.get(source)?.x).toBe(1);
    h.setPreview({ ...base, cell: { col: 0, row: 0, priority: 3 } });
    expect(h.layout().placements.get(source)?.x).toBe(3);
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

  it('seeds a landing from only the residents included in the host’s layout', () => {
    const store = build();
    const source = asNodeId('source');
    const arrival = asNodeId('arrival');
    const excluded = asNodeId('p2');
    store.registerNode(createNode({ id: source, container: { strategyId: 'stack', config: {} } }));
    store.registerNode(createNode({ id: arrival, parentId: source }));
    store.showNode(arrival);
    const contacts: { state: number; residents: readonly string[] }[] = [];
    const strategy: LayoutStrategy<number> = {
      name: 'filtered lane',
      layout: () => ({ placements: new Map(), affordances: [] }),
      initialState: (items) => items.length,
      land: ({ state, items }) => {
        contacts.push({ state, residents: items.map(({ id }) => id) });
        return state + 1;
      },
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]), {
      includeChild: (node) => node.id !== excluded,
    });

    store.moveNode(arrival, Z);

    expect(contacts).toEqual([{ state: 1, residents: ['p1'] }]);
    expect(store.getContainerState(Z)).toBe(2);
    h.destroy();
  });

  it('refreshes a filtered layout after child activity changes', () => {
    const store = build();
    const child = asNodeId('p1');
    const h = new ContainerHost(store, Z, REGISTRY, {
      includeChild: (node) => node.activity?.excluded !== true,
    });
    h.setViewport({ w: 200, h: 400 });
    expect(h.layout().placements.has(child)).toBe(true);
    store.patchActivity(child, { excluded: true });
    store.flushNow();
    expect(h.layout().placements.has(child)).toBe(false);
    store.patchActivity(child, { excluded: false });
    store.flushNow();
    expect(h.layout().placements.has(child)).toBe(true);
    h.destroy();
  });

  it('holds a raised window in place before a listener that destroys the desktop host', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        id: Z,
        container: { strategyId: 'desktop', config: { raise: 'click', drag: true } },
      }),
    );
    const a = asNodeId('p1');
    const b = asNodeId('p2');
    for (const id of [a, b]) {
      store.registerNode(
        createNode({
          id,
          parentId: Z,
          kind: 'window',
          hints: { preferredSize: { w: 100, h: 80 } },
        }),
      );
      store.showNode(id);
    }
    const removeListener = store.events.on('node.reordered', () => h.destroy());
    const h = new ContainerHost(store, Z, new Map([['desktop', desktopStrategy() as never]]));
    h.setViewport({ w: 400, h: 400 });
    const before = h.layout().placements;
    store.raise(a);
    expect(store.getChildrenTruth(Z).map(({ id }) => id)).toEqual([b, a]);
    expect(store.getPlacement(a)).toEqual({ x: before.get(a)?.x, y: before.get(a)?.y });
    expect(store.getPlacement(b)).toEqual({ x: before.get(b)?.x, y: before.get(b)?.y });
    removeListener();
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

  it('ignores a retained Close affordance until its destroyed host reattaches', () => {
    const store = build();
    const pane = asNodeId('p1');
    store.setStrategy(Z, 'desktop');
    store.updateContainerConfig(Z, { controls: ['close'] });
    store.patchPlacement(pane, { x: 0, y: 0, size: { w: 160, h: 100 } });
    const h = new ContainerHost(store, Z, new Map([['desktop', desktopStrategy() as never]]));
    h.setViewport({ w: 300, h: 240 });
    const close = h.layout().affordances.find((affordance) => affordance.id === 'desktop:close:p1');
    expect(close).toBeDefined();

    const requests: string[] = [];
    store.events.on('node.closeRequested', ({ id }) => requests.push(id));
    const invoke = () =>
      h.dispatchAffordance({ affordanceId: close!.id, kind: 'click', payload: {} });
    h.destroy();
    invoke();
    expect(requests).toEqual([]);

    h.attach();
    invoke();
    expect(requests).toEqual([pane]);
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

describe('shared and filtered layouts', () => {
  it('runs structural hooks once and transfers them when the first host detaches', () => {
    const store = build();
    const outside = asNodeId('outside');
    const pane = asNodeId('p1');
    store.registerNode(createNode({ id: outside, container: { strategyId: 'stack', config: {} } }));
    const strategy: LayoutStrategy<number> = {
      name: 'counters',
      initialState: () => 0,
      layout: () => ({ placements: new Map(), affordances: [] }),
      depart: (_id, state) => state + 10,
      land: ({ ids, state }) => state + ids.length,
    };
    const registry = new Map([['stack', strategy as never]]);
    const first = new ContainerHost(store, Z, registry);
    const second = new ContainerHost(store, Z, registry);
    store.setContainerState(Z, 0);
    store.moveNode(pane, outside);
    store.moveNode(pane, Z);
    expect(store.getContainerState(Z)).toBe(11);
    first.destroy();
    store.moveNode(pane, outside);
    store.moveNode(pane, Z);
    expect(store.getContainerState(Z)).toBe(22);
    second.destroy();
  });

  it('refreshes a filter when a nested container changes its pin policy or order', () => {
    const store = build();
    const nested = asNodeId('nested');
    const first = asNodeId('first');
    const second = asNodeId('second');
    store.registerNode(
      createNode({ id: nested, parentId: Z, container: { strategyId: 'stack', config: {} } }),
    );
    store.showNode(nested);
    store.setAllowsPinning(nested, true);
    const out = new ContainerHost(store, Z, REGISTRY, {
      includeChild: ({ container }) =>
        container?.allowsPinning === true &&
        (container.childOrder.length === 0 || container.childOrder[0] === first),
    });
    out.setViewport({ w: 200, h: 400 });
    expect(out.layout().placements.has(nested)).toBe(true);
    store.setAllowsPinning(nested, false);
    expect(out.layout().placements.has(nested)).toBe(false);
    store.setAllowsPinning(nested, true);
    for (const id of [first, second]) {
      store.registerNode(createNode({ id, parentId: nested }));
      store.showNode(id);
    }
    expect(out.layout().placements.has(nested)).toBe(true);
    store.setChildOrder(nested, [second, first]);
    expect(out.layout().placements.has(nested)).toBe(false);
    out.destroy();
  });
});

describe('live collapse in host strategy hooks', () => {
  it('uses live descendants in commands and arrival layout items', () => {
    const store = build(
      new Store({
        collapsePolicy: collapse({ to: 24 }),
        throttle: { notifyMs: 100 },
        clock: new FakeClock(),
      }),
    );
    const group = asNodeId('group');
    const content = asNodeId('content');
    const outside = asNodeId('outside');
    const arrival = asNodeId('arrival');
    store.registerNode(
      createNode({ id: group, parentId: Z, container: { strategyId: 'stack', config: {} } }),
    );
    store.registerNode(createNode({ id: content, parentId: group }));
    store.registerNode(createNode({ id: outside, container: { strategyId: 'stack', config: {} } }));
    store.registerNode(createNode({ id: arrival, parentId: outside }));
    store.showNode(group);
    store.showNode(arrival);
    store.flushNow();
    const strategy: LayoutStrategy<number> = {
      name: 'collapse command',
      initialState: () => 0,
      layout: () => ({ placements: new Map(), affordances: [] }),
      command: (_state, _cmd, { items }) =>
        items.find((item) => item.id === group)?.collapse?.extent ?? -1,
      land: ({ items }) => (items.find((item) => item.id === group)?.collapse?.extent ?? 0) + 100,
    };
    const out = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    out.setViewport({ w: 200, h: 400 });
    out.command({ type: 'count' });
    expect(store.getContainerState(Z)).toBe(24);
    store.showNode(content);
    expect(store.getNode(content)?.lifecycle.state).not.toBe('visible');
    out.command({ type: 'count' });
    expect(store.getContainerState(Z)).toBe(-1);
    store.moveNode(arrival, Z);
    expect(store.getContainerState(Z)).toBe(100);
    out.destroy();
  });

  it('resolves incoming cell-drop collapse from live descendants', () => {
    const store = build(
      new Store({
        collapsePolicy: collapse({ to: 24 }),
        throttle: { notifyMs: 100 },
        clock: new FakeClock(),
      }),
    );
    const incoming = asNodeId('incoming');
    const content = asNodeId('content');
    const outside = asNodeId('outside');
    store.registerNode(createNode({ id: outside, container: { strategyId: 'stack', config: {} } }));
    store.registerNode(
      createNode({
        id: incoming,
        parentId: outside,
        container: { strategyId: 'stack', config: {} },
      }),
    );
    store.registerNode(createNode({ id: content, parentId: incoming }));
    store.showNode(incoming);
    store.flushNow();
    const strategy: LayoutStrategy = {
      name: 'collapse cell',
      layout: () => ({ placements: new Map(), affordances: [] }),
      cellAt: ({ insertItem }) => ({ col: insertItem?.collapse === undefined ? 1 : 0, row: 0 }),
    };
    const out = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    out.setViewport({ w: 200, h: 400 });
    const point = { x: 15, y: 15 };
    expect(out.cellAt(point, incoming)).toMatchObject({ col: 0 });
    store.showNode(content);
    expect(store.getNode(content)?.lifecycle.state).not.toBe('visible');
    expect(out.cellAt(point, incoming)).toMatchObject({ col: 1 });
    out.destroy();
  });
});
