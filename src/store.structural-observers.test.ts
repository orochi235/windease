import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, type NodeId, Store } from './index.js';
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

  it('rejects child registration during cascade callbacks and permits a deferred operation', async () => {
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
      queueMicrotask(() => panel(store, 'after'));
    });
    store.unregisterNode(root.id);
    expect(rejected).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ code: 'structural-reentrancy' }),
    );
    await Promise.resolve();
    expect(store.rootIds).toEqual(['after']);
    expect(store.getNode(id('stranded'))).toBeUndefined();
  });

  it.each(['moveNode', 'moveNodes'] as const)(
    '%s protects the moving node and destination during release',
    (move) => {
      const store = new Store();
      for (const key of ['from', 'to', 'elsewhere']) store.registerNode(zone(key));
      const moving = zone('moving', {}, id('from'));
      store.registerNode(moving);
      const rejected = vi.fn();
      store.events.on('node.transitioned', ({ machine, to }) => {
        if (machine !== 'transit' || to !== 'releasing') return;
        for (const mutate of [
          () => store.moveNode(moving.id, id('elsewhere')),
          () => store.unregisterNode(id('to')),
          () => store.unregisterNode(moving.id),
        ]) {
          try {
            mutate();
          } catch (error) {
            rejected(error);
          }
        }
      });
      if (move === 'moveNode') store.moveNode(moving.id, id('to'));
      else store.moveNodes([moving.id], id('to'));
      expect(rejected).toHaveBeenCalledTimes(3);
      for (const [error] of rejected.mock.calls) {
        expect(error).toMatchObject({ code: 'structural-reentrancy' });
      }
      expect(store.getContainerView(id('to'))?.childOrder).toEqual(['moving']);
      expect(store.getContainerView(id('from'))?.childOrder).toEqual([]);
      expect(store.getContainerView(id('elsewhere'))?.childOrder).toEqual([]);
      expect(store.getNode(moving.id)?.membership?.parentId).toBe('to');
    },
  );

  it('blocks topology changes at transaction.begin during a batch move', () => {
    const store = new Store();
    for (const key of ['a', 'b', 'c']) store.registerNode(zone(key));
    const moving = panel(store, 'pane', id('a'));
    const rejected = vi.fn();
    store.events.on('transaction.begin', ({ label }) => {
      if (label !== 'moveNodes') return;
      try {
        store.moveNode(moving.id, id('c'));
      } catch (error) {
        rejected(error);
      }
    });
    store.moveNodes([moving.id], id('b'));
    expect(rejected).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ code: 'structural-reentrancy' }),
    );
    expect(store.getContainerView(id('b'))?.childOrder).toEqual(['pane']);
    expect(store.getContainerView(id('c'))?.childOrder).toEqual([]);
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

  it('keeps focus and stack selection when a hide listener reopens the pane', () => {
    const store = new Store();
    const stack = zone('', { activeId: 'b', fallback: 'next' });
    store.registerNode(stack);
    panel(store, 'a', stack.id);
    const active = panel(store, 'b', stack.id);
    const next = panel(store, 'c', stack.id);
    store.focusNode(active.id);
    const off = store.events.on('node.transitioned', ({ id: changed, to }) => {
      if (changed === active.id && to === 'hidden') store.showNode(active.id);
    });
    store.hideNode(active.id);
    expect(store.focusedId).toBe(active.id);
    expect(store.getContainerView(stack.id)?.config).toMatchObject({ activeId: active.id });
    off();
    store.hideNode(active.id);
    expect(store.getContainerView(stack.id)?.config).toMatchObject({ activeId: next.id });
    store.setPinned(next.id, 2);
    store.unregisterNode(id('a'));
    expect(store.getPinnedIndex(next.id)).toBe(1);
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

  it('focuses the registered replacement after blur removes and recreates the target', () => {
    const store = new Store();
    const current = panel(store, 'current');
    const replaced = panel(store, 'target');
    store.focusNode(current.id);
    store.events.on('node.transitioned', ({ id: changed, to }) => {
      if (changed !== current.id || to !== 'blurred') return;
      store.unregisterNode(replaced.id);
      panel(store, 'target');
    });
    store.focusNode(replaced.id);
    expect(store.focusedId).toBe(replaced.id);
    expect(store.getNode(replaced.id)?.focus?.state).toBe('focused');
    expect(replaced.focus?.state).toBe('blurred');
  });
});
