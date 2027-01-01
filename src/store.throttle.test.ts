import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { viewOf } from './fsm.js';
import { HistoryController } from './history.js';
import { floatingStrategy } from './layout/floating.js';
import { pageStrategy } from './layout/page.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/strategy.js';
import { swell, warp } from './layout/warp.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { shownChildren } from './showing.js';
import { deserialize, type SerializedStore, serialize } from './snapshot/index.js';
import { coreOf } from './store/core.js';
import { Store } from './store/index.js';
import { captureTrace } from './test-utils/capture-trace.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { recordEvents } from './test-utils/record-events.js';
import type { ThrottlePolicy } from './throttle/index.js';

const tick = () => new Promise<void>((r) => queueMicrotask(() => r()));

// `NodeId` is a branded string, so every test in this file builds nodes
// through these three helpers.
const nid = (s: string) => asNodeId(s);
const zone = (id: string) =>
  createNode({
    kind: 'zone',
    container: { strategyId: 'grid', config: {} },
    id: nid(id),
  });
const panel = (id: string, parentId: string) =>
  createNode({
    kind: 'panel',
    focus: true,
    id: nid(id),
    parentId: nid(parentId),
  });

describe('Store construction', () => {
  it('still constructs with no arguments', () => {
    const store = new Store();
    expect(store.nodes.size).toBe(0);
  });

  it('is passthrough when no throttle policy is given', () => {
    const store = new Store();
    expect(store.nodes).toBe(store.truth.nodes);
  });

  it('allocates a separate projection when throttled', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    expect(store.nodes).not.toBe(store.truth.nodes);
  });

  it('notifies subscribers on a microtask when un-throttled', async () => {
    const store = new Store();
    let calls = 0;
    store.subscribe(() => {
      calls++;
    });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    expect(calls).toBe(0);
    await tick();
    expect(calls).toBe(1);
  });
});

describe('Store mutation and publication event order', () => {
  it('delivers publication to a listener installed by the pending edge in the same transaction', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const root = nid('root');
    store.registerNode(zone(root));
    store.flushNow();
    const published = vi.fn();
    store.events.on('throttle.pending', ({ id }) => {
      if (id !== root) return;
      const off = store.events.on('throttle.published', (event) => {
        if (event.id !== root) return;
        off();
        published(event);
      });
    });
    store.transact(() => {
      store.patchActivity(root, { count: 1 });
      store.flushNow();
    });
    expect(published).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: root }));
  });

  it('delivers a pending edge to all listeners before a reentrant flush reports its end', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const root = nid('root');
    store.registerNode(zone(root));
    store.flushNow();

    store.events.on('throttle.pending', () => store.flushNow());
    const episodes = recordEvents(store, 'throttle.pending', 'throttle.published');
    store.patchActivity(root, { count: 1 });

    expect(episodes.log.map(({ name }) => name)).toEqual([
      'throttle.pending',
      'throttle.published',
    ]);
    expect(store.getPending(root)).toBeNull();
  });

  it('delivers a published edge to all listeners before a reentrant edit reports a new episode', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const root = nid('root');
    store.registerNode(zone(root));
    store.flushNow();

    const unlisten = store.events.on('throttle.published', () => {
      unlisten();
      store.patchActivity(root, { count: 2 });
    });
    const episodes = recordEvents(store, 'throttle.pending', 'throttle.published');
    store.patchActivity(root, { count: 1 });
    store.flushNow();

    expect(episodes.log.map(({ name }) => name)).toEqual([
      'throttle.pending',
      'throttle.published',
      'throttle.pending',
    ]);
    expect(store.getPending(root)).not.toBeNull();
  });

  it('publishes transit transitions sent through a published record', () => {
    const store = new Store({
      throttle: { notifyMs: 32, dwell: { transit: 100 } },
      clock: new FakeClock(),
    });
    const pane = nid('pane');
    store.registerNode(zone('root'));
    store.registerNode(panel(pane, 'root'));
    store.flushNow();

    const published = store.getNode(pane)!.membership!.transit;
    const transitions = recordEvents(store, 'node.transitioned');
    expect(published.send('beginClaim')).toBe(true);
    expect(store.getPending(pane)?.dwellMs).toBe(100);
    expect(store.getNode(pane)?.membership?.transit.state).toBe('idle');
    store.flushNow();
    expect(store.getNode(pane)?.membership?.transit.state).toBe('claiming');

    expect(published.send('settle')).toBe(true);
    expect(store.getPending(pane)?.bypass).toBe(true);
    store.flushNow();
    expect(store.getNode(pane)?.membership?.transit.state).toBe('idle');
    expect(transitions.of('node.transitioned')).toEqual([
      { id: pane, machine: 'transit', from: 'idle', to: 'claiming' },
      { id: pane, machine: 'transit', from: 'claiming', to: 'idle' },
    ]);
  });

  it('delivers all grouped published edges before an observer starts a new episode', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const root = nid('root');
    const pane = nid('pane');
    store.registerNode(zone(root));
    store.registerNode(panel(pane, root));
    store.setPinned(pane, 0);
    store.flushNow();

    store.events.on('throttle.published', ({ id }) => {
      if (id === root) store.patchActivity(pane, { count: 1 });
    });
    const episodes = recordEvents(store, 'throttle.pending', 'throttle.published');
    store.setAllowsPinning(root, false);
    store.flushNow();

    expect(
      episodes.log.filter(({ payload }) => payload.id === pane).map(({ name }) => name),
    ).toEqual(['throttle.pending', 'throttle.published', 'throttle.pending']);
    expect(store.getPending(pane)).not.toBeNull();
  });

  it.each(['config', 'state'] as const)(
    'reports the outer container %s before a nested pending mutation',
    (field) => {
      const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
      const root = nid('root');
      store.registerNode(zone(root));
      const write = (n: number) =>
        field === 'config'
          ? store.updateContainerConfig(root, { gap: n })
          : store.setContainerState(root, n);
      write(4);
      store.flushNow();
      const events = recordEvents(store, 'container.configChanged', 'container.stateChanged');
      store.events.on('throttle.pending', ({ id }) => {
        if (id === root) write(12);
      });
      write(8);
      const value = (n: number) => (field === 'config' ? { gap: n } : n);
      expect(events.log.map(({ payload }) => [payload.from, payload.to])).toEqual([
        [value(4), value(8)],
        [value(8), value(12)],
      ]);
    },
  );

  it('reports destruction before the former parent becomes pending', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const root = nid('root');
    const child = nid('child');
    store.registerNode(zone(root));
    store.registerNode(panel(child, root));
    store.showNode(child);
    store.flushNow();
    const seen: string[] = [];
    const snapshots: SerializedStore[] = [];
    store.events.on('node.transitioned', ({ id, to }) => {
      if (id === child && to === 'destroyed') seen.push('destroyed');
    });
    store.events.on('throttle.pending', ({ id }) => {
      if (id !== root) return;
      seen.push('parent pending');
      snapshots.push(serialize(store, { root }));
      store.flushNow();
    });

    store.unregisterNode(child);

    expect(seen).toEqual(['destroyed', 'parent pending']);
    expect(snapshots[0]?.nodes.map(({ id }) => id)).toEqual([root]);
    expect(store.getNode(child)).toBeUndefined();
    expect(store.getContainerView(root)?.childOrder).toEqual([]);
  });

  it('reports removal before a pending observer installs another container', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const root = nid('root');
    store.registerNode(zone(root));
    store.flushNow();
    const events = recordEvents(store, 'container.removed', 'container.added');
    store.events.on('throttle.pending', ({ id }) => {
      if (id === root && !store.truth.getNode(root)?.container)
        store.ensureContainer(root, 'strip', {});
    });
    store.removeContainer(root);
    expect(events.log).toEqual([
      { name: 'container.removed', payload: { id: root, strategyId: 'grid' } },
      { name: 'container.added', payload: { id: root, strategyId: 'strip' } },
    ]);
  });

  it.each(['strategy', 'container', 'focus'] as const)(
    'announces a staged %s episode before a listener’s synchronous flush',
    (kind) => {
      const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
      const root = nid('root');
      const pane = nid('pane');
      store.registerNode(zone(root));
      store.registerNode(panel(pane, root));
      store.showNode(pane);
      store.flushNow();
      const events = recordEvents(store, 'throttle.pending', 'throttle.published');
      const id = kind === 'strategy' ? root : pane;
      if (kind === 'strategy') {
        store.events.on('container.strategyChanged', () => store.flushNow());
        store.setStrategy(root, 'strip');
      } else if (kind === 'container') {
        store.events.on('container.added', () => store.flushNow());
        store.ensureContainer(pane, 'strip', {});
      } else {
        store.events.on('node.transitioned', (event) => {
          if (event.id === pane && event.machine === 'focus') store.flushNow();
        });
        store.focusNode(pane);
      }
      expect(
        events.log.filter((event) => event.payload.id === id).map((event) => event.name),
      ).toEqual(['throttle.pending', 'throttle.published']);
    },
  );

  it.each(['reorder', 'batch'] as const)(
    'publishes a grid %s together with the cleared cell',
    (method) => {
      const clock = new FakeClock();
      const store = new Store({
        clock,
        throttle: { notifyMs: 10, dwell: { focus: 100 }, stagger: { batch: 1, ms: 20 } },
      });
      const root = nid('root');
      const first = nid('first');
      const second = nid('second');
      const cell = { col: 0, row: 0 };
      store.registerNode(zone(root));
      store.registerNode(panel(first, root));
      store.registerNode(panel(second, root));
      store.showNode(first);
      store.showNode(second);
      store.patchPlacement(first, { cell });
      store.flushNow();
      if (method === 'reorder') store.focusNode(first);

      const snapshots: { order: readonly NodeId[] | undefined; cell: unknown }[] = [];
      const read = () => ({
        order: store.getContainerView(root)?.childOrder,
        cell: store.getNode(first)?.membership?.placement.cell,
      });
      store.events.on('throttle.published', () => snapshots.push(read()));
      if (method === 'reorder') store.reorderInParent(first, 1);
      else store.moveNodes([first], root, 1);

      expect(read()).toEqual({ order: [first, second], cell });
      expect(store.truth.getContainerView(root)?.childOrder).toEqual([second, first]);
      expect(store.truth.getNode(first)?.membership?.placement.cell).toBeUndefined();
      clock.advance(10);
      clock.advance(200);
      expect(snapshots.length).toBeGreaterThan(0);
      for (const snapshot of snapshots) {
        expect(snapshot.cell).toEqual(snapshot.order?.[0] === first ? cell : undefined);
      }
      expect(read()).toEqual({ order: [second, first], cell: undefined });
    },
  );

  it('reports a hide before a pending observer reopens the pane', () => {
    const store = new Store({
      throttle: { notifyMs: 32, dwell: { lifecycle: 100 } },
      clock: new FakeClock(),
    });
    const pane = nid('pane');
    store.registerNode(zone(pane));
    store.showNode(pane);
    store.flushNow();
    const events = recordEvents(store, 'node.transitioned');
    store.events.on('throttle.pending', ({ id }) => {
      if (id === pane) store.showNode(pane);
    });
    store.hideNode(pane);
    expect(events.of('node.transitioned').map(({ from, to }) => [from, to])).toEqual([
      ['visible', 'hidden'],
      ['hidden', 'visible'],
    ]);
  });

  it('installs lifecycle dwell before a pending observer flushes the transition', () => {
    const store = new Store({
      throttle: { notifyMs: 32, dwell: { lifecycle: 100 } },
      clock: new FakeClock(),
    });
    const pane = nid('pane');
    store.registerNode(zone(pane));
    store.showNode(pane);
    store.flushNow();
    const episodes = recordEvents(store, 'throttle.pending', 'throttle.published');
    const dwell: unknown[] = [];
    store.events.on('throttle.pending', ({ id }) => {
      if (id !== pane) return;
      dwell.push(store.getPending(id)?.dwellMs);
      store.flushNow();
    });
    store.hideNode(pane);
    expect(dwell).toEqual([100]);
    expect(episodes.log.map((event) => event.name)).toEqual([
      'throttle.pending',
      'throttle.published',
    ]);
    expect(store.getPending(pane)).toBeNull();
  });

  it('reports a raise before a pending listener restores the original order', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const root = nid('root');
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(root));
    store.registerNode(panel(a, root));
    store.registerNode(panel(b, root));
    store.flushNow();
    const events = recordEvents(store, 'node.reordered');
    store.events.on('throttle.pending', ({ id }) => {
      if (id === root) store.setChildOrder(root, [a, b]);
    });
    store.raise(a);
    expect(
      events
        .of('node.reordered')
        .filter(({ id }) => id === a)
        .map(({ toIndex }) => toIndex),
    ).toEqual([1, 0]);
    expect(store.truth.getNode(root)?.container?.childOrder).toEqual([a, b]);
  });

  it('publishes a newly registered focused pane when the prior pane’s blur listener flushes', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const root = nid('root');
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(root));
    store.registerNode(panel(a, root));
    store.showNode(a);
    store.focusNode(a);
    store.flushNow();
    const seen: unknown[] = [];
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === a && machine === 'focus' && to === 'blurred') {
        store.flushNow();
        seen.push([
          store.focusedId,
          store.getNode(a)?.focus?.state,
          store.getNode(b)?.focus?.state,
        ]);
      }
    });
    const incoming = panel(b, root);
    incoming.focus?.send('focus');
    store.registerNode(incoming);
    expect(seen).toEqual([[b, 'blurred', 'focused']]);
  });

  it('reports registration before a pending listener moves the new child', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    store.registerNode(zone('old'));
    store.registerNode(zone('new'));
    store.flushNow();
    const events = recordEvents(store, 'node.registered', 'node.moved');
    store.events.on('throttle.pending', ({ id }) => {
      if (id === nid('child')) store.moveNode(id, nid('new'));
    });
    store.registerNode(panel('child', 'old'));
    expect(events.log.map((event) => event.name)).toEqual(['node.registered', 'node.moved']);
    expect(store.truth.getParent(nid('child'))?.id).toBe('new');
  });

  it('does not remember a focused pane in an ancestor it left during a pending notification', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const first = nid('first');
    const second = nid('second');
    const group = nid('group');
    const pane = nid('pane');
    store.registerNode(zone(first));
    store.registerNode(zone(second));
    store.registerNode(
      createNode({ id: group, parentId: first, container: { strategyId: 'grid', config: {} } }),
    );
    store.registerNode(panel(pane, group));
    store.showNode(group);
    store.showNode(pane);
    store.flushNow();
    store.events.on('throttle.pending', ({ id }) => {
      if (id === group && store.truth.getParent(pane)?.id === group) store.moveNode(pane, second);
    });
    store.focusNode(pane);
    expect(store.truth.getParent(pane)?.id).toBe(second);
    expect(store.truth.getNode(first)?.container?.lastFocusedId).toBeUndefined();
    expect(store.truth.getNode(group)?.container?.lastFocusedId).toBeUndefined();
    expect(store.truth.getNode(second)?.container?.lastFocusedId).toBe(pane);
  });
});

