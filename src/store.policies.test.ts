import { describe, expect, it } from 'vitest';
import { projectContainerDeparture } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import {
  asNodeId,
  deserialize,
  HistoryController,
  LockedError,
  type NodeId,
  pageStrategy,
  type SerializedStore,
  Store,
  type SuccessorPolicy,
  serialize,
} from './index.js';
import { floatingStrategy } from './layout/floating.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import { reconcileContainerConfig } from './reconcile.js';
import { shownChildren } from './showing.js';
import { pendingArrivals } from './store/container.js';
import { captureTrace } from './test-utils/capture-trace.js';
import { recordEvents } from './test-utils/record-events.js';

const id = (s: string) => asNodeId(s);
const order = (s: Store, parent: NodeId) => s.getContainerView(parent)?.childOrder ?? [];

/** Zone `z` running `strategyId` with `config`, holding focusable panels `ids`, all shown. */
function seeded(
  config: Record<string, unknown>,
  ids: readonly string[] = ['a', 'b', 'c'],
  strategyId = 'row',
  successorPolicy?: SuccessorPolicy,
): Store {
  const s = new Store(successorPolicy && { successorPolicy });
  s.registerNode(createNode({ kind: 'zone', container: { strategyId, config }, id: id('z') }));
  for (const p of ids) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: id('z') }));
    s.showNode(id(p));
  }
  return s;
}

/** Undo bracketed on the store's transaction events, the way the guide wires it. */
function bracketedHistory(s: Store) {
  const history = new HistoryController<SerializedStore>();
  history.push(serialize(s));
  s.events.on('transaction.begin', () => history.beginTransaction());
  s.events.on('transaction.end', () => history.endTransaction(serialize(s)));
  return {
    history,
    undo() {
      const snap = history.undo();
      if (snap) s.withLocksSuspended(() => deserialize(s, snap));
    },
  };
}

describe("config raise: 'focus'", () => {
  it('moves the focused child last in its parent', () => {
    const s = seeded({ raise: 'focus' });
    s.focusNode(id('a'));
    expect(order(s, id('z'))).toEqual(['b', 'c', 'a']);
  });

  it('keeps the newly focused Strip pane in view when raising would withhold it', () => {
    const s = seeded({ raise: 'focus', maxItems: 1 }, ['a', 'b'], 'strip');
    const parent = id('z');
    const a = id('a');
    const b = id('b');
    const host = new ContainerHost(s, parent, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 200, h: 100 });
    expect([...host.layout().placements.keys()]).toEqual([a]);

    s.focusNode(a);

    expect(s.truth.focusedId).toBe(a);
    expect(order(s, parent)).toEqual([a, b]);
    expect([...host.layout().placements.keys()]).toEqual([a]);
    host.destroy();
  });

  it('leaves the order alone without the key', () => {
    const s = seeded({});
    s.focusNode(id('a'));
    expect(order(s, id('z'))).toEqual(['a', 'b', 'c']);
  });

  it("raises on 'click' too: the two modes differ only in the React layer", () => {
    const s = seeded({ raise: 'click' });
    s.focusNode(id('b'));
    expect(order(s, id('z'))).toEqual(['a', 'c', 'b']);
  });

  it('reports the raise as a reorder', () => {
    const s = seeded({ raise: 'focus' });
    const rec = recordEvents(s, 'node.reordered');
    s.focusNode(id('a'));
    expect(rec.of('node.reordered')).toEqual([
      { parentId: id('z'), id: id('a'), fromIndex: 0, toIndex: 2 },
    ]);
  });

  it('raises the ancestor that sits in the raising container, not only a direct child', () => {
    const s = seeded({ raise: 'focus' }, ['a', 'b']);
    s.registerNode(
      createNode({
        kind: 'window',
        id: id('w'),
        parentId: id('z'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.showNode(id('w'));
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('inner'), parentId: id('w') }));
    s.showNode(id('inner'));
    s.focusNode(id('a'));
    s.focusNode(id('inner'));
    expect(order(s, id('z'))).toEqual(['b', 'a', 'w']);
  });

  it('keeps a pinned child in its slot', () => {
    const s = seeded({ raise: 'focus' });
    s.setPinned(id('a'), 0);
    s.focusNode(id('a'));
    expect(order(s, id('z'))).toEqual(['a', 'b', 'c']);
  });

  it('routes around a pin that holds the top slot', () => {
    const s = seeded({ raise: 'focus' });
    s.setPinned(id('c'), 2);
    s.focusNode(id('a'));
    expect(order(s, id('z'))).toEqual(['b', 'a', 'c']);
  });

  it("raises a child locked against 'move', which holds its position, not its rank", () => {
    const s = seeded({ raise: 'focus' });
    s.setLock(id('a'), { move: true });
    s.focusNode(id('a'));
    expect(order(s, id('z'))).toEqual(['b', 'c', 'a']);
  });

  it("skips a parent locked against 'arrange', and still focuses", () => {
    const s = seeded({ raise: 'focus' });
    s.setLock(id('z'), { arrange: true });
    s.focusNode(id('a'));
    expect(order(s, id('z'))).toEqual(['a', 'b', 'c']);
    expect(s.focusedId).toBe(id('a'));
  });

  it('is one transaction with the focus change, so one undo step', () => {
    const s = seeded({ raise: 'focus' });
    const rec = recordEvents(s, 'transaction.begin', 'transaction.end');
    const { undo } = bracketedHistory(s);
    s.focusNode(id('a'));
    expect(rec.of('transaction.begin')).toEqual([{ label: 'raise' }]);
    expect(rec.of('transaction.end')).toHaveLength(1);
    undo();
    expect(order(s, id('z'))).toEqual(['a', 'b', 'c']);
  });

  it('opens no transaction when nothing moves', () => {
    const s = seeded({ raise: 'focus' });
    const rec = recordEvents(s, 'transaction.begin');
    s.focusNode(id('c'));
    expect(rec.of('transaction.begin')).toEqual([]);
  });

  it('raises what a blur listener raises over the new focus, in the same transaction', () => {
    const s = seeded({ raise: 'focus' }, ['a', 'b']);
    s.focusNode(id('a'));
    s.truth.getNode(id('a'))?.focus?.subscribe((state) => {
      if (state === 'blurred') s.raise(id('a'));
    });
    const rec = recordEvents(s, 'transaction.begin', 'node.reordered', 'transaction.end');

    s.focusNode(id('b'));

    expect(s.focusedId).toBe(id('b'));
    expect(order(s, id('z'))).toEqual(['b', 'a']);
    expect(rec.log.map(({ name }) => name)).toEqual([
      'transaction.begin',
      'node.reordered',
      'node.reordered',
      'transaction.end',
    ]);
    expect(rec.of('node.reordered').map(({ id }) => id)).toEqual(['b', 'a']);
  });

  it('keeps the previous focus when the requested raise target is removed at begin', () => {
    const s = seeded({ raise: 'focus' }, ['a', 'b']);
    s.focusNode(id('a'));
    s.events.on('transaction.begin', () => s.unregisterNode(id('b')));
    s.focusNode(id('b'));
    expect(s.focusedId).toBe(id('a'));
  });

  it('leaves the successor alone when the removal puts it on top beneath a pin', () => {
    const s = seeded({ raise: 'focus' }, ['a', 'b', 'c'], 'row', () => id('a'));
    s.setAllowsPinning(id('z'), true);
    s.setPinned(id('c'), 2);
    s.focusNode(id('b'));
    const rec = recordEvents(s, 'transaction.begin', 'node.reordered');

    s.unregisterNode(id('b'));

    expect(s.focusedId).toBe(id('a'));
    expect(order(s, id('z'))).toEqual(['a', 'c']);
    expect(rec.of('node.reordered').map((event) => event.id)).not.toContain(id('a'));
    expect(rec.of('transaction.begin')).not.toContainEqual({ label: 'raise' });
  });

  it('focuses the target, then its successor, when a blur listener unregisters the target', () => {
    const s = seeded({}, ['a', 'b']);
    s.focusNode(id('a'));
    s.truth.getNode(id('a'))?.focus?.subscribe((state) => {
      if (state === 'blurred') s.unregisterNode(id('b'));
    });
    const rec = recordEvents(s, 'node.transitioned', 'node.unregistered');

    s.truth.getNode(id('b'))?.focus?.send('focus');

    expect(rec.of('node.unregistered')).toEqual([{ id: id('b') }]);
    expect(
      rec
        .of('node.transitioned')
        .filter(({ machine, to }) => machine === 'focus' && to === 'focused')
        .map(({ id }) => id),
    ).toEqual(['b', 'a']);
    expect(s.truth.getNode(id('b'))).toBeUndefined();
    expect(s.focusedId).toBe(id('a'));
  });

  it.each([false, true])(
    'reports the successor, then takes the focus a raise listener chooses (candidate hidden %s)',
    (hideCandidate) => {
      const s = seeded({ raise: 'focus' });
      s.focusNode(id('a'));
      s.setChildOrder(id('z'), ['a', 'b', 'c'].map(id));
      const rec = recordEvents(s, 'transaction.begin', 'focus.successor');
      s.events.on('transaction.begin', ({ label }) => {
        if (label !== 'raise') return;
        s.focusNode(id('c'));
        if (hideCandidate) s.hideNode(id('b'));
      });

      s.hideNode(id('a'));

      expect(rec.of('transaction.begin')).toEqual([{ label: 'raise' }]);
      expect(rec.of('focus.successor')).toEqual([{ from: id('a'), to: id('b'), reason: 'hidden' }]);
      expect(s.focusedId).toBe(id('c'));
      expect(order(s, id('z'))).toEqual(['a', 'b', 'c']);
    },
  );

  it('traces the raise', () => {
    const s = seeded({ raise: 'focus' });
    const t = captureTrace('store');
    s.focusNode(id('a'));
    expect(t.matching(/raise: a in z/)).toHaveLength(1);
  });
});

