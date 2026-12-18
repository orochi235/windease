import { act, fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  asNodeId,
  createNode,
  type LayoutStrategy,
  pageStrategy,
  Store,
  stripStrategy,
} from '../index.js';
import { Container } from './index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const ROOT = asNodeId('root');

function mount(strategy: object, config: Record<string, unknown>, hidden: string[] = []) {
  const store = new Store();
  store.registerNode(createNode({ id: ROOT, container: { strategyId: 'mine', config } }));
  for (const key of ['a', 'b', 'c']) {
    store.registerNode(createNode({ id: asNodeId(key), parentId: ROOT }));
    store.showNode(asNodeId(key));
    if (hidden.includes(key)) store.hideNode(asNodeId(key));
  }
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ mine: strategy as never }}>
        <Container parentId={ROOT} viewport={{ w: 400, h: 200 }} chrome={() => null} affordances />
      </StrategyRegistryProvider>
    </Provider>,
  );
  return { store, container };
}

it('does not raise a tile pressed at the seam of a custom row', () => {
  const lanes = {
    ...stripStrategy,
    name: 'lanes',
    layout(input) {
      const result = stripStrategy.layout(input);
      return {
        ...result,
        affordances: result.affordances.map(({ affects: _, ...a }) => ({
          ...a,
          id: `seam-${a.childId}`,
        })),
      };
    },
  } satisfies LayoutStrategy<void, string>;
  const { store, container } = mount(lanes, { raise: 'click', resizable: true, fill: true });
  fireEvent.pointerDown(container.querySelector('[data-affordance-hit="seam-a"]')!, {
    pointerId: 1,
  });
  expect(store.truth.getNode(asNodeId('a'))?.membership?.placement.rank).toBeUndefined();
  expect(store.truth.getContainerView(ROOT)?.childOrder).toEqual(['a', 'b', 'c']);
});

it('offers a reveal only when the row inside a pager can draw the pane', () => {
  const { store, container } = mount(
    pageStrategy(stripStrategy),
    {
      bar: 20,
      inner: { resizeMode: 'neighbor', fill: true, overshoot: 'hide', maxItems: 2 },
    },
    ['c'],
  );
  const handle = container.querySelector('[data-affordance-hit="reveal-x-c"]')!;
  const c = asNodeId('c');
  fireEvent.keyDown(handle, { key: 'Enter' });
  expect(store.truth.getNode(c)?.lifecycle.state).toBe('hidden');
  act(() => {
    store.hideNode(asNodeId('b'));
    store.flushNow();
  });
  fireEvent.keyDown(container.querySelector('[data-affordance-hit="reveal-x-c"]')!, {
    key: 'Enter',
  });
  expect(store.truth.getNode(c)?.lifecycle.state).toBe('visible');
});
