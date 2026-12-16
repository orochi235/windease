import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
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

  it('restores the previous selection when a mounted tab is rejected', async () => {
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

    expect(store.getContainerView(stack)?.config).toMatchObject({ activeId: selected });
    expect(store.getNodeTruth(rejected)).toBeUndefined();
  });

  it.each(['unregister', 'move', 'batch'] as const)(
    'finishes %s when a late refusal prevents promoting the surviving pane',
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
          store.getNodeTruth(root)?.lifecycle.send('destroy');
        }
      });

      if (operation === 'unregister') store.unregisterNode(departing);
      else if (operation === 'move') store.moveNode(departing, target);
      else store.moveNodes([departing], target);

      expect(store.getParentTruth(departing)?.id).toBe(
        operation === 'unregister' ? undefined : target,
      );
      expect(store.getParentTruth(survivor)?.id).toBe(group);
      expect(store.getNodeTruth(survivor)?.membership?.transit.state).toBe('idle');
    },
  );

  it('finishes nested teardown after a second rehome target disappears during release', () => {
    const store = new Store();
    const strip = { strategyId: 'strip', config: {} };
    const outer = add(store, 'outer', undefined, strip);
    const first = add(store, 'first', outer, strip);
    const second = add(store, 'second', outer, strip);
    const firstTarget = add(store, 'first target', undefined, strip);
    const secondTarget = add(store, 'second target', undefined, strip);
    const saved = add(store, 'saved', first);
    const lost = add(store, 'lost', second);
    const transit = store.getNodeTruth(lost)?.membership?.transit;
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === lost && machine === 'transit' && to === 'releasing') {
        store.getNodeTruth(secondTarget)?.lifecycle.send('destroy');
      }
    });
    const opts: BindingRehomeOptions = {
      [REHOME_NESTED_BINDINGS]: new Map([
        [first, { to: firstTarget, owned: new Set() }],
        [second, { to: secondTarget, owned: new Set() }],
      ]),
    };

    store.unregisterNode(outer, opts);

    expect(store.getParentTruth(saved)?.id).toBe(firstTarget);
    for (const id of [outer, first, second, lost]) expect(store.getNodeTruth(id)).toBeUndefined();
    expect(transit?.state).toBe('idle');
  });

  it.each(['reopen', 'redirect'] as const)(
    'handles %s while handing off focus from a hidden pane',
    (operation) => {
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
      if (operation === 'reopen') {
        store.events.on('transaction.begin', ({ label }) => {
          if (label === 'raise') store.showNode(a);
        });
      } else {
        store.events.on('node.transitioned', ({ id, machine, to }) => {
          if (id === a && machine === 'focus' && to === 'blurred') {
            store.showNode(a);
            store.focusNode(b);
          }
        });
      }

      store.hideNode(a);

      expect(store.focusedId).toBe(operation === 'reopen' ? a : b);
      expect(events.of('focus.successor')).toEqual(
        operation === 'reopen' ? [] : [{ from: a, to: b, reason: 'hidden' }],
      );
    },
  );

  it.each(['move', 'batch'] as const)(
    'refuses a %s when a release listener locks the destination',
    (operation) => {
      const store = new Store();
      const strip = { strategyId: 'strip', config: {} };
      const source = add(store, 'source', undefined, strip);
      const target = add(store, 'target', undefined, strip);
      const tab = add(store, 'tab', source);
      store.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === tab && machine === 'transit' && to === 'releasing') {
          store.setLock(target, { accept: true });
        }
      });

      const transfer = () =>
        operation === 'move' ? store.moveNode(tab, target) : store.moveNodes([tab], target);
      expect(transfer).toThrow(expect.objectContaining({ code: 'locked', axis: 'accept' }));
      expect(store.getParentTruth(tab)?.id).toBe(source);
      expect(store.getNodeTruth(tab)?.membership?.transit.state).toBe('idle');
    },
  );

  it('uses the new stack strategy for fallback after a batch move observer', () => {
    const store = new Store();
    const source = add(store, 'source', undefined, {
      strategyId: 'strip',
      config: { fallback: 'next' },
    });
    const target = add(store, 'target', undefined, { strategyId: 'strip', config: {} });
    const moved = add(store, 'a', source);
    const next = add(store, 'b', source);
    add(store, 'c', source);
    store.events.on('node.moved', ({ id }) => {
      if (id === moved) store.setStrategy(source, 'stack');
    });

    store.moveNodes([moved], target);

    expect(store.getContainerView(source)?.config).toMatchObject({ activeId: next });
  });

  it.each(['destroyed', 'hidden destination'] as const)(
    'hands off focus when a successor policy leaves the pane in a %s state',
    (operation) => {
      const next = asNodeId('next');
      const target = asNodeId('target');
      const store = new Store({
        successorPolicy: ({ store, departing }) => {
          if (operation === 'destroyed') store.getNodeTruth(departing)?.lifecycle.send('destroy');
          else store.moveNode(departing, target);
          return next;
        },
      });
      const strip = { strategyId: 'strip', config: {} };
      const source = add(store, 'source', undefined, strip);
      add(store, 'target', undefined, strip);
      const focused = asNodeId('focused');
      store.registerNode(createNode({ id: focused, parentId: source, focus: true }));
      store.registerNode(createNode({ id: next, focus: true }));
      store.showNode(focused);
      store.showNode(next);
      store.hideNode(target);
      store.focusNode(focused);
      const events = recordEvents(store, 'focus.successor');

      store.hideNode(operation === 'destroyed' ? focused : source);

      expect(store.focusedId).toBe(next);
      expect(store.getNodeTruth(focused)?.focus?.state).toBe('blurred');
      const reason = operation === 'destroyed' ? 'destroyed' : 'hidden';
      expect(events.of('focus.successor')).toEqual([{ from: focused, to: next, reason }]);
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

    expect(store.getParentTruth(a)?.id).toBe(to);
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
    store.getNodeTruth(root)?.lifecycle.send('destroy');
    expect(store.getNodeTruth(root)?.lifecycle.state).toBe('destroyed');

    expect(() => store.unregisterNode(a)).not.toThrow();

    expect(store.getNodeTruth(a)).toBeUndefined();
    expect(store.getContainerView(group)?.childOrder).toEqual([b]);
    expect(store.getParentTruth(b)?.id).toBe(group);
  });
});