describe('Store.raise', () => {
  it('moves a child last without touching focus', () => {
    const s = seeded({});
    s.raise(id('a'));
    expect(order(s, id('z'))).toEqual(['b', 'c', 'a']);
    expect(s.focusedId).toBeNull();
  });

  it("throws on a parent locked against 'arrange', unless forced", () => {
    const s = seeded({});
    s.setLock(id('z'), { arrange: true });
    expect(() => s.raise(id('a'))).toThrow(LockedError);
    s.raise(id('a'), { force: true });
    expect(order(s, id('z'))).toEqual(['b', 'c', 'a']);
  });

  it('ignores a root, which has no order to be raised in', () => {
    const s = seeded({});
    expect(() => s.raise(id('z'))).not.toThrow();
  });
});

const activeOf = (s: Store, stack: NodeId) =>
  (s.getContainerView(stack)?.config as { activeId?: string } | undefined)?.activeId;

/** Root strip `r` › stack `st` (config `stackConfig`, holding `a`, `b`, `c`) and loose panels `x`, `y`. */
function stackSeeded(stackConfig: Record<string, unknown>): Store {
  const s = new Store();
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('r') }),
  );
  s.registerNode(
    createNode({
      kind: 'group',
      id: id('st'),
      parentId: id('r'),
      container: { strategyId: 'stack', config: { activeId: 'a', ...stackConfig } },
    }),
  );
  s.showNode(id('st'));
  for (const [p, parent] of [
    ['a', 'st'],
    ['b', 'st'],
    ['c', 'st'],
    ['x', 'r'],
    ['y', 'r'],
  ] as const) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: id(parent) }));
    s.showNode(id(p));
  }
  s.setActiveChild(id('st'), id('a'));
  return s;
}

