import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, type NodeId, Store } from './index.js';
import { deserialize, serialize } from './snapshot/index.js';

const G = asNodeId('g');
const A = asNodeId('a');
const B = asNodeId('b');

function scene(): Store {
  const store = new Store();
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
    expect(store.focusedIdTruth).toBeNull();
    expect(store.getNodeTruth(A)?.focus?.state).toBe('blurred');
    store.showNode(hidden);
    store.focusNode(A);
    expect(store.focusedIdTruth).toBe(A);
  });

  it('leaves focus where it is', () => {
    const store = scene();
    store.hideNode(A);
    store.focusNode(B);
    store.focusNode(A);
    expect(store.focusedIdTruth).toBe(B);
  });

  it('takes back a focus sent to the machine of a hidden pane', () => {
    const store = scene();
    store.hideNode(A);
    store.focusNode(B);
    store.getNodeTruth(A)?.focus?.send('focus');
    expect(store.focusedIdTruth).toBe(B);
    expect(store.getNodeTruth(A)?.focus?.state).toBe('blurred');
    expect(store.getNodeTruth(B)?.focus?.state).toBe('focused');
  });

  it('still focuses a pane that is mounted and not yet shown', () => {
    const store = scene();
    const c = asNodeId('c');
    store.registerNode(createNode({ id: c, focus: true, parentId: G }));
    store.focusNode(c);
    expect(store.focusedIdTruth).toBe(c);
  });

  it('loads a snapshot that names a hidden pane as focused with nothing focused', () => {
    const store = scene();
    store.focusNode(A);
    const saved = serialize(store);
    saved.nodes = saved.nodes.map((node) =>
      node.id === A ? { ...node, lifecycle: 'hidden' } : node,
    );
    const loaded = deserialize(saved);
    expect(loaded.getNodeTruth(A)?.lifecycle.state).toBe('hidden');
    expect(loaded.focusedIdTruth).toBeNull();
    expect(loaded.getNodeTruth(A)?.focus?.state).toBe('blurred');
  });
});
