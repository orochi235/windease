import { act, render } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, Store, stripStrategy } from '../index.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a child that throws while rendering', () => {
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
    await act(async () => {
      ready = true;
      resume();
    });
    expect(tree.getByText('ready')).toBeTruthy();
    expect(store.getNode(asNodeId('pending'))).toBeDefined();
  });
});