describe("config show: 'dropped'", () => {
  it('activates a child moved into the stack', () => {
    const s = stackSeeded({ show: 'dropped' });
    s.moveNode(id('x'), id('st'));
    expect(activeOf(s, id('st'))).toBe('x');
  });

  it('leaves the active child alone without the key', () => {
    const s = stackSeeded({});
    s.moveNode(id('x'), id('st'));
    expect(activeOf(s, id('st'))).toBe('a');
  });

  it('does not activate a child reordered within the stack', () => {
    const s = stackSeeded({ show: 'dropped' });
    s.moveNode(id('c'), id('st'), 0);
    expect(activeOf(s, id('st'))).toBe('a');
  });

  it('activates the first of a batch moved in together', () => {
    const s = stackSeeded({ show: 'dropped' });
    s.moveNodes([id('x'), id('y')], id('st'));
    expect(activeOf(s, id('st'))).toBe('x');
  });

  it('activates a child registered into the stack', () => {
    const s = stackSeeded({ show: 'dropped' });
    s.registerNode(createNode({ kind: 'panel', id: id('n'), parentId: id('st') }));
    expect(activeOf(s, id('st'))).toBe('n');
  });

  it('keeps a declared activeId while the stack is built in one task', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'group',
        id: id('st'),
        container: { strategyId: 'stack', config: { activeId: 'b', show: 'dropped' } },
      }),
    );
    for (const p of ['a', 'b', 'c']) {
      s.registerNode(createNode({ kind: 'panel', id: id(p), parentId: id('st') }));
    }
    expect(activeOf(s, id('st'))).toBe('b');
  });

  it('activates a child registered in a later task, after the build', async () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'group',
        id: id('st'),
        container: { strategyId: 'stack', config: { activeId: 'a', show: 'dropped' } },
      }),
    );
    s.registerNode(createNode({ kind: 'panel', id: id('a'), parentId: id('st') }));
    await Promise.resolve();
    s.registerNode(createNode({ kind: 'panel', id: id('n'), parentId: id('st') }));
    expect(activeOf(s, id('st'))).toBe('n');
  });

  it('activates a newly shown tab when the host excludes mounted children', async () => {
    const store = stackSeeded({ show: 'dropped' });
    const stack = id('st');
    const arriving = id('n');
    const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]), {
      includeChild: (child) => child.lifecycle.state === 'visible',
    });
    await Promise.resolve();

    store.registerNode(createNode({ id: arriving, parentId: stack }));
    expect(activeOf(store, stack)).toBe('a');
    store.showNode(arriving);

    expect(activeOf(store, stack)).toBe(arriving);
    host.destroy();
  });

  it.each(['move', 'batch', 'select between', 'leave between'] as const)(
    'activates a mounted pane once shown when the host excludes it until then: %s',
    (how) => {
      const store = stackSeeded({ show: 'dropped' });
      const stack = id('st');
      for (const pane of ['m', 'n'])
        store.registerNode(createNode({ id: id(pane), parentId: id('r') }));
      const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]), {
        includeChild: (child) => child.lifecycle.state === 'visible',
      });

      if (how === 'batch') store.moveNodes([id('m'), id('n')], stack);
      else store.moveNode(id('n'), stack);
      expect(activeOf(store, stack)).toBe('a');
      if (how === 'select between') store.setActiveChild(stack, id('b'));
      if (how === 'leave between') store.moveNode(id('n'), id('r'));
      store.showNode(id('n'));
      if (how === 'batch') store.showNode(id('m'));

      const expected = { 'select between': 'b', 'leave between': 'a', move: 'n', batch: 'n' };
      expect(activeOf(store, stack)).toBe(expected[how]);
      host.destroy();
    },
  );

  it.each([true, false])(
    'selects an arrival through the view that admits it (plain first: %s)',
    async (plainFirst) => {
      const store = stackSeeded({ show: 'dropped', inner: { show: 'dropped' } });
      const stack = id('st');
      const strategies = [stackStrategy, floatingStrategy(stackStrategy)];
      if (!plainFirst) strategies.reverse();
      const hosts = strategies.map(
        (strategy) => new ContainerHost(store, stack, new Map([['stack', strategy as never]])),
      );
      await Promise.resolve();
      const pane = id('n');
      store.registerNode(createNode({ id: pane, parentId: stack, placement: { floating: true } }));
      store.showNode(pane);
      expect(activeOf(store, stack)).toBe(pane);
      for (const host of hosts) host.destroy();
    },
  );

  it.each(['move', 'batch', 'rollback'] as const)(
    'ties deferred selection to the current membership visit: %s',
    (how) => {
      const store = stackSeeded({ show: 'dropped' });
      const stack = id('st');
      const origin = id('r');
      const pane = id('n');
      store.registerNode(createNode({ id: pane, parentId: origin }));
      const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]), {
        includeChild: (child) => child.lifecycle.state === 'visible',
      });
      store.moveNode(pane, stack);
      if (how === 'rollback') {
        expect(() =>
          store.transact(() => {
            store.moveNode(pane, origin);
            throw new Error('undo');
          }),
        ).toThrow('undo');
      } else {
        if (how === 'batch') store.moveNodes([pane], origin);
        else store.moveNode(pane, origin);
        store.updateContainerConfig(stack, { show: undefined });
        store.moveNode(pane, stack);
        store.updateContainerConfig(stack, { show: 'dropped' });
      }
      store.showNode(pane);
      expect(activeOf(store, stack)).toBe(how === 'rollback' ? pane : id('a'));
      host.destroy();
    },
  );

  it.each(['unregister', 'cascade', 'destroy'] as const)(
    'forgets a pane waiting to be shown once it is gone: %s',
    (how) => {
      const store = stackSeeded({ show: 'dropped' });
      const stack = id('st');
      const pane = createNode({ id: id('n'), parentId: id('r') });
      store.registerNode(pane);
      const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]), {
        includeChild: (child) => child.lifecycle.state === 'visible',
      });
      store.moveNode(pane.id, stack);
      expect(pendingArrivals.has(pane.lifecycle)).toBe(true);
      const remove = () => {
        if (how === 'destroy') pane.lifecycle.send('destroy');
        else store.unregisterNode(how === 'cascade' ? stack : pane.id);
      };

      expect(() =>
        store.transact(() => {
          remove();
          throw new Error('undo');
        }),
      ).toThrow('undo');
      expect(pendingArrivals.has(pane.lifecycle)).toBe(true);
      remove();

      expect(pendingArrivals.has(pane.lifecycle)).toBe(false);
      host.destroy();
    },
  );

  it('selects a pane shown after its removal was rolled back', () => {
    const store = stackSeeded({ show: 'dropped' });
    const stack = id('st');
    store.registerNode(createNode({ id: id('n'), parentId: id('r') }));
    const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]), {
      includeChild: (child) => child.lifecycle.state === 'visible',
    });
    store.moveNode(id('n'), stack);
    expect(() =>
      store.transact(() => {
        store.unregisterNode(id('n'));
        throw new Error('undo');
      }),
    ).toThrow('undo');

    store.showNode(id('n'));

    expect(activeOf(store, stack)).toBe('n');
    host.destroy();
  });

  it("activates through a locked stack, as a tab click would: 'arrange' does not govern which tab shows", () => {
    const s = stackSeeded({ show: 'dropped' });
    s.setLock(id('st'), { arrange: true });
    s.moveNode(id('x'), id('st'));
    expect(activeOf(s, id('st'))).toBe('x');
  });

  it('traces the activation', () => {
    const s = stackSeeded({ show: 'dropped' });
    const t = captureTrace('store');
    s.moveNode(id('x'), id('st'));
    expect(t.matching(/show: x in st \(dropped\)/)).toHaveLength(1);
  });

  it('notifies subscribers once for the move and the activation', async () => {
    const s = stackSeeded({ show: 'dropped' });
    await Promise.resolve();
    let notified = 0;
    s.subscribe(() => notified++);
    s.moveNode(id('x'), id('st'));
    await Promise.resolve();
    expect(notified).toBe(1);
  });
});

