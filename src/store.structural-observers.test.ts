import { describe, expect, it, vi } from 'vitest';
import { ContainerHost } from './container-host/index.js';
import {
  asNodeId,
  createNode,
  deserialize,
  type NodeId,
  Store,
  serialize,
  WindeaseError,
} from './index.js';
import { floatingStrategy } from './layout/floating.js';
import { stackStrategy } from './layout/stack.js';
import { beforeStrategyChange } from './store/events.js';
import { type BindingRehomeOptions, DEFER_PARENT_COALESCENCE } from './store/options.js';
import { recordEvents } from './test-utils/record-events.js';

const id = asNodeId;
const zone = (key: string, config: Record<string, unknown> = {}, parentId?: NodeId) =>
  createNode({
    id: id(key),
    kind: 'zone',
    container: { strategyId: 'stack', config, allowsPinning: true },
    ...(parentId === undefined ? {} : { parentId }),
  });

function panel(store: Store, key: string, parentId?: NodeId) {
  const node = createNode({
    id: id(key),
    kind: 'panel',
    focus: true,
    ...(parentId === undefined ? {} : { parentId }),
  });
  store.registerNode(node);
  store.showNode(node.id);
  return node;
}

describe('Store structural observers', () => {
  it('refuses a node with a shared machine before writing either node or root order', () => {
    const owner = new Store();
    const other = new Store();
    const owned = panel(owner, 'owned');
    const node = { ...createNode({ id: id('other') }), focus: owned.focus! };
    const registered = vi.fn();
    other.events.on('node.registered', registered);

    expect(() => other.registerNode(node)).toThrow(
      expect.objectContaining({ code: 'machine-already-owned' }),
    );
    expect(other.truth.getNode(node.id)).toBeUndefined();
    expect(registered).not.toHaveBeenCalled();
    expect(owner.truth.getNode(owned.id)).toBeDefined();

    owner.unregisterNode(owned.id);
    other.registerNode(node);
    expect(other.truth.getNode(node.id)?.focus).toBe(owned.focus);
  });

  it.each(['focus', 'lifecycle'] as const)(
    'refuses a shared %s machine between different IDs in one store',
    (capability) => {
      const store = new Store();
      const original = panel(store, 'original');
      const other = createNode({ id: id('other'), focus: true });
      const shared = { ...other, [capability]: original[capability] };
      const registered = vi.fn();
      store.events.on('node.registered', registered);

      expect(() => store.registerNode(shared)).toThrow(
        expect.objectContaining({ code: 'machine-already-owned' }),
      );
      expect(store.truth.getNode(other.id)).toBeUndefined();
      expect(registered).not.toHaveBeenCalled();
      store.focusNode(original.id);
      expect(store.truth.focusedId).toBe(original.id);

      store.unregisterNode(original.id);
      const replacement = { ...createNode({ id: original.id }), focus: original.focus! };
      store.registerNode(replacement);
      expect(store.truth.getNode(original.id)?.focus).toBe(original.focus);
    },
  );

  it.each(['hide', 'moveNode', 'moveNodes'] as const)(
    'keeps the next tab selected when %s removes the implicitly active tab',
    (method) => {
      const store = new Store();
      const source = id('source');
      const destination = id('destination');
      store.registerNode(zone(source, { fallback: 'next' }));
      store.registerNode(zone(destination));
      const departing = panel(store, 'a', source).id;
      const next = panel(store, 'b', source).id;

      if (method === 'hide') {
        store.hideNode(departing);
        store.showNode(departing);
      } else if (method === 'moveNode') store.moveNode(departing, destination);
      else store.moveNodes([departing], destination);

      expect(store.getContainerView(source)?.config).toMatchObject({ activeId: next });
    },
  );

  it('uses the inner stack config and tiled children for fallback and arrival', () => {
    const store = new Store();
    const root = zone('root', { inner: { activeId: 'b', fallback: 'next', show: 'dropped' } });
    store.registerNode(root);
    const host = new ContainerHost(
      store,
      root.id,
      new Map([['stack', floatingStrategy(stackStrategy) as never]]),
    );
    panel(store, 'a', root.id);
    const b = panel(store, 'b', root.id).id;
    const overlay = panel(store, 'overlay', root.id).id;
    const c = panel(store, 'c', root.id).id;
    const source = zone('source');
    store.registerNode(source);
    const arrival = panel(store, 'arrival', source.id).id;
    store.patchPlacement(overlay, { floating: true });

    store.hideNode(b);

    expect(store.getContainerView(root.id)?.config).toEqual({
      inner: { activeId: c, fallback: 'next', show: 'dropped' },
    });
    store.moveNode(arrival, root.id);
    expect(store.getContainerView(root.id)?.config).toMatchObject({ inner: { activeId: arrival } });
    host.destroy();
  });

  it('does not select a neighboring tab excluded by the stack host', () => {
    const store = new Store();
    const root = zone('root', { activeId: 'd', fallback: 'prev' });
    store.registerNode(root);
    const host = new ContainerHost(store, root.id, new Map([['stack', stackStrategy as never]]), {
      includeChild: (child) => child.id !== id('c'),
    });
    panel(store, 'a', root.id);
    const b = panel(store, 'b', root.id).id;
    panel(store, 'c', root.id);
    const d = panel(store, 'd', root.id).id;

    store.unregisterNode(d);

    expect(store.getContainerView(root.id)?.config).toMatchObject({ activeId: b });
    host.destroy();
  });

  it.each(['nobody', 'the pane', 'the target'] as const)(
    'finishes a move before its release subscriber destroys %s',
    (destroyed) => {
      for (const operation of ['moveNode', 'moveNodes'] as const) {
        const store = new Store();
        const source = zone('source');
        const target = zone('target');
        store.registerNode(source);
        store.registerNode(target);
        const child = panel(store, 'pane', source.id);
        const transit = child.membership!.transit;
        const parents: [string, NodeId | undefined][] = [];
        transit.subscribe((to) => {
          parents.push([to, store.truth.getParent(child.id)?.id]);
          if (to !== 'releasing') return;
          if (destroyed === 'the pane') child.lifecycle.send('destroy');
          if (destroyed === 'the target') target.lifecycle.send('destroy');
        });

        if (operation === 'moveNode') store.moveNode(child.id, target.id);
        else store.moveNodes([child.id], target.id);

        expect(parents).toEqual([
          ['releasing', target.id],
          ['claiming', target.id],
          ['idle', target.id],
        ]);
        expect(transit.state).toBe('idle');
        expect(store.getContainerView(source.id)?.childOrder).toEqual([]);
        expect(store.getContainerView(target.id)?.childOrder).toEqual([child.id]);
        expect(child.lifecycle.state).toBe(destroyed === 'the pane' ? 'destroyed' : 'visible');
        expect(target.lifecycle.state).toBe(destroyed === 'the target' ? 'destroyed' : 'mounted');
      }
    },
  );

  it.each(['clear', 'replace'] as const)(
    'installs order, pin, and cell together when a reorder should %s the cell',
    (operation) => {
      const store = new Store();
      const root = zone('root');
      store.registerNode(root);
      const a = panel(store, 'a', root.id).id;
      const b = panel(store, 'b', root.id).id;
      const c = panel(store, 'c', root.id).id;
      const d = panel(store, 'd', root.id).id;
      const arrivalCell = { col: 2, row: 0 };
      store.setPinned(a, 0);
      store.patchPlacement(a, { cell: { col: 0, row: 0 } });
      const seen: unknown[] = [];
      store.events.on('node.reordered', ({ id, toIndex }) => {
        if (id !== a || toIndex !== 1) return;
        seen.push(store.getPlacement(a)?.cell);
        store.setChildOrder(root.id, [b, a, d, c]);
      });

      store.reorderInParent(
        a,
        1,
        operation === 'replace' ? { arrivalPlacement: { cell: arrivalCell } } : undefined,
      );

      const expected = operation === 'replace' ? arrivalCell : undefined;
      expect(seen).toEqual([expected]);
      expect(store.getPlacement(a)?.cell).toEqual(expected);
      expect(store.getContainerView(root.id)?.childOrder).toEqual([b, a, d, c]);
    },
  );

  it('keeps a newer arrival cell assigned by a pending listener for the same slot', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const root = zone('root');
    store.registerNode(root);
    const a = panel(store, 'a', root.id).id;
    panel(store, 'b', root.id);
    store.flushNow();
    const newer = { col: 2, row: 0 };
    store.events.on('throttle.pending', ({ id }) => {
      if (id === root.id) store.reorderInParent(a, 1, { arrivalPlacement: { cell: newer } });
    });

    store.reorderInParent(a, 1, { arrivalPlacement: { cell: { col: 1, row: 0 } } });

    expect(store.truth.getNode(a)?.membership?.placement.cell).toEqual(newer);
  });

  it('preserves events for a real reorder and skips publication for a routed no-op', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const a = panel(store, 'a', root.id).id;
    const b = panel(store, 'b', root.id).id;
    store.setPinned(a, 0);
    const events = recordEvents(store, 'node.reordered');
    store.events.on('node.reordered', ({ id, toIndex }) => {
      if (id === a) store.reorderInParent(id, toIndex);
    });

    store.reorderInParent(a, 1);

    expect(events.of('node.reordered')).toEqual([
      { id: a, parentId: root.id, fromIndex: 0, toIndex: 1 },
    ]);
    let publications = 0;
    store.subscribe(() => publications++);
    store.reorderInParent(b, 1);
    expect(publications).toBe(0);
  });

  it('reads the slots a batch order left when a listener unpins and repins', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const a = panel(store, 'a', root.id).id;
    const b = panel(store, 'b', root.id).id;
    store.setPinned(a, 0);
    store.setPinned(b, 1);
    store.events.on('node.reordered', ({ id }) => {
      if (id !== b) return;
      store.unpin(a);
      store.setPinned(a);
    });
    const events = recordEvents(store, 'node.pinnedChanged');

    store.setChildOrder(root.id, [b, a]);

    expect(events.of('node.pinnedChanged').filter(({ id }) => id === a)).toEqual([
      { id: a, from: 1, to: null },
      { id: a, from: null, to: 1 },
    ]);
    expect(store.getPinnedIndex(a)).toBe(1);
  });

  it('does not promote a newly mounted child after deferred removal emptied a group', () => {
    const store = new Store();
    const root = zone('root');
    const group = createNode({
      id: id('group'),
      parentId: root.id,
      container: { strategyId: 'stack', config: {}, autoUnsplit: true },
    });
    store.registerNode(root);
    store.registerNode(group);
    const child = panel(store, 'old', group.id).id;
    let coalesce: (() => void) | undefined;
    const opts: BindingRehomeOptions = {
      [DEFER_PARENT_COALESCENCE]: (later) => {
        coalesce = later;
      },
    };

    store.unregisterNode(child, opts);
    const replacement = panel(store, 'new', group.id).id;
    coalesce?.();

    expect(store.truth.getParent(replacement)?.id).toBe(group.id);
  });

  it('falls back to another tab when an arrival observer destroys the dropped tab', () => {
    const store = new Store();
    const source = id('source');
    const destination = id('destination');
    store.registerNode(zone(source));
    store.registerNode(zone(destination, { activeId: 'b', show: 'dropped', fallback: 'prev' }));
    panel(store, 'a', destination);
    panel(store, 'b', destination);
    const arriving = panel(store, 'arriving', source);
    store.events.on('node.moved', ({ id: moved }) => {
      if (moved === arriving.id) arriving.lifecycle.send('destroy');
    });
    const selected = recordEvents(store, 'container.configChanged');

    store.moveNode(arriving.id, destination);

    expect(store.truth.getNode(arriving.id)?.lifecycle.state).toBe('destroyed');
    expect(selected.of('container.configChanged').map(({ to }) => to)).toEqual([
      expect.objectContaining({ activeId: arriving.id }),
      expect.objectContaining({ activeId: 'b' }),
    ]);
    expect(store.getContainerView(destination)?.config).toMatchObject({ activeId: 'b' });
  });

  it('keeps published root list snapshots stable across registration and removal', () => {
    const store = new Store();
    const empty = store.rootIds;
    const a = panel(store, 'a').id;
    const first = store.rootIds;
    const b = panel(store, 'b').id;
    const both = store.rootIds;

    store.unregisterNode(a);

    expect(empty).toEqual([]);
    expect(first).toEqual([a]);
    expect(both).toEqual([a, b]);
    expect(store.rootIds).toEqual([b]);
    expect(store.rootIds).toBe(store.rootIds);
  });

  it.each([
    ['moveNode', 'beginClaim', 'claiming'],
    ['moveNode', 'beginRelease', 'releasing'],
    ['moveNodes', 'beginClaim', 'claiming'],
    ['moveNodes', 'beginRelease', 'releasing'],
  ] as const)('%s starts a fresh move after a raw %s', (method, raw, phase) => {
    const store = new Store();
    store.registerNode(zone('source'));
    store.registerNode(zone('destination'));
    const child = panel(store, 'pane', id('source'));
    const transit = child.membership!.transit;
    transit.send(raw);
    const machine: [string, string][] = [];
    transit.subscribe((to, from) => machine.push([from, to]));
    const seen = recordEvents(store, 'node.transitioned');
    if (method === 'moveNode') store.moveNode(child.id, id('destination'));
    else store.moveNodes([child.id], id('destination'));
    const expected = [
      [phase, 'idle'],
      ['idle', 'releasing'],
      ['releasing', 'claiming'],
      ['claiming', 'idle'],
    ];
    expect(machine).toEqual(expected);
    expect(
      seen
        .of('node.transitioned')
        .filter(({ machine }) => machine === 'transit')
        .map(({ from, to }) => [from, to]),
    ).toEqual(expected);
    expect(store.truth.getParent(child.id)?.id).toBe(id('destination'));
  });

  it('reports a nested lifecycle transition before its transaction ends', () => {
    const store = new Store();
    const node = createNode({ id: id('pane'), kind: 'panel', focus: true });
    store.registerNode(node);
    const seen: string[] = [];
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id !== node.id || machine !== 'lifecycle') return;
      seen.push(to);
    });
    node.lifecycle.subscribe((to) => {
      if (to === 'visible') {
        store.transact(() => node.lifecycle.send('hide'), 'nested hide');
      }
    });
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'nested hide') seen.push('begin');
    });
    store.events.on('transaction.end', ({ label }) => {
      if (label === 'nested hide') seen.push('end');
    });

    store.showNode(node.id);

    expect(seen).toEqual(['visible', 'begin', 'hidden', 'end']);
  });

  it('drops into an existing stack before a begin observer replaces it', () => {
    const store = new Store();
    const stack = id('stack');
    store.registerNode(zone(stack));
    const target = panel(store, 'target', stack).id;
    const from = id('from');
    store.registerNode(zone(from));
    const source = panel(store, 'source', from).id;
    const found = vi.fn();
    store.events.on('transaction.begin', ({ label }) => {
      if (label !== 'stackNodes') return;
      found(store.getContainerView(stack)?.childOrder);
      store.unregisterNode(stack);
      store.registerNode(zone(stack));
      panel(store, target, stack);
    });

    store.stackNodes(source, target, { id: id('unused') });

    expect(found).toHaveBeenCalledExactlyOnceWith([target, source]);
    expect(store.truth.getNode(source)).toBeUndefined();
    expect(store.getContainerView(stack)?.childOrder).toEqual([target]);
    expect(store.getContainerView(from)?.childOrder).toEqual([]);
  });

  describe.each(['stackNodes', 'splitInto'] as const)('%s wrapper', (operation) => {
    function setup() {
      const store = new Store();
      const parent = id('parent');
      const wrapper = id('wrapper');
      store.registerNode(zone(parent));
      store.setStrategy(parent, 'strip');
      const source = panel(store, 'source', parent).id;
      const target = panel(store, 'target', parent).id;
      const wrap = () =>
        operation === 'stackNodes'
          ? store.stackNodes(source, target, { id: wrapper })
          : store.splitInto(source, target, { id: wrapper, axis: 'x', edge: 'end' });
      return { store, parent, wrapper, source, target, wrap };
    }

    it('fills the wrapper before a registration observer empties it, then publishes once', () => {
      const { store, parent, wrapper, source, target, wrap } = setup();
      store.flushNow();
      const snapshots: Array<readonly NodeId[] | undefined> = [];
      store.subscribe(() => snapshots.push(store.getNode(parent)?.container?.childOrder));
      const found = vi.fn();
      store.events.on('node.registered', ({ id }) => {
        if (id !== wrapper) return;
        store.flushNow();
        found(store.getContainerView(wrapper)?.childOrder, snapshots.length);
        store.unregisterNode(target);
      });

      wrap();

      expect(found).toHaveBeenCalledExactlyOnceWith([target, source], 0);
      expect(snapshots).toEqual([[source]]);
      expect(store.truth.getNode(wrapper)).toBeUndefined();
      expect(store.getContainerView(parent)?.childOrder).toEqual([source]);
    });

    it('completes despite a lock its begin observer sets, which holds the next move', () => {
      const { store, parent, wrapper, source, target, wrap } = setup();
      store.events.on('transaction.begin', ({ label }) => {
        if (label === operation) store.setLock(source, { move: true });
      });

      wrap();

      expect(store.getContainerView(parent)?.childOrder).toEqual([wrapper]);
      expect(store.getContainerView(wrapper)?.childOrder).toEqual([target, source]);
      expect(() => store.moveNode(source, parent)).toThrow(
        expect.objectContaining({ code: 'locked', axis: 'move' }),
      );
    });

    it('dissolves the wrapper when a begin observer moves the target out of it', () => {
      const { store, parent, wrapper, source, target, wrap } = setup();
      const other = id('other');
      store.registerNode(zone(other));
      store.events.on('transaction.begin', ({ label }) => {
        if (label === operation) store.moveNode(target, other);
      });

      wrap();

      expect(store.truth.getNode(wrapper)).toBeUndefined();
      expect(store.getContainerView(parent)?.childOrder).toEqual([source]);
      expect(store.getContainerView(other)?.childOrder).toEqual([target]);
    });
  });
  it('applies arrival placement to an indexed reorder', () => {
    const store = new Store();
    const parent = id('parent');
    store.registerNode(zone(parent));
    const first = panel(store, 'first', parent);
    panel(store, 'second', parent);
    const cell = { col: 2, row: 0 };
    store.reorderInParent(first.id, 1, { arrivalPlacement: { cell } });
    expect(store.getPlacement(first.id)?.cell).toEqual(cell);
    expect(store.getContainerView(parent)?.childOrder).toEqual([id('second'), first.id]);
  });

  it('reports a reorder, then the controlled order a placement observer restores', () => {
    const store = new Store();
    const parent = zone('parent');
    store.registerNode(parent);
    store.setStrategy(parent.id, 'grid');
    const order = ['a', 'b', 'c'].map((name) => panel(store, name, parent.id).id);
    const first = order[0]!;
    store.patchPlacement(first, { cell: { col: 0, row: 0 } });
    store.events.on('node.placementChanged', ({ id }) => {
      if (id === first) store.setChildOrder(parent.id, order);
    });
    const events = recordEvents(store, 'node.reordered');

    store.reorderInParent(first, 2);

    expect(store.getContainerView(parent.id)?.childOrder).toEqual(order);
    expect(
      events
        .of('node.reordered')
        .filter(({ id }) => id === first)
        .map(({ fromIndex, toIndex }) => [fromIndex, toIndex]),
    ).toEqual([
      [0, 2],
      [2, 0],
    ]);
  });

  it.each(['moveNode', 'moveNodes'] as const)(
    '%s shows its transit listeners a hydratable snapshot of the finished move',
    (move) => {
      const store = new Store();
      const from = zone('from');
      const to = zone('to');
      store.registerNode(from);
      store.registerNode(to);
      const first = panel(store, 'first', from.id).id;
      const second = panel(store, 'second', from.id).id;
      const moving = move === 'moveNode' ? [first] : [first, second];
      const snapshots: Array<ReturnType<typeof serialize>> = [];
      store.events.on('node.transitioned', ({ machine, to }) => {
        if (machine === 'transit' && (to === 'releasing' || to === 'claiming')) {
          snapshots.push(serialize(store));
        }
      });

      if (move === 'moveNode') store.moveNode(first, to.id);
      else store.moveNodes(moving, to.id);

      expect(snapshots).toHaveLength(2 * moving.length);
      for (const snapshot of snapshots) {
        expect(deserialize(snapshot).getContainerView(to.id)?.childOrder).toEqual(moving);
      }
    },
  );

  it('publishes and reports a direct machine destroy while keeping the record registered', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const node = panel(store, 'pane');
    store.flushNow();
    const events = recordEvents(store, 'node.transitioned', 'node.unregistered');

    store.getNode(node.id)?.lifecycle.send('destroy');
    store.flushNow();

    expect(store.getNode(node.id)?.lifecycle.state).toBe('destroyed');
    expect(store.truth.getNode(node.id)?.lifecycle.state).toBe('destroyed');
    expect(events.of('node.unregistered')).toEqual([]);
    store.unregisterNode(node.id);
    expect(events.of('node.transitioned')).toEqual([
      { id: node.id, machine: 'lifecycle', from: 'visible', to: 'destroyed' },
    ]);
    expect(events.of('node.unregistered')).toEqual([{ id: node.id }]);
  });

  it('streams a replacement subscription only on a subsequent publication', () => {
    const store = new Store();
    const subscriber = vi.fn(() => {
      stop();
      if (subscriber.mock.calls.length < 3) stop = store.subscribe(subscriber);
    });
    let stop = store.subscribe(subscriber);
    store.flushNow();
    expect(subscriber).toHaveBeenCalledTimes(1);
    store.flushNow();
    expect(subscriber).toHaveBeenCalledTimes(2);
  });
  it('publishes a same-parent move as a reorder without transit', () => {
    const store = new Store();
    const parent = id('parent');
    store.registerNode(zone(parent));
    const first = panel(store, 'first', parent);
    panel(store, 'second', parent);
    const changes = recordEvents(store, 'node.moved', 'node.reordered', 'node.transitioned');
    store.moveNode(first.id, parent, 1);
    expect(changes.of('node.moved')).toEqual([]);
    expect(changes.of('node.transitioned')).toEqual([]);
    expect(changes.of('node.reordered')).toEqual([
      { id: first.id, parentId: parent, fromIndex: 0, toIndex: 1 },
    ]);
  });

  it('completes a batch move despite a lock its begin observer sets, which holds the next', () => {
    const store = new Store();
    const source = id('source');
    const target = id('target');
    store.registerNode(zone(source));
    store.registerNode(zone(target));
    const pane = panel(store, 'pane', source);
    const later = panel(store, 'later', source);
    store.events.on('transaction.begin', () => store.setLock(target, { accept: true }));

    store.moveNodes([pane.id], target);

    expect(store.getContainerView(target)?.childOrder).toEqual([pane.id]);
    expect(() => store.moveNodes([later.id], target)).toThrow(
      expect.objectContaining({ code: 'locked', axis: 'accept' }),
    );
    expect(store.getContainerView(source)?.childOrder).toEqual([later.id]);
  });
  it('marks a new stack as populating before notifying its registration listener', () => {
    const store = new Store();
    const stack = zone('stack', { activeId: 'a', show: 'dropped' });
    store.events.on('node.registered', ({ id: registered }) => {
      if (registered !== stack.id) return;
      panel(store, 'a', stack.id);
      panel(store, 'b', stack.id);
    });
    store.registerNode(stack);
    expect(store.getContainerView(stack.id)?.config).toMatchObject({ activeId: 'a' });
  });

  it('retains the initial tab when a leaf is promoted to a stack', () => {
    const store = new Store();
    const stack = panel(store, 'stack');
    store.events.on('container.added', ({ id: added }) => {
      if (added !== stack.id) return;
      panel(store, 'a', stack.id);
      panel(store, 'b', stack.id);
    });
    store.ensureContainer(stack.id, 'stack', { activeId: 'a', show: 'dropped' });
    expect(store.getContainerView(stack.id)?.config).toMatchObject({ activeId: 'a' });
  });

  it('keeps a literal config key through a snapshot round trip', () => {
    const store = new Store();
    const parent = zone('parent');
    store.registerNode(parent);
    const key = '__proto__';
    store.updateContainerConfig(parent.id, { [key]: 'literal' });
    const restored = deserialize(serialize(store));
    const config = restored.getContainerView(parent.id)?.config as Record<string, unknown>;
    expect(Object.hasOwn(config, key)).toBe(true);
    expect(config[key]).toBe('literal');
  });

  it('detaches an already destroyed subtree and refuses to register the retained node again', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const child = panel(store, 'child', root.id);
    root.lifecycle.send('destroy');
    const events = recordEvents(store, 'node.transitioned', 'node.unregistered');
    store.unregisterNode(root.id);
    expect(store.rootIds).toEqual([]);
    expect(store.nodes.size).toBe(0);
    expect(events.of('node.transitioned')).toEqual([
      { id: child.id, machine: 'lifecycle', from: 'visible', to: 'destroyed' },
    ]);
    expect(events.of('node.unregistered').map(({ id: removed }) => removed)).toEqual([
      child.id,
      root.id,
    ]);
    expect(() => store.registerNode(root)).toThrow(
      expect.objectContaining({ code: 'register-destroyed' }),
    );
    expect(store.rootIds).toEqual([]);
  });

  it('refuses a child of a root its cascade removed, and takes a new root', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const child = panel(store, 'child', root.id);
    const rejected = vi.fn();
    store.events.on('node.unregistered', ({ id: removed }) => {
      if (removed !== child.id) return;
      try {
        panel(store, 'stranded', root.id);
      } catch (error) {
        rejected(error);
      }
      panel(store, 'after');
    });
    store.unregisterNode(root.id);
    expect(rejected).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ code: 'unknown-node', id: root.id }),
    );
    expect(store.rootIds).toEqual(['after']);
    expect(store.getNode(id('stranded'))).toBeUndefined();
  });

  describe.each(['moveNode', 'moveNodes'] as const)('%s with a release listener', (move) => {
    function moveWith(change: (store: Store) => void) {
      const store = new Store();
      for (const key of ['from', 'to', 'elsewhere']) store.registerNode(zone(key));
      store.registerNode(zone('moving', {}, id('from')));
      const refused = vi.fn();
      let changed = false;
      store.events.on('node.transitioned', ({ machine, to }) => {
        if (changed || machine !== 'transit' || to !== 'releasing') return;
        changed = true;
        try {
          change(store);
        } catch (error) {
          refused(error);
        }
      });
      if (move === 'moveNode') store.moveNode(id('moving'), id('to'));
      else store.moveNodes([id('moving')], id('to'));
      expect(store.getContainerView(id('from'))?.childOrder).toEqual([]);
      return { store, refused };
    }

    it.each([
      {
        change: 'moves the node on',
        run: (store: Store) => store.moveNode(id('moving'), id('elsewhere')),
        to: [],
        elsewhere: ['moving'],
      },
      {
        change: 'unregisters the node',
        run: (store: Store) => store.unregisterNode(id('moving')),
        to: [],
        elsewhere: [],
      },
      {
        change: 'unregisters the destination',
        run: (store: Store) => store.unregisterNode(id('to')),
        to: undefined,
        elsewhere: [],
      },
    ])('completes before the listener $change', ({ run, to, elsewhere }) => {
      const { store, refused } = moveWith(run);
      expect(refused).not.toHaveBeenCalled();
      expect(store.getContainerView(id('to'))?.childOrder).toEqual(to);
      expect(store.getContainerView(id('elsewhere'))?.childOrder).toEqual(elsewhere);
      expect(store.truth.getParent(id('moving'))?.id).toBe(elsewhere[0] && 'elsewhere');
      expect(store.truth.getNode(id('moving')) !== undefined).toBe(elsewhere.length > 0);
    });

    it('refuses to strip the container the node has landed in', () => {
      const { store, refused } = moveWith((store) => store.removeContainer(id('to')));
      expect(refused).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ code: 'container-not-empty' }),
      );
      expect(store.getContainerView(id('to'))?.childOrder).toEqual(['moving']);
    });
  });

  it('allows a previously ordinary listener to start a move that internally prunes', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const from = zone('from', {}, root.id);
    const to = zone('to', {}, root.id);
    store.registerNode(from);
    store.registerNode(to);
    store.setAutoPrune(from.id, true);
    const moving = panel(store, 'moving', from.id);
    const trigger = panel(store, 'trigger');
    const finished = vi.fn();
    store.events.on('node.transitioned', ({ id: changed, to: state }) => {
      if (changed !== trigger.id || state !== 'hidden') return;
      store.moveNode(moving.id, to.id);
      finished();
    });
    store.hideNode(trigger.id);
    expect(finished).toHaveBeenCalledOnce();
    expect(store.getNode(from.id)).toBeUndefined();
    expect(store.getContainerView(to.id)?.childOrder).toEqual(['moving']);
  });

  it('omits unchanged move and reorder events but still emits an actual reorder', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const first = panel(store, 'first', root.id);
    const second = panel(store, 'second', root.id);
    store.setPinned(first.id, 0);
    const events = recordEvents(store, 'node.reordered', 'node.moved');
    store.moveNodes([second.id], root.id, 0);
    store.moveNode(second.id, root.id, 0);
    store.reorderInParent(second.id, 0);
    expect(events.of('node.reordered')).toEqual([]);
    expect(events.of('node.moved')).toEqual([]);
    store.setChildOrder(root.id, [second.id, first.id]);
    expect(events.of('node.reordered')).toEqual([
      { parentId: root.id, id: second.id, fromIndex: 1, toIndex: 0 },
      { parentId: root.id, id: first.id, fromIndex: 0, toIndex: 1 },
    ]);
  });

  it.each(['show', 'hide'] as const)(
    'delivers lifecycle events in order through a reentrant %s',
    (action) => {
      const store = new Store();
      const node = createNode({ id: id('pane') });
      const next = action === 'show' ? 'visible' : 'hidden';
      const calls: string[] = [];
      let armed = false;
      node.lifecycle.subscribe((state) => {
        if (!armed) return;
        calls.push(`machine ${state}`);
        if (state !== next) return;
        if (action === 'show') store.hideNode(node.id);
        else store.showNode(node.id);
      });
      store.registerNode(node);
      store.showNode(node.id);
      if (action === 'show') store.hideNode(node.id);
      store.events.on('node.transitioned', ({ id, machine, from, to }) => {
        if (id === node.id && machine === 'lifecycle') calls.push(`${from} → ${to}`);
      });
      armed = true;

      if (action === 'show') store.showNode(node.id);
      else store.hideNode(node.id);

      const original = action === 'show' ? 'hidden' : 'visible';
      expect(calls).toEqual([
        `${original} → ${next}`,
        `machine ${next}`,
        `${next} → ${original}`,
        `machine ${original}`,
      ]);
      expect(store.truth.getNode(node.id)?.lifecycle.state).toBe(original);
    },
  );

  it('leaves focus and stack selection on the next tab when a hide listener reopens the pane', () => {
    const store = new Store();
    const stack = zone('', { activeId: 'b', fallback: 'next' });
    store.registerNode(stack);
    panel(store, 'a', stack.id);
    const active = panel(store, 'b', stack.id);
    const next = panel(store, 'c', stack.id);
    store.focusNode(active.id);
    store.events.on('node.transitioned', ({ id: changed, to }) => {
      if (changed === active.id && to === 'hidden') store.showNode(active.id);
    });
    store.hideNode(active.id);
    expect(store.truth.getNode(active.id)?.lifecycle.state).toBe('visible');
    expect(store.focusedId).toBe(next.id);
    expect(store.getContainerView(stack.id)?.config).toMatchObject({ activeId: next.id });
    store.setPinned(next.id, 2);
    store.unregisterNode(id('a'));
    expect(store.getPinnedIndex(next.id)).toBe(1);
  });

  it('moves focus and stack selection when the published lifecycle hides a pane', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const stack = zone('tabs', { activeId: 'active', fallback: 'next' });
    store.registerNode(stack);
    const active = panel(store, 'active', stack.id);
    const next = panel(store, 'next', stack.id);
    store.focusNode(active.id);
    store.flushNow();
    expect(store.getNode(active.id)?.lifecycle.send('hide')).toBe(true);
    expect(store.truth.getNode(active.id)?.focus?.state).toBe('blurred');
    expect(store.truth.getNode(stack.id)?.container?.config).toMatchObject({ activeId: next.id });
    expect(store.truth.focusedId).toBe(next.id);
  });

  it('maintains single focus when published focus machines receive raw events', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const first = panel(store, 'first');
    const second = panel(store, 'second');
    store.focusNode(first.id);
    store.flushNow();
    const published = store.getNode(second.id)?.focus;
    expect(published?.send('focus')).toBe(true);
    expect(store.truth.focusedId).toBe(second.id);
    expect(first.focus?.state).toBe('blurred');
    expect(second.focus?.state).toBe('focused');
    expect(published?.send('blur')).toBe(true);
    expect(store.truth.focusedId).toBeNull();
  });

  it('delivers queued focus transitions before a transaction begun by a focus listener', () => {
    const store = new Store();
    const first = panel(store, 'first');
    const second = panel(store, 'second');
    store.focusNode(first.id);
    const events: string[] = [];
    store.events.on('transaction.begin', () => events.push('begin'));
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (machine !== 'focus') return;
      events.push(`${id}:${to}`);
      if (id === second.id && to === 'focused') store.transact(() => store.focusNode(first.id));
    });

    second.focus?.send('focus');

    expect(store.truth.focusedId).toBe(first.id);
    expect(events).toEqual([
      'second:focused',
      'first:blurred',
      'begin',
      'second:blurred',
      'first:focused',
    ]);
  });

  it('keeps focus on the selected stack tab when the old tab reopens during blur', () => {
    const store = new Store();
    const root = id('stack');
    store.registerNode(
      createNode({
        id: root,
        container: { strategyId: 'stack', config: { activeId: 'first', fallback: 'next' } },
      }),
    );
    for (const name of ['first', 'second']) {
      store.registerNode(createNode({ id: id(name), parentId: root, focus: true }));
      store.showNode(id(name));
    }
    store.focusNode(id('first'));
    store.events.on('node.transitioned', ({ id: changed, machine, to }) => {
      if (changed === id('first') && machine === 'focus' && to === 'blurred')
        store.showNode(changed);
    });

    store.hideNode(id('first'));

    expect(store.truth.getNode(id('first'))?.lifecycle.state).toBe('visible');
    expect(store.getContainerView(root)?.config).toMatchObject({ activeId: 'second' });
    expect(store.truth.focusedId).toBe(id('second'));
  });

  it('delivers raw focus before its reentrant blur', () => {
    const store = new Store();
    const first = panel(store, 'first');
    const incoming = panel(store, 'incoming');
    const redirected = panel(store, 'redirected');
    store.focusNode(first.id);
    store.events.on('node.transitioned', ({ id: changed, machine, to }) => {
      if (changed === first.id && machine === 'focus' && to === 'blurred') {
        store.focusNode(redirected.id);
      }
    });
    const changes = recordEvents(store, 'node.transitioned');
    incoming.focus?.send('focus');
    expect(store.focusedId).toBe(redirected.id);
    expect(changes.of('node.transitioned').filter(({ id }) => id === incoming.id)).toEqual([
      { id: incoming.id, machine: 'focus', from: 'blurred', to: 'focused' },
      { id: incoming.id, machine: 'focus', from: 'focused', to: 'blurred' },
    ]);
  });

  it('delivers a redirected focus handoff within the transaction that requested it', () => {
    const store = new Store();
    const first = panel(store, 'first');
    const second = panel(store, 'second');
    const redirect = panel(store, 'redirect');
    store.focusNode(first.id);
    const events: string[] = [];
    store.events.on('transaction.begin', () => events.push('begin'));
    store.events.on('transaction.end', () => events.push('end'));
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (machine !== 'focus') return;
      events.push(`${id}:${to}`);
      if (id === second.id && to === 'focused') {
        store.transact(() => store.focusNode(redirect.id), 'redirect');
      }
    });
    second.focus?.send('focus');
    expect(events.slice(events.indexOf('begin'), events.indexOf('end') + 1)).toEqual([
      'begin',
      'second:blurred',
      'redirect:focused',
      'end',
    ]);
  });

  it('hands focus on before its blur observer reopens the hidden pane', () => {
    const store = new Store();
    const first = panel(store, 'first');
    const second = panel(store, 'second');
    store.focusNode(first.id);
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === first.id && machine === 'focus' && to === 'blurred') store.showNode(id);
    });
    const events = recordEvents(store, 'focus.successor');
    store.hideNode(first.id);
    expect(store.truth.getNode(first.id)?.lifecycle.state).toBe('visible');
    expect(store.truth.focusedId).toBe(second.id);
    expect(events.of('focus.successor')).toEqual([
      { from: first.id, to: second.id, reason: 'hidden' },
    ]);
  });

  it('exposes a valid focus snapshot when registering an already focused node', () => {
    const store = new Store();
    const first = panel(store, 'first');
    store.focusNode(first.id);
    const incoming = createNode({ id: id('incoming'), kind: 'panel', focus: true });
    incoming.focus?.send('focus');
    const snapshots: ReturnType<typeof serialize>[] = [];
    store.events.on('node.registered', () => snapshots.push(serialize(store)));
    store.registerNode(incoming);
    expect(snapshots).toHaveLength(1);
    expect(deserialize(snapshots[0]).focusedId).toBe(incoming.id);
    expect(first.focus?.state).toBe('blurred');
  });

  it('refuses a successor policy that reopens the hidden pane', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = new Store({
      successorPolicy: ({ store, departing }) => {
        store.showNode(departing);
        return null;
      },
    });
    const pane = panel(store, 'pane');
    store.focusNode(pane.id);
    const changes = recordEvents(store, 'focus.successor');
    store.hideNode(pane.id);
    expect(logged).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      expect.objectContaining({ code: 'policy-mutation' }),
    );
    logged.mockRestore();
    expect(pane.lifecycle.state).toBe('hidden');
    expect(store.focusedId).toBeNull();
    expect(changes.of('focus.successor')).toEqual([{ from: pane.id, to: null, reason: 'hidden' }]);
  });

  it('refuses a successor policy that moves the pane out of the group being hidden', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const group = zone('group');
    const destination = zone('destination');
    const store = new Store({
      successorPolicy: ({ store, departing }) => {
        store.moveNode(departing, destination.id);
        return undefined;
      },
    });
    store.registerNode(group);
    store.registerNode(destination);
    store.showNode(group.id);
    store.showNode(destination.id);
    const other = panel(store, 'other', destination.id);
    const child = panel(store, 'child', group.id);
    store.focusNode(child.id);
    const events = recordEvents(store, 'focus.successor');

    store.hideNode(group.id);

    expect(logged).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      expect.objectContaining({ code: 'policy-mutation' }),
    );
    logged.mockRestore();
    expect(store.truth.getNode(group.id)?.lifecycle.state).toBe('hidden');
    expect(store.truth.getParent(child.id)?.id).toBe(group.id);
    expect(store.truth.focusedId).toBe(other.id);
    expect(events.of('focus.successor')).toEqual([
      { from: child.id, to: other.id, reason: 'hidden' },
    ]);
  });

  it('revalidates a deferred focus raise after a listener reparents the pane', () => {
    const store = new Store();
    const from = zone('from', { raise: 'focus' });
    const to = zone('to');
    store.registerNode(from);
    store.registerNode(to);
    const moved = panel(store, 'moved', from.id);
    panel(store, 'other', from.id);
    store.events.on('node.transitioned', ({ id: changed, to: state }) => {
      if (changed === moved.id && state === 'focused') store.moveNode(moved.id, to.id);
    });
    expect(() => store.focusNode(moved.id)).not.toThrow();
    expect(store.getContainerView(from.id)?.childOrder).toEqual(['other']);
    expect(store.getContainerView(to.id)?.childOrder).toEqual(['moved']);
  });

  it('keeps the final focused pane on top when a listener redirects focus', () => {
    const store = new Store();
    const root = zone('root', { raise: 'focus' });
    store.registerNode(root);
    const first = panel(store, '', root.id);
    const second = panel(store, 'second', root.id);
    store.events.on('node.transitioned', ({ id: changed, to }) => {
      if (changed === first.id && to === 'focused') store.focusNode(second.id);
    });
    store.focusNode(first.id);
    expect(store.focusedId).toBe(second.id);
    expect(first.focus?.state).toBe('blurred');
    expect(store.getContainerView(root.id)?.childOrder).toEqual([first.id, second.id]);
  });

  it('records each focus transition when a machine subscriber redirects focus', () => {
    const store = new Store();
    const first = panel(store, 'first');
    const second = panel(store, 'second');
    first.focus?.subscribe((state) => {
      if (state === 'focused') store.focusNode(second.id);
    });
    const events = recordEvents(store, 'node.transitioned');
    store.focusNode(first.id);
    expect(events.of('node.transitioned')).toEqual([
      { id: first.id, machine: 'focus', from: 'blurred', to: 'focused' },
      { id: first.id, machine: 'focus', from: 'focused', to: 'blurred' },
      { id: second.id, machine: 'focus', from: 'blurred', to: 'focused' },
    ]);
    expect(store.focusedId).toBe(second.id);
    events.stop();
  });

  it('returns focus when a blur observer removes and recreates the newly focused pane', () => {
    const store = new Store();
    const current = panel(store, 'current');
    const replaced = panel(store, 'target');
    store.focusNode(current.id);
    store.events.on('node.transitioned', ({ id: changed, to }) => {
      if (changed !== current.id || to !== 'blurred') return;
      store.unregisterNode(replaced.id);
      panel(store, 'target');
    });
    const events = recordEvents(store, 'focus.successor');
    store.focusNode(replaced.id);
    expect(events.of('focus.successor')).toEqual([
      { from: replaced.id, to: current.id, reason: 'destroyed' },
    ]);
    expect(store.focusedId).toBe(current.id);
    expect(store.getNode(current.id)?.focus?.state).toBe('focused');
    expect(store.getNode(replaced.id)?.focus?.state).toBe('blurred');
    expect(replaced.focus?.state).toBe('blurred');
  });

  it('refuses a move listener that would create a cycle through its destination', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const moving = zone('moving', {}, root.id);
    const destination = zone('destination', {}, root.id);
    store.registerNode(moving);
    store.registerNode(destination);
    const attempt = vi.fn();
    moving.membership?.transit.subscribe((state) => {
      if (state !== 'releasing') return;
      try {
        store.moveNode(destination.id, moving.id);
      } catch (error) {
        attempt(error);
      }
    });
    store.moveNode(moving.id, destination.id);
    expect(attempt).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ code: 'cycle-detected' }),
    );
    expect(store.getNode(moving.id)?.membership?.parentId).toBe(destination.id);
    expect(store.getNode(destination.id)?.membership?.parentId).toBe(root.id);
  });

  it('reports the successor, then none when a blur listener removes it', () => {
    const store = new Store();
    const active = panel(store, 'active');
    const next = panel(store, 'next');
    store.focusNode(active.id);
    const events = recordEvents(store, 'focus.successor');
    store.events.on('node.transitioned', ({ id: changed, to }) => {
      if (changed === active.id && to === 'blurred') store.unregisterNode(next.id);
    });
    store.hideNode(active.id);
    expect(store.focusedId).toBeNull();
    expect(events.of('focus.successor')).toEqual([
      { from: active.id, to: next.id, reason: 'hidden' },
      { from: next.id, to: null, reason: 'destroyed' },
    ]);
  });

  it.each(['pane', 'group'] as const)(
    'keeps focus on the successor when a blur listener refocuses a pane in a hidden %s',
    (kind) => {
      const store = new Store();
      const group = zone('group');
      store.registerNode(group);
      store.showNode(group.id);
      const active = panel(store, 'active', group.id);
      const next = panel(store, 'next');
      store.focusNode(active.id);
      const successors = recordEvents(store, 'focus.successor');
      const attempt = vi.fn();
      store.events.on('node.transitioned', ({ id: changed, machine, to }) => {
        if (
          changed !== active.id ||
          machine !== 'focus' ||
          to !== 'blurred' ||
          attempt.mock.calls.length
        )
          return;
        attempt();
        store.focusNode(active.id);
      });
      store.hideNode(kind === 'group' ? group.id : active.id);
      expect(attempt).toHaveBeenCalledOnce();
      expect(successors.of('focus.successor')).toMatchObject([{ from: active.id, to: next.id }]);
      expect(store.truth.focusedId).toBe(next.id);
      expect(store.truth.getNode(active.id)?.focus?.state).toBe('blurred');
    },
  );

  it('moves focus off a pane destroyed directly by its lifecycle machine', () => {
    const store = new Store();
    const active = panel(store, 'active');
    const next = panel(store, 'next');
    store.focusNode(active.id);
    const events = recordEvents(store, 'focus.successor');
    active.lifecycle.send('destroy');
    expect(store.truth.getNode(active.id)?.lifecycle.state).toBe('destroyed');
    expect(store.truth.getNode(active.id)?.focus?.state).toBe('blurred');
    expect(store.truth.focusedId).toBe(next.id);
    expect(events.of('focus.successor')).toEqual([
      { from: active.id, to: next.id, reason: 'destroyed' },
    ]);
  });

  it('leaves a newly registered pane mounted when hide is requested', () => {
    const store = new Store();
    const node = createNode({ id: id('mounted') });
    store.registerNode(node);
    const events = recordEvents(store, 'node.transitioned');
    expect(() => store.hideNode(node.id)).not.toThrow();
    expect(store.truth.getNode(node.id)?.lifecycle.state).toBe('mounted');
    expect(events.log).toEqual([]);
  });

  it('does not let a turn requested during destruction reach a replacement pane', () => {
    const store = new Store();
    const old = panel(store, 'pane');
    store.events.on('node.transitioned', ({ id: changed, machine, to }) => {
      if (changed === old.id && machine === 'lifecycle' && to === 'destroyed') {
        store.turnTo(old.id, 90, { ms: 50 });
      }
    });
    store.unregisterNode(old.id);
    const replacement = panel(store, 'pane');
    expect(store.tick(0)).toBe(false);
    expect(store.tick(100)).toBe(false);
    expect(store.truth.getNode(replacement.id)?.hints?.turn).toBeUndefined();
  });

  it('announces every cleared pin before one a listener sets again', () => {
    const store = new Store();
    const parent = zone('parent');
    store.registerNode(parent);
    const a = panel(store, 'a', parent.id);
    const b = panel(store, 'b', parent.id);
    store.setPinned(a.id, 0);
    store.setPinned(b.id, 1);
    const events = recordEvents(store, 'node.pinnedChanged');
    store.events.on('node.pinnedChanged', ({ id: changed, to }) => {
      if (changed === a.id && to === null) {
        store.setAllowsPinning(parent.id, true);
        store.setPinned(b.id, 1);
      }
    });
    store.setAllowsPinning(parent.id, false);
    expect(events.of('node.pinnedChanged')).toEqual([
      { id: a.id, from: 0, to: null },
      { id: b.id, from: 1, to: null },
      { id: b.id, from: null, to: 1 },
    ]);
    expect(store.getPinnedIndex(b.id)).toBe(1);
  });

  it('rejects registration under a retained destroyed parent', () => {
    const store = new Store();
    const parent = zone('destroyed-parent');
    store.registerNode(parent);
    store.showNode(parent.id);
    parent.lifecycle.send('destroy');
    const child = createNode({ id: id('new-child'), parentId: parent.id });

    expect(() => store.registerNode(child)).toThrow(
      expect.objectContaining({ code: 'register-destroyed-parent' }),
    );
    expect(store.truth.getNode(child.id)).toBeUndefined();
    expect(store.truth.getChildren(parent.id)).toEqual([]);
  });

  it('reports a strategy state reset before the new strategy initializes state', () => {
    const store = new Store();
    const z = zone('z');
    store.registerNode(z);
    const prior = { tab: 1 };
    const next = { rows: 3 };
    store.setContainerState(z.id, prior);
    const events = recordEvents(store, 'container.stateChanged');
    store.events.on('container.strategyChanged', ({ id }) => store.setContainerState(id, next));

    store.setStrategy(z.id, 'grid');

    expect(events.of('container.stateChanged')).toEqual([
      { id: z.id, from: prior, to: undefined },
      { id: z.id, from: undefined, to: next },
    ]);
    expect(store.truth.getNode(z.id)?.container?.state).toEqual(next);
  });

  it('reports the original state reset even when a listener redirects the strategy', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const state = { previous: true };
    store.setContainerState(root.id, state);
    const events = recordEvents(store, 'container.stateChanged');
    store.events.on('container.strategyChanged', ({ id, to }) => {
      if (to === 'grid') store.setStrategy(id, 'stack');
    });
    store.setStrategy(root.id, 'grid');
    expect(store.truth.getNode(root.id)?.container).toMatchObject({ strategyId: 'stack' });
    expect(events.of('container.stateChanged')).toEqual([
      { id: root.id, from: state, to: undefined },
    ]);
  });

  it('leaves a container reinstalled by the reset observer in its initial state', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    store.setContainerState(root.id, { previous: true });
    store.events.on('container.strategyChanged', ({ id }) => {
      store.setContainerState(id, { stale: true });
    });
    store.events.on('container.stateChanged', ({ id, to }) => {
      if (to === undefined) {
        store.removeContainer(id);
        store.ensureContainer(id, 'grid', {});
      }
    });
    store.setStrategy(root.id, 'grid');
    expect(store.truth.getNode(root.id)?.container?.state).toBeUndefined();
  });

  it('reports disabled pinning before a pin observer enables it again', () => {
    const store = new Store();
    const z = zone('z');
    store.registerNode(z);
    const child = panel(store, 'child', z.id);
    store.setPinned(child.id);
    const events = recordEvents(store, 'container.allowsPinningChanged');
    store.events.on('node.pinnedChanged', ({ id, to }) => {
      if (id === child.id && to === null) store.setAllowsPinning(z.id, true);
    });

    store.setAllowsPinning(z.id, false);

    expect(events.of('container.allowsPinningChanged')).toEqual([
      { id: z.id, from: true, to: false },
      { id: z.id, from: false, to: true },
    ]);
    expect(store.getPinnedIndex(child.id)).toBeNull();
  });

  it('reports focus departure once when the successor policy hides the parent', () => {
    const group = zone('group');
    const store = new Store({
      successorPolicy: ({ store }) => {
        store.hideNode(group.id);
        return undefined;
      },
    });
    store.registerNode(group);
    store.showNode(group.id);
    const from = panel(store, 'from', group.id);
    const outside = panel(store, 'outside');
    store.focusNode(from.id);
    const events = recordEvents(store, 'focus.successor');

    store.hideNode(from.id);

    expect(events.of('focus.successor')).toEqual([
      { from: from.id, to: outside.id, reason: 'hidden' },
    ]);
    expect(store.truth.focusedId).toBe(outside.id);
  });

  it.each(['defer', 'select', 'refuse'] as const)(
    'hands focus on again when a blur listener hides the successor of a policy that will %s',
    (policy) => {
      const store = new Store({
        successorPolicy: () =>
          policy === 'select' ? id('b') : policy === 'refuse' ? null : undefined,
      });
      const group = zone('group');
      store.registerNode(group);
      const a = panel(store, 'a', group.id);
      const b = panel(store, 'b', group.id);
      const c = panel(store, 'c', group.id);
      store.focusNode(a.id);
      const events = recordEvents(store, 'focus.successor');
      store.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === a.id && machine === 'focus' && to === 'blurred') store.hideNode(b.id);
      });

      store.hideNode(a.id);

      expect(store.truth.focusedId).toBe(policy === 'refuse' ? null : c.id);
      expect(events.of('focus.successor')).toEqual(
        policy === 'refuse'
          ? [{ from: a.id, to: null, reason: 'hidden', refused: true }]
          : [
              { from: a.id, to: b.id, reason: 'hidden' },
              { from: b.id, to: c.id, reason: 'hidden' },
            ],
      );
    },
  );

  it('excludes an unregistering tab when a nested fallback selects again', () => {
    const store = new Store();
    const group = zone('group', { activeId: 'a', fallback: 'next' });
    store.registerNode(group);
    const x = panel(store, 'x', group.id);
    const y = panel(store, 'y', group.id);
    const a = panel(store, 'a', group.id);
    const b = panel(store, 'b', group.id);
    store.events.on('container.configChanged', ({ to }) => {
      if ((to as { activeId?: NodeId }).activeId === b.id) store.hideNode(b.id);
    });

    store.unregisterNode(a.id);

    expect(store.getContainerView(group.id)?.config).toMatchObject({ activeId: y.id });
    expect(store.truth.getChildren(group.id).map(({ id }) => id)).toEqual([x.id, y.id, b.id]);
  });

  it('announces cleared strategy state once though a listener replaces the node', () => {
    const store = new Store();
    const node = zone('reused');
    store.registerNode(node);
    const prior = { prior: true };
    store.setContainerState(node.id, prior);
    const events = recordEvents(store, 'container.stateChanged');
    store.events.on('container.strategyChanged', () => {
      store.unregisterNode(node.id);
      store.registerNode(
        createNode({ id: node.id, container: { strategyId: 'strip', config: {} } }),
      );
    });
    store.setStrategy(node.id, 'strip');
    expect(store.truth.getNode(node.id)?.lifecycle).not.toBe(node.lifecycle);
    expect(store.getContainerState(node.id)).toBeUndefined();
    expect(events.of('container.stateChanged')).toEqual([
      { id: node.id, from: prior, to: undefined },
    ]);
  });

  it('ignores a policy candidate under a hidden group', () => {
    const store = new Store({ successorPolicy: () => id('withheld') });
    const group = zone('group');
    store.registerNode(group);
    store.showNode(group.id);
    panel(store, 'withheld', group.id);
    const active = panel(store, 'active');
    const next = panel(store, 'visible');
    store.focusNode(active.id);
    store.hideNode(group.id);
    store.hideNode(active.id);
    expect(store.focusedId).toBe(next.id);
  });

  it.each(['hideNode', 'unregisterNode'] as const)(
    '%s focuses the tab selected by fallback',
    (depart) => {
      const store = new Store();
      const stack = zone('stack', { activeId: 'current', fallback: 'prev' });
      store.registerNode(stack);
      const previous = panel(store, 'previous', stack.id);
      const current = panel(store, 'current', stack.id);
      panel(store, 'next', stack.id);
      store.focusNode(current.id);
      store[depart](current.id);
      expect(store.getContainerView(stack.id)?.config).toMatchObject({ activeId: previous.id });
      expect(store.focusedId).toBe(previous.id);
    },
  );

  it('does not require an arrange lock to be suspended for ensureContainer to no-op', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    store.setLock(root.id, { arrange: true });
    const before = store.getNode(root.id);
    expect(() => store.ensureContainer(root.id, 'other', { gap: 80 })).not.toThrow();
    expect(store.getNode(root.id)).toBe(before);
  });

  it('reports pinning policy after clearing pins and keeps a new pin in the destination', () => {
    const store = new Store();
    const from = zone('from');
    const to = zone('to');
    store.registerNode(from);
    store.registerNode(to);
    const moving = panel(store, 'moving', from.id);
    const staying = panel(store, 'staying', from.id);
    store.setPinned(moving.id, 0);
    store.setPinned(staying.id, 1);
    const seen = vi.fn();
    store.events.on('container.allowsPinningChanged', ({ id: changed }) => {
      if (changed !== from.id) return;
      seen(store.getPinnedIndex(moving.id), store.getPinnedIndex(staying.id));
      store.moveNode(moving.id, to.id);
      store.setPinned(moving.id);
    });
    store.setAllowsPinning(from.id, false);
    expect(seen).toHaveBeenCalledExactlyOnceWith(null, null);
    expect(store.getNode(moving.id)?.membership?.parentId).toBe(to.id);
    expect(store.getPinnedIndex(moving.id)).toBe(0);
  });

  it('clears a later child’s pin before an earlier pin listener can move it', () => {
    const store = new Store();
    const from = zone('from');
    const to = zone('to');
    store.registerNode(from);
    store.registerNode(to);
    const first = panel(store, 'first', from.id);
    const second = panel(store, 'second', from.id);
    store.setPinned(first.id);
    store.setPinned(second.id);
    const reads = vi.fn();
    store.events.on('node.pinnedChanged', ({ id: changed }) => {
      if (changed !== first.id) return;
      reads(store.getPinnedIndex(second.id));
      store.moveNode(second.id, to.id);
    });
    store.setAllowsPinning(from.id, false);
    expect(reads).toHaveBeenCalledExactlyOnceWith(null);
    expect(store.truth.getNode(second.id)?.membership?.parentId).toBe(to.id);
    expect(store.getPinnedIndex(second.id)).toBeNull();
  });

  it('clears container-only locks when removing the capability', () => {
    const store = new Store();
    const from = zone('from');
    const to = zone('to');
    store.registerNode(from);
    store.registerNode(to);
    const child = panel(store, 'child', from.id);
    const oldLocks = { accept: true, dragOut: true, resize: true };
    store.setLock(to.id, oldLocks);
    const changes = recordEvents(store, 'node.lockChanged');
    store.removeContainer(to.id);
    expect(store.truth.getNode(to.id)?.lock).toEqual({ resize: true });
    expect(changes.of('node.lockChanged')).toEqual([
      { id: to.id, from: oldLocks, to: { resize: true } },
    ]);
    store.ensureContainer(to.id, 'stack', {});
    store.moveNode(child.id, to.id);
    expect(store.getContainerView(to.id)?.childOrder).toEqual([child.id]);
    changes.stop();
  });

  it('does not apply reorder placement to a replacement registered by a reorder observer', () => {
    const store = new Store();
    const parent = zone('parent');
    store.registerNode(parent);
    const original = panel(store, 'original', parent.id);
    panel(store, 'peer', parent.id);
    store.setPinned(original.id, 0);
    store.events.on('node.reordered', ({ id, toIndex }) => {
      if (id !== original.id || toIndex !== 1) return;
      store.unregisterNode(id);
      store.registerNode(createNode({ id, parentId: parent.id, lock: { resize: true } }));
    });

    store.reorderInParent(original.id, 1, { arrivalPlacement: { size: { w: 90 } } });

    expect(store.truth.getNode(original.id)?.lifecycle).not.toBe(original.lifecycle);
    expect(store.truth.getNode(original.id)?.lock?.resize).toBe(true);
    expect(store.getPlacement(original.id)?.size).toBeUndefined();
  });

  it.each(['moveNode', 'moveNodes'] as const)(
    '%s reports the slot it left before a releasing listener reorders the source',
    (method) => {
      const store = new Store();
      const source = zone('source');
      const target = zone('target');
      store.registerNode(source);
      store.registerNode(target);
      const [a, b, c] = ['a', 'b', 'c'].map((key) => panel(store, key, source.id).id) as [
        NodeId,
        NodeId,
        NodeId,
      ];
      const rec = recordEvents(store, 'node.moved', 'node.reordered');
      store.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === b && machine === 'transit' && to === 'releasing') {
          store.setChildOrder(source.id, [c, a]);
        }
      });

      if (method === 'moveNode') store.moveNode(b, target.id);
      else store.moveNodes([b], target.id);

      expect(rec.log.map(({ payload }) => payload)).toEqual([
        { id: b, fromParentId: source.id, toParentId: target.id, fromIndex: 1, toIndex: 0 },
        { parentId: source.id, id: c, fromIndex: 1, toIndex: 0 },
        { parentId: source.id, id: a, fromIndex: 0, toIndex: 1 },
      ]);
      expect(store.getContainerView(source.id)?.childOrder).toEqual([c, a]);
    },
  );

  describe.each(['moveNode', 'moveNodes'] as const)('%s arrival', (method) => {
    const move = (s: Store, node: NodeId) => {
      if (method === 'moveNode') s.moveNode(node, id('target'), 0);
      else s.moveNodes([node], id('target'), 0);
    };

    it.each([true, false])(
      'settles destination pins before claiming with pinning %s',
      (allowsPinning) => {
        const s = new Store();
        s.registerNode(zone('source'));
        s.registerNode(zone('target'));
        const source = panel(s, 'moving', id('source')).id;
        const first = panel(s, 'first', id('target')).id;
        const peer = panel(s, 'peer', id('target')).id;
        s.setPinned(source, 0);
        s.setPinned(first, 0);
        if (!allowsPinning) s.setAllowsPinning(id('target'), false);
        const pins = () => [s.getPinnedIndex(first), s.getPinnedIndex(source)];
        const claim = vi.fn();
        const moved = vi.fn();
        s.events.on('node.transitioned', ({ id: child, machine, to }) => {
          if (child !== source || machine !== 'transit' || to !== 'claiming') return;
          claim(pins());
          if (allowsPinning) s.reorderInParent(peer, 1);
        });
        s.events.on('node.moved', ({ id: child }) => {
          if (child === source) moved(pins());
        });
        move(s, source);
        const expected = allowsPinning ? [0, 1] : [null, null];
        expect(claim).toHaveBeenCalledExactlyOnceWith(expected);
        expect(moved).toHaveBeenCalledExactlyOnceWith(expected);
        if (allowsPinning)
          expect(s.getContainerView(id('target'))?.childOrder).toEqual([first, source, peer]);
      },
    );

    it('reports the slot it landed in before a placement observer reorders the destination', () => {
      const s = new Store();
      s.registerNode(zone('source'));
      s.registerNode(zone('target'));
      const moving = panel(s, 'moving', id('source')).id;
      const existing = panel(s, 'existing', id('target')).id;
      s.patchPlacement(moving, { cell: { col: 2, row: 0 } });
      s.events.on('node.placementChanged', ({ id: child, changes }) => {
        if (child === moving && 'cell' in changes)
          s.setChildOrder(id('target'), [existing, moving]);
      });
      const events = recordEvents(s, 'node.moved', 'node.reordered');
      move(s, moving);
      expect(s.getContainerView(id('target'))?.childOrder).toEqual([existing, moving]);
      expect(events.log).toEqual([
        { name: 'node.moved', payload: expect.objectContaining({ id: moving, toIndex: 0 }) },
        {
          name: 'node.reordered',
          payload: { parentId: id('target'), id: existing, fromIndex: 1, toIndex: 0 },
        },
        {
          name: 'node.reordered',
          payload: { parentId: id('target'), id: moving, fromIndex: 0, toIndex: 1 },
        },
      ]);
    });

    it('falls back from an arrival its moved listener hides', () => {
      const s = new Store();
      s.registerNode(zone('source'));
      s.registerNode(zone('target', { show: 'dropped', activeId: 'selected', fallback: 'next' }));
      panel(s, 'selected', id('target'));
      const moving = panel(s, 'moving', id('source')).id;
      s.events.on('node.moved', ({ id: child }) => {
        if (child === moving) s.hideNode(child);
      });
      const selected = recordEvents(s, 'container.configChanged');
      move(s, moving);
      expect(s.truth.getNode(moving)?.lifecycle.state).toBe('hidden');
      expect(selected.of('container.configChanged').map(({ to }) => to)).toEqual([
        expect.objectContaining({ activeId: moving }),
        expect.objectContaining({ activeId: 'selected' }),
      ]);
      expect(s.getContainerView(id('target'))?.config).toMatchObject({ activeId: 'selected' });
    });
  });

  it('has every pin in its new slot before an observer reorders another sibling', () => {
    const s = new Store();
    s.registerNode(zone('parent'));
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((child) => panel(s, child, id('parent')).id) as [
      NodeId,
      NodeId,
      NodeId,
      NodeId,
    ];
    for (const child of [a, b, c]) s.setPinned(child);
    const seen = vi.fn();
    s.events.on('node.reordered', ({ id: child, toIndex }) => {
      if (child === c && toIndex === 0) {
        seen([a, b, c].map((child) => s.getPinnedIndex(child)));
        s.reorderInParent(d, 2);
      }
    });
    s.setChildOrder(id('parent'), [c, b, a, d]);
    expect(seen).toHaveBeenCalledExactlyOnceWith([2, 1, 0]);
    const order = s.getContainerView(id('parent'))!.childOrder;
    for (const child of [a, b, c]) expect(s.getPinnedIndex(child)).toBe(order.indexOf(child));
  });

  it('checks the arrange lock when unpinning under an empty-string parent ID', () => {
    const s = new Store();
    s.registerNode(zone(''));
    const child = panel(s, 'child', id('')).id;
    s.setPinned(child, 0);
    s.setLock(id(''), { arrange: true });
    expect(() => s.unpin(child)).toThrow(
      expect.objectContaining({ code: 'locked', axis: 'arrange' }),
    );
    expect(s.getPinnedIndex(child)).toBe(0);
  });

  it('reports an unpin before a pending listener pins the child again', () => {
    const s = new Store({ throttle: { notifyMs: 250 } });
    s.registerNode(zone('parent'));
    const child = panel(s, 'child', id('parent')).id;
    s.setPinned(child, 0);
    s.flushNow();
    const events = recordEvents(s, 'node.pinnedChanged');
    s.events.on('throttle.pending', ({ id: pending }) => {
      if (pending === child) s.setPinned(child, 0);
    });
    s.unpin(child);
    expect(events.of('node.pinnedChanged')).toEqual([
      { id: child, from: 0, to: null },
      { id: child, from: null, to: 0 },
    ]);
    expect(s.getPinnedIndex(child)).toBe(0);
  });

  it('keeps the cell assigned by a nested reorder in a pending listener', () => {
    const s = new Store({ throttle: { notifyMs: 250 } });
    s.registerNode(zone('parent'));
    const child = panel(s, 'child', id('parent')).id;
    panel(s, 'peer', id('parent'));
    s.patchPlacement(child, { cell: { col: 0, row: 0 } });
    s.flushNow();
    const cell = { col: 1, row: 2 };
    s.events.on('throttle.pending', ({ id: pending }) => {
      if (pending === id('parent')) s.reorderInParent(child, 0, { arrivalPlacement: { cell } });
    });
    s.reorderInParent(child, 1, { clearCell: true });
    expect(s.truth.getNode(child)?.membership?.placement.cell).toEqual(cell);
  });

  it('reports a child order in full, then the one a reorder listener restores', () => {
    const s = new Store();
    s.registerNode(zone('parent'));
    const original = ['a', 'b', 'c'].map((child) => panel(s, child, id('parent')).id);
    const [a, b, c] = original as [NodeId, NodeId, NodeId];
    const events = recordEvents(s, 'node.reordered');
    let restored = false;
    s.events.on('node.reordered', () => {
      if (restored) return;
      restored = true;
      s.setChildOrder(id('parent'), original);
    });
    s.setChildOrder(id('parent'), [b, c, a]);
    expect(
      events.of('node.reordered').map(({ id, fromIndex, toIndex }) => [id, fromIndex, toIndex]),
    ).toEqual([
      [b, 1, 0],
      [c, 2, 1],
      [a, 0, 2],
      [a, 2, 0],
      [b, 0, 1],
      [c, 1, 2],
    ]);
    expect(s.getContainerView(id('parent'))?.childOrder).toEqual(original);
  });

  it('rejects thenables, announcing no transaction and unwinding the lock scope', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    store.setLock(root.id, { arrange: true });
    const events = recordEvents(store, 'transaction.begin', 'transaction.end');
    const code = expect.objectContaining({ code: 'async-store-callback' });
    expect(() => {
      // @ts-expect-error async callbacks are refused by the public signature.
      store.transact(() => Promise.resolve('result'), 'history');
    }).toThrow(code);
    expect(events.log).toEqual([]);
    expect(() => {
      // @ts-expect-error async callbacks are refused by the public signature.
      store.withLocksSuspended(() => Promise.resolve('result'));
    }).toThrow(code);
    expect(store.isLocked(root.id, 'arrange')).toBe(true);
    expect(store.withLocksSuspended(() => store.isLocked(root.id, 'arrange'))).toBe(false);
    const foreignThenable = Object.defineProperty({}, 'then', { value: () => {} });
    expect(() => store.transact(() => foreignThenable)).toThrow(WindeaseError);
  });

  it('reports strategy changes before a pending observer changes the strategy again', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const root = zone('root');
    store.registerNode(root);
    store.setStrategy(root.id, 'strip');
    store.flushNow();
    const events = recordEvents(store, 'container.strategyChanged');
    const stop = store.events.on('throttle.pending', ({ id }) => {
      if (id === root.id) store.setStrategy(root.id, 'stack');
    });

    store.setStrategy(root.id, 'grid');
    stop();

    expect(events.of('container.strategyChanged')).toEqual([
      { id: root.id, from: 'strip', to: 'grid' },
      { id: root.id, from: 'grid', to: 'stack' },
    ]);
    expect(
      events
        .of('container.strategyChanged')
        .map((event) => beforeStrategyChange(event)?.container?.strategyId),
    ).toEqual(['strip', 'grid']);
  });

  it('reports promotion before a pending observer removes the new container', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const leaf = panel(store, 'leaf');
    store.flushNow();
    const changes: string[] = [];
    store.events.on('container.added', () => changes.push('added'));
    store.events.on('container.removed', () => changes.push('removed'));
    const stop = store.events.on('throttle.pending', ({ id }) => {
      if (id === leaf.id) store.removeContainer(id);
    });

    store.ensureContainer(leaf.id, 'stack', {});
    stop();

    expect(changes).toEqual(['added', 'removed']);
    expect(store.truth.getNode(leaf.id)?.container).toBeUndefined();
  });

  it('publishes the pin policy and all cleared pins in a pending listener flush', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const root = zone('root');
    store.registerNode(root);
    const first = panel(store, 'a', root.id);
    const second = panel(store, 'b', root.id);
    store.setPinned(first.id, 0);
    store.setPinned(second.id, 1);
    store.flushNow();
    const snapshot = vi.fn(() => [
      store.getNode(root.id)?.container?.allowsPinning,
      store.getNode(first.id)?.membership?.placement.pinned,
      store.getNode(second.id)?.membership?.placement.pinned,
    ]);
    const unsubscribe = store.subscribe(snapshot);
    const stop = store.events.on('throttle.pending', ({ id }) => {
      if (id === root.id) store.flushNow();
    });

    store.setAllowsPinning(root.id, false);
    stop();
    unsubscribe();

    expect(snapshot.mock.results.map(({ value }) => value)).toEqual([
      [false, undefined, undefined],
    ]);
  });

  it('publishes focus during a flush from the focus transition observer', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const pane = panel(store, 'pane');
    store.flushNow();
    const published = vi.fn();
    store.events.on('node.transitioned', ({ machine, to }) => {
      if (machine !== 'focus' || to !== 'focused') return;
      store.flushNow();
      published(store.focusedId, store.getNode(pane.id)?.focus?.state);
    });

    store.focusNode(pane.id);

    expect(published).toHaveBeenCalledExactlyOnceWith(pane.id, 'focused');
  });

  it('does not report a parent pending after a child registration observer publishes it', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const root = zone('root');
    store.registerNode(root);
    store.flushNow();
    const pending = new Set<NodeId>();
    const child = id('child');
    store.events.on('throttle.pending', ({ id }) => {
      pending.add(id);
      if (id === child) store.flushNow();
    });
    store.events.on('throttle.published', ({ id }) => pending.delete(id));

    store.registerNode(createNode({ id: child, parentId: root.id }));

    expect(store.getPending(root.id)).toBeNull();
    expect(pending.size).toBe(0);
  });

  it.each(['self', 'sibling'])('ignores %s refocus in a departing subtree', (redirect) => {
    const store = new Store();
    const root = zone('root');
    const group = zone('group', {}, root.id);
    store.registerNode(root);
    store.showNode(root.id);
    store.registerNode(group);
    store.showNode(group.id);
    const departing = panel(store, 'departing', group.id);
    const sibling = panel(store, 'sibling', group.id);
    const survivor = panel(store, 'survivor', root.id);
    store.focusNode(departing.id);
    const events = recordEvents(store, 'focus.successor');
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id !== departing.id || machine !== 'focus' || to !== 'blurred') return;
      store.focusNode(redirect === 'self' ? departing.id : sibling.id);
    });

    store.unregisterNode(group.id);

    expect(store.focusedId).toBe(survivor.id);
    expect(events.of('focus.successor')).toEqual([
      { from: departing.id, to: survivor.id, reason: 'destroyed' },
    ]);
  });

  it.each(['choose the old tab', 'hide the arrival'])(
    'honors a registration observer who wants to %s',
    async (action) => {
      const store = new Store();
      const root = zone('root', { activeId: 'old', show: 'dropped', fallback: 'next' });
      store.registerNode(root);
      const old = panel(store, 'old', root.id);
      await Promise.resolve();
      const arrival = createNode({ id: id('arrival'), parentId: root.id });
      store.events.on('node.registered', ({ id }) => {
        if (id !== arrival.id) return;
        if (action === 'choose the old tab') {
          store.setActiveChild(root.id, old.id);
        } else {
          store.showNode(id);
          store.hideNode(id);
        }
      });

      store.registerNode(arrival);

      expect(store.getContainerView(root.id)?.config).toMatchObject({ activeId: old.id });
    },
  );

  it('updates the pin index before reporting a batch reorder', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const first = panel(store, 'first', root.id);
    panel(store, 'second', root.id);
    panel(store, 'third', root.id);
    store.setPinned(first.id, 0);
    const positions = vi.fn();
    store.events.on('node.reordered', ({ id, toIndex }) => {
      positions(id, toIndex, store.getPinnedIndex(id));
    });

    store.moveNodes([first.id], root.id, 2);

    expect(positions).toHaveBeenCalledExactlyOnceWith(first.id, 2, 2);
  });

  it('reports the locks a removed container took before an observer unregisters the node', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    store.setLock(root.id, { accept: true });
    const events = recordEvents(store, 'node.lockChanged', 'node.unregistered');
    store.events.on('container.removed', ({ id }) => store.unregisterNode(id));

    store.removeContainer(root.id);

    expect(events.log).toEqual([
      { name: 'node.lockChanged', payload: { id: root.id, from: { accept: true }, to: {} } },
      { name: 'node.unregistered', payload: { id: root.id } },
    ]);
  });

  it('hands focus on again when a raise begin listener hides the successor', () => {
    const store = new Store();
    // A strip keeps the successor shown when raised; a stack would not, and so would not raise it.
    const root = createNode({
      id: id('root'),
      container: { strategyId: 'strip', config: { raise: 'focus' } },
    });
    store.registerNode(root);
    store.showNode(root.id);
    const next = panel(store, 'next', root.id);
    const other = panel(store, 'other', root.id);
    const departing = panel(store, 'departing', root.id);
    store.focusNode(departing.id);
    store.setChildOrder(root.id, [departing.id, next.id, other.id]);
    const events = recordEvents(store, 'focus.successor');
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'raise') store.hideNode(next.id);
    });

    store.hideNode(departing.id);

    expect(store.truth.focusedId).toBe(other.id);
    expect(events.of('focus.successor')).toEqual([
      { from: departing.id, to: next.id, reason: 'hidden' },
      { from: next.id, to: other.id, reason: 'hidden' },
    ]);
  });

  it('preserves the newer ancestor focus memory after a pending observer redirects', () => {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const root = zone('root');
    const group = zone('group', {}, root.id);
    store.registerNode(root);
    store.registerNode(group);
    const first = panel(store, 'first', group.id);
    const next = panel(store, 'next', root.id);
    store.flushNow();
    const stop = store.events.on('throttle.pending', ({ id }) => {
      if (id === group.id) store.focusNode(next.id);
    });

    store.focusNode(first.id);
    stop();

    expect(store.truth.focusedId).toBe(next.id);
    expect(store.truth.getNode(root.id)?.container?.lastFocusedId).toBe(next.id);
  });

  it('can deserialize a snapshot taken during a destroy notification', () => {
    const store = new Store();
    const root = zone('root');
    store.registerNode(root);
    const child = panel(store, 'child', root.id);
    const save = vi.fn(() => serialize(store));
    store.events.on('node.transitioned', ({ id, to }) => {
      if (id === child.id && to === 'destroyed') save();
    });

    store.unregisterNode(child.id);

    expect(save).toHaveBeenCalledOnce();
    const restored = deserialize(save.mock.results[0]!.value);
    expect(restored.getContainerView(root.id)?.childOrder).toEqual([]);
  });
});
