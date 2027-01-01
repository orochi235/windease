import { describe, expect, it } from 'vitest';
import { collapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { gridStrategy } from './layout/grid/index.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';
import { runTrial } from './store/trial.js';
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
  it('falls through to insertion when the strategy has no cell probe', () => {
    const h = host(build());
    expect(h.cellAt({ x: 10, y: 10 })).toBeNull();
    h.destroy();
    expect(h.cellAt({ x: 10, y: 10 })).toBeUndefined();
  });

  it.each(['autoPrune', 'autoUnsplit'] as const)(
    'invalidates layout immediately on %s changes',
    (flag) => {
      const store = build();
      const pane = asNodeId('p1');
      store.ensureContainer(pane, 'strip', {});
      const host = new ContainerHost(store, Z, REGISTRY, {
        includeChild: (child) => child.container?.[flag] !== true,
      });
      host.setViewport({ w: 200, h: 200 });
      const observed: [boolean, boolean, boolean][] = [];
      store.events.on(`container.${flag}Changed`, ({ from, to }) => {
        observed.push([from, to, host.layout().placements.has(pane)]);
      });
      const set =
        flag === 'autoPrune' ? store.setAutoPrune.bind(store) : store.setAutoUnsplit.bind(store);
      expect(host.layout().placements.has(pane)).toBe(true);
      set(pane, true);
      expect(host.layout().placements.has(pane)).toBe(false);
      set(pane, true);
      set(pane, false);
      expect(host.layout().placements.has(pane)).toBe(true);
      expect(observed).toEqual([
        [false, true, false],
        [true, false, true],
      ]);
      host.destroy();
    },
  );

  it('rechecks cached handles as lock suspension begins and ends', () => {
    const store = build();
    store.setLock(Z, { arrange: true });
    const h = host(store);
    const count = () => h.layout().affordances.length;
    expect(count()).toBe(0);
    expect(store.withLocksSuspended(count)).toBeGreaterThan(0);
    expect(count()).toBe(0);
    h.destroy();
  });

  it('keeps a trial’s layout out of the persistent host cache', () => {
    const store = build();
    const other = asNodeId('other');
    const pane = asNodeId('p1');
    store.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
    const h = host(store);
    const outcome = runTrial(store, () => {
      store.moveNode(pane, other);
      return h.layout().placements.has(pane);
    });
    expect(outcome.ok && outcome.result).toBe(false);
    expect(h.layout().placements.has(pane)).toBe(true);
    h.destroy();
  });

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

  it('keeps each host’s visible rectangle to itself', () => {
    const a = host(build());
    const b = host(build());
    a.setScroll({ x: 50, y: 0 });
    expect(a.layout().visible).toEqual(expect.objectContaining({ x: 50, y: 0 }));
    expect(b.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 0 }));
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
    expect(store.truth.getNode(asNodeId('p1'))?.membership?.placement).toEqual({});
    h.dispatchAffordance({ affordanceId: 'resize-x-p1', kind: 'drag', payload: { dx: 30 } });

    expect(store.truth.getNode(asNodeId('p1'))?.membership?.placement.size).toEqual({ w: 230 });
    expect(store.truth.getNode(asNodeId('p2'))?.membership?.placement.size).toEqual({ w: 170 });
    h.destroy();
  });

  it.each(['replace', 'reinstall', 'config'] as const)(
    'commits a seam resize before a transaction begin listener makes a %s change',
    (change) => {
      const store = build();
      const config = { axis: 'x', resizeMode: 'neighbor' };
      store.updateContainerConfig(Z, config);
      const registry = new Map([...REGISTRY, ['grid', gridStrategy as never]]);
      const h = new ContainerHost(store, Z, registry);
      h.setViewport({ w: 400, h: 400 });
      const seam = h.layout().affordances[0]!;
      const off = store.events.on('transaction.begin', () => {
        if (change === 'config') store.updateContainerConfig(Z, { axis: 'y' });
        else store.setStrategy(Z, 'grid');
        if (change === 'reinstall') {
          store.setStrategy(Z, 'stack');
          store.updateContainerConfig(Z, config);
        }
      });

      h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dx: 30 } });

      expect(store.getPlacement(asNodeId('p1'))).toEqual({ size: { w: 230 } });
      expect(store.getPlacement(asNodeId('p2'))).toEqual({ size: { w: 170 } });
      const container = store.truth.getNode(Z)?.container;
      expect(container?.strategyId).toBe(change === 'replace' ? 'grid' : 'stack');
      if (change === 'config') expect(container?.config).toMatchObject({ axis: 'y' });
      off();
      h.destroy();
    },
  );

  it('classifies cell sources against the published row during throttled moves', () => {
    const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
    const source = asNodeId('p1');
    const outside = asNodeId('outside');
    store.registerNode(createNode({ id: outside, container: { strategyId: 'stack', config: {} } }));
    store.moveNode(source, outside);
    store.setPlacement(source, 'span', { cols: 2, rows: 1 });
    store.flushNow();
    const strategy: LayoutStrategy = {
      name: 'cell probe',
      layout: () => ({ placements: new Map(), affordances: [] }),
      cellAt: ({ items, insertItem }) => ({
        col: insertItem?.placement?.span?.cols ?? Number(items.some(({ id }) => id === source)),
        row: 0,
      }),
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    const point = { x: 10, y: 10 };
    store.moveNode(source, Z);
    expect(h.cellAt(point, source)?.col).toBe(2);
    store.flushNow();
    store.moveNode(source, outside);
    expect(h.cellAt(point, source)?.col).toBe(1);
    h.destroy();
  });

  it.each([false, true])(
    'refreshes a filter that reads another branch (throttled: %s)',
    (throttled) => {
      const store = build(
        new Store({
          clock: new FakeClock(),
          ...(throttled ? { throttle: { notifyMs: 100 } } : {}),
        }),
      );
      const other = asNodeId('other');
      const first = asNodeId('first');
      const second = asNodeId('second');
      const p1 = asNodeId('p1');
      const p2 = asNodeId('p2');
      store.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
      for (const id of [first, second]) {
        store.registerNode(createNode({ id, parentId: other, focus: true }));
        store.showNode(id);
      }
      store.flushNow();
      const h = new ContainerHost(store, Z, REGISTRY, {
        includeChild: ({ id }) =>
          id ===
          (store.truth.focusedId === second && !store.truth.getNode(first)?.meta?.title ? p2 : p1),
      });
      h.setViewport({ w: 200, h: 400 });
      store.focusNode(first);
      expect([...h.layout().placements.keys()]).toEqual([p1]);
      store.focusNode(second);
      expect([...h.layout().placements.keys()]).toEqual([p2]);
      store.setMeta(first, { title: 'show first' });
      expect([...h.layout().placements.keys()]).toEqual([p1]);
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
    expect(h.cellAt({ x: 10, y: 10 })).toBeUndefined();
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
      dispatchAffordance: ({ store }) => {
        store.updateContainerConfig(Z, { marker: true });
        return [{ id: child, patch: { size: { h: 100 } } }];
      },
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
    expect(s.truth.getNode(Z)?.container?.config).not.toHaveProperty('marker');

    h.dispatchAffordance({ affordanceId: 'resize', kind: 'drag', payload: { dy: 20 } });
    expect(s.getPlacement(child)).toEqual({ size: { h: 100 } });
    expect(s.truth.getNode(Z)?.container?.state).toBe(1);
    expect(s.truth.getNode(Z)?.container?.config).toHaveProperty('marker', true);
    expect(order).toEqual(['begin', 'placement', 'state', 'end']);
    h.destroy();
  });

  it.each(['parent', 'pane'] as const)(
    'finishes a seam resize whose begin listener locks the %s, and refuses the next',
    (lock) => {
      const s = build();
      s.updateContainerConfig(Z, { resizeMode: 'neighbor' });
      const h = host(s);
      const seam = h.layout().affordances[0]!;
      const off = s.events.on('transaction.begin', () => {
        off();
        if (lock === 'parent') s.setLock(Z, { arrange: true });
        else s.setLock(asNodeId('p2'), { resize: true });
      });

      for (let drags = 0; drags < 2; drags++) {
        h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dy: 30 } });
        expect(s.getPlacement(asNodeId('p1'))).toEqual({ size: { h: 230 } });
        expect(s.getPlacement(asNodeId('p2'))).toEqual({ size: { h: 170 } });
      }
      h.destroy();
    },
  );

  it('asks a placement owner installed at transaction begin from the next seam resize on', () => {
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
    const drag = () =>
      h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dy: 30 } });

    drag();
    expect(sizes).toEqual([]);
    expect([s.getPlacement(a).size, s.getPlacement(b).size]).toEqual([{ h: 230 }, { h: 170 }]);

    drag();
    expect(sizes).toEqual([{ h: 140 }]);
    expect([s.getPlacement(a).size, s.getPlacement(b).size]).toEqual([{ h: 260 }, { h: 170 }]);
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
      initialState: () => 0,
      layout: () => ({ placements: new Map(), affordances: [] }),
      depart: (_id, state) => state + 1,
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    store.moveNode(asNodeId('p1'), destination);
    store.moveNode(asNodeId('p2'), destination);

    expect(heard).toEqual([2, 2]);
    expect(store.getContainerState(Z)).toBe(2);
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

  it('writes the paint rank before a listener destroys the desktop host', () => {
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
    const removeListener = store.events.on('node.placementChanged', () => h.destroy());
    const h = new ContainerHost(store, Z, new Map([['desktop', desktopStrategy() as never]]));
    h.setViewport({ w: 400, h: 400 });
    store.raise(a);
    expect(store.truth.getChildren(Z).map(({ id }) => id)).toEqual([a, b]);
    expect(store.getPlacement(a)).toEqual({ rank: 1 });
    expect(store.getPlacement(b)).toEqual({});
    removeListener();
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
    expect(h.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 10 }));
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