describe('Store published projection', () => {
  it('reads the same published tree as focusedId until a move or removal publishes', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const a = nid('a');
    const b = nid('b');
    const child = nid('child');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    store.registerNode(panel(child, a));
    store.showNode(child);
    store.focusNode(child);
    store.flushNow();

    store.moveNode(child, b);

    expect(store.focusedId).toBe(child);
    expect(store.getRoot(child)?.id).toBe(a);
    expect(store.getParent(child)?.id).toBe(a);
    expect(store.getAncestors(child).map((node) => node.id)).toEqual([a, child]);
    expect(store.getChildren(a).map((node) => node.id)).toEqual([child]);
    expect(store.getChildren(b)).toEqual([]);
    expect(store.getContainerView(a)?.childOrder).toEqual([child]);
    expect(store.getContainerView(b)?.childOrder).toEqual([]);
    expect(store.truth.getContainerView(a)?.childOrder).toEqual([]);
    expect(store.truth.getContainerView(b)?.childOrder).toEqual([child]);
    expect(store.truth.getRoot(child)?.id).toBe(b);
    expect(store.truth.getParent(child)?.id).toBe(b);
    expect(store.truth.getAncestors(child).map((node) => node.id)).toEqual([b, child]);
    expect(store.truth.getChildren(a)).toEqual([]);
    expect(store.truth.getChildren(b).map((node) => node.id)).toEqual([child]);

    store.flushNow();
    expect(store.getRoot(child)?.id).toBe(b);
    expect(store.getContainerView(b)?.childOrder).toEqual([child]);

    store.unregisterNode(child);
    expect(store.getRoot(child)?.id).toBe(b);
    expect(store.truth.getRoot(child)).toBeUndefined();
    store.flushNow();
    expect(store.getRoot(child)).toBeUndefined();
  });

  it.each([false, true])(
    'does not notify again for a subscriber flush (throttle: %s)',
    (throttle) => {
      const store = new Store(
        throttle ? { throttle: { notifyMs: 32 }, clock: new FakeClock() } : {},
      );
      const seen: string[] = [];
      store.subscribe(() => {
        seen.push('reader');
        if (seen.length === 1) store.flushNow();
      });
      store.subscribe(() => seen.push('peer'));

      store.registerNode(zone('z'));
      store.flushNow();

      expect(seen).toEqual(['reader', 'peer']);
    },
  );

  it('withholds a registration until the notify window elapses', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 32 }, clock });
    store.registerNode(zone('z'));

    expect(store.truth.getNode(nid('z'))).toBeDefined();
    expect(store.getNode(nid('z'))).toBeUndefined();

    clock.advance(32);
    expect(store.getNode(nid('z'))).toBeDefined();
  });

  it("sends through a published record's machine to truth", () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 32 }, clock });
    store.registerNode(zone('z'));
    clock.advance(32);

    const published = store.getNode(nid('z'));
    expect(published?.lifecycle.can('show')).toBe(true);
    expect(published?.lifecycle.send('show')).toBe(true);
    expect(store.truth.getNode(nid('z'))?.lifecycle.state).toBe('visible');
    // The published record keeps the state it was published with.
    expect(published?.lifecycle.state).toBe('mounted');
  });

  it('projects rootIds on flush', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 32 }, clock });
    store.registerNode(zone('z'));
    expect(store.rootIds).toEqual([]);
    expect(store.truth.rootIds).toEqual([nid('z')]);
    clock.advance(32);
    expect(store.rootIds).toEqual([nid('z')]);
  });

  it.each(['moveNode', 'moveNodes'] as const)(
    'publishes a finished %s when a listener flushes',
    (operation) => {
      const store = new Store({ throttle: { notifyMs: 5000 }, clock: new FakeClock() });
      for (const id of ['source', 'destination']) store.registerNode(zone(id));
      for (const id of ['a', 'b']) store.registerNode(panel(id, 'source'));
      store.flushNow();
      const a = nid('a');
      const b = nid('b');
      const source = nid('source');
      const destination = nid('destination');
      const read = () => ({
        parent: store.getNode(a)?.membership?.parentId,
        source: store.getNode(source)?.container?.childOrder,
        destination: store.getNode(destination)?.container?.childOrder,
      });
      const seen = vi.fn();
      const onClaim = vi.fn();
      store.subscribe(() => seen(read()));
      store.events.on('node.transitioned', ({ machine, to }) => {
        if (machine === 'transit' && to === 'claiming') {
          store.flushNow();
          onClaim(read());
        }
      });
      if (operation === 'moveNode') store.moveNode(a, destination);
      else store.moveNodes([a, b], destination);

      const settled = {
        parent: destination,
        source: operation === 'moveNode' ? [b] : [],
        destination: operation === 'moveNode' ? [a] : [a, b],
      };
      expect(onClaim).toHaveBeenCalled();
      for (const call of onClaim.mock.calls) expect(call[0]).toEqual(settled);
      expect(seen).toHaveBeenCalledExactlyOnceWith(settled);
    },
  );

  it('flushNow() collapses pending latency', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 5000 }, clock });
    store.registerNode(zone('z'));
    expect(store.getNode(nid('z'))).toBeUndefined();
    store.flushNow();
    expect(store.getNode(nid('z'))).toBeDefined();
  });
});

describe('snapshot under throttling', () => {
  it('serializes truth, not the lagged published view', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 5000 }, clock });
    store.registerNode(zone('z'));

    expect(store.getNode(nid('z'))).toBeUndefined();
    const snap = serialize(store);
    expect(snap.nodes.map((n) => n.id)).toContain('z');
  });

  it('deserialize snaps published to truth with no pending timers', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 5000 }, clock });
    store.registerNode(zone('z'));
    store.flushNow();

    const snap = serialize(store);
    const restored = new Store({ throttle: { notifyMs: 5000 }, clock: new FakeClock() });
    deserialize(restored, snap);

    // No advance() — hydration is wholesale, so published must match at once.
    expect(restored.getNode(nid('z'))).toBeDefined();
  });

  it('notifies subscribers on hydrate', () => {
    const clock = new FakeClock();
    const source = new Store({ throttle: { notifyMs: 5000 }, clock });
    source.registerNode(zone('z'));
    source.flushNow();
    const snap = serialize(source);

    const restored = new Store({ throttle: { notifyMs: 5000 }, clock: new FakeClock() });
    let calls = 0;
    restored.subscribe(() => {
      calls++;
    });
    deserialize(restored, snap);
    expect(calls).toBeGreaterThan(0);
  });
});

describe('history under throttling', () => {
  it('publishes an undo immediately rather than waiting out the window', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 5000 }, clock });
    const history = new HistoryController<SerializedStore>();

    store.registerNode(zone('z'));
    store.flushNow();
    history.push(serialize(store));

    store.registerNode(panel('p', 'z'));
    store.flushNow();
    history.push(serialize(store));
    expect(store.getNode(nid('p'))).toBeDefined();

    const prev = history.undo();
    expect(prev).toBeDefined();
    deserialize(store, prev as SerializedStore);

    // No clock.advance() — an undo is a user gesture and must not lag.
    expect(store.getNode(nid('p'))).toBeUndefined();
    expect(store.getNode(nid('z'))).toBeDefined();
  });
});

describe('Store dwell', () => {
  const policy = { notifyMs: 10, dwell: { lifecycle: 150 }, maxWaitMs: 600 };

  function seeded() {
    const clock = new FakeClock();
    const store = new Store({ throttle: policy, clock });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.flushNow();
    return { store, clock };
  }

  it('never publishes the intermediate state of a show/hide/show bounce', () => {
    const { store, clock } = seeded();
    const seen: string[] = [];
    store.subscribe(() => {
      const n = store.getNode(nid('p'));
      if (n) seen.push(n.lifecycle.state);
    });

    store.showNode(nid('p'));
    clock.advance(40);
    store.hideNode(nid('p'));
    clock.advance(40);
    store.showNode(nid('p'));
    clock.advance(200);

    expect(seen).not.toContain('hidden');
    expect(store.getNode(nid('p'))?.lifecycle.state).toBe('visible');
  });

  it('withholds the machine state itself from a direct read during the dwell', () => {
    const { store, clock } = seeded();
    store.showNode(nid('p'));
    expect(store.truth.getNode(nid('p'))?.lifecycle.state).toBe('visible');
    expect(store.getNode(nid('p'))?.lifecycle.state).toBe('mounted');
    clock.advance(200);
    expect(store.getNode(nid('p'))?.lifecycle.state).toBe('visible');
  });

  it('keeps truth exact throughout the dwell', () => {
    const { store, clock } = seeded();
    store.showNode(nid('p'));
    store.hideNode(nid('p'));
    expect(store.truth.getNode(nid('p'))?.lifecycle.state).toBe('hidden');
    clock.advance(200);
    expect(store.getNode(nid('p'))?.lifecycle.state).toBe('hidden');
  });

  it('continues both current and deferred publication when a subscriber throws', () => {
    const { store, clock } = seeded();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      store.showNode(nid('p'));
      store.flushNow();
      store.subscribe(() => {
        throw new Error('subscriber failed');
      });
      const states: string[] = [];
      store.subscribe(() => states.push(store.getNode(nid('p'))?.lifecycle.state ?? 'missing'));

      store.hideNode(nid('p'));
      store.setMeta(nid('z'), { changed: true });
      clock.advance(10);
      expect(states).toEqual(['visible']);
      clock.advance(150);
      expect(states).toEqual(['visible', 'hidden']);
    } finally {
      log.mockRestore();
    }
  });

  it.each(['moveNode', 'moveNodes', 'unregisterNode'] as const)(
    'publishes parent orders with the structural changes from %s',
    (operation) => {
      const { store, clock } = seeded();
      const p = nid('p');
      const src = nid('z');
      const dst = nid('dst');
      store.registerNode(zone(dst));
      store.flushNow();

      store.showNode(src);
      store.showNode(dst);
      if (operation === 'moveNode') store.moveNode(p, dst);
      else if (operation === 'moveNodes') store.moveNodes([p], dst);
      else store.unregisterNode(p);

      clock.advance(10);
      expect(store.getNode(src)?.container?.childOrder).toEqual([]);
      if (operation === 'unregisterNode') expect(store.getNode(p)).toBeUndefined();
      else {
        expect(store.getNode(dst)?.container?.childOrder).toEqual([p]);
        expect(store.getNode(p)?.membership?.parentId).toBe(dst);
      }
    },
  );

  it('publishes an unregister immediately despite dwell', () => {
    const { store, clock } = seeded();
    store.showNode(nid('p'));
    store.unregisterNode(nid('p'));
    clock.advance(10);
    expect(store.getNode(nid('p'))).toBeUndefined();
  });

  it('publishes a reorder without waiting out dwell', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: policy, clock });
    store.registerNode(zone('z'));
    store.registerNode(panel('a', 'z'));
    store.registerNode(panel('b', 'z'));
    store.flushNow();

    store.reorderInParent(nid('b'), 0);
    clock.advance(10);
    expect(store.getNode(nid('z'))?.container?.childOrder).toEqual([nid('b'), nid('a')]);
  });
});

describe('Store stagger', () => {
  it('ranks a replacement registration after a new root registered at the same time', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } }, clock });
    store.registerNode(zone('a'));
    store.flushNow();
    store.unregisterNode(nid('a'));
    store.registerNode(zone('b'));
    store.registerNode(zone('a'));
    const events = recordEvents(store, 'throttle.published');

    clock.advance(10);
    expect(events.of('throttle.published').map(({ id }) => id)).toEqual([nid('b')]);
    clock.advance(40);
    expect(events.of('throttle.published').map(({ id }) => id)).toEqual([nid('b'), nid('a')]);
  });

  it('includes the other focus record when reporting the eligible time', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { dwell: { focus: 100, lifecycle: 500 } }, clock });
    for (const id of ['a', 'b']) {
      store.registerNode(createNode({ id: nid(id), focus: true }));
      store.showNode(nid(id));
    }
    store.focusNode(nid('a'));
    store.flushNow();
    store.hideNode(nid('a'));
    expect(store.truth.focusedId).toBe(nid('b'));
    expect(store.getPending(nid('b'))).toMatchObject({ dwellMs: 100, eligibleAt: 500 });
  });

  it('publishes a move made during a full flush whole, after what the flush published', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10 }, clock });
    for (const id of ['a', 'from', 'to']) store.registerNode(zone(id));
    store.registerNode(panel('b', 'from'));
    store.flushNow();
    store.setMeta(nid('a'), { updated: true });
    store.setMeta(nid('b'), { updated: true });
    store.events.on('throttle.published', ({ id }) => {
      if (id === nid('a')) store.moveNode(nid('b'), nid('to'));
    });

    store.flushNow();
    expect(store.getNode(nid('b'))?.meta).toEqual({ updated: true });
    expect(store.getNode(nid('b'))?.membership?.parentId).toBe(nid('from'));
    expect(store.getNode(nid('from'))?.container?.childOrder).toEqual([nid('b')]);
    clock.advance(10);
    expect(store.getNode(nid('b'))?.membership?.parentId).toBe(nid('to'));
    expect(store.getNode(nid('from'))?.container?.childOrder).toEqual([]);
    expect(store.getNode(nid('to'))?.container?.childOrder).toEqual([nid('b')]);
  });

  it.each(['flushNow', 'resetPublished'] as const)(
    'timestamps every record of a %s with the moment it published',
    (drain) => {
      const clock = new FakeClock();
      const store = new Store({ throttle: { notifyMs: 1000, dwell: { lifecycle: 50 } }, clock });
      store.registerNode(zone('a'));
      store.registerNode(zone('b'));
      store.flushNow();
      store.showNode(nid('a'));
      store.showNode(nid('b'));
      clock.advance(40);
      const events = recordEvents(store, 'throttle.published');
      const seen: unknown[] = [];
      store.events.on('throttle.published', ({ id }) => {
        if (id !== nid('a')) return;
        seen.push([store.getPending(nid('b')), store.getNode(nid('b'))?.lifecycle.state]);
        clock.advance(80);
      });

      store[drain]();
      expect(seen).toEqual([[null, 'visible']]);
      expect(events.of('throttle.published')).toEqual([
        { id: nid('a'), heldMs: 40, forced: true, coalesced: 0 },
        { id: nid('b'), heldMs: 40, forced: true, coalesced: 0 },
      ]);
    },
  );

  it('reveals a cold-start flood in waves', () => {
    const clock = new FakeClock();
    const store = new Store({
      throttle: { notifyMs: 10, stagger: { batch: 3, ms: 40 } },
      clock,
    });
    store.registerNode(zone('z'));
    store.flushNow();

    for (let i = 0; i < 9; i++) {
      store.registerNode(panel(`p${i}`, 'z'));
    }

    const visible = () =>
      [...Array(9).keys()].filter((i) => store.getNode(nid(`p${i}`)) !== undefined).length;

    clock.advance(10);
    const first = visible();
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(9);
    expect(store.getNode(nid('z'))?.container?.childOrder).toHaveLength(first);

    clock.advance(200);
    expect(visible()).toBe(9);
    expect(store.getNode(nid('z'))?.container?.childOrder).toHaveLength(9);
  });
});

