import { expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { asNodeId } from './node.js';
import { deserialize, graft } from './snapshot/index.js';
import { Store } from './store/index.js';

it('falls back from a skewed legacy split before cloning its state', () => {
  let state: unknown = { kind: 'leaf', id: 'b' };
  for (let i = 0; i < 10_000; i++) {
    state = {
      kind: 'split',
      direction: 'horizontal',
      ratio: 0.5,
      a: { kind: 'leaf', id: 'a' },
      b: state,
    };
  }
  const order = ['a', 'b'];
  const root = {
    id: 'z',
    lifecycle: 'visible',
    container: {
      strategyId: 'split',
      config: {},
      childOrder: order,
      state,
    },
  };
  const snapshot = {
    version: 4,
    rootIds: [root.id],
    nodes: [
      root,
      ...order.map((id) => ({
        id,
        lifecycle: 'visible',
        membership: { parentId: root.id, placement: {} },
      })),
    ],
  };
  const restored = deserialize(snapshot);
  const host = asNodeId('host');
  const target = new Store();
  target.registerNode(createNode({ id: host, container: { strategyId: 'strip', config: {} } }));
  const grafted = graft(target, snapshot, host);
  for (const container of [
    restored.truth.getNode(asNodeId('z'))?.container,
    target.truth.getNode(grafted)?.container,
  ]) {
    expect(container?.strategyId).toBe('strip');
    expect(container?.childOrder).toEqual(order);
  }
  expect(root.container.state).toBe(state);
});