it('only keeps placement controls registered while available for mounting', () => {
  const store = build();
  const pane = asNodeId('p1');
  const h = new ContainerHost(store, Z, REGISTRY, { detached: true });
  const delivered: unknown[] = [];
  h.registerPlacementControl(pane, (placement) => delivered.push(placement));
  h.attach();
  h.writePlacement(pane, { size: { h: 40 } }, 'custom');
  expect(delivered).toEqual([{ size: { h: 40 } }]);
  h.destroy();
  h.registerPlacementControl(pane, (placement) => delivered.push(placement));
  h.attach();
  h.writePlacement(pane, { size: { h: 60 } }, 'custom');
  expect(delivered).toHaveLength(1);
  expect(store.getPlacement(pane)).toEqual({ size: { h: 60 } });
  h.destroy();
});

it('uses the published span for an incoming pane while a lifecycle update is held', () => {
  const store = build(
    new Store({ clock: new FakeClock(), throttle: { notifyMs: 10, dwell: { lifecycle: 100 } } }),
  );
  const outside = asNodeId('outside');
  const pane = asNodeId('p1');
  store.registerNode(createNode({ id: outside, container: { strategyId: 'stack', config: {} } }));
  store.moveNode(pane, outside);
  store.setPlacement(pane, 'span', { cols: 1, rows: 1 });
  store.flushNow();
  const probe: LayoutStrategy = {
    name: 'span probe',
    layout: () => ({ placements: new Map(), affordances: [] }),
    cellAt: ({ insertItem }) => ({ col: insertItem?.placement?.span?.cols ?? 0, row: 0 }),
  };
  const h = new ContainerHost(store, Z, new Map([['stack', probe as never]]));
  h.setViewport({ w: 200, h: 400 });
  store.hideNode(pane);
  store.setPlacement(pane, 'span', { cols: 2, rows: 1 });
  expect(h.cellAt({ x: 10, y: 10 }, pane)?.col).toBe(1);
  store.flushNow();
  expect(h.cellAt({ x: 10, y: 10 }, pane)?.col).toBe(2);
  h.destroy();
});

