import { act, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, gridStrategy, Store } from '../index.js';
import { type ChromeMap, Container } from './index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const CHROME: ChromeMap = {
  panel: ({ node }) => <div data-testid={`p-${node.id}`}>{String(node.id)}</div>,
};

const ZONE = asNodeId('z');

function makeStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({ kind: 'zone', id: ZONE, container: { strategyId: 'grid', config: { cols: 2 } } }),
  );
  for (const name of ['a', 'b']) {
    const id = asNodeId(name);
    s.registerNode(createNode({ kind: 'panel', focus: true, id, parentId: ZONE }));
    s.showNode(id);
  }
  return s;
}

function tree(store: Store, strategy = gridStrategy) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ grid: strategy as never }}>
        <Container parentId={ZONE} chrome={CHROME} viewport={{ w: 400, h: 300 }} />
      </StrategyRegistryProvider>
    </Provider>
  );
}

describe('Container under StrictMode', () => {
  it('renders children after the double mount', () => {
    const { getByTestId } = render(<StrictMode>{tree(makeStore())}</StrictMode>);
    expect(getByTestId('p-a')).toBeDefined();
    expect(getByTestId('p-b')).toBeDefined();
  });

  it('runs an arrival hook once after the double mount', () => {
    const store = makeStore();
    const other = asNodeId('other');
    const c = asNodeId('c');
    store.registerNode(createNode({ id: other, container: { strategyId: 'grid', config: {} } }));
    store.registerNode(createNode({ id: c, parentId: other }));
    store.showNode(c);
    const land = vi.fn(() => undefined);
    render(<StrictMode>{tree(store, { ...gridStrategy, land })}</StrictMode>);
    act(() => store.moveNode(c, ZONE));
    expect(land).toHaveBeenCalledTimes(1);
  });

  it('still tracks the store after the double mount', () => {
    const store = makeStore();
    const { getByTestId } = render(<StrictMode>{tree(store)}</StrictMode>);

    const c = asNodeId('c');
    act(() => {
      store.registerNode(createNode({ kind: 'panel', focus: true, id: c, parentId: ZONE }));
      store.showNode(c);
    });

    expect(getByTestId('p-c')).toBeDefined();
  });
});
