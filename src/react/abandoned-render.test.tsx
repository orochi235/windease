import { act, render } from '@testing-library/react';
import { Component, type ReactNode, Suspense } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, Store, stripStrategy } from '../index.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(() => {
  vi.restoreAllMocks();
});

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? <output>fallback</output> : this.props.children;
  }
}

describe('a child that throws while rendering', () => {
  it('leaves no node when a boundary abandons a render and registers fresh inputs on retry', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = new Store();
    const id = asNodeId('retry');
    function FailingChild(): never {
      throw new Error('abort the preset');
    }
    const tree = (retry: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Boundary key={retry ? 'retry' : 'initial'}>
            <Zone id={id} strategyId={retry ? 'split' : 'strip'}>
              {retry ? null : <FailingChild />}
            </Zone>
          </Boundary>
        </StrategyRegistryProvider>
      </Provider>
    );

    const { getByText, rerender } = render(tree(false));
    expect(getByText('fallback')).toBeDefined();
    expect(store.truth.getNode(id)).toBeUndefined();
    rerender(tree(true));
    expect(store.truth.getNode(id)?.container?.strategyId).toBe('split');
  });

  it('surfaces its own error, not a collision on the parent it aborted', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <Provider store={new Store()}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Zone id={asNodeId('z')} strategyId="strip">
              <Panel id={asNodeId('a')} />
              <Panel id={asNodeId('b')} placement={{ pinned: 0 }} />
            </Zone>
          </StrategyRegistryProvider>
        </Provider>,
      ),
    ).toThrow(/use the dedicated `pinned` prop/);
  });

  it('still reports two mounted presets that really share an id', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <Provider store={new Store()}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Zone id={asNodeId('z')} strategyId="strip">
              <Panel id={asNodeId('a')} />
              <Panel id={asNodeId('a')} />
            </Zone>
          </StrategyRegistryProvider>
        </Provider>,
      ),
    ).toThrow(/already mounted by another/);
  });

  it('rejects duplicate owners across Providers sharing one store', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = new Store();
    expect(() =>
      render(
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Provider store={store}>
            <Zone id={asNodeId('shared')} strategyId="strip" />
          </Provider>
          <Provider store={store}>
            <Zone id={asNodeId('shared')} strategyId="strip" />
          </Provider>
        </StrategyRegistryProvider>,
      ),
    ).toThrow(/already mounted by another/);
  });

  it('can recover an uncommitted registration on Suspense retry', async () => {
    let ready = false;
    let resume!: () => void;
    const pending = new Promise<void>((resolve) => {
      resume = resolve;
    });
    function Pending() {
      if (!ready) throw pending;
      return <span>ready</span>;
    }
    const store = new Store();
    const tree = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Suspense fallback="waiting">
            <Zone id={asNodeId('pending')} strategyId="strip">
              <Pending />
            </Zone>
          </Suspense>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(tree.getByText('waiting')).toBeTruthy();
    expect(store.truth.getNode(asNodeId('pending'))).toBeUndefined();
    await act(async () => {
      ready = true;
      resume();
    });
    expect(tree.getByText('ready')).toBeTruthy();
    expect(store.getNode(asNodeId('pending'))).toBeDefined();
  });
});