it('reads published visibility inside each publication listener', () => {
  const clock = new FakeClock();
  const store = build(new Store({ clock, throttle: { notifyMs: 10, dwell: { lifecycle: 100 } } }));
  store.flushNow();
  const h = host(store);
  const panes = [asNodeId('p1'), asNodeId('p2')];
  for (const pane of panes) store.hideNode(pane);
  expect(h.layout().placements.size).toBe(2);
  const seen: boolean[] = [];
  store.events.on('throttle.published', ({ id }) => {
    if (panes.includes(id)) seen.push(h.layout().placements.has(id));
  });
  clock.advance(200);
  expect(seen).toEqual([false, false]);
  h.destroy();
});

it.each([false, true])(
  'keeps the latest headless measurement only on a round trip (%s)',
  (roundTrip) => {
    const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
    const outside = asNodeId('outside');
    const pane = asNodeId('p1');
    store.registerNode(createNode({ id: outside, container: { strategyId: 'stack', config: {} } }));
    store.flushNow();
    const h = host(store);
    h.setNaturalSize(pane, { w: 20, h: 30 });
    store.moveNode(pane, outside);
    expect(store.published.getParent(pane)?.id).toBe(Z);
    h.setNaturalSize(pane, { w: 40, h: 50 });
    if (roundTrip) store.moveNode(pane, Z);
    store.flushNow();
    expect(h.naturalSize(pane)).toEqual(roundTrip ? { w: 40, h: 50 } : undefined);
    h.destroy();
  },
);

