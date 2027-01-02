import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { floatingStrategy } from './layout/floating.js';
import { stackStrategy } from './layout/stack.js';
import { asNodeId, type NodeId } from './node.js';
import { Store } from './store/index.js';
import { type BindingRehomeOptions, REHOME_NESTED_BINDINGS } from './store/options.js';
import { recordEvents } from './test-utils/record-events.js';

function add(
  store: Store,
  name: string,
  parentId?: NodeId,
  container?: NonNullable<Parameters<typeof createNode>[0]['container']>,
) {
  const id = asNodeId(name);
  store.registerNode(createNode({ id, parentId, ...(container ? { container } : {}) }));
  store.showNode(id);
  return id;
}

describe('Store lifecycle departures', () => {
  it.each(['move', 'batch', 'unregister'] as const)(
    'keeps the drawn tab when %s removes a hidden configured tab',
    (operation) => {
      const store = new Store();
      const stack = add(store, 'stack', undefined, { strategyId: 'stack', config: {} });
      const target = add(store, 'target', undefined, { strategyId: 'strip', config: {} });
      const first = add(store, 'first', stack);
      add(store, 'second', stack);
      const hidden = add(store, 'hidden', stack);
      store.hideNode(hidden);
      store.updateContainerConfig(stack, { activeId: hidden, fallback: 'prev' });
      const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]));
      host.setViewport({ w: 300, h: 180 });
      try {
        expect([...host.layout().placements.keys()]).toEqual([first]);
        if (operation === 'move') store.moveNode(hidden, target);
        else if (operation === 'batch') store.moveNodes([hidden], target);
        else store.unregisterNode(hidden);
        expect([...host.layout().placements.keys()]).toEqual([first]);
      } finally {
        host.destroy();
      }
    },
  );

  it('keeps the selection of a mounted tab returned by its departure hook', () => {
    const store = new Store();
    const stack = add(store, 'stack', undefined, { strategyId: 'stack', config: {} });
    const target = add(store, 'target', undefined, { strategyId: 'strip', config: {} });
    add(store, 'first', stack);
    const mounted = asNodeId('mounted');
    store.registerNode(createNode({ id: mounted, parentId: stack }));
    store.updateContainerConfig(stack, { activeId: mounted, fallback: 'prev' });
    store.setContainerState(stack, {});
    const host = new ContainerHost(
      store,
      stack,
      new Map([
        [
          'stack',
          {
            ...stackStrategy,
            depart: (id: NodeId, state: unknown) => {
              store.moveNode(id, stack);
              return state;
            },
          } as never,
        ],
      ]),
    );
    host.setViewport({ w: 300, h: 180 });
    try {
      host.layout();
      store.moveNode(mounted, target);
      expect(store.truth.getParent(mounted)?.id).toBe(stack);
      expect(store.truth.getContainerView(stack)?.config).toMatchObject({ activeId: mounted });
      store.showNode(mounted);
      expect([...host.layout().placements.keys()]).toEqual([mounted]);
    } finally {
      host.destroy();
    }
  });

  it.each(['move', 'batch'] as const)(
    'keeps the selected tab when %s removes a floating pane',
    (operation) => {
      const store = new Store();
      const stack = add(store, 'floating stack', undefined, {
        strategyId: 'floating-stack',
        config: { inner: { activeId: asNodeId('floating'), fallback: 'next' } },
      });
      add(store, 'a', stack);
      const floating = add(store, 'floating', stack);
      store.patchPlacement(floating, { floating: true });
      add(store, 'b', stack);
      const target = add(store, 'target', undefined, { strategyId: 'strip', config: {} });
      const host = new ContainerHost(
        store,
        stack,
        new Map([['floating-stack', floatingStrategy(stackStrategy) as never]]),
      );
      try {
        if (operation === 'move') store.moveNode(floating, target);
        else store.moveNodes([floating], target);
        expect(store.truth.getContainerView(stack)?.config).toMatchObject({
          inner: { activeId: floating },
        });
      } finally {
        host.destroy();
      }
    },
  );

  it.each(['move', 'batch'] as const)(
    'hands off focus after a %s under a hidden ancestor',
    (operation) => {
      const store = new Store();
      const strip = { strategyId: 'strip', config: {} };
      const source = add(store, 'source', undefined, strip);
      const hidden = add(store, 'hidden', undefined, strip);
      const target = add(store, 'target', hidden, strip);
      const focusable = (name: string) => {
        const id = asNodeId(name);
        store.registerNode(createNode({ id, parentId: source, focus: true }));
        store.showNode(id);
        return id;
      };
      const pane = focusable('pane');
      const successor = focusable('successor');
      store.focusNode(pane);
      store.hideNode(hidden);
      if (operation === 'move') store.moveNode(pane, target);
      else store.moveNodes([pane], target);

      expect(store.truth.getParent(pane)?.id).toBe(target);
      expect(store.truth.getNode(pane)?.focus?.state).toBe('blurred');
      expect(store.truth.getNode(target)?.container?.lastFocusedId).toBeUndefined();
      expect(store.truth.focusedId).toBe(successor);
    },
  );

  it.each(['unregister', 'move', 'batch'] as const)(
    'allows %s when the auto-unsplit survivor has already been destroyed',
    (operation) => {
      const store = new Store();
      const strip = { strategyId: 'strip', config: {} };
      const root = add(store, 'root', undefined, strip);
      const group = add(store, 'group', root, { ...strip, autoUnsplit: true });
      const target = add(store, 'target', undefined, strip);
      const leaving = add(store, 'leaving', group);
      const survivor = add(store, 'survivor', group);
      store.truth.getNode(survivor)?.lifecycle.send('destroy');

      if (operation === 'unregister') store.unregisterNode(leaving);
      else if (operation === 'move') store.moveNode(leaving, target);
      else store.moveNodes([leaving], target);

      expect(store.truth.getParent(leaving)?.id).toBe(
        operation === 'unregister' ? undefined : target,
      );
      expect(store.truth.getContainerView(group)?.childOrder).toEqual([survivor]);
      expect(store.truth.getParent(survivor)?.id).toBe(group);
    },
  );

  it.each(['stack', 'split'] as const)(
    'allows a %s around the source group when the survivor is destroyed',
    (operation) => {
      const store = new Store();
      const strip = { strategyId: 'strip', config: {} };
      const root = add(store, 'root', undefined, strip);
      const group = add(store, 'group', root, { ...strip, autoUnsplit: true });
      const leaving = add(store, 'leaving', group);
      const survivor = add(store, 'survivor', group);
      const wrapper = asNodeId('wrapper');
      const wrap = () =>
        operation === 'stack'
          ? store.stackNodes(leaving, group, { id: wrapper })
          : store.splitInto(leaving, group, { id: wrapper, axis: 'x', edge: 'end' });

      expect(wrap).toThrow(expect.objectContaining({ code: 'wrap-coalesces-source-parent' }));
      expect(store.truth.getParent(leaving)?.id).toBe(group);
      store.truth.getNode(survivor)?.lifecycle.send('destroy');
      wrap();
      expect(store.truth.getParent(group)?.id).toBe(wrapper);
      expect(store.truth.getParent(leaving)?.id).toBe(wrapper);
    },
  );

  it('rejects new pins on destroyed children and accepts an existing pin in place', () => {
    const store = new Store();
    const root = add(store, 'root', undefined, { strategyId: 'strip', config: {} });
    const free = add(store, 'free', root);
    const pinned = add(store, 'pinned', root);
    store.setPinned(pinned);
    for (const id of [free, pinned]) store.truth.getNode(id)?.lifecycle.send('destroy');

    for (const at of [undefined, 0, 1]) {
      expect(() => store.setPinned(free, at)).toThrow(
        expect.objectContaining({ code: 'move-source-unavailable' }),
      );
    }
    expect(store.truth.getPinnedIndex(free)).toBeNull();
    expect(() => store.setPinned(pinned, 1)).not.toThrow();
    expect(store.truth.getPinnedIndex(pinned)).toBe(1);
  });

  it('refuses to reorder or clear a grid cell on a destroyed pane', () => {
    const store = new Store();
    const root = add(store, 'root', undefined, { strategyId: 'grid', config: {} });
    const pane = add(store, 'pane', root);
    const peer = add(store, 'peer', root);
    const cell = { col: 1, row: 0 };
    store.patchPlacement(pane, { cell });
    store.truth.getNode(pane)?.lifecycle.send('destroy');
    expect(() => store.reorderInParent(pane, 1)).toThrow(
      expect.objectContaining({ code: 'move-source-unavailable' }),
    );
    expect(store.truth.getContainerView(root)?.childOrder).toEqual([pane, peer]);
    expect(store.truth.getPlacement(pane).cell).toEqual(cell);
  });

  it.each([1, 2])('reports a pinned pane’s actual slots when removing its sibling (%s)', (slot) => {
    const store = new Store();
    const strip = { strategyId: 'strip', config: {} };
    const source = add(store, 'source', undefined, strip);
    const target = add(store, 'target', undefined, strip);
    const leaving = add(store, 'leaving', source);
    const pinned = add(store, 'pinned', source);
    add(store, 'other', source);
    store.setPinned(pinned, slot);
    const events = recordEvents(store, 'node.reordered');
    store.moveNode(leaving, target);

    expect(events.of('node.reordered').filter(({ id }) => id === pinned)).toEqual(
      slot === 1 ? [] : [{ id: pinned, parentId: source, fromIndex: 2, toIndex: 1 }],
    );
    expect(store.truth.getPinnedIndex(pinned)).toBe(1);
  });
  it.each(['hide', 'move', 'batch'] as const)(
    'falls back from the visible stack selection after a %s with a stale active ID',
    (departure) => {
      const store = new Store();
      const a = asNodeId('a');
      const stack = add(store, 'stack', undefined, {
        strategyId: 'stack',
        config: { activeId: a },
      });
      const to = add(store, 'to', undefined, { strategyId: 'strip', config: {} });
      add(store, 'a', stack);
      const b = add(store, 'b', stack);
      const c = add(store, 'c', stack);
      const d = add(store, 'd', stack);
      store.unregisterNode(a);
      expect(store.getContainerView(stack)?.config).toMatchObject({ activeId: a });
      store.updateContainerConfig(stack, { fallback: 'next' });

      if (departure === 'hide') store.hideNode(b);
      else if (departure === 'move') store.moveNode(b, to);
      else store.moveNodes([b, c], to);

      expect(store.getContainerView(stack)?.config).toMatchObject({
        activeId: departure === 'batch' ? d : c,
      });
    },
  );

  it('keeps the hide fallback when a transition listener removes the tab', () => {
    const store = new Store();
    const stack = add(store, 'stack', undefined, { strategyId: 'stack', config: {} });
    add(store, 'a', stack);
    const b = add(store, 'b', stack);
    const c = add(store, 'c', stack);
    store.updateContainerConfig(stack, { activeId: b, fallback: 'next' });
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === b && machine === 'lifecycle' && to === 'hidden') store.unregisterNode(b);
    });

    store.hideNode(b);

    expect(store.getContainerView(stack)?.config).toMatchObject({ activeId: c });
  });

  it.each([
    ['prev', 'b'],
    ['next', 'b'],
    ['first', undefined],
  ] as const)(
    'selects another tab with fallback %s when the one removed was never shown',
    async (fallback, expected) => {
      const store = new Store();
      const stack = add(store, 'stack', undefined, { strategyId: 'stack', config: {} });
      add(store, 'a', stack);
      const selected = add(store, 'b', stack);
      store.updateContainerConfig(stack, { activeId: selected, fallback, show: 'dropped' });
      await Promise.resolve();
      const unshown = asNodeId('unshown');
      store.registerNode(createNode({ id: unshown, parentId: stack }));
      expect(store.truth.getContainerView(stack)?.config).toMatchObject({ activeId: unshown });

      store.unregisterNode(unshown);

      const config = store.truth.getContainerView(stack)?.config as { activeId?: string };
      expect(config.activeId).toBe(expected);
    },
  );

  it('keeps the selected tab when a tab that was never shown or selected is removed', () => {
    const store = new Store();
    const stack = add(store, 'stack', undefined, { strategyId: 'stack', config: {} });
    add(store, 'a', stack);
    const selected = add(store, 'b', stack);
    store.updateContainerConfig(stack, { activeId: selected, fallback: 'prev' });
    const unshown = asNodeId('unshown');
    store.registerNode(createNode({ id: unshown, parentId: stack }));

    store.unregisterNode(unshown);

    expect(store.truth.getContainerView(stack)?.config).toMatchObject({ activeId: selected });
  });

  it('shows a tab that is still there when a listener rejects the one that arrived', async () => {
    const store = new Store();
    const stack = add(store, 'stack', undefined, { strategyId: 'stack', config: {} });
    add(store, 'a', stack);
    const selected = add(store, 'b', stack);
    const rejected = asNodeId('rejected');
    store.updateContainerConfig(stack, { activeId: selected, fallback: 'prev', show: 'dropped' });
    await Promise.resolve();
    store.events.on('node.registered', ({ id }) => {
      if (id === rejected) store.unregisterNode(id);
    });

    store.registerNode(createNode({ id: rejected, parentId: stack }));

    expect(store.truth.getNode(rejected)).toBeUndefined();
    expect(store.truth.getContainerView(stack)?.childOrder).toEqual([asNodeId('a'), selected]);
  });

  it.each(['unregister', 'move', 'batch'] as const)(
    'promotes the surviving pane on %s before a listener destroys the parent it joins',
    (operation) => {
      const store = new Store();
      const strip = { strategyId: 'strip', config: {} };
      const root = add(store, 'root', undefined, strip);
      const target = add(store, 'target', undefined, strip);
      const group = add(store, 'group', root, { ...strip, autoUnsplit: true });
      const departing = add(store, 'departing', group);
      const survivor = add(store, 'survivor', group);
      store.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === survivor && machine === 'transit' && to === 'releasing') {
          store.truth.getNode(root)?.lifecycle.send('destroy');
        }
      });

      if (operation === 'unregister') store.unregisterNode(departing);
      else if (operation === 'move') store.moveNode(departing, target);
      else store.moveNodes([departing], target);

      expect(store.truth.getParent(departing)?.id).toBe(
        operation === 'unregister' ? undefined : target,
      );
      expect(store.truth.getNode(root)?.lifecycle.state).toBe('destroyed');
      expect(store.truth.getNode(group)).toBeUndefined();
      expect(store.truth.getParent(survivor)?.id).toBe(root);
      expect(store.truth.getNode(survivor)?.membership?.transit.state).toBe('idle');
    },
  );

  it('finishes nested teardown before a release listener destroys the second rehome target', () => {
    const store = new Store();
    const strip = { strategyId: 'strip', config: {} };
    const outer = add(store, 'outer', undefined, strip);
    const first = add(store, 'first', outer, strip);
    const second = add(store, 'second', outer, strip);
    const firstTarget = add(store, 'first target', undefined, strip);
    const secondTarget = add(store, 'second target', undefined, strip);
    const one = add(store, 'one', first);
    const two = add(store, 'two', second);
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === two && machine === 'transit' && to === 'releasing') {
        store.truth.getNode(secondTarget)?.lifecycle.send('destroy');
      }
    });
    const opts: BindingRehomeOptions = {
      [REHOME_NESTED_BINDINGS]: new Map([
        [first, { to: firstTarget, owned: new Set() }],
        [second, { to: secondTarget, owned: new Set() }],
      ]),
    };

    store.unregisterNode(outer, opts);

    expect(store.truth.getNode(secondTarget)?.lifecycle.state).toBe('destroyed');
    expect(store.truth.getParent(one)?.id).toBe(firstTarget);
    expect(store.truth.getParent(two)?.id).toBe(secondTarget);
    for (const id of [outer, first, second]) expect(store.truth.getNode(id)).toBeUndefined();
    expect(store.truth.getNode(two)?.membership?.transit.state).toBe('idle');
  });

  it.each(['raise', 'blur'] as const)(
    'keeps focus on the successor when a %s listener reopens the hidden pane',
    (heard) => {
      const store = new Store();
      const root = add(store, 'root', undefined, {
        strategyId: 'strip',
        config: { raise: 'focus' },
      });
      const [a, b, c] = ['a', 'b', 'c'].map((name) => {
        const id = asNodeId(name);
        store.registerNode(createNode({ id, parentId: root, focus: true }));
        store.showNode(id);
        return id;
      }) as [NodeId, NodeId, NodeId];
      store.focusNode(a);
      store.setChildOrder(root, [a, b, c]);
      const events = recordEvents(store, 'focus.successor');
      if (heard === 'raise') {
        store.events.on('transaction.begin', ({ label }) => {
          if (label === 'raise') store.showNode(a);
        });
      } else {
        store.events.on('node.transitioned', ({ id, machine, to }) => {
          if (id === a && machine === 'focus' && to === 'blurred') store.showNode(a);
        });
      }

      store.hideNode(a);

      expect(store.truth.getNode(a)?.lifecycle.state).toBe('visible');
      expect(store.focusedId).toBe(b);
      expect(events.of('focus.successor')).toEqual([{ from: a, to: b, reason: 'hidden' }]);
    },
  );

  it.each(['move', 'batch'] as const)(
    'finishes a %s before a release listener locks the destination, and refuses the next',
    (operation) => {
      const store = new Store();
      const strip = { strategyId: 'strip', config: {} };
      const source = add(store, 'source', undefined, strip);
      const target = add(store, 'target', undefined, strip);
      const tab = add(store, 'tab', source);
      const next = add(store, 'next', source);
      store.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === tab && machine === 'transit' && to === 'releasing') {
          store.setLock(target, { accept: true });
        }
      });

      const transfer = (id: NodeId) =>
        operation === 'move' ? store.moveNode(id, target) : store.moveNodes([id], target);
      transfer(tab);
      expect(() => transfer(next)).toThrow(
        expect.objectContaining({ code: 'locked', axis: 'accept' }),
      );
      expect(store.truth.getParent(tab)?.id).toBe(target);
      expect(store.truth.getParent(next)?.id).toBe(source);
    },
  );

  it('selects no tab in a strip that a batch move listener turns into a stack', () => {
    const store = new Store();
    const source = add(store, 'source', undefined, {
      strategyId: 'strip',
      config: { fallback: 'next' },
    });
    const target = add(store, 'target', undefined, { strategyId: 'strip', config: {} });
    const moved = add(store, 'a', source);
    const next = add(store, 'b', source);
    const last = add(store, 'c', source);
    store.events.on('node.moved', ({ id }) => {
      if (id === moved) store.setStrategy(source, 'stack');
    });

    store.moveNodes([moved], target);

    expect(store.truth.getNode(source)?.container).toMatchObject({
      strategyId: 'stack',
      childOrder: [next, last],
      config: { fallback: 'next' },
    });
    expect(store.getContainerView(source)?.config).not.toHaveProperty('activeId');
  });

  it.each(['destroy', 'move'] as const)(
    'hands off focus by the built-in rule when a successor policy tries to %s the pane',
    (attempt) => {
      const target = asNodeId('target');
      const store = new Store({
        successorPolicy: ({ store, departing }) => {
          if (attempt === 'destroy') store.truth.getNode(departing)?.lifecycle.send('destroy');
          else store.moveNode(departing, target);
          return null;
        },
      });
      const strip = { strategyId: 'strip', config: {} };
      const source = add(store, 'source', undefined, strip);
      add(store, 'target', undefined, strip);
      const [focused, next] = ['focused', 'next'].map((name) => {
        const id = asNodeId(name);
        store.registerNode(createNode({ id, parentId: source, focus: true }));
        store.showNode(id);
        return id;
      }) as [NodeId, NodeId];
      store.focusNode(focused);
      const events = recordEvents(store, 'focus.successor');
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

      store.hideNode(focused);

      expect(logged).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ code: 'policy-mutation' }),
      );
      logged.mockRestore();
      expect(store.truth.getNode(focused)?.lifecycle.state).toBe('hidden');
      expect(store.truth.getParent(focused)?.id).toBe(source);
      expect(store.focusedId).toBe(next);
      expect(events.of('focus.successor')).toEqual([{ from: focused, to: next, reason: 'hidden' }]);
    },
  );

  it('applies hide fallback to the stack that showed a reparented pane', () => {
    const store = new Store();
    const a = asNodeId('a');
    const from = add(store, 'from', undefined, {
      strategyId: 'stack',
      config: { activeId: a, fallback: 'next' },
    });
    const to = add(store, 'to', undefined, { strategyId: 'stack', config: { fallback: 'next' } });
    add(store, 'a', from);
    const b = add(store, 'b', from);
    const c = add(store, 'c', to);
    const d = add(store, 'd', to);
    store.events.on('node.transitioned', ({ id, machine, to: state }) => {
      if (id === a && machine === 'lifecycle' && state === 'hidden') store.moveNode(a, to, 0);
    });

    store.hideNode(a);

    expect(store.truth.getParent(a)?.id).toBe(to);
    expect(store.getContainerView(from)?.config).toMatchObject({ activeId: b });
    expect(store.getContainerView(to)?.config).toEqual({ fallback: 'next' });
    store.reorderInParent(d, 0);
    expect(store.getContainerView(to)?.childOrder).toEqual([d, a, c]);
    expect(store.getContainerView(to)?.config).toEqual({ fallback: 'next' });
  });

  it('keeps a survivor in its group when the promotion destination is destroyed', () => {
    const store = new Store();
    const root = add(store, 'root', undefined, { strategyId: 'strip', config: {} });
    const group = add(store, 'group', root, {
      strategyId: 'strip',
      config: {},
      autoUnsplit: true,
    });
    const a = add(store, 'a', group);
    const b = add(store, 'b', group);
    store.truth.getNode(root)?.lifecycle.send('destroy');
    expect(store.truth.getNode(root)?.lifecycle.state).toBe('destroyed');

    expect(() => store.unregisterNode(a)).not.toThrow();

    expect(store.truth.getNode(a)).toBeUndefined();
    expect(store.getContainerView(group)?.childOrder).toEqual([b]);
    expect(store.truth.getParent(b)?.id).toBe(group);
  });
});
