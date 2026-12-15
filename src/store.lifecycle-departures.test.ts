import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { asNodeId, type NodeId } from './node.js';
import { Store } from './store/index.js';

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
