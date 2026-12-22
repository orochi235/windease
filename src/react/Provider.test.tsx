import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { asNodeId, gridStrategy, Store } from '../index.js';
import { Provider, useStore } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

describe('Provider auto-store', () => {
  it('auto-creates a Store when none is provided', () => {
    let captured: Store | null = null;
    function Probe() {
      captured = useStore();
      return null;
    }
    render(
      <Provider>
        <Probe />
      </Provider>,
    );
    expect(captured).not.toBeNull();
    expect(captured).toBeInstanceOf(Store);
  });

  it('uses the provided store when one is passed', () => {
    const store = new Store();
    let captured: Store | null = null;
    function Probe() {
      captured = useStore();
      return null;
    }
    render(
      <Provider store={store}>
        <Probe />
      </Provider>,
    );
    expect(captured).toBe(store);
  });

  it('auto-store works end-to-end with a JSX preset', () => {
    const captured: { store: Store | null } = { store: null };
    function Probe() {
      captured.store = useStore();
      return null;
    }
    render(
      <Provider>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('p')} />
        </Zone>
        <Probe />
      </Provider>,
    );
    expect(captured.store?.getNode(asNodeId('p'))).toBeTruthy();
  });
});

describe('a Provider inside a tree', () => {
  /** A zone rendered in a pane of `outer`, below a second Provider. */
  function mount(outer: Store, inner: Store) {
    render(
      <Provider store={outer}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
          <Zone id={asNodeId('outer')} strategyId="grid" viewport={{ w: 200, h: 100 }}>
            <Panel id={asNodeId('pane')} container={{ strategyId: 'grid', config: {} }}>
              <Provider store={inner}>
                <Zone id={asNodeId('inner')} strategyId="grid" />
              </Provider>
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
  }

  it('starts a tree of its own when the store differs', () => {
    const outer = new Store();
    const inner = new Store();
    mount(outer, inner);
    expect(inner.rootIds).toEqual(['inner']);
    expect(outer.getNode(asNodeId('inner'))).toBeUndefined();
  });

  it('keeps attaching to the enclosing container in the same store', () => {
    const store = new Store();
    mount(store, store);
    expect(store.getNode(asNodeId('inner'))?.membership?.parentId).toBe('pane');
  });
});