describe('Store publication invariants', () => {
  it('projects consecutive root removals together before announcing them in a full drain', () => {
    const store = new Store({
      clock: new FakeClock(),
      throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } },
    });
    const ids = ['a', 'b', 'c'].map(nid);
    for (const id of ids) store.registerNode(zone(id));
    store.flushNow();
    const projections: NodeId[][] = [];
    store.events.on('throttle.published', () => projections.push([...store.published.rootIds]));

    for (const id of ids) store.unregisterNode(id);
    store.flushNow();

    expect(projections).toEqual([[], [], []]);
  });

  it('leaves the still-published roots in order while deletions are staggered', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } } });
    for (const id of ['a', 'b', 'c']) store.registerNode(zone(id));
    store.flushNow();
    store.unregisterNode(nid('a'));
    store.unregisterNode(nid('b'));
    clock.advance(10);
    expect(store.rootIds).toEqual(['b', 'c']);
    clock.advance(40);
    expect(store.rootIds).toEqual(['c']);
  });

  it('keeps an old root in its previous position until its replacement is published', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } } });
    store.registerNode(zone('a'));
    store.registerNode(zone('b'));
    store.flushNow();
    const original = store.getNode(nid('a'));
    store.setMeta(nid('b'), { edited: true });
    clock.advance(1);
    store.unregisterNode(nid('a'));
    store.registerNode(zone('a'));
    clock.advance(9);
    expect(store.rootIds).toEqual(['a', 'b']);
    expect(store.getNode(nid('a'))).toBe(original);
    clock.advance(40);
    expect(store.rootIds).toEqual(['b', 'a']);
    expect(store.getNode(nid('a'))).not.toBe(original);
  });

  it('publishes a deferred child on its known parent slot while the parent dwells', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { lifecycle: 500 }, stagger: { batch: 1, ms: 40 } },
    });
    store.registerNode(zone('z'));
    store.showNode(nid('z'));
    store.flushNow();
    store.registerNode(panel('a', 'z'));
    store.registerNode(panel('b', 'z'));
    clock.advance(10);
    expect(store.getChildren(nid('z')).map(({ id }) => id)).toEqual(['a']);
    store.hideNode(nid('z'));
    expect(store.getPending(nid('b'))?.eligibleAt).toBe(0);
    clock.advance(40);
    expect(store.getNode(nid('z'))?.lifecycle.state).toBe('visible');
    expect(store.getChildren(nid('z')).map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('keeps a staggered episode in its allotted wave after a publication listener moves it', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } } });
    for (const id of ['a', 'from', 'to']) store.registerNode(zone(id));
    store.registerNode(panel('pane', 'from'));
    store.flushNow();
    store.events.on('throttle.published', ({ id }) => {
      if (id === nid('a')) store.moveNode(nid('pane'), nid('to'));
    });
    store.setMeta(nid('a'), { updated: true });
    store.setMeta(nid('pane'), { updated: true });
    clock.advance(10);
    expect(store.getParent(nid('pane'))?.id).toBe('from');
    clock.advance(39);
    expect(store.getParent(nid('pane'))?.id).toBe('from');
    clock.advance(1);
    expect(store.getParent(nid('pane'))?.id).toBe('to');
  });

  it('publishes an explicit pinned reorder without waiting on the pin owner’s dwell', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, dwell: { lifecycle: 500 } } });
    store.registerNode(zone('z'));
    for (const id of ['a', 'b']) {
      store.registerNode(panel(id, 'z'));
      store.showNode(nid(id));
    }
    store.setPinned(nid('b'));
    store.flushNow();
    store.hideNode(nid('b'));
    store.reorderInParent(nid('b'), 0);
    clock.advance(10);
    expect(store.getChildren(nid('z')).map(({ id }) => id)).toEqual(['b', 'a']);
    expect(store.getNode(nid('b'))?.membership?.placement.pinned).toBe(true);
  });

  it('publishes an order through a linked pin that still owes lifecycle dwell', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, dwell: { lifecycle: 100 } }, clock });
    const root = nid('root');
    const a = nid('a');
    const b = nid('b');
    const c = nid('c');
    store.registerNode(zone(root));
    for (const id of [a, b, c]) {
      store.registerNode(panel(id, root));
      store.showNode(id);
    }
    store.flushNow();

    store.hideNode(a);
    store.setMeta(root, { changed: true });
    store.setPinned(a, 0);
    store.setChildOrder(root, [a, c, b]);
    clock.advance(10);
    expect(store.getNode(root)?.container?.childOrder).toEqual([a, c, b]);
    expect(store.getNode(a)?.lifecycle.state).toBe('hidden');
  });

  it('keeps an unblocked older move in front of a later metadata edit', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 3, ms: 40 } } });
    for (const id of ['p', 'q', 'z']) store.registerNode(zone(id));
    store.registerNode(panel('x', 'p'));
    store.flushNow();

    store.unregisterNode(nid('x'));
    clock.advance(1);
    store.registerNode(panel('y', 'q'));
    store.registerNode(panel('x', 'q'));
    store.setMeta(nid('z'), { updated: true });
    clock.advance(9);
    expect(store.getParent(nid('x'))?.id).toBe('q');
    expect(store.getNode(nid('z'))?.meta).toBeUndefined();
    clock.advance(40);
    expect(store.getNode(nid('z'))?.meta).toEqual({ updated: true });
  });

  it('publishes a move clearing the new parent’s ancestry before reparenting its ancestor', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } } });
    store.registerNode(zone('p'));
    const ancestry = ['a', 'x', 'b', 'y', 'z'];
    for (const [i, id] of ancestry.entries()) {
      store.registerNode(
        createNode({
          id: nid(id),
          parentId: nid(ancestry[i - 1] ?? 'p'),
          container: { strategyId: 'strip', config: {} },
        }),
      );
    }
    store.registerNode(zone('r'));
    store.flushNow();

    store.moveNode(nid('b'), nid('r'));
    store.moveNode(nid('a'), nid('z'));
    clock.advance(10);
    expect(store.getParent(nid('a'))?.id).toBe('p');
    expect(store.getParent(nid('b'))?.id).toBe('r');
    clock.advance(40);
    expect(store.getAncestors(nid('a')).map(({ id }) => id)).toEqual(['r', 'b', 'y', 'z', 'a']);
  });

  it.each(['roots', 'siblings'])(
    'publishes ready %s in batches with a coherent view before events',
    (kind) => {
      const clock = new FakeClock();
      const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 4, ms: 40 } } });
      const parent = nid('p');
      if (kind === 'siblings') {
        store.registerNode(zone(parent));
        store.flushNow();
      }
      const registrations = Array.from({ length: 9 }, (_, i) => nid(`n${i}`));
      const publishedIds = () =>
        kind === 'roots' ? store.rootIds : store.getChildren(parent).map(({ id }) => id);
      const observed: (readonly NodeId[])[] = [];
      store.events.on('throttle.published', ({ id }) => {
        if (registrations.includes(id)) observed.push(publishedIds());
      });
      for (const id of registrations)
        store.registerNode(kind === 'roots' ? zone(id) : panel(id, parent));
      clock.advance(10);
      expect(publishedIds()).toEqual(registrations.slice(0, kind === 'roots' ? 4 : 3));
      clock.advance(40);
      const first = kind === 'roots' ? 4 : 3;
      expect(publishedIds()).toEqual(registrations.slice(0, first + 4));
      expect(observed.slice(first, first + 4)).toEqual(
        Array.from({ length: 4 }, () => registrations.slice(0, first + 4)),
      );
      clock.advance(40);
      expect(publishedIds()).toEqual(registrations);
    },
  );

  it.each([4, 1])('keeps a fresh notify window after a stagger batch of %s', (batch) => {
    const clock = new FakeClock();
    const store = new Store({
      throttle: { notifyMs: 100, dwell: { lifecycle: 150 }, stagger: { batch, ms: 40 } },
      clock,
    });
    const dwelling = nid('dwelling');
    const first = nid('first');
    const fresh = nid('fresh');
    for (const id of [dwelling, first, fresh]) store.registerNode(zone(id));
    store.showNode(dwelling);
    store.flushNow();
    const off = store.subscribe(() => {
      off();
      store.setMeta(fresh, { updated: true });
    });

    store.hideNode(dwelling);
    store.setMeta(first, { updated: true });
    clock.advance(100);
    expect(store.getNode(first)?.meta).toEqual({ updated: true });
    clock.advance(50);
    expect(store.getNode(dwelling)?.lifecycle.state).toBe('hidden');
    expect(store.getNode(fresh)?.meta).toBeUndefined();
    clock.advance(49);
    expect(store.getNode(fresh)?.meta).toBeUndefined();
    clock.advance(1);
    expect(store.getNode(fresh)?.meta).toEqual({ updated: true });
  });

  it('honors an older dwell deadline before a fresh notify window', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 30, dwell: { lifecycle: 100 } } });
    const dwelling = nid('dwelling');
    const first = nid('first');
    const fresh = nid('fresh');
    for (const id of [dwelling, first, fresh]) store.registerNode(zone(id));
    store.showNode(dwelling);
    store.flushNow();
    store.hideNode(dwelling);
    clock.advance(51);
    store.setMeta(first, { updated: true });
    const off = store.subscribe(() => {
      off();
      store.setMeta(fresh, { updated: true });
    });

    clock.advance(49);

    expect(store.getNode(dwelling)?.lifecycle.state).toBe('hidden');
    expect(store.getNode(fresh)?.meta).toBeUndefined();
    clock.advance(11);
    expect(store.getNode(fresh)?.meta).toEqual({ updated: true });
  });

  it('publishes registration groups that depend on each other', async () => {
    const store = new Store({ throttle: {} });
    const root = nid('root');
    const g = nid('g');
    const x = nid('x');
    const y = nid('y');
    const z = nid('z');
    const w = nid('w');
    store.registerNode(zone(root));
    store.flushNow();
    const addGroup = (id: NodeId, parentId: NodeId) =>
      store.registerNode(
        createNode({ id, parentId, container: { strategyId: 'grid', config: {} } }),
      );
    addGroup(g, root);
    addGroup(x, root);
    store.registerNode(panel(y, x));
    addGroup(z, x);
    store.registerNode(panel(w, z));

    store.moveNode(w, g);
    await tick();

    expect(store.getChildren(root).map(({ id }) => id)).toEqual([g, x]);
    expect(store.getChildren(x).map(({ id }) => id)).toEqual([y, z]);
    expect(store.getChildren(g).map(({ id }) => id)).toEqual([w]);
    expect(store.getParent(w)?.id).toBe(g);
    expect(store.getPending(w)).toBeNull();
  });

  it('retains a projected pinned container’s pending child order across waves', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } } });
    const root = nid('root');
    const parent = nid('parent');
    const x = nid('x');
    const y = nid('y');
    const child = nid('child');
    store.registerNode(zone(root));
    store.registerNode(
      createNode({
        id: parent,
        parentId: root,
        container: { strategyId: 'grid', config: {} },
      }),
    );
    store.setAllowsPinning(root, true);
    store.flushNow();
    store.registerNode(panel(x, root));
    store.registerNode(panel(y, root));
    store.setChildOrder(root, [y, parent, x]);
    store.setPinned(parent, 1);
    store.registerNode(panel(child, parent));

    clock.advance(10);
    expect(store.getNode(parent)?.membership?.placement.pinned).toBe(true);
    expect(store.getNode(root)?.container?.childOrder.indexOf(parent)).toBe(0);
    clock.advance(40);
    expect(store.getNode(root)?.container?.childOrder.indexOf(parent)).toBe(1);
    clock.advance(40);
    expect(store.getChildren(parent).map(({ id }) => id)).toEqual([child]);
    expect(store.getParent(child)?.id).toBe(parent);
  });

  it('changes focus ownership atomically when the former owner has an empty ID', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, dwell: { focus: 100 } } });
    const former = nid('');
    const next = nid('next');
    store.registerNode(createNode({ id: former, focus: true }));
    store.showNode(former);
    store.focusNode(former);
    store.flushNow();
    const incoming = createNode({ id: next, focus: true });
    incoming.focus?.send('focus');
    store.registerNode(incoming);
    clock.advance(10);
    expect(store.focusedId).toBe(next);
    expect(store.getNode(former)?.focus?.state).toBe('blurred');
    expect(store.getNode(next)?.focus?.state).toBe('focused');
  });

  it('drops a published root ID when its replacement becomes a child', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10 } });
    const reused = nid('reused');
    const parent = nid('parent');
    store.registerNode(zone(reused));
    store.registerNode(zone(parent));
    store.flushNow();

    store.unregisterNode(reused);
    store.registerNode(panel(reused, parent));
    expect(store.rootIds).toEqual([reused, parent]);
    clock.advance(10);
    expect(store.rootIds).toEqual([parent]);
    expect(store.getParent(reused)?.id).toBe(parent);
  });

  it.each([null, undefined])(
    'clears an opaque timer handle of %s on forced publication',
    (handle) => {
      const scheduled = new Set<() => void>();
      const clearTimeout = vi.fn(() => scheduled.clear());
      const clock = {
        now: () => 0,
        setTimeout: (fn: () => void) => {
          scheduled.add(fn);
          return handle;
        },
        clearTimeout,
      };
      const store = new Store({ clock, throttle: { notifyMs: 10 } });
      store.registerNode(zone('root'));

      store.flushNow();

      expect(clearTimeout).toHaveBeenCalledExactlyOnceWith(handle);
      expect(scheduled.size).toBe(0);
    },
  );

  it('starts a new notify window for an edit from a staggered subscription', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 100, stagger: { batch: 4, ms: 40 } }, clock });
    const first = nid('first');
    const second = nid('second');
    store.registerNode(zone(first));
    store.registerNode(zone(second));
    store.flushNow();
    const unsubscribe = store.subscribe(() => {
      unsubscribe();
      store.setMeta(second, { updated: true });
    });

    store.setMeta(first, { updated: true });
    clock.advance(100);
    expect(store.getNode(first)?.meta).toEqual({ updated: true });
    clock.advance(99);
    expect(store.getNode(second)?.meta).not.toEqual({ updated: true });
    clock.advance(1);
    expect(store.getNode(second)?.meta).toEqual({ updated: true });
  });

  it('projects pinned slots against the children published in each wave', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } }, clock });
    const root = nid('root');
    const pinned = nid('pinned');
    const first = nid('first');
    store.registerNode(zone(root));
    store.setAllowsPinning(root, true);
    store.flushNow();

    store.registerNode(panel(pinned, root));
    store.registerNode(panel(first, root));
    store.setPinned(pinned, 1);
    clock.advance(10);
    expect(store.getNode(root)?.container?.childOrder).toEqual([pinned]);
    expect(store.getNode(pinned)?.membership?.placement.pinned).toBe(true);
    expect(store.getPinnedIndex(pinned)).toBe(0);
    expect(store.getPinnedIndexTruth(pinned)).toBe(1);
    clock.advance(40);
    expect(store.getNode(root)?.container?.childOrder).toEqual([first, pinned]);
    expect(store.getNode(pinned)?.membership?.placement.pinned).toBe(true);
    expect(store.getPinnedIndex(pinned)).toBe(1);
  });

  it('reorders a batch inside its parent without releasing a child’s lifecycle dwell', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, dwell: { lifecycle: 100 } }, clock });
    const root = nid('root');
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(root));
    for (const id of [a, b]) {
      store.registerNode(panel(id, root));
      store.showNode(id);
    }
    store.flushNow();

    store.hideNode(a);
    store.moveNodes([a], root, 1);
    clock.advance(10);
    expect(store.getNode(root)?.container?.childOrder).toEqual([b, a]);
    expect(store.getNode(a)?.lifecycle.state).toBe('visible');
    clock.advance(90);
    expect(store.getNode(a)?.lifecycle.state).toBe('hidden');
  });

  it('publishes unrelated writes within their own notify window during a dwell', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, dwell: { lifecycle: 200 } }, clock });
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    store.showNode(a);
    store.flushNow();

    store.hideNode(a);
    clock.advance(20);
    store.setMeta(b, { updated: true });
    clock.advance(10);

    expect(store.getNode(b)?.meta).toEqual({ updated: true });
    expect(store.getNode(a)?.lifecycle.state).toBe('visible');
  });

  it('uses registration order to break timestamp ties without skipping a stagger interval', async () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { stagger: { batch: 1, ms: 40 } }, clock });
    const [a, b, c] = ['a', 'b', 'c'].map(nid) as [NodeId, NodeId, NodeId];
    for (const id of [a, b, c]) store.registerNode(zone(id));
    store.flushNow();
    const events = recordEvents(store, 'throttle.published');
    store.events.on('throttle.published', ({ id }) => {
      if (id === a) store.setMeta(c, { updated: true });
    });
    store.setMeta(b, { updated: true });
    store.setMeta(a, { updated: true });
    await tick();
    await tick();
    expect(events.of('throttle.published').map(({ id }) => id)).toEqual([a]);
    clock.advance(40);
    expect(events.of('throttle.published').map(({ id }) => id)).toEqual([a, b]);
    clock.advance(40);
    expect(events.of('throttle.published').map(({ id }) => id)).toEqual([a, b, c]);
  });

  it('publishes focus ownership with both machine states under dwell and stagger', () => {
    const clock = new FakeClock();
    const store = new Store({
      throttle: {
        notifyMs: 10,
        dwell: { focus: 150 },
        stagger: { batch: 1, ms: 40 },
      },
      clock,
    });
    const a = nid('a');
    const b = nid('b');
    store.registerNode(createNode({ kind: 'panel', id: a, focus: true }));
    store.registerNode(createNode({ kind: 'panel', id: b, focus: true }));
    store.focusNode(a);
    store.flushNow();
    store.focusNode(b);
    clock.advance(10);
    expect(store.focusedId).toBe(a);
    expect(store.getNode(a)?.focus?.state).toBe('focused');
    expect(store.getNode(b)?.focus?.state).toBe('blurred');
    clock.advance(140);
    expect(store.focusedId).toBe(b);
    expect(store.getNode(a)?.focus?.state).toBe('blurred');
    expect(store.getNode(b)?.focus?.state).toBe('focused');
  });

  it('only lists roots while their records have published', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } }, clock });
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    clock.advance(10);
    expect(store.rootIds).toEqual([a]);
    expect(store.getNode(b)).toBeUndefined();
    clock.advance(40);
    expect(store.rootIds).toEqual([a, b]);

    store.unregisterNode(a);
    store.unregisterNode(b);
    clock.advance(10);
    expect(store.rootIds).toEqual([b]);
    expect(store.getNode(b)).toBeDefined();
    clock.advance(40);
    expect(store.rootIds).toEqual([]);
  });

  it.each(['unregister', 'move one', 'move many'] as const)(
    'publishes surviving pins with the parent order after %s',
    (method) => {
      const clock = new FakeClock();
      const store = new Store({
        throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } },
        clock,
      });
      const source = nid('source');
      const target = nid('target');
      const leaving = nid('leaving');
      const pinned = nid('pinned');
      store.registerNode(zone(source));
      store.registerNode(zone(target));
      store.registerNode(panel(leaving, source));
      store.registerNode(panel(pinned, source));
      store.setPinned(pinned, 1);
      store.flushNow();
      if (method === 'unregister') store.unregisterNode(leaving);
      if (method === 'move one') store.moveNode(leaving, target);
      if (method === 'move many') store.moveNodes([leaving], target);
      clock.advance(10);
      expect(store.getNode(source)?.container?.childOrder).toEqual([pinned]);
      expect(store.getNode(pinned)?.membership?.placement.pinned).toBe(true);
    },
  );

  it('publishes a move and both parent orders even when they exceed the wave size', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } }, clock });
    const a = nid('a');
    const b = nid('b');
    const child = nid('child');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    store.registerNode(panel(child, a));
    store.flushNow();
    const views: unknown[] = [];
    store.events.on('throttle.published', () => {
      views.push([
        store.getNode(child)?.membership?.parentId,
        store.getNode(a)?.container?.childOrder,
        store.getNode(b)?.container?.childOrder,
      ]);
    });
    store.moveNode(child, b);
    clock.advance(10);
    expect(views).toEqual([
      [b, [], [child]],
      [b, [], [child]],
      [b, [], [child]],
    ]);
  });

  it('holds a restarted dwell when an earlier publication changes another pending node', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, dwell: { lifecycle: 100 } }, clock });
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    store.showNode(a);
    store.showNode(b);
    store.flushNow();
    store.events.on('throttle.published', ({ id }) => {
      if (id === a) {
        store.showNode(b);
        store.hideNode(b);
      }
    });
    store.hideNode(a);
    store.hideNode(b);
    clock.advance(100);
    expect(store.getNode(a)?.lifecycle.state).toBe('hidden');
    expect(store.getNode(b)?.lifecycle.state).toBe('visible');
    clock.advance(100);
    expect(store.getNode(b)?.lifecycle.state).toBe('hidden');
  });

  it('leaves a new pending episode alone when a nested flush drained the old one', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, dwell: { lifecycle: 100 } }, clock });
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    store.showNode(b);
    store.flushNow();
    store.events.on('throttle.published', ({ id }) => {
      if (id !== a) return;
      store.flushNow();
      store.hideNode(b);
    });
    store.setMeta(a, { updated: true });
    store.setMeta(b, { updated: true });
    clock.advance(10);
    expect(store.getNode(b)?.lifecycle.state).toBe('visible');
    clock.advance(100);
    expect(store.getNode(b)?.lifecycle.state).toBe('hidden');
  });

  it('does not let a drained microtask consume a later batch', async () => {
    const store = new Store({ throttle: {} });
    const a = nid('a');
    store.registerNode(zone(a));
    store.flushNow();
    store.setMeta(a, { drained: true });
    store.flushNow();

    const snapshots: unknown[] = [];
    store.subscribe(() => snapshots.push(store.getNode(a)?.meta));
    queueMicrotask(() => store.setMeta(a, { queued: true }));
    store.setMeta(a, { immediate: true });

    await tick();
    expect(snapshots).toEqual([{ drained: true, immediate: true, queued: true }]);
  });
});

