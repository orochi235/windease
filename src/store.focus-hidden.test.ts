import { describe, expect, it } from 'vitest';
import { asNodeId, ContainerHost, createNode, type NodeId, Store, stripStrategy } from './index.js';
import { deserialize, serialize } from './snapshot/index.js';

const G = asNodeId('g');
const A = asNodeId('a');
const B = asNodeId('b');

function scene(store = new Store()): Store {
  store.registerNode(createNode({ id: G, container: { strategyId: 'strip', config: {} } }));
  store.showNode(G);
  for (const id of [A, B]) {
    store.registerNode(createNode({ id, focus: true, parentId: G }));
    store.showNode(id);
  }
  return store;
}

describe('focus refuses a pane nobody can see', () => {
  it.each<[string, NodeId]>([
    ['itself hidden', A],
    ['in a hidden group', G],
  ])('focusNode does nothing for a pane %s', (_, hidden) => {
    const store = scene();
    store.hideNode(hidden);
    store.blurAll();
    store.focusNode(A);
    expect(store.truth.focusedId).toBeNull();
    expect(store.truth.getNode(A)?.focus?.state).toBe('blurred');
    store.showNode(hidden);
    store.focusNode(A);
    expect(store.truth.focusedId).toBe(A);
  });

  it('leaves focus where it is', () => {
    const store = scene();
    store.hideNode(A);
    store.focusNode(B);
    store.focusNode(A);
    expect(store.truth.focusedId).toBe(B);
  });

  it('takes back a focus sent to the machine of a hidden pane', () => {
    const store = scene();
    store.hideNode(A);
    store.focusNode(B);
    store.truth.getNode(A)?.focus?.send('focus');
    expect(store.truth.focusedId).toBe(B);
    expect(store.truth.getNode(A)?.focus?.state).toBe('blurred');
    expect(store.truth.getNode(B)?.focus?.state).toBe('focused');
  });

  it('still focuses a pane that is mounted and not yet shown', () => {
    const store = scene();
    const c = asNodeId('c');
    store.registerNode(createNode({ id: c, focus: true, parentId: G }));
    store.focusNode(c);
    expect(store.truth.focusedId).toBe(c);
  });

  it('loads a snapshot that names a hidden pane as focused with nothing focused', () => {
    const store = scene();
    store.focusNode(A);
    const saved = serialize(store);
    saved.nodes = saved.nodes.map((node) =>
      node.id === A ? { ...node, lifecycle: 'hidden' } : node,
    );
    const loaded = deserialize(saved);
    expect(loaded.truth.getNode(A)?.lifecycle.state).toBe('hidden');
    expect(loaded.truth.focusedId).toBeNull();
    expect(loaded.truth.getNode(A)?.focus?.state).toBe('blurred');
  });
});

it.each([false, true])(
  'retries succession against post-blur visibility (policy choice: %s)',
  (custom) => {
    const store = scene(custom ? new Store({ successorPolicy: () => B }) : new Store());
    const c = asNodeId('c');
    store.registerNode(createNode({ id: c, focus: true, parentId: G }));
    store.showNode(c);
    store.updateContainerConfig(G, { fill: true });
    const host = new ContainerHost(store, G, new Map([['strip', stripStrategy as never]]), {
      includeChild: ({ id }) => id === A || id === (store.truth.focusedId === A ? B : c),
    });
    host.setViewport({ w: 300, h: 100 });
    store.focusNode(A);
    expect(host.layout().placements.has(B)).toBe(true);
    store.hideNode(A);
    expect(store.truth.focusedId).toBe(c);
    host.destroy();
  },
);