it('shows an off-page tab in one transaction under an arrange lock', () => {
  const strategy = pageStrategy(stackStrategy);
  const stack = id('z');
  const store = seeded({ inner: { activeId: 'b' } }, ['a', 'b', 'c'], 'paged-stack');
  store.patchPlacement(id('c'), { page: 1 });
  store.showNode(stack);
  const host = new ContainerHost(store, stack, new Map([['paged-stack', strategy as never]]));
  host.setViewport({ w: 500, h: 400 });
  expect([...host.layout().placements.keys()]).toEqual([id('b')]);
  store.setLock(stack, { arrange: true });
  const observed: unknown[] = [];
  const observe = () => observed.push(store.truth.getNode(stack)?.container);
  store.events.on('container.stateChanged', observe);
  store.events.on('container.configChanged', observe);

  store.setActiveChild(stack, id('c'));

  expect([...host.layout().placements.keys()]).toEqual([id('c')]);
  expect(store.isLocked(stack, 'arrange')).toBe(true);
  const selected = { state: { page: 1 }, config: { inner: { activeId: id('c') } } };
  expect(observed).toMatchObject([selected, selected]);
  host.destroy();
});

it.each([
  ['hide', (s: Store) => s.hideNode(id('a'))],
  ['unregister', (s: Store) => s.unregisterNode(id('a'))],
  ['destroy', (s: Store) => s.truth.getNode(id('a'))?.lifecycle.send('destroy')],
  ['move', (s: Store) => s.moveNode(id('a'), id('away'))],
  ['batch', (s: Store) => s.moveNodes([id('a')], id('away'))],
] as const)('falls back from the tab that showed when its page empties: %s', (_how, leave) => {
  const store = seeded({ inner: { fallback: 'prev' } }, ['b', 'c', 'a'], 'paged-stack');
  const stack = id('z');
  store.registerNode(
    createNode({ id: id('away'), container: { strategyId: 'strip', config: {} } }),
  );
  store.showNode(stack);
  store.patchPlacement(id('a'), { page: 1 });
  store.setContainerState(stack, { page: 1 });
  const strategy = pageStrategy(stackStrategy);
  const host = new ContainerHost(store, stack, new Map([['paged-stack', strategy as never]]));
  host.setViewport({ w: 500, h: 400 });
  expect([...host.layout().placements.keys()]).toEqual([id('a')]);
  store.focusNode(id('a'));

  leave(store);

  expect(store.truth.getContainerView(stack)?.config).toEqual({
    inner: { fallback: 'prev', activeId: 'c' },
  });
  expect([...host.layout().placements.keys()]).toEqual([id('c')]);
  if (_how !== 'move' && _how !== 'batch') expect(store.focusedId).toBe('c');
  host.destroy();
});

const hasActiveKey = (s: Store, stack: NodeId) =>
  Object.hasOwn((s.getContainerView(stack)?.config as object | undefined) ?? {}, 'activeId');