describe('Store.getPending', () => {
  it('returns null on an un-throttled store', () => {
    const store = new Store();
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    expect(store.getPending(nid('p'))).toBeNull();
  });

  it('returns null for an unknown node', () => {
    const store = new Store({ throttle: { dwell: { lifecycle: 150 } }, clock: new FakeClock() });
    expect(store.getPending(nid('ghost'))).toBeNull();
  });

  it('describes a node held by dwell', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { dwell: { lifecycle: 150 } }, clock });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.flushNow();

    store.showNode(nid('p'));
    const pending = store.getPending(nid('p'));
    expect(pending).not.toBeNull();
    expect(pending?.dwellMs).toBe(150);
    expect(pending?.machine).toBe('lifecycle');
    expect(pending?.eligibleAt).toBe((pending?.touched ?? 0) + 150);
  });

  it('clears once the node publishes', async () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { dwell: { lifecycle: 50 } }, clock });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.flushNow();

    store.showNode(nid('p'));
    expect(store.getPending(nid('p'))).not.toBeNull();
    // The first flush is a microtask when `notifyMs` is omitted, and the
    // FakeClock timer is only armed by the recheck that follows it — so
    // yield once before advancing or there is no timer to fire.
    await tick();
    clock.advance(500);
    expect(store.getPending(nid('p'))).toBeNull();
    expect(store.getNode(nid('p'))?.lifecycle.state).toBe('visible');
  });

  it('is cleared by flushNow', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { dwell: { lifecycle: 150 } }, clock });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.flushNow();

    store.showNode(nid('p'));
    expect(store.getPending(nid('p'))).not.toBeNull();
    store.flushNow();
    expect(store.getPending(nid('p'))).toBeNull();
  });
});

describe('Store throttle.pending event', () => {
  it('emits the original metadata patch before a write from throttle.pending', () => {
    const store = new Store({ throttle: { notifyMs: 10 }, clock: new FakeClock() });
    const pane = nid('p');
    store.registerNode(createNode({ id: pane, meta: { mode: 'initial' } }));
    store.flushNow();
    const events = recordEvents(store, 'node.metaChanged');
    store.events.on('throttle.pending', ({ id }) => {
      if (id === pane) store.setMeta(pane, { mode: 'final' });
    });
    store.setMeta(pane, { mode: 'first' });
    expect(events.of('node.metaChanged').map(({ changes }) => changes.mode)).toEqual([
      { from: 'initial', to: 'first' },
      { from: 'first', to: 'final' },
    ]);
    expect(store.truth.getNode(pane)?.meta?.mode).toBe('final');
  });

  it.each(['bulk order', 'pin move', 'pending flush'] as const)(
    'publishes a pinned pane with its new slot after %s',
    (action) => {
      const clock = new FakeClock();
      const store = new Store({ throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } }, clock });
      const parent = nid('pinned-parent');
      const a = nid('a');
      const b = nid('b');
      store.registerNode(
        createNode({
          id: parent,
          container: { strategyId: 'strip', config: {}, allowsPinning: true },
        }),
      );
      for (const id of [a, b]) store.registerNode(createNode({ id, parentId: parent }));
      store.setPinned(b, 1);
      store.flushNow();
      const observed: Array<{ order: readonly string[] | undefined; pinned: unknown }> = [];
      store.subscribe(() =>
        observed.push({
          order: store.getNode(parent)?.container?.childOrder,
          pinned: store.getNode(b)?.membership?.placement.pinned,
        }),
      );
      if (action === 'pending flush') {
        store.events.on('throttle.pending', ({ id }) => {
          if (id === parent) store.flushNow();
        });
        store.reorderInParent(b, 0);
      } else if (action === 'bulk order') store.setChildOrder(parent, [b, a]);
      else store.setPinned(b, 0);
      clock.advance(10);

      expect(observed[0]).toEqual({ order: [b, a], pinned: true });
    },
  );

  it('reports a reorder in the old parent before a pending observer moves the pane', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10 }, clock });
    const p = nid('p');
    const q = nid('q');
    const a = nid('a');
    const b = nid('b');
    for (const id of [p, q])
      store.registerNode(
        createNode({ id, container: { strategyId: 'strip', config: {}, allowsPinning: true } }),
      );
    for (const id of [a, b]) store.registerNode(createNode({ id, parentId: p }));
    store.setPinned(a, 0);
    store.flushNow();
    store.events.on('throttle.pending', ({ id }) => {
      if (id === p) store.moveNode(a, q);
    });
    const rec = recordEvents(store, 'node.reordered');

    store.reorderInParent(a, 1);

    expect(store.truth.getNode(a)?.membership?.parentId).toBe(q);
    expect(store.getPinnedIndex(a)).toBe(0);
    expect(store.truth.getNode(p)?.container?.childOrder).toEqual([b]);
    expect(rec.of('node.reordered')).toEqual([{ parentId: p, id: a, fromIndex: 0, toIndex: 1 }]);
  });
  it('does not leave a parent link when a pending observer removes a new child', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    store.registerNode(zone('z'));
    store.flushNow();
    const events = recordEvents(store, 'node.registered', 'node.unregistered');
    store.events.on('throttle.pending', ({ id }) => {
      if (id === nid('p')) store.unregisterNode(id);
    });
    store.registerNode(panel('p', 'z'));
    store.flushNow();
    expect(store.getNode(nid('p'))).toBeUndefined();
    expect(store.getNode(nid('z'))?.container?.childOrder).toEqual([]);
    expect(events.log).toEqual([
      { name: 'node.registered', payload: { id: nid('p') } },
      { name: 'node.unregistered', payload: { id: nid('p') } },
    ]);
  });

  it('publishes a staggered registration with its parent', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } }, clock });
    store.registerNode(zone('z'));
    store.flushNow();
    const events = recordEvents(store, 'throttle.published');
    store.updateContainerConfig(nid('z'), { cols: 4 });
    store.registerNode(panel('p', 'z'));
    clock.advance(10);
    expect(store.getNode(nid('z'))?.container?.childOrder).toEqual([nid('p')]);
    expect(store.getNode(nid('p'))?.membership?.parentId).toBe(nid('z'));
    expect(events.of('throttle.published').map(({ id }) => id)).toEqual(
      expect.arrayContaining([nid('p'), nid('z')]),
    );
  });
  it('is emitted on store.events when a node is withheld', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { dwell: { lifecycle: 150 } }, clock });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.flushNow();

    const rec = recordEvents(store, 'throttle.pending');
    // The payload doc tells consumers to read getPending for the settled
    // gate, so the entry must already be in the map when this fires and
    // its `since` must agree with the payload. Capture both and compare
    // after the mutation returns — see recordEvents' doc for why an
    // `expect` in here could never fail.
    const readInsideHandler: {
      payloadSince: number;
      entrySince: number | undefined;
      dwellMs: number | undefined;
      coalesced: number | undefined;
    }[] = [];
    store.events.on('throttle.pending', (p) => {
      const pending = store.getPending(p.id);
      readInsideHandler.push({
        payloadSince: p.since,
        entrySince: pending?.since,
        dwellMs: pending?.dwellMs,
        coalesced: pending?.coalesced,
      });
    });

    store.showNode(nid('p'));
    // The lifecycle transition reports a single dwell-tagged mark.
    expect(rec.of('throttle.pending').map((p) => p.id)).toEqual([nid('p')]);
    // The FakeClock has not advanced, so both reads are pinned to 0 —
    // asserting the shared value rather than `a === b` keeps a pair of
    // undefineds from passing vacuously.
    expect(readInsideHandler).toEqual([
      { payloadSince: 0, entrySince: 0, dwellMs: 150, coalesced: 0 },
    ]);
    // The settled gate comes from the point read, not from the event.
    expect(store.getPending(nid('p'))?.dwellMs).toBe(150);
  });

  it('is never emitted by an un-throttled store', () => {
    const store = new Store();
    let calls = 0;
    store.events.on('throttle.pending', () => {
      calls++;
    });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.showNode(nid('p'));
    expect(calls).toBe(0);
  });
});

