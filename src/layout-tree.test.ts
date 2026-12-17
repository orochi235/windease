import { expect, it } from 'vitest';
import { asNodeId, createNode, Store } from './index.js';
import { projectContainerChildren } from './layout-node-adapter.js';
import { type LayoutTree, outcomeTree, publishedTree } from './layout-tree.js';
import { runTrial } from './store/trial.js';

it('reads an outcome as the store reads after the same operation', () => {
  const store = new Store();
  const z = asNodeId('z');
  const y = asNodeId('y');
  const a = asNodeId('a');
  for (const id of [z, y])
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: a, parentId: y }));
  store.showNode(a);
  const trial = runTrial(store, () => store.moveNode(a, z, 0));
  const tree = outcomeTree(store, trial.reader);
  const childrenOf = (t: LayoutTree) => [z, y].map((id) => t.getChildren(id).map((n) => n.id));
  const projected = childrenOf(tree);
  store.moveNode(a, z, 0);
  expect(projected).toEqual(childrenOf(publishedTree(store)));
  expect(projected).toEqual([[a], []]);
});

it('lays out a child the outcome shows', () => {
  const store = new Store();
  const z = asNodeId('z');
  const a = asNodeId('a');
  store.registerNode(createNode({ id: z, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: a, parentId: z }));
  const trial = runTrial(store, () => store.showNode(a));
  const ids = (tree: LayoutTree) => projectContainerChildren(tree, z).items.map(({ id }) => id);
  expect(ids(publishedTree(store))).toEqual([]);
  expect(ids(outcomeTree(store, trial.reader))).toEqual([a]);
});