describe('config fallback', () => {
  it.each(['hide', 'move', 'move batch'] as const)(
    'uses the displayed zoomed tab to choose fallback on %s',
    (action) => {
      const store = stackSeeded({ zoom: 'b', fallback: 'next' });
      const b = id('b');
      const parent = id('st');
      const host = new ContainerHost(store, parent, new Map([['stack', stackStrategy as never]]));
      host.setViewport({ w: 300, h: 180 });
      expect([...host.layout().placements.keys()]).toEqual([b]);
      if (action === 'hide') store.hideNode(b);
      else if (action === 'move') store.moveNode(b, id('r'));
      else store.moveNodes([b], id('r'));
      expect(activeOf(store, parent)).toBe('c');
      expect([...host.layout().placements.keys()]).toEqual([id('c')]);
      host.destroy();
    },
  );

  describe.each([false, true])('with a host that draws only visible panes: %s', (filtered) => {
    const mount = (store: Store) =>
      new ContainerHost(store, id('st'), new Map([['stack', stackStrategy as never]]), {
        ...(filtered ? { includeChild: (node) => node.lifecycle.state === 'visible' } : {}),
      });
    const leave = {
      move: (store: Store, tab: string) => store.moveNode(id(tab), id('r')),
      batch: (store: Store, tab: string) => store.moveNodes([id(tab)], id('r')),
      hide: (store: Store, tab: string) => store.hideNode(id(tab)),
      destroy: (store: Store, tab: string) => {
        store.truth.getNode(id(tab))?.lifecycle.send('destroy');
      },
    };

    it.each(['move', 'batch', 'hide', 'destroy'] as const)(
      'falls back from the tab that was showing on %s',
      (how) => {
        const store = stackSeeded({ fallback: 'prev' });
        store.setActiveChild(id('st'), id('b'));
        const host = mount(store);
        leave[how](store, 'b');
        expect(activeOf(store, id('st'))).toBe('a');
        host.destroy();
      },
    );

    it.each(['move', 'batch', 'destroy'] as const)(
      'falls back from a named tab that was never shown on %s',
      (how) => {
        const store = stackSeeded({ fallback: 'next' });
        store.registerNode(createNode({ id: id('n'), parentId: id('st') }));
        store.reorderInParent(id('n'), 1);
        store.updateContainerConfig(id('st'), { activeId: 'n' });
        const host = mount(store);
        leave[how](store, 'n');
        expect(activeOf(store, id('st'))).toBe('b');
        host.destroy();
      },
    );

    it('falls back from the selected tab when an earlier one leaves in the same batch', () => {
      const store = stackSeeded({ fallback: 'next' });
      store.setActiveChild(id('st'), id('b'));
      const host = mount(store);
      store.moveNodes([id('a'), id('b')], id('r'));
      expect(activeOf(store, id('st'))).toBe('c');
      host.destroy();
    });
  });

  it('keeps the previous active tab when setActiveChild names a floating pane', () => {
    const store = stackSeeded({});
    const parent = id('st');
    const strategy = floatingStrategy(stackStrategy);
    store.setStrategy(parent, 'floating-stack');
    store.updateContainerConfig(parent, { activeId: undefined, inner: { activeId: 'b' } });
    store.patchPlacement(id('c'), { floating: true });
    const host = new ContainerHost(store, parent, new Map([['floating-stack', strategy as never]]));
    host.setViewport({ w: 300, h: 180 });
    expect(host.layout().placements.has(id('b'))).toBe(true);
    store.setActiveChild(parent, id('c'));
    expect(store.getContainerView(parent)?.config).toEqual({ inner: { activeId: 'b' } });
    expect(host.layout().placements.has(id('b'))).toBe(true);
    host.destroy();
  });

  it('uses the old order if a depart hook admits the previously absent configured tab', () => {
    const store = stackSeeded({ fallback: 'next' });
    const parent = id('st');
    const late = id('late');
    store.setStrategy(parent, 'stack-with-hook');
    store.updateContainerConfig(parent, { activeId: late });
    store.setContainerState(parent, {});
    const strategy = {
      ...stackStrategy,
      depart: (_departing: NodeId, state: unknown) => {
        store.registerNode(createNode({ id: late, parentId: parent }));
        store.showNode(late);
        return state;
      },
    };
    const host = new ContainerHost(
      store,
      parent,
      new Map([['stack-with-hook', strategy as never]]),
    );
    host.setViewport({ w: 300, h: 180 });
    expect([...host.layout().placements.keys()]).toEqual([id('a')]);
    store.moveNode(id('a'), id('r'));
    expect(order(store, parent)).toContain(late);
    expect(activeOf(store, parent)).toBe('b');
    expect([...host.layout().placements.keys()]).toEqual([id('b')]);
    host.destroy();
  });

  it("'next' activates the tab after the closed one", () => {
    const s = stackSeeded({ fallback: 'next' });
    s.unregisterNode(id('a'));
    expect(activeOf(s, id('st'))).toBe('b');
  });

  it("'next' takes the tab before when the last one closes", () => {
    const s = stackSeeded({ fallback: 'next' });
    s.setActiveChild(id('st'), id('c'));
    s.unregisterNode(id('c'));
    expect(activeOf(s, id('st'))).toBe('b');
  });

  it("'prev' activates the tab before the closed one", () => {
    const s = stackSeeded({ fallback: 'prev' });
    s.setActiveChild(id('st'), id('c'));
    s.unregisterNode(id('c'));
    expect(activeOf(s, id('st'))).toBe('b');
  });

  it("'prev' takes the tab after when the first one closes", () => {
    const s = stackSeeded({ fallback: 'prev' });
    s.unregisterNode(id('a'));
    expect(activeOf(s, id('st'))).toBe('b');
  });

  it('skips a hidden neighbor', () => {
    const s = stackSeeded({ fallback: 'next' });
    s.hideNode(id('b'));
    s.unregisterNode(id('a'));
    expect(activeOf(s, id('st'))).toBe('c');
  });

  it('falls back when the active child is hidden', () => {
    const s = stackSeeded({ fallback: 'next' });
    s.setActiveChild(id('st'), id('b'));
    s.hideNode(id('b'));
    expect(activeOf(s, id('st'))).toBe('c');
  });

  it('falls back when the active child is moved out', () => {
    const s = stackSeeded({ fallback: 'prev' });
    s.setActiveChild(id('st'), id('b'));
    s.moveNode(id('b'), id('r'));
    expect(activeOf(s, id('st'))).toBe('a');
  });

  it('falls back when the active child leaves in a batch, past the others leaving with it', () => {
    const s = stackSeeded({ fallback: 'next' });
    s.moveNodes([id('a'), id('b')], id('r'));
    expect(activeOf(s, id('st'))).toBe('c');
  });

  it("'first' clears activeId, which shows the first child", () => {
    const s = stackSeeded({ fallback: 'first' });
    s.setActiveChild(id('st'), id('b'));
    s.unregisterNode(id('b'));
    expect(hasActiveKey(s, id('st'))).toBe(false);
  });

  it('leaves the stale activeId without the key', () => {
    const s = stackSeeded({});
    s.setActiveChild(id('st'), id('b'));
    s.unregisterNode(id('b'));
    expect(activeOf(s, id('st'))).toBe('b');
  });

  it('clears activeId when no visible tab is left to take it', () => {
    const s = stackSeeded({ fallback: 'next' });
    s.hideNode(id('b'));
    s.hideNode(id('c'));
    s.unregisterNode(id('a'));
    expect(hasActiveKey(s, id('st'))).toBe(false);
  });

  it('leaves activeId alone when an inactive child closes', () => {
    const s = stackSeeded({ fallback: 'next' });
    s.unregisterNode(id('c'));
    expect(activeOf(s, id('st'))).toBe('a');
  });

  it("falls back through a stack locked against 'arrange'", () => {
    const s = stackSeeded({ fallback: 'next' });
    s.setLock(id('st'), { arrange: true });
    s.unregisterNode(id('a'));
    expect(activeOf(s, id('st'))).toBe('b');
  });

  it('is part of the unregister transaction, so one undo step', () => {
    const s = stackSeeded({ fallback: 'next' });
    const rec = recordEvents(s, 'transaction.begin');
    const { undo } = bracketedHistory(s);
    s.unregisterNode(id('a'));
    expect(rec.of('transaction.begin')).toHaveLength(1);
    undo();
    expect(activeOf(s, id('st'))).toBe('a');
    expect(order(s, id('st'))).toEqual(['a', 'b', 'c']);
  });

  describe("'recent'", () => {
    it('records the previous tab when metadata changes host admission', () => {
      const stack = id('z');
      const store = seeded({ activeId: 'a', fallback: 'recent' }, ['c', 'a', 'b'], 'stack');
      store.showNode(stack);
      store.setMeta(id('c'), { enabled: false });
      const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]), {
        includeChild: (child) => child.meta?.enabled !== false,
      });
      host.setViewport({ w: 500, h: 400 });
      store.setMeta(id('a'), { enabled: false });
      store.setMeta(id('a'), { enabled: true });
      store.setMeta(id('c'), { enabled: true });
      store.hideNode(id('a'));

      expect(activeOf(store, stack)).toBe('b');
      host.destroy();
    });

    const visited = (...tabs: string[]) => {
      const s = stackSeeded({ fallback: 'recent' });
      for (const tab of tabs) s.setActiveChild(id('st'), id(tab));
      return s;
    };

    it('goes back through the tabs shown before, latest first', () => {
      const s = visited('b', 'a', 'c');
      s.unregisterNode(id('c'));
      expect(activeOf(s, id('st'))).toBe('a');
      s.hideNode(id('a'));
      expect(activeOf(s, id('st'))).toBe('b');
      // A hidden tab keeps its place, so showing it again makes it the one to go back to.
      s.showNode(id('a'));
      s.moveNode(id('b'), id('r'));
      expect(activeOf(s, id('st'))).toBe('a');
    });

    it('counts a tab shown by zoom, and the one zoom covered', () => {
      const s = stackSeeded({ fallback: 'recent' });
      const st = id('st');
      s.updateContainerConfig(st, { zoom: 'b' });
      expect(s.truth.getNode(st)?.container?.recentIds).toEqual(['a']);
      // The zoom stays open over it, so this shows nothing new.
      s.updateContainerConfig(st, { activeId: 'c' });
      expect(s.truth.getNode(st)?.container?.recentIds).toEqual(['a']);
      s.updateContainerConfig(st, { zoom: undefined, activeId: 'c' });
      s.hideNode(id('c'));
      expect(activeOf(s, st)).toBe('b');
    });

    it('counts the tab each page switch leaves, not one on the page it opens', () => {
      const s = seeded({ inner: { fallback: 'recent' } }, ['a', 'c', 'b'], 'paged-stack');
      const st = id('z');
      for (const tab of ['b', 'c']) s.patchPlacement(id(tab), { page: 1 });
      s.showNode(st);
      const strategy = pageStrategy(stackStrategy);
      const host = new ContainerHost(s, st, new Map([['paged-stack', strategy as never]]));
      const recent = () => s.truth.getNode(st)?.container?.recentIds;

      s.setActiveChild(st, id('b'));
      expect(recent()).toEqual(['a']);
      s.setActiveChild(st, id('a'));
      expect(recent()).toEqual(['b']);

      // The first tab drawn on a page nothing was selected on.
      s.setContainerState(st, { page: 1 });
      s.setActiveChild(st, id('a'));
      expect(recent()).toEqual(['c', 'b']);
      expect(() =>
        s.transact(() => {
          s.setActiveChild(st, id('b'));
          throw new Error('undo');
        }),
      ).toThrow('undo');
      expect(recent()).toEqual(['c', 'b']);
      host.destroy();
    });

    it('keeps a hidden tab’s previous visit while it is named but never drawn', () => {
      const store = seeded({ fallback: 'recent' }, ['a', 'b', 'c', 'd'], 'stack');
      const st = id('z');
      for (const tab of ['d', 'b', 'a']) store.setActiveChild(st, id(tab));
      store.hideNode(id('b'));
      store.setActiveChild(st, id('b'));
      store.setActiveChild(st, id('c'));
      store.showNode(id('b'));
      store.hideNode(id('a'));
      store.hideNode(id('c'));
      expect(activeOf(store, st)).toBe('b');
    });

    it('counts the implicit tab that a newly shown selection replaces', () => {
      const store = visited('b');
      const st = id('st');
      store.hideNode(id('c'));
      store.setActiveChild(st, id('c'));
      store.showNode(id('c'));
      store.hideNode(id('c'));
      expect(activeOf(store, st)).toBe('a');
    });

    it('starts a new history when recent fallback is re-enabled', () => {
      const store = visited('b', 'c');
      const st = id('st');
      store.updateContainerConfig(st, { fallback: 'next' });
      store.updateContainerConfig(st, { fallback: 'recent' });
      store.unregisterNode(id('c'));
      expect(store.truth.getNode(st)?.container?.recentIds).toBeUndefined();
      expect(shownChildren(store.truth, store.truth.getNode(st)!)).toEqual(new Set([id('a')]));
    });

    it('counts the implicit tab replaced by a drop at the front', () => {
      const store = stackSeeded({ fallback: 'recent', show: 'dropped', activeId: undefined });
      const st = id('st');
      store.updateContainerConfig(st, { activeId: undefined });
      store.moveNode(id('x'), st, 0);
      store.reorderInParent(id('b'), 1);
      store.unregisterNode(id('x'));
      expect(activeOf(store, st)).toBe('a');
    });

    it.each(['assigned', 'flowed'] as const)('counts visits made through the %s pager', (mode) => {
      const keys = mode === 'flowed' ? ['a', 'b', 'c'] : ['a', 'b', 'c', 'd'];
      const store = seeded({ mode, inner: { fallback: 'recent' } }, keys, 'paged-stack');
      const st = id('z');
      if (mode === 'assigned')
        for (const tab of keys.slice(1)) store.patchPlacement(id(tab), { page: 1 });
      store.showNode(st);
      const host = new ContainerHost(
        store,
        st,
        new Map([['paged-stack', pageStrategy(stackStrategy) as never]]),
      );
      host.setViewport({ w: 500, h: 400 });
      const displayed = () => [...host.layout().placements.keys()];
      const recent = () => store.truth.getNode(st)?.container?.recentIds;
      if (mode === 'flowed') {
        store.setActiveChild(st, id('b'));
        expect(displayed()).toEqual([id('b')]);
        host.command({ type: 'next' });
        expect(displayed()).toEqual([id('c')]);
        store.setActiveChild(st, id('a'));
        expect(recent()?.[0]).toBe('c');
      } else {
        store.setActiveChild(st, id('d'));
        store.setActiveChild(st, id('a'));
        host.command({ type: 'next' });
        expect(displayed()).toEqual([id('b')]);
        host.command({ type: 'prev' });
        store.setActiveChild(st, id('c'));
        store.hideNode(id('c'));
        expect(displayed()).toEqual([id('b')]);
      }
      host.destroy();
    });

    it('counts a zoom that opens an empty tab through its parent’s written config', () => {
      const st = id('st');
      const tray = id('tray');
      const store = new Store({
        collapsePolicy: ({ id: child, getNode }) =>
          child === tray &&
          (getNode(st)?.container?.config as { zoom?: NodeId } | undefined)?.zoom !== tray
            ? { extent: 20 }
            : null,
      });
      store.registerNode(
        createNode({ id: st, container: { strategyId: 'stack', config: { fallback: 'recent' } } }),
      );
      for (const name of ['a', 'b', 'tray']) {
        const node = createNode({
          id: id(name),
          parentId: st,
          ...(name === 'tray' ? { container: { strategyId: 'strip', config: {} } } : {}),
        });
        store.registerNode(node);
        store.showNode(node.id);
      }
      store.showNode(st);
      const host = new ContainerHost(store, st, new Map([['stack', stackStrategy as never]]));
      host.setViewport({ w: 500, h: 400 });
      store.updateContainerConfig(st, { zoom: tray });
      expect([...host.layout().placements.keys()]).toEqual([tray]);
      store.updateContainerConfig(st, { activeId: id('b') });
      store.hideNode(tray);
      expect(activeOf(store, st)).toBe('a');
      host.destroy();
    });

    it('records the view used for selection with two filtered stack hosts', () => {
      const store = stackSeeded({ fallback: 'recent' });
      const st = id('st');
      const registry = new Map([['stack', stackStrategy as never]]);
      const first = new ContainerHost(store, st, registry, {
        includeChild: (child) => child.id !== id('c'),
      });
      const second = new ContainerHost(store, st, registry, {
        includeChild: (child) => child.id === id('c'),
      });
      first.setViewport({ w: 500, h: 400 });
      second.setViewport({ w: 400, h: 300 });

      store.setActiveChild(st, id('b'));

      expect([...first.layout().placements.keys()]).toEqual([id('b')]);
      expect([...second.layout().placements.keys()]).toEqual([id('c')]);
      expect(store.truth.getNode(st)?.container?.recentIds).toEqual([id('a')]);
      first.destroy();
      second.destroy();
    });

    it('records the host whose pager command changed the displayed tab', () => {
      const st = id('z');
      const store = seeded({ inner: { fallback: 'recent' } }, ['a', 'b', 'c', 'd'], 'paged-stack');
      store.showNode(st);
      for (const tab of ['b', 'd']) store.patchPlacement(id(tab), { page: 1 });
      const registry = new Map([['paged-stack', pageStrategy(stackStrategy) as never]]);
      const first = new ContainerHost(store, st, registry, {
        includeChild: (child) => ['a', 'b'].includes(child.id),
      });
      const second = new ContainerHost(store, st, registry, {
        includeChild: (child) => ['c', 'd'].includes(child.id),
      });
      first.setViewport({ w: 500, h: 400 });
      second.setViewport({ w: 400, h: 300 });

      first.command({ type: 'next' });

      expect([...first.layout().placements.keys()]).toEqual([id('b')]);
      expect(store.truth.getNode(st)?.container?.recentIds).toEqual([id('a')]);
      first.destroy();
      second.destroy();
    });

    it('records a selected mounted arrival when it first appears', () => {
      const store = stackSeeded({ fallback: 'recent', show: 'dropped' });
      const st = id('st');
      const tab = id('mounted');
      store.registerNode(createNode({ id: tab, parentId: id('r') }));
      store.moveNode(tab, st);
      expect(activeOf(store, st)).toBe(tab);
      expect(store.truth.getNode(st)?.container?.recentIds).toBeUndefined();
      store.showNode(tab);
      expect(store.truth.getNode(st)?.container?.recentIds).toEqual([id('a')]);
    });

    it('counts visits caused by changing a tab’s assigned page', () => {
      const st = id('z');
      const store = seeded({ inner: { fallback: 'recent' } }, ['a', 'b'], 'paged-stack');
      store.showNode(st);
      const host = new ContainerHost(
        store,
        st,
        new Map([['paged-stack', pageStrategy(stackStrategy) as never]]),
      );
      host.setViewport({ w: 500, h: 400 });
      store.patchPlacement(id('a'), { page: 1 });
      expect([...host.layout().placements.keys()]).toEqual([id('b')]);
      expect(store.truth.getNode(st)?.container?.recentIds).toEqual([id('a')]);
      host.destroy();
    });

    it('counts the first tab a stack with no activeId was showing', () => {
      const s = stackSeeded({ fallback: 'recent', activeId: undefined });
      s.setActiveChild(id('st'), id('c'));
      s.setActiveChild(id('st'), id('b'));
      s.unregisterNode(id('c'));
      s.unregisterNode(id('b'));
      expect(activeOf(s, id('st'))).toBe('a');
    });

    it('goes back from a tab a drop selected, and forgets one that left', () => {
      const s = stackSeeded({ fallback: 'recent', show: 'dropped' });
      s.setActiveChild(id('st'), id('b'));
      s.moveNode(id('x'), id('st'));
      s.moveNodes([id('b')], id('r'));
      s.updateContainerConfig(id('st'), { show: undefined });
      s.moveNode(id('b'), id('st'));
      s.unregisterNode(id('x'));
      expect(activeOf(s, id('st'))).toBe('a');
    });

    it('leaves the stale activeId while no other tab has been shown', () => {
      const s = visited();
      s.unregisterNode(id('a'));
      expect(activeOf(s, id('st'))).toBe('a');
    });

    it('goes back to the group that took the slot of a tab shown before', () => {
      const s = visited('b', 'c');
      s.splitInto(id('x'), id('b'), { id: id('split'), axis: 'x', edge: 'end' });
      s.unregisterNode(id('c'));
      expect(activeOf(s, id('st'))).toBe('split');
    });

    it('focuses the tab it shows', () => {
      const s = visited('b', 'a', 'c');
      s.focusNode(id('c'));
      s.unregisterNode(id('c'));
      expect(s.truth.focusedId).toBe('a');
    });

    it('takes the order back with a failed operation, and keeps it out of snapshots', () => {
      const s = visited('b');
      expect(() =>
        s.transact(() => {
          s.setActiveChild(id('st'), id('c'));
          s.setActiveChild(id('st'), id('b'));
          throw new Error('stop');
        }),
      ).toThrow('stop');
      const restored = deserialize(serialize(s));
      s.unregisterNode(id('b'));
      expect(activeOf(s, id('st'))).toBe('a');
      restored.unregisterNode(id('b'));
      expect(activeOf(restored, id('st'))).toBe('b');
    });
  });

  it('traces the fallback', () => {
    const s = stackSeeded({ fallback: 'next' });
    const t = captureTrace('store');
    s.unregisterNode(id('a'));
    expect(t.matching(/fallback: a → b in st \(next, unregistered\)/)).toHaveLength(1);
  });
});