describe('Store throttle.published event', () => {
  it('fires with the published view already updated, before subscribers', async () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { dwell: { lifecycle: 50 } }, clock });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.flushNow();

    // Everything here CAPTURES; assertions run after the flush. An
    // `expect` inside a store.events handler can never fail a test —
    // TypedEmitter swallows listener throws.
    const order: string[] = [];
    let stateSeenByEvent: string | undefined;
    store.events.on('throttle.published', (p) => {
      if (p.id !== nid('p')) return;
      order.push('event');
      stateSeenByEvent = store.getNode(nid('p'))?.lifecycle.state;
    });
    store.subscribe(() => {
      order.push('subscriber');
    });

    store.showNode(nid('p'));
    // See the Background note: with `notifyMs` omitted the first flush is
    // a microtask, and the FakeClock timer is only armed by the recheck
    // after it. Yield or `advance` has nothing to fire.
    await tick();
    clock.advance(500);

    expect(stateSeenByEvent).toBe('visible');
    expect(order[0]).toBe('event');
    expect(order).toContain('subscriber');
  });

  it('is never emitted by an un-throttled store', async () => {
    const store = new Store();
    let calls = 0;
    store.events.on('throttle.published', () => {
      calls++;
    });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.showNode(nid('p'));
    await tick();
    expect(calls).toBe(0);
  });
});

describe('Store pending set survives deserialize', () => {
  it('publishes a move made during a reset whole, after what the reset published', () => {
    const store = new Store({ throttle: { notifyMs: 10 }, clock: new FakeClock() });
    const first = nid('x');
    const source = nid('source');
    const child = nid('child');
    const target = nid('target');
    for (const id of [first, source, target]) store.registerNode(zone(id));
    store.registerNode(panel(child, source));
    store.flushNow();
    const snapshot = serialize(store);
    for (const id of [first, source, child, target]) store.setMeta(id, { pending: true });
    const observed: unknown[] = [];
    store.events.on('throttle.published', ({ id }) => {
      if (id === first) store.moveNode(child, target);
      if (id === child) {
        observed.push([store.getParent(child)?.id, store.getChildren(target).map(({ id }) => id)]);
      }
    });

    deserialize(store, snapshot);

    expect(observed).toEqual([[source, []]]);
    store.flushNow();
    expect(observed.slice(1)).toEqual([[target, [child]]]);
  });

  it('publishes both sides of a focus handoff made during a reset, after what the reset published', () => {
    const store = new Store({ throttle: { notifyMs: 10 }, clock: new FakeClock() });
    const first = nid('x');
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(first));
    for (const id of [a, b]) {
      store.registerNode(createNode({ id, focus: true }));
      store.showNode(id);
    }
    store.focusNode(a);
    store.flushNow();
    const snapshot = serialize(store);
    for (const id of [first, b, a]) store.setMeta(id, { pending: true });
    const observed: unknown[] = [];
    store.events.on('throttle.published', ({ id }) => {
      if (id === first) store.focusNode(b);
      if (id === b) {
        observed.push([
          store.focusedId,
          store.getNode(a)?.focus?.state,
          store.getNode(b)?.focus?.state,
        ]);
      }
    });

    deserialize(store, snapshot);

    expect(observed).toEqual([[a, 'focused', 'blurred']]);
    store.flushNow();
    expect(observed.slice(1)).toEqual([[b, 'blurred', 'focused']]);
  });

  it('keeps children registered during reset out of their published parent order', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10 }, clock });
    const first = nid('first');
    const second = nid('second');
    const added = nid('added');
    store.registerNode(zone(first));
    store.registerNode(zone(second));
    store.flushNow();
    const snapshot = serialize(store);
    store.setMeta(first, { dirty: true });
    store.setMeta(second, { dirty: true });
    const observedOrders: NodeId[][] = [];
    store.events.on('throttle.published', ({ id }) => {
      if (id === first && !store.truth.getNode(added)) store.registerNode(panel(added, second));
      if (id === second) observedOrders.push([...store.getNode(second)!.container!.childOrder]);
    });

    deserialize(store, snapshot);
    expect(observedOrders).toEqual([[]]);
    expect(store.getNode(added)).toBeUndefined();
    clock.advance(10);
    expect(store.getNode(second)?.container?.childOrder).toEqual([added]);
  });

  it.each([0, 150])('balances pending episodes at hydrate after %i ms', (elapsed) => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 200, dwell: { lifecycle: 150 } }, clock });
    store.registerNode(zone('z'));
    store.registerNode(panel('p', 'z'));
    store.flushNow();
    const snap: SerializedStore = serialize(store);

    // Capture only — an expect inside a store.events handler can never
    // fail a test, because TypedEmitter swallows listener throws.
    const open = new Set<string>();
    const forced: boolean[] = [];
    store.events.on('throttle.pending', (p) => {
      open.add(p.id);
    });
    store.events.on('throttle.published', (p) => {
      open.delete(p.id);
      if (p.id === 'p') forced.push(p.forced);
    });

    store.showNode(nid('p'));
    expect(open.size).toBeGreaterThan(0);

    clock.advance(elapsed);
    deserialize(store, snap);
    expect([...open]).toEqual([]);
    expect(forced).toEqual([elapsed < 150]);
  });
});

describe('publication after listener failure and focus dwell', () => {
  it('notifies subscribers and schedules committed writes after an event loop ends', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10 } });
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    store.flushNow();
    const observed = vi.fn();
    store.subscribe(observed);
    const next = (id: NodeId) => Number(store.truth.getNode(id)?.meta?.n ?? 0) + 1;
    const off = store.events.on('node.metaChanged', ({ id }) => {
      const other = id === a ? b : a;
      store.setMeta(other, { n: next(other) });
    });
    const stop = store.events.on('throttle.published', () => {
      stop();
      store.setMeta(b, { n: 1 });
    });

    store.patchActivity(a, { count: 1 });
    expect(() => clock.advance(10)).toThrow(expect.objectContaining({ code: 'event-loop' }));
    off();
    expect(observed).toHaveBeenCalledTimes(1);
    const saved = store.truth.getNode(b)?.meta;
    expect(store.getNode(b)?.meta).toBeUndefined();
    clock.advance(10);
    expect(store.getNode(b)?.meta).toEqual(saved);
    expect(observed).toHaveBeenCalledTimes(2);
  });

  it('publishes an ancestor hiding with its focused descendant blurring', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, dwell: { focus: 300 } } });
    const root = nid('root');
    const child = nid('child');
    store.registerNode(zone(root));
    store.registerNode(panel(child, root));
    store.showNode(root);
    store.showNode(child);
    store.focusNode(child);
    store.flushNow();

    store.hideNode(root);
    clock.advance(10);
    expect(store.focusedId).toBe(child);
    expect(store.getNode(root)?.lifecycle.state).toBe('visible');
    clock.advance(290);
    expect(store.focusedId).toBeNull();
    expect(store.getNode(root)?.lifecycle.state).toBe('hidden');
  });

  it('publishes an ancestor showing with new focus inside it', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, dwell: { lifecycle: 300 } } });
    const root = nid('root');
    const child = nid('child');
    store.registerNode(zone(root));
    store.registerNode(panel(child, root));
    store.showNode(root);
    store.showNode(child);
    store.hideNode(root);
    store.flushNow();

    store.showNode(root);
    store.focusNode(child);
    clock.advance(10);
    expect(store.focusedId).toBeNull();
    expect(store.getNode(root)?.lifecycle.state).toBe('hidden');
    clock.advance(290);
    expect(store.focusedId).toBe(child);
    expect(store.getNode(root)?.lifecycle.state).toBe('visible');
  });

  it('traces a max wait only when the focus partners actually publish', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 80, dwell: { focus: 100 }, maxWaitMs: 80 },
    });
    const root = nid('root');
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(root));
    store.showNode(root);
    for (const id of [a, b]) {
      store.registerNode(panel(id, root));
      store.showNode(id);
    }
    store.focusNode(a);
    store.flushNow();
    const trace = captureTrace('throttle');
    store.setMeta(a, { changed: true });
    clock.advance(30);
    store.focusNode(b);
    clock.advance(50);
    expect(trace.matching(/maxWait forced/)).toEqual([]);
    expect(store.focusedId).toBe(a);
    clock.advance(30);
    expect(trace.matching(/maxWait forced/)).not.toHaveLength(0);
    expect(store.focusedId).toBe(b);
  });

  it('reads prototype getters in the policy and its nested settings', () => {
    class Dwell {
      get lifecycle() {
        return 60;
      }
    }
    class Stagger {
      get batch() {
        return 1;
      }
      get ms() {
        return 20;
      }
    }
    class Options {
      get notifyMs() {
        return 32;
      }
      get dwell() {
        return new Dwell();
      }
      get stagger() {
        return new Stagger();
      }
    }
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: new Options() });
    const root = nid('root');
    const other = nid('other');
    store.registerNode(zone(root));
    store.registerNode(zone(other));
    clock.advance(31);
    expect(store.rootIds).toEqual([]);
    clock.advance(1);
    expect(store.rootIds).toEqual([root]);
    clock.advance(20);
    expect(store.rootIds).toEqual([root, other]);
    store.showNode(root);
    clock.advance(59);
    expect(store.getNode(root)?.lifecycle.state).toBe('mounted');
    clock.advance(1);
    expect(store.getNode(root)?.lifecycle.state).toBe('visible');
  });
});

