import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useContext } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DragController } from '../dnd/DragController.js';
import { asNodeId, createNode, gridStrategy, Store } from '../index.js';
import { DragContext } from './dnd/DragContext.js';
import { DragHandle } from './dnd/DragHandle.js';
import { DragProvider } from './dnd/DragProvider.js';
import { FocusProvider, useFocusBinding } from './focus/FocusProvider.js';
import { Context, Provider, useStore } from './Provider.js';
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

  /** Two stores that both hold `z > p`, the inner one rendered inside the outer's DragProvider. */
  function mountGrip(sameStore: boolean, ownDragProvider: boolean, raw = false) {
    const make = () => {
      const store = new Store();
      const zone = asNodeId('z');
      store.registerNode(
        createNode({ kind: 'zone', id: zone, container: { strategyId: 'grid', config: {} } }),
      );
      store.registerNode(createNode({ kind: 'panel', id: asNodeId('p'), parentId: zone }));
      store.showNode(zone);
      store.showNode(asNodeId('p'));
      return store;
    };
    const seen: Record<string, DragController | null> = {};
    let binding: ReturnType<typeof useFocusBinding> = null;
    function Probe({ name }: { name: string }) {
      seen[name] = useContext(DragContext);
      const focus = useFocusBinding();
      if (name === 'inner') binding = focus;
      return null;
    }
    const outer = make();
    const Scope = raw ? Context.Provider : null;
    const grip = (
      <>
        <Probe name="inner" />
        <DragHandle nodeId={asNodeId('p')}>
          <b>grip</b>
        </DragHandle>
      </>
    );
    render(
      <Provider store={outer}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
          <DragProvider dragThreshold={0}>
            <FocusProvider>
              <Probe name="outer" />
              {Scope ? (
                <Scope value={make()}>{grip}</Scope>
              ) : (
                <Provider store={sameStore ? outer : make()}>
                  {ownDragProvider ? <DragProvider dragThreshold={0}>{grip}</DragProvider> : grip}
                </Provider>
              )}
            </FocusProvider>
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    return { seen, binding: () => binding };
  }

  it.each([false, true])(
    'refuses a grip from another store with the same pane ID (raw=%s)',
    (raw) => {
      const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(() => mountGrip(false, false, raw)).toThrow(/inside <DragProvider>/);
      quiet.mockRestore();
    },
  );

  it('drags its own pane under a DragProvider of its own', () => {
    const { seen, binding } = mountGrip(false, true);
    fireEvent.pointerDown(screen.getByText('grip'), { pointerId: 1, clientX: 5, clientY: 5 });
    expect(seen.inner?.state()?.draggingId).toBe('p');
    expect(seen.outer?.state()).toBeNull();
    expect(binding()).toBeNull();
    act(() => seen.inner?.cancel());
  });

  it('shares the drag controller and focus binding around it when the store is the same', () => {
    const { seen, binding } = mountGrip(true, false);
    expect(seen.inner).toBe(seen.outer);
    expect(binding()).not.toBeNull();
  });
});