it.each([false, true])(
  'keeps the latest deferred registration selected (reverse show order: %s)',
  async (reverse) => {
    const store = stackSeeded({ show: 'dropped' });
    const stack = id('st');
    const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]), {
      includeChild: (child) => child.lifecycle.state === 'visible',
    });
    await Promise.resolve();
    const panes = [id('m'), id('n')];
    for (const pane of panes) store.registerNode(createNode({ id: pane, parentId: stack }));
    for (const pane of reverse ? [...panes].reverse() : panes) store.showNode(pane);
    expect(activeOf(store, stack)).toBe('n');
    host.destroy();
  },
);

describe.each([true, false])('shared stack policies (plain first: %s)', (plainFirst) => {
  it.each(['arrival', 'update', 'reconcile'] as const)(
    'honors the drawing view on %s',
    async (how) => {
      const previous = {
        show: 'dropped',
        activeId: 'a',
        inner: how === 'arrival' ? {} : { show: 'dropped' },
      };
      const store = stackSeeded(previous);
      const stack = id('st');
      const strategies = [stackStrategy, floatingStrategy(stackStrategy)];
      if (!plainFirst) strategies.reverse();
      const hosts = strategies.map(
        (strategy) =>
          new ContainerHost(store, stack, new Map([['stack', strategy as never]]), {
            includeChild: (child) => child.lifecycle.state === 'visible',
          }),
      );
      await Promise.resolve();
      const pane = id('n');
      store.registerNode(createNode({ id: pane, parentId: stack, placement: { floating: true } }));
      if (how === 'update') store.updateContainerConfig(stack, { activeId: 'b' });
      if (how === 'reconcile')
        reconcileContainerConfig(store, stack, { ...previous, activeId: 'b' }, previous);
      store.showNode(pane);
      expect(activeOf(store, stack)).toBe(how === 'arrival' ? pane : 'b');
      for (const host of hosts) host.destroy();
    },
  );
});
it.each([false, true])('preserves opaque stack options during selection (nested: %s)', (nested) => {
  const store = stackSeeded({});
  const parent = id('st');
  const host = new ContainerHost(
    store,
    parent,
    new Map([['stack', (nested ? floatingStrategy(stackStrategy) : stackStrategy) as never]]),
  );
  class Options {
    #size = 36;
    get headerSize() {
      return this.#size;
    }
    show = 'dropped';
    fallback = 'next';
  }
  const options = new Options();
  const declaration = nested ? { inner: options } : options;
  store.updateContainerConfig(parent, declaration);
  store.setActiveChild(parent, id('b'));
  const read = () => {
    const config = store.truth.getNode(parent)?.container?.config;
    return nested ? (config as { inner: unknown }).inner : config;
  };
  expect(read()).toEqual({ activeId: 'b', headerSize: 36, show: 'dropped', fallback: 'next' });
  reconcileContainerConfig(store, parent, declaration, declaration);
  expect(read()).toMatchObject({ activeId: 'b' });
  store.moveNode(id('x'), parent);
  expect(read()).toMatchObject({ activeId: 'x', headerSize: 36 });
  store.hideNode(id('x'));
  expect(read()).toMatchObject({ activeId: 'c', headerSize: 36 });
  host.destroy();
});