describe('publication wave revalidation', () => {
  it('uses a replacement root’s new registration rank within the active wave', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 2, ms: 40 } } });
    const a = nid('a');
    const b = nid('b');
    const c = nid('c');
    for (const id of [a, b, c]) store.registerNode(zone(id));
    store.flushNow();
    const original = store.published.getNode(b);
    store.events.on('throttle.published', ({ id }) => {
      if (id !== a) return;
      store.unregisterNode(b);
      store.registerNode(zone(b));
    });
    for (const id of [a, b, c]) store.setMeta(id, { edited: true });

    clock.advance(10);
    expect(store.published.getNode(b)).toBe(original);
    expect(store.published.getMeta(c)).toEqual({ edited: true });
    clock.advance(40);
    expect(store.published.getNode(b)).not.toBe(original);
    expect(store.published.rootIds).toEqual([a, c, b]);
  });

  it('revisits older dwell entries when a listener makes their structural group ready', async () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { dwell: { lifecycle: 300 }, stagger: { batch: 2, ms: 40 } },
    });
    for (const id of ['source', 'target']) store.registerNode(zone(id));
    store.registerNode(panel('a', 'source'));
    for (const id of ['b', 'c']) store.registerNode(zone(id));
    store.showNode(nid('a'));
    store.flushNow();
    store.events.on('throttle.published', ({ id }) => {
      if (id === nid('b')) store.moveNode(nid('a'), nid('target'));
    });

    store.hideNode(nid('a'));
    store.setMeta(nid('b'), { updated: true });
    store.setMeta(nid('c'), { updated: true });
    await tick();

    expect(store.published.getParent(nid('a'))?.id).toBe('target');
    expect(store.published.getMeta(nid('c'))).toEqual({});
    clock.advance(40);
    expect(store.published.getMeta(nid('c'))).toEqual({ updated: true });
  });

  it.each(['roots', 'siblings'])(
    'batches %s before publishing edges in a full notify-window drain',
    (kind) => {
      const clock = new FakeClock();
      const store = new Store({ clock, throttle: { notifyMs: 32, stagger: { batch: 1, ms: 40 } } });
      const parent = nid('parent');
      if (kind === 'siblings') {
        store.registerNode(zone(parent));
        store.flushNow();
      }
      const ids = ['a', 'b', 'c', 'd'].map(nid);
      const observed: NodeId[][] = [];
      store.events.on('throttle.published', ({ id }) => {
        if (!ids.includes(id)) return;
        const order =
          kind === 'roots'
            ? store.published.rootIds
            : store.published.getChildren(parent).map(({ id }) => id);
        observed.push([...order]);
      });
      for (const id of ids) store.registerNode(kind === 'roots' ? zone(id) : panel(id, parent));

      store.flushNow();

      expect(observed).toEqual(ids.map(() => ids));
    },
  );

  it('lets a fresh update wake before a focus dwell that holds stagger overflow', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { focus: 500 }, stagger: { batch: 1, ms: 40 } },
    });
    const root = nid('root');
    store.registerNode(zone(root));
    store.showNode(root);
    for (const id of ['b', 'a', 'c', 'd']) {
      store.registerNode(panel(id, root));
      store.showNode(nid(id));
    }
    store.focusNode(nid('a'));
    store.flushNow();
    const off = store.subscribe(() => {
      off();
      store.focusNode(nid('c'));
    });

    store.setMeta(nid('b'), { edited: true });
    store.setMeta(nid('a'), { edited: true });
    clock.advance(20);
    store.setMeta(nid('d'), { edited: true });
    clock.advance(10);

    expect(store.published.getMeta(nid('d'))).toEqual({ edited: true });
    expect(store.published.focusedId).toBe('a');
    clock.advance(480);
    expect(store.published.focusedId).toBe('c');
  });

  it('lets a fresh update wake before a focus dwell that invalidates an armed stagger timer', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { focus: 500 }, stagger: { batch: 1, ms: 40 } },
    });
    const root = nid('root');
    store.registerNode(zone(root));
    store.showNode(root);
    for (const id of ['b', 'a', 'c']) {
      store.registerNode(panel(id, root));
      store.showNode(nid(id));
    }
    store.focusNode(nid('a'));
    store.flushNow();
    store.setMeta(nid('b'), { edited: true });
    store.setMeta(nid('a'), { edited: true });
    clock.advance(20);
    store.focusNode(nid('c'));
    expect(store.getPending(nid('a'))).toMatchObject({ eligibleAt: 520 });
    store.setMeta(root, { edited: true });
    clock.advance(10);

    expect(store.published.getMeta(root)).toEqual({ edited: true });
    expect(store.published.focusedId).toBe('a');
    clock.advance(490);
    expect(store.published.focusedId).toBe('c');
  });

  it('does not stagger a focus group still waiting for its container to show', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { lifecycle: 20 }, stagger: { batch: 1, ms: 40 } },
    });
    const root = nid('root');
    const child = nid('child');
    const independent = nid('independent');
    store.registerNode(zone(independent));
    store.registerNode(zone(root));
    store.registerNode(panel(child, root));
    store.showNode(child);
    store.showNode(root);
    store.hideNode(root);
    store.flushNow();

    store.setMeta(independent, { edited: true });
    store.showNode(root);
    store.focusNode(child);
    clock.advance(10);
    expect(store.published.getMeta(independent)).toEqual({ edited: true });
    expect(store.published.focusedId).toBeNull();
    clock.advance(10);
    expect(store.published.focusedId).toBe(child);
  });

  it('spaces children that initially wait for their pending parent', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } } });
    const root = nid('root');
    store.registerNode(zone(root));
    for (const id of ['a', 'b', 'c']) store.registerNode(panel(id, root));

    clock.advance(10);
    expect(store.published.getChildren(root).map(({ id }) => id)).toEqual(['a']);
    clock.advance(40);
    expect(store.published.getChildren(root).map(({ id }) => id)).toEqual(['a', 'b']);
    clock.advance(40);
    expect(store.published.getChildren(root).map(({ id }) => id)).toEqual(['a', 'b', 'c']);
  });

  it('spaces a group a listener makes ready during a full wave', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { lifecycle: 300 }, stagger: { batch: 1, ms: 40 } },
    });
    const [a, from, to, b] = [nid('a'), nid('from'), nid('to'), nid('b')];
    for (const id of [a, from, to]) store.registerNode(zone(id));
    store.registerNode(panel(b, from));
    store.showNode(b);
    store.flushNow();
    store.setMeta(a, { edited: true });
    store.showNode(from);
    store.showNode(to);
    store.hideNode(b);
    store.events.on('throttle.published', ({ id }) => {
      if (id === a) store.moveNode(b, to);
    });

    clock.advance(10);
    expect(store.published.getNode(a)?.meta).toEqual({ edited: true });
    clock.advance(39);
    expect(store.published.getParent(b)?.id).toBe(from);
    clock.advance(1);
    expect(store.published.getParent(b)?.id).toBe(to);
  });

  it('retains the stagger deadline when eligible overflow joins existing entries', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { lifecycle: 100 }, stagger: { batch: 1, ms: 40 } },
    });
    for (const id of ['source', 'target']) store.registerNode(zone(id));
    for (const id of ['first', 'second']) {
      store.registerNode(panel(id, 'source'));
      store.showNode(nid(id));
    }
    store.flushNow();
    store.events.on('throttle.published', ({ id }) => {
      if (id === nid('first')) store.moveNode(nid('second'), nid('target'));
    });
    store.hideNode(nid('first'));
    store.hideNode(nid('second'));
    clock.advance(95);
    store.setMeta(nid('source'), { edited: true });
    store.setMeta(nid('target'), { edited: true });
    clock.advance(10);
    expect(store.published.getParent(nid('second'))?.id).toBe('source');
    clock.advance(35);
    expect(store.published.getParent(nid('second'))?.id).toBe('target');
  });

  it('publishes the cycle-breaking move before two moves linked through their common parent', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } } });
    for (const id of ['r', 't']) store.registerNode(zone(id));
    for (const [id, parent] of [
      ['a', 'r'],
      ['a-inner', 'a'],
      ['x', 'a-inner'],
      ['u', 'x'],
      ['b', 'r'],
      ['b-inner', 'b'],
      ['v', 'b-inner'],
    ] as const)
      store.registerNode(
        createNode({
          id: nid(id),
          parentId: nid(parent),
          container: { strategyId: 'grid', config: {} },
        }),
      );
    store.flushNow();
    store.setMeta(nid('a'), { edited: true });
    clock.advance(1);
    store.moveNode(nid('x'), nid('t'));
    store.moveNode(nid('a'), nid('v'));
    store.moveNode(nid('b'), nid('u'));

    clock.advance(9);
    expect(store.published.getParent(nid('x'))?.id).toBe('t');
    expect(store.published.getParent(nid('a'))?.id).toBe('r');
    expect(store.published.getParent(nid('b'))?.id).toBe('r');
    clock.advance(40);
    expect(store.published.getAncestors(nid('a')).map(({ id }) => id)).toEqual([
      't',
      'x',
      'u',
      'b',
      'b-inner',
      'v',
      'a',
    ]);
  });
});

describe('focus publication follows the published ancestry', () => {
  it('publishes a moved ancestor with the descendant that takes focus', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, stagger: { batch: 1, ms: 40 } } });
    store.registerNode(zone('from'));
    store.showNode(nid('from'));
    store.registerNode(panel('old', 'from'));
    store.showNode(nid('old'));
    for (const id of ['hidden', 'target']) {
      store.registerNode(zone(id));
      store.showNode(nid(id));
    }
    store.registerNode(
      createNode({
        id: nid('group'),
        parentId: nid('hidden'),
        container: { strategyId: 'grid', config: {} },
      }),
    );
    store.showNode(nid('group'));
    store.registerNode(panel('next', 'group'));
    store.showNode(nid('next'));
    store.hideNode(nid('hidden'));
    store.focusNode(nid('old'));
    store.flushNow();
    const snapshots: [NodeId | null, NodeId | undefined][] = [];
    store.events.on('throttle.published', () => {
      snapshots.push([store.published.focusedId, store.published.getRoot(nid('next'))?.id]);
    });

    store.moveNode(nid('group'), nid('target'));
    store.focusNode(nid('next'));
    clock.advance(10);

    expect(snapshots.length).toBeGreaterThan(0);
    expect(snapshots.every(([focus, root]) => focus !== 'next' || root === 'target')).toBe(true);
    expect(store.published.focusedId).toBe('next');
  });

  it('holds unchanged focus’s reparenting until its new ancestor is visible', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, dwell: { lifecycle: 300 } } });
    for (const id of ['source', 'target']) {
      store.registerNode(zone(id));
      store.showNode(nid(id));
    }
    store.registerNode(
      createNode({
        id: nid('group'),
        parentId: nid('target'),
        container: { strategyId: 'grid', config: {} },
      }),
    );
    store.showNode(nid('group'));
    store.registerNode(panel('focused', 'source'));
    store.showNode(nid('focused'));
    store.focusNode(nid('focused'));
    store.hideNode(nid('target'));
    store.flushNow();

    store.showNode(nid('target'));
    store.moveNode(nid('focused'), nid('group'));
    clock.advance(10);
    expect(store.published.focusedId).toBe('focused');
    expect(store.published.getRoot(nid('focused'))?.id).toBe('source');
    clock.advance(290);
    expect(store.published.getRoot(nid('focused'))?.id).toBe('target');
    expect(store.published.getNode(nid('target'))?.lifecycle.state).toBe('visible');
  });

  it('holds a mounted ancestor’s destruction until the affected focus blurs', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, dwell: { focus: 100 } } });
    const root = zone('root');
    store.registerNode(root);
    store.registerNode(panel('focused', 'root'));
    store.showNode(nid('focused'));
    store.focusNode(nid('focused'));
    store.flushNow();
    expect(store.published.focusedId).toBe('focused');
    root.lifecycle.send('destroy');

    clock.advance(10);
    expect(store.published.getNode(root.id)?.lifecycle.state).toBe('mounted');
    expect(store.published.focusedId).toBe('focused');
    clock.advance(90);
    expect(store.published.getNode(root.id)?.lifecycle.state).toBe('destroyed');
    expect(store.published.focusedId).toBeNull();
  });

  it.each(['register', 'unregister'])('bypasses the focus handoff dwell on %s', (action) => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, dwell: { focus: 150 } } });
    const root = nid('root');
    store.registerNode(zone(root));
    store.showNode(root);
    store.registerNode(panel('a', root));
    store.showNode(nid('a'));
    if (action === 'unregister') {
      store.registerNode(panel('b', root));
      store.showNode(nid('b'));
    }
    store.focusNode(nid('a'));
    store.flushNow();

    if (action === 'unregister') store.unregisterNode(nid('a'));
    else {
      store.registerNode(panel('b', root));
      store.showNode(nid('b'));
      store.focusNode(nid('b'));
    }
    expect(store.getPending(nid('b'))?.eligibleAt).toBe(0);
    clock.advance(10);
    expect(store.published.focusedId).toBe('b');
    expect(store.published.getChildren(root).map(({ id }) => id)).toEqual(
      action === 'register' ? ['a', 'b'] : ['b'],
    );
  });

  it('caps an unfinished handoff while focus keeps moving to fresh targets', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10, dwell: { focus: 100 } } });
    const root = nid('root');
    store.registerNode(zone(root));
    store.showNode(root);
    for (let i = 0; i < 8; i++) {
      const id = nid(`focus-${i}`);
      store.registerNode(panel(id, root));
      store.showNode(id);
    }
    store.focusNode(nid('focus-0'));
    store.flushNow();
    for (let i = 1; i < 8; i++) {
      store.focusNode(nid(`focus-${i}`));
      if (i < 7) clock.advance(60);
    }

    expect(store.published.focusedId).toBe('focus-0');
    expect(store.getPending(nid('focus-0'))?.eligibleAt).toBe(400);
    clock.advance(40);
    expect(store.published.focusedId).toBe('focus-7');
  });
});

describe('a focus handoff opens only the focus dwell', () => {
  it('keeps the lifecycle dwell of a pane that takes focus from a removed one', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { lifecycle: 100, focus: 200 } },
    });
    const [root, a, b] = [nid('root'), nid('a'), nid('b')];
    store.registerNode(zone(root));
    for (const id of [a, b]) store.registerNode(panel(id, root));
    store.showNode(root);
    store.showNode(a);
    store.focusNode(a);
    store.flushNow();

    store.showNode(b);
    store.focusNode(b);
    store.unregisterNode(a);
    expect(store.getPending(b)).toMatchObject({ machine: 'focus', eligibleAt: 100 });
    clock.advance(99);
    expect(store.published.getNode(b)?.lifecycle.state).not.toBe('visible');
    clock.advance(1);
    expect(store.published.getNode(b)?.lifecycle.state).toBe('visible');
    expect(store.published.focusedId).toBe(b);
  });

  it('keeps the lifecycle dwell of an ancestor shown late in an old handoff', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { focus: 100, lifecycle: 300 }, maxWaitMs: 300 },
    });
    const [root, late, inside] = [nid('root'), nid('late'), nid('inside')];
    const panes = [0, 1, 2, 3, 4, 5].map((i) => nid(`pane-${i}`));
    store.registerNode(zone(root));
    store.registerNode(zone(late));
    store.registerNode(panel(inside, late));
    store.showNode(root);
    store.showNode(inside);
    store.showNode(late);
    for (const id of panes) {
      store.registerNode(panel(id, root));
      store.showNode(id);
    }
    store.focusNode(panes[0]!);
    store.hideNode(late);
    store.flushNow();
    for (const id of panes.slice(1)) {
      store.focusNode(id);
      clock.advance(56);
    }
    expect(store.published.focusedId).toBe(panes[0]);
    store.showNode(late);
    store.focusNode(inside);
    expect(store.getPending(late)?.eligibleAt).toBe(580);
    clock.advance(299);
    expect(store.published.getNode(late)?.lifecycle.state).toBe('hidden');
    clock.advance(1);
    expect(store.published.getNode(late)?.lifecycle.state).toBe('visible');
    expect(store.published.focusedId).toBe(inside);
  });

  it('publishes focus though a fresh target arrives at every notify boundary', () => {
    const clock = new FakeClock();
    const store = new Store({
      clock,
      throttle: { notifyMs: 100, dwell: { focus: 100 }, maxWaitMs: 200 },
    });
    const root = nid('root');
    const panes = Array.from({ length: 8 }, (_, i) => nid(`pane-${i}`));
    store.registerNode(zone(root));
    store.showNode(root);
    for (const id of panes) {
      store.registerNode(panel(id, root));
      store.showNode(id);
    }
    store.focusNode(panes[0]!);
    store.flushNow();
    // Queued first, so each target lands ahead of the publication due with it.
    for (const [i, id] of panes.slice(1).entries())
      clock.setTimeout(() => store.focusNode(id), i * 100);
    clock.advance(199);
    expect(store.published.focusedId).toBe(panes[0]);
    clock.advance(1);
    expect(store.published.focusedId).toBe(panes[3]);
  });
});

