import { expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { LockedError } from '../errors.js';
import type { LayoutStrategy } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { dispatchStrategyAffordance } from './dispatch-strategy-affordance.js';

it('leaves both panes untouched when a direct seam patch is locked', () => {
  const store = new Store();
  const root = asNodeId('root');
  const left = asNodeId('left');
  const right = asNodeId('right');
  store.registerNode(createNode({ id: root, container: { strategyId: 'fixture', config: {} } }));
  for (const id of [left, right]) {
    store.registerNode(createNode({ id, parentId: root, placement: { size: { w: 100 } } }));
  }
  store.setLock(right, { resize: true });
  const strategy: LayoutStrategy<void> = {
    name: 'fixture',
    layout: () => ({ placements: new Map(), affordances: [] }),
    dispatchAffordance: () => [
      { id: left, patch: { size: { w: 120 } } },
      { id: right, patch: { size: { w: 80 } } },
    ],
  };

  expect(() =>
    dispatchStrategyAffordance(strategy, {
      event: { affordanceId: 'resize', kind: 'drag', payload: { dx: 20, dy: 0 } },
      affordance: { id: 'resize', kind: 'resize-x', rect: { x: 100, y: 0, z: 0, w: 4, h: 50 } },
      parentId: root,
      store,
      container: { w: 200, h: 50 },
      items: [{ id: left }, { id: right }],
      options: {},
    }),
  ).toThrow(LockedError);

  expect(store.getPlacement(left)).toEqual({ size: { w: 100 } });
  expect(store.getPlacement(right)).toEqual({ size: { w: 100 } });
});