describe.each([false, true])('flowed stack selection (wrapped: %s)', (wrapped) => {
  function setup(options: Record<string, unknown>, keys: string[]) {
    const pager = pageStrategy(stackStrategy);
    const config = { mode: 'flowed', inner: options };
    const store = seeded(wrapped ? { inner: config } : config, keys, 'paged-stack');
    const parent = id('z');
    store.showNode(parent);
    store.registerNode(
      createNode({ id: id('outside'), container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(id('outside'));
    const host = new ContainerHost(
      store,
      parent,
      new Map([['paged-stack', (wrapped ? floatingStrategy(pager) : pager) as never]]),
    );
    host.setViewport({ w: 500, h: 400 });
    return { store, host, parent, displayed: () => [...host.layout().placements.keys()] };
  }

  it.each(['move', 'stack', 'register'] as const)('shows the tab arriving by %s', async (how) => {
    const { store, host, parent, displayed } = setup({ fallback: 'recent', show: 'dropped' }, [
      'a',
    ]);
    expect(displayed()).toEqual([id('a')]);
    await Promise.resolve();
    const pane = id('n');
    if (how === 'register') {
      store.registerNode(createNode({ id: pane, parentId: parent }));
      store.showNode(pane);
    } else {
      store.registerNode(createNode({ id: pane, parentId: id('outside') }));
      store.showNode(pane);
      if (how === 'move') store.moveNode(pane, parent);
      else store.stackNodes(pane, id('a'), { id: id('unused') });
    }
    expect(displayed()).toEqual([pane]);
    expect(store.truth.getNode(parent)?.container?.recentIds).toEqual([id('a')]);
    host.destroy();
  });

  it.each([
    ['first', 'hide', 'a'],
    ['next', 'move', 'c'],
    ['recent', 'unregister', 'a'],
  ] as const)('shows the %s fallback after %s', (fallback, how, expected) => {
    const { store, host, parent, displayed } = setup({ fallback }, ['a', 'b', 'c']);
    store.setActiveChild(parent, id('a'));
    store.setActiveChild(parent, id('b'));
    expect(displayed()).toEqual([id('b')]);
    const leave = () => {
      if (how === 'hide') store.hideNode(id('b'));
      else if (how === 'move') store.moveNode(id('b'), id('outside'));
      else store.unregisterNode(id('b'));
    };
    const before = store.truth.getNode(parent)?.container;
    expect(() =>
      store.transact(() => {
        leave();
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    expect(store.truth.getNode(parent)?.container).toEqual(before);
    expect(displayed()).toEqual([id('b')]);
    const node = store.truth.getNode(parent)!;
    const leaves = (pane: NodeId) => pane === id('b');
    const projection = projectContainerDeparture(
      store.truth,
      (pane) => store.truth.getNode(pane),
      node,
      node.container!.childOrder.filter((pane) => !leaves(pane)),
      new Set([id('b')]),
      leaves,
    );
    leave();
    expect(displayed()).toEqual([id(expected)]);
    const live = store.truth.getNode(parent)?.container;
    expect(live?.config).toEqual(projection.config);
    expect(live?.state).toEqual(projection.state);
    expect(live?.recentIds).toEqual(projection.recentIds);
    host.destroy();
  });
});