describe('a container publishes with the child its layout has chosen', () => {
  const strategies: Record<string, LayoutStrategy<unknown, string, unknown>> = {
    warped: warp(stackStrategy, [swell({})]) as never,
    paged: pageStrategy(stackStrategy) as never,
    'paged-strip': pageStrategy(stripStrategy) as never,
    floating: floatingStrategy(stackStrategy) as never,
  };
  type Layout = readonly [strategyId: string, choose: (id: NodeId) => Record<string, unknown>];
  const layouts: readonly [Layout, ...Layout[]] = [
    ['stack', (id: NodeId) => ({ activeId: id })],
    ['warped', (id: NodeId) => ({ activeId: id })],
    ['paged', (id: NodeId) => ({ mode: 'assigned', inner: { activeId: id } })],
    ['strip', (id: NodeId) => ({ zoom: id })],
  ];
  const [region, a, b, c, d] = ['region', 'a', 'b', 'c', 'd'].map(nid) as [
    NodeId,
    NodeId,
    NodeId,
    NodeId,
    NodeId,
  ];

  /** A region showing `b` in front of `a`, published, with a log of what it shows after each publication. */
  function shown([strategyId, choose]: Layout, throttle: ThrottlePolicy) {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle, strategies });
    store.registerNode(createNode({ id: region, container: { strategyId, config: choose(b) } }));
    for (const id of [a, b]) {
      store.registerNode(panel(id, region));
      store.showNode(id);
    }
    store.showNode(region);
    store.focusNode(b);
    store.flushNow();
    const fronts: string[] = [];
    const read = () => {
      const node = store.published.getNode(region)!;
      const front = [...(shownChildren(store.published, node) ?? [])].join('+');
      if (fronts.at(-1) !== front) fronts.push(front);
    };
    read();
    store.subscribe(read);
    return { clock, store, fronts, choose };
  }

  it.each(layouts)('goes straight to a newly registered choice in a %s', (...layout) => {
    const { clock, store, fronts, choose } = shown(layout, {
      notifyMs: 10,
      stagger: { batch: 1, ms: 40 },
    });
    store.updateContainerConfig(region, choose(d));
    for (const id of [c, d]) {
      store.registerNode(panel(id, region));
      store.showNode(id);
    }
    clock.advance(200);
    expect(fronts).toEqual(['b', 'd']);
  });

  it.each(layouts)('switches a %s and its focus together', (...layout) => {
    const { clock, store, fronts, choose } = shown(layout, {
      notifyMs: 10,
      dwell: { focus: 100 },
      stagger: { batch: 1, ms: 40 },
    });
    const seen: unknown[] = [];
    store.subscribe(() => seen.push([fronts.at(-1), store.published.focusedId]));
    store.transact(() => {
      store.updateContainerConfig(region, choose(a));
      store.focusNode(a);
    });
    expect(store.getPending(region)?.eligibleAt).toBe(100);
    clock.advance(99);
    expect(seen).toEqual([]);
    clock.advance(1);
    expect(seen).toEqual([['a', a]]);
  });

  it.each(['stack', 'strip'])(
    'holds the %s config for a replacement sole visible choice',
    (strategyId) => {
      const layout = layouts.find(([id]) => id === strategyId)!;
      const { clock, store, choose } = shown(layout, { notifyMs: 10, dwell: { lifecycle: 100 } });
      store.blurAll();
      store.hideNode(a);
      store.flushNow();
      store.transact(() => {
        store.hideNode(b);
        store.showNode(a);
        store.updateContainerConfig(region, choose(a));
      });
      clock.advance(10);
      expect(store.published.getNode(region)?.container?.config).toEqual(choose(b));
      clock.advance(90);
      expect(store.published.getNode(region)?.container?.config).toEqual(choose(a));
    },
  );

  it('holds a stack fallback for the hide that removes the first tab', () => {
    const { clock, store, choose } = shown(layouts[0], { notifyMs: 10, dwell: { lifecycle: 100 } });
    store.blurAll();
    store.registerNode(panel(c, region));
    store.showNode(c);
    store.updateContainerConfig(region, choose(c));
    store.flushNow();
    store.transact(() => {
      store.hideNode(a);
      store.updateContainerConfig(region, { activeId: undefined });
    });
    clock.advance(10);
    expect(store.published.getNode(region)?.container?.config).toEqual(choose(c));
    clock.advance(90);
    expect(shownChildren(store.published, store.published.getNode(region)!)).toEqual(new Set([b]));
  });

  it.each(['stack', 'strip'])(
    'publishes an independent %s edit while a child is withheld',
    (strategyId) => {
      const layout = layouts.find(([id]) => id === strategyId)!;
      const { clock, store } = shown(layout, {
        notifyMs: 10,
        dwell: { lifecycle: 100, focus: 200 },
      });
      store.blurAll();
      store.hideNode(a);
      if (strategyId === 'strip') store.updateContainerConfig(region, { zoom: undefined });
      store.flushNow();
      store.transact(() => {
        store.showNode(a);
        store.focusNode(b);
        store.updateContainerConfig(region, { headerSize: 32 });
      });
      clock.advance(10);
      expect(store.published.getNode(region)?.container?.config).toMatchObject({ headerSize: 32 });
      expect(store.published.getNode(a)?.lifecycle.state).not.toBe('visible');
      expect(store.published.focusedId).toBeNull();
    },
  );

  it('publishes a page switch with the arrival of the newly focused pane', () => {
    const { clock, store } = shown(['paged-strip', () => ({ mode: 'assigned' })], {
      notifyMs: 10,
      dwell: { lifecycle: 100 },
    });
    store.blurAll();
    store.hideNode(a);
    store.patchPlacement(a, { page: 1 });
    store.registerNode(panel(c, region));
    store.patchPlacement(c, { page: 1 });
    store.showNode(c);
    store.setContainerState(region, { page: 0 });
    store.flushNow();
    store.transact(() => {
      store.showNode(a);
      store.setContainerState(region, { page: 1 });
      store.focusNode(a);
    });
    clock.advance(10);
    expect(store.published.getContainerState(region)).toEqual({ page: 0 });
    clock.advance(90);
    expect(store.published.getContainerState(region)).toEqual({ page: 1 });
    expect(store.published.focusedId).toBe(a);
  });

  it('includes a moved group on the destination focus path', () => {
    const { clock, store } = shown(['paged-strip', () => ({ mode: 'assigned' })], {
      notifyMs: 10,
      stagger: { batch: 1, ms: 40 },
    });
    store.registerNode(
      createNode({ id: c, parentId: region, container: { strategyId: 'strip', config: {} } }),
    );
    store.patchPlacement(c, { page: 1 });
    store.showNode(c);
    store.registerNode(panel(d, c));
    store.showNode(d);
    store.setContainerState(region, { page: 0 });
    store.flushNow();
    const placementsAtFocus: unknown[] = [];
    store.subscribe(() => {
      if (store.published.focusedId === d)
        placementsAtFocus.push(store.published.getNode(c)?.membership?.placement.page);
    });
    store.transact(() => {
      store.focusNode(d);
      store.patchPlacement(c, { page: 0 });
    });
    clock.advance(150);
    expect(store.published.focusedId).toBe(d);
    expect(placementsAtFocus).toEqual([0]);
  });

  it('waits for the lifecycle dwell of the tab it switches to', () => {
    const { clock, store, fronts, choose } = shown(layouts[0], {
      notifyMs: 10,
      dwell: { lifecycle: 100 },
      stagger: { batch: 1, ms: 40 },
    });
    store.registerNode(panel(d, region));
    store.flushNow();
    store.transact(() => {
      store.showNode(d);
      store.updateContainerConfig(region, choose(d));
      store.setChildOrder(region, [d, a, b]);
    });
    clock.advance(99);
    expect(store.published.getNode(d)?.lifecycle.state).not.toBe('visible');
    expect(fronts).toEqual(['b']);
    clock.advance(1);
    expect(fronts).toEqual(['b', 'd']);
  });

  it('rechecks the chosen child after another child publishes in the same wave', () => {
    const clock = new FakeClock();
    const strategy: LayoutStrategy = {
      ...stackStrategy,
      shownChildren: ({ items, options }) => {
        if (!options.single) return items.map(({ id }) => id);
        const priority = (item: (typeof items)[number]) => Number(item.placement?.priority);
        const chosen = items.reduce<(typeof items)[number] | undefined>(
          (best, item) => (!best || priority(item) > priority(best) ? item : best),
          undefined,
        );
        return chosen ? [chosen.id] : [];
      },
    };
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { lifecycle: 100 } },
      strategies: { priority: strategy },
    });
    store.registerNode(
      createNode({ id: region, container: { strategyId: 'priority', config: {} } }),
    );
    for (const [id, priority] of [
      [a, 2],
      [b, 1],
    ] as const) {
      store.registerNode(panel(id, region));
      store.patchPlacement(id, { priority });
      store.showNode(id);
    }
    store.showNode(region);
    store.flushNow();

    store.patchPlacement(b, { priority: 3 });
    clock.advance(2);
    store.updateContainerConfig(region, { single: true });
    store.hideNode(a);
    store.showNode(a);
    store.patchPlacement(a, { priority: 4 });
    clock.advance(8);

    expect(store.published.getNode(b)?.membership?.placement.priority).toBe(3);
    expect(store.published.getNode(region)?.container?.config).toEqual({});
    clock.advance(92);
    expect(store.published.getNode(region)?.container?.config).toEqual({ single: true });
    expect(store.published.getNode(a)?.membership?.placement.priority).toBe(4);
  });

  it.each([false, true])(
    'reads committed pending focus deadlines inside a nested transaction, commit: %s',
    (commit) => {
      const { store } = shown(layouts[0], { notifyMs: 10, dwell: { lifecycle: 300, focus: 50 } });
      store.registerNode(panel(c, region));
      store.flushNow();
      store.transact(() => {
        store.showNode(c);
        store.focusNode(c);
      });
      const pending = store.getPending(b);
      expect(pending?.eligibleAt).toBe(300);
      const abort = new Error('abort');
      const write = () =>
        store.transact(() => {
          store.transact(() => {
            store.focusNode(a);
            expect(store.getPending(b)).toEqual(pending);
          });
          expect(store.getPending(b)).toEqual(pending);
          if (!commit) throw abort;
        });
      if (commit) write();
      else expect(write).toThrow(abort);
      expect(store.getPending(b)?.eligibleAt).toBe(commit ? 50 : 300);
    },
  );

  it.each([
    ['move', false],
    ['move', true],
    ['config', false],
    ['config', true],
  ] as const)('keeps the pending layout deadline during a %s, commit: %s', (operation, commit) => {
    const { store, choose } = shown(layouts[0], {
      notifyMs: 10,
      dwell: { lifecycle: 300, focus: 50 },
    });
    const outside = nid('outside');
    store.registerNode(zone(outside));
    store.showNode(outside);
    store.registerNode(panel(c, region));
    store.flushNow();
    store.transact(() => {
      store.showNode(c);
      store.focusNode(c);
      store.updateContainerConfig(region, choose(c));
    });
    const pending = store.getPending(region);
    expect(pending?.eligibleAt).toBe(300);
    const abort = new Error('abort');
    const write = () =>
      store.transact(() => {
        if (operation === 'move') store.moveNode(c, outside);
        else store.updateContainerConfig(region, choose(b));
        expect(store.getPending(region)).toEqual(pending);
        if (!commit) throw abort;
      });
    if (commit) write();
    else {
      expect(write).toThrow(abort);
      expect(store.getPending(region)).toEqual(pending);
    }
    if (commit && operation === 'config')
      expect(store.getPending(region)?.eligibleAt).toBeLessThan(300);
  });

  it('reports a pending focus handoff as forced when restoring the original selection', () => {
    const { store, choose } = shown(layouts[0], { notifyMs: 10, dwell: { focus: 100 } });
    const snapshot = serialize(store);
    const forced = new Set<NodeId>();
    store.events.on('throttle.published', (episode) => {
      if (episode.forced) forced.add(episode.id);
    });
    store.updateContainerConfig(region, choose(a));
    store.focusNode(a);

    deserialize(store, snapshot);

    expect(forced).toEqual(new Set([a, b]));
    expect(store.published.focusedId).toBe(b);
  });

  it('releases the old layout link inputs when resetting publication', () => {
    const { store, choose } = shown(layouts[0], { notifyMs: 10, dwell: { focus: 100 } });
    const snapshot = serialize(store);
    store.updateContainerConfig(region, choose(a));
    store.focusNode(a);
    store.getPending(a);
    // biome-ignore lint/complexity/useLiteralKeys: Inspect cache lifetime without exposing publisher internals.
    const state = coreOf(store).publisher['state'];
    expect(state.links?.layouts.length).toBeGreaterThan(0);

    deserialize(store, snapshot);

    expect(state.links).toBeUndefined();
  });

  function responsiveRegion(stagger?: { batch: number; ms: number }) {
    const clock = new FakeClock();
    const strategy: LayoutStrategy = {
      ...stackStrategy,
      layout: (input) =>
        stackStrategy.layout({
          ...input,
          options: { ...input.options, activeId: input.container.w < 200 ? b : a },
        }),
    };
    const store = new Store({
      clock,
      throttle: { notifyMs: 10, dwell: { lifecycle: 100 }, ...(stagger ? { stagger } : {}) },
      strategies: { responsive: strategy },
    });
    const independent = asNodeId('independent');
    store.registerNode(createNode({ id: independent }));
    store.registerNode(
      createNode({ id: region, container: { strategyId: 'responsive', config: {} } }),
    );
    store.registerNode(panel(a, region));
    store.registerNode(panel(b, region));
    store.showNode(region);
    store.showNode(a);
    store.flushNow();

    const host = new ContainerHost(store, region, new Map([['responsive', strategy]]));
    return { clock, store, host, independent, strategy };
  }

  it.each([0, 20])('reschedules a pending container after a resize at %i ms', (at) => {
    const { clock, store, host } = responsiveRegion();
    host.setViewport({ w: 100, h: 100 });
    store.showNode(b);
    store.updateContainerConfig(region, { edited: true });
    expect(store.getPending(region)?.eligibleAt).toBe(100);

    clock.advance(at);
    expect(store.published.getNode(region)?.container?.config).toEqual({});
    host.setViewport({ w: 300, h: 100 });
    expect(store.getPending(region)?.eligibleAt).toBe(0);
    clock.advance(Math.max(0, 10 - at));
    expect(store.published.getNode(region)?.container?.config).toEqual({ edited: true });
    expect(store.published.getNode(b)?.lifecycle.state).not.toBe('visible');
    host.destroy();
  });

  it('uses a resize by a publication listener for the remaining wave', () => {
    const { clock, store, host, independent } = responsiveRegion();
    host.setViewport({ w: 300, h: 100 });
    const seen: NodeId[] = [];
    store.events.on('throttle.published', ({ id }) => {
      seen.push(id);
      if (id === independent) host.setViewport({ w: 100, h: 100 });
    });
    store.setMeta(independent, { title: 'first' });
    store.showNode(b);
    store.updateContainerConfig(region, { edited: true });

    clock.advance(10);
    expect(seen).toEqual([independent]);
    expect(store.published.getNode(independent)?.meta).toMatchObject({ title: 'first' });
    expect(store.published.getNode(region)?.container?.config).toEqual({});
    expect(store.published.getNode(b)?.lifecycle.state).not.toBe('visible');
    clock.advance(90);
    expect(store.published.getNode(region)?.container?.config).toEqual({ edited: true });
    expect(store.published.getNode(b)?.lifecycle.state).toBe('visible');
    host.destroy();
  });

  it('keeps publication deferred when a resize opens the gate during a transaction', () => {
    const { clock, store, host } = responsiveRegion();
    host.setViewport({ w: 100, h: 100 });
    store.showNode(b);
    store.updateContainerConfig(region, { edited: true });
    clock.advance(20);
    store.transact(() => {
      host.setViewport({ w: 300, h: 100 });
      clock.advance(0);
      expect(store.published.getNode(region)?.container?.config).toEqual({});
    });
    expect(store.published.getNode(region)?.container?.config).toEqual({ edited: true });
    host.destroy();
  });

  it('keeps stagger spacing when a resize opens another group', () => {
    const { clock, store, host, independent } = responsiveRegion({ batch: 1, ms: 40 });
    const other = asNodeId('other-older');
    store.registerNode(createNode({ id: other }));
    store.flushNow();
    host.setViewport({ w: 100, h: 100 });
    store.setMeta(independent, { title: 'first' });
    store.setMeta(other, { title: 'waiting' });
    store.showNode(b);
    store.updateContainerConfig(region, { edited: true });
    clock.advance(20);
    host.setViewport({ w: 300, h: 100 });
    clock.advance(29);
    expect(store.published.getNode(region)?.container?.config).toEqual({});
    clock.advance(1);
    expect(store.published.getNode(region)?.container?.config).toEqual({ edited: true });
    host.destroy();
  });

  it.each([false, true])('reconciles a stagger boundary when widening again is %s', (reopen) => {
    const { clock, store, host, independent } = responsiveRegion({ batch: 1, ms: 40 });
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other }));
    store.flushNow();
    host.setViewport({ w: 300, h: 100 });
    store.setMeta(independent, { title: 'first' });
    store.showNode(b);
    store.updateContainerConfig(region, { edited: true });
    clock.advance(20);

    if (reopen) {
      host.setViewport({ w: 100, h: 100 });
      store.setMeta(other, { title: 'waiting' });
      host.setViewport({ w: 300, h: 100 });
    } else {
      store.setMeta(other, { title: 'waiting' });
      host.setViewport({ w: 100, h: 100 });
    }
    clock.advance(10);
    expect(store.published.getNode(other)?.meta?.title).toBe(reopen ? undefined : 'waiting');
    clock.advance(reopen ? 60 : 20);
    expect(store.published.getNode(other)?.meta?.title).toBe('waiting');
    host.destroy();
  });

  it('reconsiders a pending container as the measured host attaches and detaches', () => {
    const { clock, store, host, strategy } = responsiveRegion();
    host.destroy();
    store.showNode(b);
    store.updateContainerConfig(region, { edited: true });
    const next = new ContainerHost(store, region, new Map([['responsive', strategy]]));
    next.setViewport({ w: 100, h: 100 });
    clock.advance(20);
    expect(store.published.getNode(region)?.container?.config).toEqual({});
    next.destroy();
    clock.advance(0);
    expect(store.published.getNode(region)?.container?.config).toEqual({ edited: true });
    expect(store.published.getNode(b)?.lifecycle.state).not.toBe('visible');
  });

  it.each(['filtered', 'assigned page', 'already eligible'] as const)(
    'switches to a %s tab on the appropriate gate',
    (scenario) => {
      const paged = scenario === 'assigned page';
      const { clock, store, choose } = shown(layouts[paged ? 2 : 0]!, {
        notifyMs: 10,
        dwell: { lifecycle: 100 },
      });
      const host =
        scenario === 'filtered'
          ? new ContainerHost(
              store,
              region,
              new Map([['stack', stackStrategy as LayoutStrategy]]),
              {
                includeChild: (child) => child.id !== a || child.meta?.title === 'available',
              },
            )
          : undefined;
      host?.setViewport({ w: 300, h: 200 });
      if (paged) {
        store.patchPlacement(b, { page: 0 });
        store.patchPlacement(a, { page: 2 });
        store.setContainerState(region, { page: 0 });
        store.flushNow();
      }

      store.hideNode(a);
      store.showNode(a);
      if (scenario === 'filtered') store.setMeta(a, { title: 'available' });
      if (paged) {
        store.patchPlacement(a, { page: 1 });
        store.setContainerState(region, { page: 1 });
      }
      store.updateContainerConfig(region, choose(a));

      expect(store.truth.getNode(region)?.container?.config).toEqual(choose(a));
      const shownNow = () => shownChildren(store.published, store.published.getNode(region)!);
      clock.advance(10);
      expect(store.published.getNode(region)?.container?.config).toEqual(
        choose(scenario === 'already eligible' ? a : b),
      );
      expect(shownNow()).toEqual(new Set([scenario === 'already eligible' ? a : b]));
      expect(store.getPending(a)).toBeDefined();
      clock.advance(90);
      expect(shownNow()).toEqual(new Set([a]));
      host?.destroy();
    },
  );

  it('tiles a floating pane in the wave that selects it', () => {
    const choose = (id: NodeId) => ({ inner: { activeId: id } });
    const { clock, store } = shown(['floating', choose], {
      notifyMs: 10,
      stagger: { batch: 1, ms: 40 },
    });
    store.registerNode(panel(c, region));
    store.showNode(c);
    store.patchPlacement(a, { floating: true, size: { w: 160, h: 96 } });
    store.flushNow();

    store.transact(() => {
      store.updateContainerConfig(region, choose(a));
      store.patchPlacement(a, { floating: false });
    });
    clock.advance(10);
    expect(store.published.getNode(region)?.container?.config).toEqual(choose(a));
    expect(store.published.getNode(a)?.membership?.placement.floating).toBe(false);
  });

  it.each(['hidden tab', 'flow container'] as const)(
    'publishes a switch from a %s with the focus handoff',
    (scenario) => {
      const { clock, store, choose } = shown(layouts[0], {
        notifyMs: 10,
        dwell: { focus: 100 },
      });
      if (scenario === 'flow container') {
        store.setHints(region, { render: 'flow' });
        store.flushNow();
      }
      const before = store.published.getNode(region);

      store.transact(() => {
        if (scenario === 'hidden tab') {
          store.blurAll();
          store.hideNode(b);
        } else {
          store.setHints(region, { render: 'placed' });
          store.focusNode(a);
        }
        store.updateContainerConfig(region, choose(a));
      });

      clock.advance(10);
      expect(store.published.getNode(region)).toBe(before);
      expect(store.published.focusedId).toBe(b);
      clock.advance(90);
      expect(store.published.getNode(region)?.container?.config).toEqual(choose(a));
      expect(store.published.focusedId).toBe(scenario === 'hidden tab' ? null : a);
    },
  );

  it('publishes an edit to a container that shows the same child without waiting for focus', () => {
    const { clock, store } = shown(layouts[0], { notifyMs: 10, dwell: { focus: 100 } });
    store.blurAll();
    store.setMeta(region, { edited: true });
    clock.advance(10);
    expect(store.published.getNode(region)?.meta).toEqual({ edited: true });
    expect(store.published.focusedId).toBe(b);
  });
});