it.each(['order', 'config', 'replacement'])(
  'keeps a reordered proposal while the same strategy is installed (%s)',
  (change) => {
    const store = build();
    const pane = asNodeId('p2');
    const strategy: LayoutStrategy = {
      name: 'reordering strategy',
      layout: () => ({
        placements: new Map(),
        affordances: [{ id: 'move', kind: 'click', rect: { x: 0, y: 0, z: 0, w: 10, h: 10 } }],
      }),
      dispatchAffordance: ({ store }) => {
        store.reorderInParent(pane, 0);
        if (change === 'config') store.updateContainerConfig(Z, { active: pane });
        if (change === 'replacement') store.setStrategy(Z, 'replacement');
        return [{ id: pane, patch: { position: { x: 10, y: 20 } } }];
      },
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    h.dispatchAffordance({ affordanceId: 'move', kind: 'click', payload: {} });
    expect(store.truth.getChildren(Z)[0]?.id).toBe(pane);
    expect(store.getPlacement(pane)).toEqual(
      change === 'replacement' ? {} : { position: { x: 10, y: 20 } },
    );
    h.destroy();
  },
);

it('keeps landing state alongside the config written by the landing hook', () => {
  const store = build();
  const outside = asNodeId('outside');
  const pane = asNodeId('p1');
  store.registerNode(createNode({ id: outside, container: { strategyId: 'stack', config: {} } }));
  store.moveNode(pane, outside);
  const strategy: LayoutStrategy<number> = {
    name: 'landing strategy',
    initialState: () => 0,
    layout: () => ({ placements: new Map(), affordances: [] }),
    land: ({ store, ids, state }) => {
      store.updateContainerConfig(Z, { active: ids[0] });
      return state + ids.length;
    },
  };
  const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
  store.moveNode(pane, Z);
  expect(store.truth.getNode(Z)?.container?.config).toHaveProperty('active', pane);
  expect(store.truth.getContainerState(Z)).toBe(1);
  h.destroy();
});

it.each([
  ['size', { h: 80 }],
  ['span', { cols: 2, rows: 1 }],
  ['share', 0.5],
  ['fill', true],
])('classifies %s proposals as resize writes for locks and owners', (key, value) => {
  const store = build();
  const pane = asNodeId('p2');
  const patch = { [key]: value };
  const strategy: LayoutStrategy = {
    name: 'secondary resize',
    layout: () => ({
      placements: new Map(),
      affordances: [
        {
          id: 'resize',
          kind: 'gutter',
          rect: { x: 0, y: 0, z: 0, w: 10, h: 10 },
          affects: [asNodeId('p1')],
        },
      ],
    }),
    dispatchAffordance: () => [{ id: pane, patch }],
  };
  const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
  h.setViewport({ w: 200, h: 400 });
  const written = new Set<typeof pane>();
  const dispatch = () =>
    h.dispatchAffordance({ affordanceId: 'resize', kind: 'drag', payload: { dy: 20 } }, written);
  store.setLock(pane, { resize: true });
  dispatch();
  expect(store.getPlacement(pane)).toEqual({});
  expect(written.size).toBe(0);
  store.setLock(pane, {});
  const received: unknown[] = [];
  const release = h.registerPlacementControl(pane, (placement) => received.push(placement));
  dispatch();
  expect(received).toEqual([patch]);
  expect([...written]).toEqual([pane]);
  release();
  written.clear();
  dispatch();
  expect(store.getPlacement(pane)).toEqual(patch);
  expect([...written]).toEqual([pane]);
  h.destroy();
});

function nestedLimitHosts(limits: NonNullable<LayoutStrategy['limits']>, depth: number) {
  const store = build();
  const pane = asNodeId('p1');
  const other = asNodeId('p2');
  const inner = asNodeId('inner');
  let parent = Z;
  for (let level = 1; level <= depth; level++) {
    const id = level === depth ? inner : asNodeId('middle');
    store.registerNode(
      createNode({
        id,
        parentId: parent,
        container: { strategyId: 'limited', config: {} },
      }),
    );
    store.showNode(id);
    parent = id;
  }
  store.moveNode(pane, inner);
  store.moveNode(other, inner);
  const registry: StrategyRegistry = new Map<string, LayoutStrategy<unknown>>([
    [
      'stack',
      {
        name: 'limit probe',
        layout: ({ items }) => ({
          placements: new Map(
            items.map(({ id, hints }) => [
              id,
              { x: 0, y: 0, z: 0, w: hints?.minSize?.w ?? 0, h: 10 },
            ]),
          ),
          affordances: [],
        }),
      },
    ],
    [
      'limited',
      {
        name: 'nested limits',
        layout: () => ({ placements: new Map(), affordances: [] }),
        limits,
      },
    ],
  ]);
  const outer = new ContainerHost(store, Z, registry);
  outer.setViewport({ w: 200, h: 400 });
  const width = () => outer.layout().placements.get(depth === 1 ? inner : asNodeId('middle'))?.w;
  return { store, pane, other, inner, registry, outer, width };
}

it.each(['preferredSize', 'moveLock'])('refreshes nested limits that read %s', (input) => {
  const { store, pane, outer, width } = nestedLimitHosts(
    ({ items }) => ({
      min: {
        w: items.reduce(
          (max, item) =>
            Math.max(
              max,
              input === 'preferredSize'
                ? (item.hints?.preferredSize?.w ?? 0)
                : item.lock?.move
                  ? 60
                  : 0,
              item.hints?.minSize?.w ?? 0,
            ),
          0,
        ),
      },
    }),
    2,
  );
  expect(width()).toBe(0);
  if (input === 'preferredSize') store.setHints(pane, { preferredSize: { w: 60, h: 10 } });
  else store.setLock(pane, { move: true });
  expect(width()).toBe(60);
  outer.destroy();
});

it.each([1, 2])('refreshes projected admissions %i levels down on unrelated writes', (depth) => {
  const { store, pane, other, inner, registry, outer, width } = nestedLimitHosts(
    ({ items }) => ({
      min: { w: Math.max(0, ...items.map(({ hints }) => hints?.minSize?.w ?? 0)) },
    }),
    depth,
  );
  const toggle = asNodeId('unrelated');
  store.registerNode(createNode({ id: toggle }));
  store.setHints(pane, { minSize: { w: 30, h: 10 } });
  store.setHints(other, { minSize: { w: 80, h: 10 } });
  expect(width()).toBe(80);
  const nested = new ContainerHost(store, inner, registry, {
    includeChild: ({ id }) => id === (store.truth.getNode(toggle)?.meta?.title ? other : pane),
  });
  expect(width()).toBe(30);
  store.setMeta(toggle, { title: 'wide' });
  expect(width()).toBe(80);
  nested.destroy();
  outer.destroy();
});

it('refreshes enclosing limits when a different nested view becomes measured', () => {
  const { store, pane, other, inner, registry, outer, width } = nestedLimitHosts(
    ({ items }) => ({
      min: { w: Math.max(0, ...items.map(({ hints }) => hints?.minSize?.w ?? 0)) },
    }),
    1,
  );
  store.setHints(pane, { minSize: { w: 30, h: 10 } });
  store.setHints(other, { minSize: { w: 80, h: 10 } });
  const first = new ContainerHost(store, inner, registry);
  const second = new ContainerHost(store, inner, registry, {
    includeChild: ({ id }) => id === pane,
  });
  first.setViewport({ w: 200, h: 100 });
  expect(width()).toBe(80);
  second.setViewport({ w: 200, h: 100 });
  expect(width()).toBe(30);
  second.setViewport(null);
  expect(width()).toBe(80);
  second.destroy();
  first.destroy();
  outer.destroy();
});

it('refreshes the enclosing limits after the last nested host detaches', () => {
  const { store, registry, inner, outer, width } = nestedLimitHosts(() => ({ min: { w: 30 } }), 1);
  const nested = registry.get('limited')!;
  const innerHost = new ContainerHost(
    store,
    inner,
    new Map([['limited', { ...nested, limits: () => ({ min: { w: 120 } }) }]]),
  );
  expect(width()).toBe(120);
  innerHost.destroy();
  expect(width()).toBe(30);
  outer.destroy();
});

it('refreshes headless child limits after successful draws and rollbacks', () => {
  const { store, registry, inner, pane, other, outer, width } = nestedLimitHosts(
    ({ items }) => ({
      min: { w: Math.max(0, ...items.map(({ hints }) => hints?.minSize?.w ?? 0)) },
    }),
    1,
  );
  store.setHints(pane, { minSize: { w: 80, h: 0 } });
  store.setHints(other, { minSize: { w: 40, h: 0 } });
  const draw = (selected: typeof pane) =>
    runStrategyForContainer(
      store,
      inner,
      { w: 120, h: 100 },
      registry.get('limited')!,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      (node) => node.id === selected,
    );
  draw(pane);
  expect(width()).toBe(80);
  draw(other);
  expect(width()).toBe(40);
  expect(() =>
    store.transact(() => {
      draw(pane);
      expect(width()).toBe(80);
      throw new Error('revert draw');
    }),
  ).toThrow('revert draw');
  expect(width()).toBe(40);
  outer.destroy();
});

it.each(['depart', 'round trip', 'command'] as const)(
  'discards state from a replaced installation after %s',
  (action) => {
    const store = build();
    const target = asNodeId('target');
    store.registerNode(createNode({ id: target, container: { strategyId: 'other', config: {} } }));
    const replace = () => {
      store.setStrategy(Z, 'other');
      if (action === 'round trip') store.setStrategy(Z, 'stack');
      return { outgoing: false };
    };
    const strategy: LayoutStrategy<{ outgoing: boolean } | undefined> = {
      name: 'outgoing',
      layout: () => ({ placements: new Map(), affordances: [] }),
      command: replace,
      depart: replace,
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    store.setContainerState(Z, { outgoing: true });
    if (action === 'command') h.command({ type: 'replace' });
    else store.moveNode(asNodeId('p1'), target);
    expect(store.truth.getContainerState(Z)).toBeUndefined();
    h.destroy();
  },
);

it.each(['config', 'strategy', 'render hint'] as const)(
  'reads its own published %s during the publication event',
  (input) => {
    const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
    const probe = (width: number): LayoutStrategy => ({
      name: 'publication probe',
      layout: ({ items, options }) => ({
        placements: new Map(
          items.map(({ id }) => [
            id,
            { x: 0, y: 0, z: 0, w: Number(options.width ?? width), h: 20 },
          ]),
        ),
        affordances: [],
      }),
    });
    const registry = new Map<string, LayoutStrategy>([
      ['stack', probe(20)],
      ['other', probe(40)],
    ]);
    store.setStrategy(Z, 'stack', {});
    store.flushNow();
    const h = new ContainerHost(store, Z, registry);
    h.setViewport({ w: 200, h: 400 });
    const read = () => {
      const layout = h.layout();
      return layout.mode === 'flow' ? 'flow' : layout.placements.get(asNodeId('p1'))?.w;
    };
    expect(read()).toBe(20);
    if (input === 'config') store.updateContainerConfig(Z, { width: 40 });
    else if (input === 'strategy') store.setStrategy(Z, 'other');
    else store.setHints(Z, { render: 'flow' });
    expect(read()).toBe(20);
    const seen: ReturnType<typeof read>[] = [];
    store.events.on('throttle.published', ({ id }) => {
      if (id === Z) seen.push(read());
    });
    const notifications: number[] = [];
    h.subscribe(() => notifications.push(1));
    store.flushNow();
    expect(seen).toEqual([input === 'render hint' ? 'flow' : 40]);
    expect(notifications).toHaveLength(1);
    h.destroy();
  },
);

it.each(['config write', 'arrange lock'] as const)(
  'keeps departure state attached to the current strategy through a %s',
  (action) => {
    const store = build();
    const target = asNodeId('target');
    store.registerNode(createNode({ id: target, container: { strategyId: 'other', config: {} } }));
    const strategy: LayoutStrategy<{ departed: boolean } | undefined> = {
      name: 'departing',
      layout: () => ({ placements: new Map(), affordances: [] }),
      depart: () => {
        if (action === 'config write') store.updateContainerConfig(Z, { marker: true });
        return { departed: true };
      },
    };
    const h = new ContainerHost(store, Z, new Map([['stack', strategy as never]]));
    h.setViewport({ w: 200, h: 400 });
    store.setContainerState(Z, { departed: false });
    if (action === 'arrange lock') store.setLock(Z, { arrange: true });
    store.moveNode(asNodeId('p1'), target);
    expect(store.truth.getContainerState(Z)).toEqual({ departed: true });
    h.destroy();
  },
);

it('notifies a renewing layout subscription once per invalidation', () => {
  const h = host(build());
  let calls = 0;
  const renew = () => {
    calls++;
    h.layout();
    if (calls === 1) {
      off();
      off = h.subscribe(renew);
    }
  };
  let off = h.subscribe(renew);
  try {
    h.layout();
    h.setViewport({ w: 300, h: 400 });
    expect(calls).toBe(1);
    h.setViewport({ w: 350, h: 400 });
    expect(calls).toBe(2);
  } finally {
    off();
    h.destroy();
  }
});

it('tells a layout subscriber to redraw an intermediate layout after rollback', () => {
  const store = build();
  const h = host(store);
  const id = asNodeId('p1');
  const height = () => h.layout().placements.get(id)?.h;
  const original = height();
  const seen: (number | undefined)[] = [];
  h.subscribe(() => seen.push(height()));
  try {
    expect(() =>
      store.transact(() => {
        store.patchPlacement(id, { size: { h: 125 } });
        expect(height()).toBe(125);
        expect(seen).toEqual([]);
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    expect(seen).toEqual([original]);
  } finally {
    h.destroy();
  }
});

it('defers a listener registered again by another listener until the next notice', () => {
  const h = host(build());
  const calls: string[] = [];
  const later = () => calls.push('later');
  const first = h.subscribe(() => {
    calls.push('first');
    h.layout();
    if (calls.length === 1) {
      off();
      off = h.subscribe(later);
    }
  });
  let off = h.subscribe(later);
  try {
    h.layout();
    h.setViewport({ w: 300, h: 400 });
    expect(calls).toEqual(['first']);
    h.setViewport({ w: 350, h: 400 });
    expect(calls).toEqual(['first', 'first', 'later']);
  } finally {
    off();
    first();
    h.destroy();
  }
});
