import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { asNodeId, type LayoutPreview, Store, stripStrategy } from '../index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';
import { useContainerLayout } from './useContainerLayout.js';

afterEach(cleanup);

const Z = asNodeId('z');
const OUT = asNodeId('out');
const VIEWPORT = { w: 400, h: 100 };

function scene(): Store {
  const store = new Store();
  for (const id of [Z, OUT]) {
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  }
  for (const [id, parentId] of [
    ['a', Z],
    ['b', Z],
    ['p', OUT],
  ] as const) {
    const node = createNode({ id: asNodeId(id), parentId });
    store.registerNode({ ...node, hints: { preferredSize: { w: 60, h: 50 } } });
    store.showNode(asNodeId(id));
  }
  return store;
}

it("lays out a hand-set preview's drop as the commit does", async () => {
  const store = scene();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy } as never}>
        {children}
      </StrategyRegistryProvider>
    </Provider>
  );
  const ref = { current: null };
  const { result, rerender } = renderHook(
    ({ preview }: { preview?: LayoutPreview }) => useContainerLayout(Z, ref, VIEWPORT, preview),
    { wrapper, initialProps: {} },
  );
  const plain = result.current.placements;
  rerender({ preview: { insertId: 'p', insertIndex: 1, cursor: { x: 0, y: 0 } } });
  const shown = result.current;
  expect(shown.isPreview).toBe(true);
  expect(shown.placements).not.toEqual(plain);
  await act(async () => {
    store.moveNode(asNodeId('p'), Z, 1);
  });
  rerender({});
  expect(result.current.placements).toEqual(shown.placements);
});