it('flushes a pending passthrough notification synchronously inside a subscriber', async () => {
  const store = new Store();
  const id = nid('root');
  store.registerNode(zone(id));
  store.flushNow();
  const order: string[] = [];
  const stop = store.subscribe(() => {
    stop();
    store.setMeta(id, { edited: true });
    store.flushNow();
    order.push('returned');
  });
  store.subscribe(() => order.push('notified'));
  store.setMeta(id, { edited: false });
  await tick();
  expect(order).toEqual(['notified', 'returned', 'notified']);
});

describe('publication boundaries', () => {
  it.each([false, true])(
    'publishes due writes after a transaction settles (commit %s)',
    (commit) => {
      const clock = new FakeClock();
      const store = new Store({ clock, throttle: { notifyMs: 10 } });
      const id = nid('z');
      store.registerNode(zone('z'));
      store.flushNow();
      store.setMeta(id, { value: 1 });
      const seen: unknown[] = [];
      store.subscribe(() => seen.push(store.getNode(id)?.meta));
      const update = () =>
        store.transact(() => {
          store.setMeta(id, { value: 2 });
          clock.advance(10);
          expect(seen).toEqual([]);
          if (!commit) throw new Error('rollback');
        });
      if (commit) update();
      else expect(update).toThrow('rollback');
      expect(seen).toEqual([{ value: commit ? 2 : 1 }]);
    },
  );

  it('preserves the rollback error when a due publication hits the feedback limit', () => {
    const clock = new FakeClock();
    const store = new Store({ clock, throttle: { notifyMs: 10 } });
    const id = nid('z');
    store.registerNode(zone(id));
    store.flushNow();
    const off = store.events.on('node.metaChanged', () => {
      store.setMeta(id, { n: Number(store.truth.getNode(id)?.meta?.n ?? 0) + 1 });
    });
    const stop = store.events.on('throttle.published', () => {
      stop();
      store.setMeta(id, { n: 1 });
    });
    store.patchActivity(id, { count: 1 });
    const failure = new Error('validation failed');
    expect(() =>
      store.transact(() => {
        clock.advance(10);
        throw failure;
      }),
    ).toThrow(failure);
    off();
  });

  it('notifies subscribers when a forced wave starts an event loop', () => {
    const store = new Store({ throttle: { notifyMs: 10 }, clock: new FakeClock() });
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    store.flushNow();
    const observed = vi.fn();
    store.subscribe(observed);
    const off = store.events.on('node.metaChanged', ({ id }) => {
      const other = id === a ? b : a;
      store.setMeta(other, { n: Number(store.truth.getNode(other)?.meta?.n ?? 0) + 1 });
    });
    const stop = store.events.on('throttle.published', () => {
      stop();
      store.setMeta(b, { n: 1 });
    });
    store.patchActivity(a, { count: 1 });
    expect(() => store.flushNow()).toThrow(expect.objectContaining({ code: 'event-loop' }));
    off();
    expect(observed).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])('reports the last nested publication with throttle=%s', (throttle) => {
    const clock = new FakeClock();
    const store = new Store(throttle ? { clock, throttle: { notifyMs: 10 } } : { clock });
    const id = nid('z');
    store.registerNode(zone(id));
    store.flushNow();
    let seen: unknown;
    store.subscribe(() => {
      seen = store.getNode(id)?.meta?.n;
    });
    let next = 0;
    const off = store.subscribe(() => {
      store.setMeta(id, { n: ++next });
      store.flushNow();
    });
    expect(() => store.flushNow()).toThrow(expect.objectContaining({ code: 'event-loop' }));
    off();
    expect(seen).toBe(32);
    expect(next).toBe(33);
    if (throttle) {
      expect(store.getNode(id)?.meta?.n).toBe(32);
      clock.advance(10);
      expect(seen).toBe(33);
    }
  });

  it('reannounces a pending episode discarded by the feedback cutoff', () => {
    const store = new Store({ throttle: { notifyMs: 10 }, clock: new FakeClock() });
    const a = nid('a');
    const b = nid('b');
    store.registerNode(zone(a));
    store.registerNode(zone(b));
    store.flushNow();
    const edges: string[] = [];
    store.events.on('throttle.pending', ({ id }) => {
      if (id === b) edges.push('pending');
    });
    store.events.on('throttle.published', ({ id }) => {
      if (id === b) edges.push('published');
    });
    let responses = 0;
    const off = store.events.on('node.metaChanged', ({ id }) => {
      if (id !== a) return;
      if (++responses === 1001) store.setMeta(b, { n: 1 });
      else store.setMeta(a, { n: responses });
    });
    expect(() => store.setMeta(a, { n: 0 })).toThrow(
      expect.objectContaining({ code: 'event-loop' }),
    );
    off();
    expect(edges).toEqual([]);
    store.flushNow();
    expect(edges).toEqual(['pending', 'published']);
  });

  it.each([false, true])('bounds publication microtasks with throttle=%s', (throttle) => {
    const clock = new FakeClock();
    const store = new Store(throttle ? { clock, throttle: {} } : { clock });
    const id = nid('z');
    store.registerNode(zone(id));
    store.flushNow();
    const scheduled: VoidFunction[] = [];
    const queue = vi.spyOn(globalThis, 'queueMicrotask').mockImplementation((run) => {
      scheduled.push(run);
    });
    let next = 0;
    const off = store.subscribe(() => store.setMeta(id, { n: ++next }));
    try {
      store.setMeta(id, { n: 0 });
      expect(() => {
        for (let wave = 0; wave < 1010; wave++) scheduled.shift()?.();
      }).toThrow(expect.objectContaining({ code: 'event-loop' }));
      expect(scheduled).toEqual([]);
      expect(next).toBe(1001);
      off();
      const timer = vi.fn();
      clock.setTimeout(timer, 0);
      clock.advance(0);
      expect(timer).toHaveBeenCalledOnce();
      expect(store.getNode(id)?.meta?.n).toBe(next);
    } finally {
      off();
      queue.mockRestore();
    }
  });

  it('lets a finite chain of publication microtasks settle', async () => {
    const store = new Store();
    const id = nid('z');
    store.registerNode(zone(id));
    store.flushNow();
    let next = 0;
    const off = store.subscribe(() => {
      if (next < 300) store.setMeta(id, { n: ++next });
    });
    store.setMeta(id, { n: 0 });
    for (let wave = 0; wave <= 300; wave++) await tick();
    off();
    expect(store.getNode(id)?.meta?.n).toBe(300);
  });

  it('bounds synchronous publication feedback and recovers on the next flush', () => {
    const store = new Store();
    const id = nid('z');
    store.registerNode(zone('z'));
    store.flushNow();
    const respond = (from: number, to: number) =>
      store.subscribe(() => {
        if (store.getNode(id)?.meta?.value !== from) return;
        store.setMeta(id, { value: to });
        store.flushNow();
      });
    const stopFirst = respond(1, 2);
    const stopSecond = respond(2, 1);
    store.setMeta(id, { value: 1 });
    expect(() => store.flushNow()).toThrow(expect.objectContaining({ code: 'event-loop' }));
    stopFirst();
    stopSecond();
    const observed = vi.fn();
    store.subscribe(observed);
    store.setMeta(id, { value: 3 });
    store.flushNow();
    expect(observed).toHaveBeenCalledTimes(1);
  });
});

describe('registering a published record', () => {
  const pane = asNodeId('pane');
  const throttled = () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    store.registerNode(createNode({ id: pane, focus: true }));
    store.showNode(pane);
    store.flushNow();
    return { store, published: store.published.getNode(pane)! };
  };

  it('refuses one whose live lifecycle was destroyed', () => {
    const { store, published } = throttled();
    store.unregisterNode(pane);
    expect(published.lifecycle.state).toBe('visible');
    expect(() => store.registerNode(published)).toThrow(
      expect.objectContaining({ code: 'register-destroyed' }),
    );
    expect(store.truth.getNode(pane)).toBeUndefined();
  });

  it('takes its live state and follows it from then on', () => {
    const node = createNode({ id: pane, focus: true });
    node.lifecycle.send('show');
    const published = { ...node, lifecycle: viewOf(node.lifecycle), focus: viewOf(node.focus!) };
    node.lifecycle.send('hide');
    const store = new Store();
    store.registerNode(published);
    const live = () => store.truth.getNode(pane)!;
    expect(live().lifecycle.state).toBe('hidden');
    store.showNode(pane);
    store.focusNode(pane);
    expect([live().lifecycle.state, live().focus?.state]).toEqual(['visible', 'focused']);
  });
});

it('stops branching event responses even when their depth stays below the loop limit', () => {
  const store = new Store();
  const id = nid('z');
  store.registerNode(zone('z'));
  let deliveries = 0;
  let a = 0;
  let b = 0;
  // Bound the reproduction even when the volume guard is missing.
  store.events.on('node.metaChanged', () => {
    if (++deliveries <= 100_001) store.setMeta(id, { a: ++a });
  });
  store.events.on('node.metaChanged', () => {
    if (deliveries <= 100_001) store.setMeta(id, { b: ++b });
  });

  expect(() => store.setMeta(id, { a: 0 })).toThrow(
    expect.objectContaining({ code: 'event-loop' }),
  );
  expect(deliveries).toBe(100_001);
}, 30_000);
