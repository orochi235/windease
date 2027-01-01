import { act, cleanup, fireEvent, render, renderHook, waitFor } from '@testing-library/react';
import { memo, Suspense, startTransition, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  desktopStrategy,
  type GeometrySource,
  graft,
  gridStrategy,
  pageStrategy,
  Store,
  serialize,
  stripStrategy,
} from '../index.js';
import { DragProvider } from './dnd/DragProvider.js';
import {
  GeometryProvider,
  useGeometryRegistry,
  useGeometrySource,
} from './focus/useGeometrySource.js';
import { useNode } from './hooks.js';
import { LayoutScope, useLayoutContext } from './LayoutContext.js';
import { Context, Provider } from './Provider.js';
import { dropBag } from './presets/drop-bag.js';
import { Panel, Zone } from './presets/index.js';
import { usePresetReconciler } from './presets/reconcile.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('declarative presets', () => {
  it.each([false, true])(
    'batches explicitly parented first hides by store parent (nested: %s)',
    (nested) => {
      const store = new Store();
      const stack = asNodeId('explicit-stack');
      const tabs = ['tab-a', 'tab-b', 'tab-c'].map(asNodeId);
      const panes = tabs.map((id, index) => (
        <Panel key={id} id={id} parentId={stack} hidden={index === 1} />
      ));
      render(
        <Provider store={store}>
          <Zone id={stack} strategyId="stack" config={{ activeId: tabs[1], fallback: 'next' }} />
          {nested ? <Zone strategyId="grid">{panes}</Zone> : panes}
        </Provider>,
      );
      expect(store.truth.getNode(stack)?.container?.config).toMatchObject({ activeId: tabs[2] });
    },
  );

  it('commits a first hide even when showing the pane moves it to another parent', () => {
    const store = new Store();
    const destination = asNodeId('hide-destination');
    const pane = asNodeId('moving-hidden-pane');
    const observe = vi.fn();
    function InitialLayout() {
      useLayoutEffect(() => {
        const node = store.truth.getNode(pane);
        observe(node?.membership?.parentId, node?.lifecycle.state);
      }, []);
      return (
        <>
          <Zone id={destination} strategyId="grid" />
          <Zone strategyId="grid">
            <Panel id={pane} hidden />
          </Zone>
        </>
      );
    }
    store.events.on('node.transitioned', ({ id, to }) => {
      if (
        id === pane &&
        to === 'visible' &&
        store.truth.getNode(id)?.membership?.parentId !== destination
      )
        store.moveNode(id, destination);
    });
    render(
      <Provider store={store}>
        <InitialLayout />
      </Provider>,
    );
    expect(observe).toHaveBeenCalledWith(destination, 'hidden');
  });

  it('rejects a placement on a root Zone', () => {
    expect(() =>
      render(
        <Provider store={new Store()}>
          <Zone
            id={asNodeId('root-placement')}
            strategyId="strip"
            placement={{ size: { w: 240 } }}
          />
        </Provider>,
      ),
    ).toThrow('placement on root-placement requires a parentId');
  });

  it('rejects a placement a root Zone declares after it mounts', () => {
    const store = new Store();
    const tree = (placement?: Record<string, unknown>) => (
      <Provider store={store}>
        <Zone
          id={asNodeId('late-placement')}
          strategyId="strip"
          {...(placement ? { placement } : {})}
        />
      </Provider>
    );
    const { rerender } = render(tree());
    expect(() => rerender(tree({ size: { w: 320 } }))).toThrow(
      'placement on late-placement requires a parentId',
    );
  });

  it('preserves a nested editor when a layout scope belongs to its ancestor', () => {
    const store = new Store();
    const root = asNodeId('root');
    const owner = asNodeId('owner');
    store.registerNode(createNode({ id: root, container: { strategyId: 'flow', config: {} } }));
    store.registerNode(
      createNode({ id: owner, parentId: root, container: { strategyId: 'flow', config: {} } }),
    );
    const tree = (mode: 'placed' | 'flow') => (
      <Provider store={store}>
        <LayoutScope
          value={{ containerId: root, mode, placements: new Map(), unplaced: [], settleMs: 0 }}
        >
          <Zone parentId={owner} hints={{ render: 'flow' }}>
            <input data-testid="editor" defaultValue="initial" />
          </Zone>
        </LayoutScope>
      </Provider>
    );
    const { getByTestId, rerender } = render(tree('placed'));
    const editor = getByTestId('editor') as HTMLInputElement;
    editor.value = 'draft';
    rerender(tree('flow'));
    expect(getByTestId('editor')).toBe(editor);
    expect(editor.value).toBe('draft');
  });

  it('refuses a keyboard reorder from a shell its layout scope replaced', () => {
    const store = new Store();
    const root = asNodeId('root');
    const nested = asNodeId('nested');
    let registry!: NonNullable<ReturnType<typeof useGeometryRegistry>>;
    function Capture() {
      registry = useGeometryRegistry()!;
      return null;
    }
    store.registerNode(createNode({ id: root, container: { strategyId: 'flow', config: {} } }));
    const tree = (mode: 'placed' | 'flow') => (
      <Provider store={store}>
        <GeometryProvider>
          <Capture />
          <LayoutScope
            value={{ containerId: root, mode, placements: new Map(), unplaced: [], settleMs: 0 }}
          >
            <Zone id={nested} parentId={root} data-testid={nested} hints={{ render: 'flow' }}>
              <Panel id={asNodeId('a')} data-testid="a" />
              <Panel id={asNodeId('b')} />
            </Zone>
          </LayoutScope>
        </GeometryProvider>
      </Provider>
    );
    const { getByTestId, rerender } = render(tree('placed'));
    const shellBefore = getByTestId(nested);
    expect(registry.allowsSiblingReorder(nested, getByTestId('a'))).toBe(false);
    rerender(tree('flow'));
    expect(getByTestId(nested)).not.toBe(shellBefore);
    expect(registry.allowsSiblingReorder(nested, getByTestId('a'))).toBe(false);
  });

  it('follows child reorder after a custom layout scope replaces the preset shell', async () => {
    const store = new Store();
    const root = asNodeId('root');
    const nested = asNodeId('nested');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const StablePane = memo(({ id }: { id: typeof a }) => <Panel id={id} data-testid={id} />);
    store.registerNode(createNode({ id: root, container: { strategyId: 'flow', config: {} } }));
    const tree = (mode: 'placed' | 'flow') => (
      <Provider store={store}>
        <LayoutScope
          value={{ containerId: root, mode, placements: new Map(), unplaced: [], settleMs: 0 }}
        >
          <Zone id={nested} parentId={root} data-testid={nested} hints={{ render: 'flow' }}>
            <StablePane id={a} />
            <StablePane id={b} />
          </Zone>
        </LayoutScope>
      </Provider>
    );
    const { getByTestId, rerender } = render(tree('placed'));
    const shellBefore = getByTestId(nested);
    rerender(tree('flow'));
    expect(getByTestId(nested)).not.toBe(shellBefore);
    expect(store.truth.getContainerView(nested)?.childOrder).toEqual([a, b]);
    const shell = getByTestId(nested);
    const aBox = getByTestId(a).closest('[data-node-container="nested"]');
    const bBox = getByTestId(b).closest('[data-node-container="nested"]');
    expect(aBox?.parentNode).toBe(shell);
    act(() => shell.insertBefore(bBox!, aBox!));
    await waitFor(() => expect(store.truth.getContainerView(nested)?.childOrder).toEqual([b, a]));
  });

  it('rebinds natural content after a store move back to its declared layout host', () => {
    const store = new Store();
    const root = asNodeId('measure-source');
    const other = asNodeId('measure-other');
    const pane = asNodeId('measure-pane');
    for (const id of [root, other]) {
      store.registerNode(createNode({ id, container: { strategyId: 'flow', config: {} } }));
    }
    const off = vi.fn();
    const observe = vi.fn(() => off);
    const { getByTestId } = render(
      <Provider store={store}>
        <LayoutScope
          value={{
            containerId: root,
            placements: new Map(),
            unplaced: [],
            settleMs: 0,
            observeNatural: observe,
            preserveChildBoxes: true,
          }}
        >
          <Panel parentId={root} id={pane} hints={{ sizing: { h: 'content' } }}>
            <input data-testid="editor" />
          </Panel>
        </LayoutScope>
      </Provider>,
    );
    const editor = getByTestId('editor');
    expect(observe).toHaveBeenCalledTimes(1);
    act(() => {
      store.moveNode(pane, other);
      store.flushNow();
    });
    expect(off).toHaveBeenCalledTimes(1);
    act(() => {
      store.moveNode(pane, root);
      store.flushNow();
    });
    expect(observe).toHaveBeenCalledTimes(2);
    expect(getByTestId('editor')).toBe(editor);
  });

  it('remounts only a replaced imperative pane when its ID is reused', () => {
    const store = new Store();
    const root = asNodeId('flow');
    const child = asNodeId('editor');
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone
          id={root}
          hints={{ render: 'flow' }}
          renderImperative={(node) => (
            <input data-testid="editor" defaultValue={String(node.meta?.value)} />
          )}
        />
      </Provider>,
    );
    const register = (value: string) => {
      store.registerNode(createNode({ id: child, parentId: root, meta: { value } }));
      store.showNode(child);
    };
    act(() => {
      register('first document');
      store.flushNow();
    });
    const original = getByTestId('editor') as HTMLInputElement;
    original.value = 'draft';
    act(() => {
      store.setMeta(child, { value: 'updated default' });
      store.flushNow();
    });
    expect(getByTestId('editor')).toBe(original);
    expect(original.value).toBe('draft');
    act(() => {
      store.transact(() => {
        store.unregisterNode(child);
        register('second document');
      });
      store.flushNow();
    });
    const replacement = getByTestId('editor') as HTMLInputElement;
    expect(replacement).not.toBe(original);
    expect(replacement.value).toBe('second document');
  });

  it('keeps the committed flow order when JSX reverses under an arrange lock', () => {
    const store = new Store();
    const root = asNodeId('locked-flow');
    const a = asNodeId('locked-a');
    const b = asNodeId('locked-b');
    const view = (ids: readonly ReturnType<typeof asNodeId>[], locked: boolean) => (
      <Provider store={store}>
        <Zone
          id={root}
          hints={{ render: 'flow' }}
          lock={{ arrange: locked }}
          style={{ display: 'flex' }}
        >
          {ids.map((id) => (
            <Panel key={id} id={id} data-testid={id} />
          ))}
        </Zone>
      </Provider>
    );
    const { getByTestId, rerender } = render(view([a, b], false));
    rerender(view([a, b], true));
    rerender(view([b, a], true));
    expect(store.getContainerView(root)?.childOrder).toEqual([a, b]);
    expect([getByTestId(a).style.order, getByTestId(b).style.order]).toEqual(['0', '1']);
  });

  it('positions flow children from committed order props and pinned slots', () => {
    const store = new Store();
    const root = asNodeId('flow-slots');
    const view = (order?: number, pinned?: number) => (
      <Provider store={store}>
        <Zone id={root} hints={{ render: 'flow' }}>
          <Panel id={asNodeId('a')} data-testid="a" />
          <Panel
            id={asNodeId('b')}
            data-testid="b"
            {...(order === undefined ? {} : { order })}
            {...(pinned === undefined ? {} : { pinned })}
          />
        </Zone>
      </Provider>
    );
    const { getByTestId, rerender } = render(view());
    const slots = () => ['a', 'b'].map((id) => getByTestId(id).style.order);
    expect(slots()).toEqual(['', '']);
    rerender(view(-1));
    expect(slots()).toEqual(['1', '0']);
    rerender(view(undefined));
    expect(slots()).toEqual(['', '']);
    rerender(view(undefined, 0));
    expect(slots()).toEqual(['1', '0']);
  });

  it('keeps authored order when an undrawn JSX pane moves into a flow zone', async () => {
    const store = new Store();
    const destination = asNodeId('destination');
    const foreign = asNodeId('foreign');
    const local = asNodeId('local');
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone strategyId="flow">
          <Panel id={foreign} />
        </Zone>
        <Zone
          id={destination}
          hints={{ render: 'flow' }}
          style={{ display: 'flex' }}
          renderImperative={(node) => node.id}
        >
          <Panel id={local} data-testid="local" style={{ order: 5 }} />
        </Zone>
      </Provider>,
    );
    await act(async () => {
      store.moveNode(foreign, destination);
      store.setLock(destination, { arrange: true });
      store.setChildOrder(destination, [foreign, local], { force: true });
      store.flushNow();
    });
    expect(getByTestId('local').style.order).toBe('5');
  });

  it('registers custom placement controls only after a move stands', () => {
    const store = new Store();
    const source = asNodeId('custom-source');
    const target = asNodeId('custom-target');
    const pane = asNodeId('custom-controlled');
    const release = vi.fn();
    const register = vi.fn(() => release);
    render(
      <Provider store={store}>
        <Zone id={source} hints={{ render: 'flow' }} />
        <Zone id={target} hints={{ render: 'flow' }} />
        <LayoutScope
          value={{
            containerId: target,
            placements: new Map(),
            unplaced: [],
            settleMs: 0,
            registerPlacementControl: register,
          }}
        >
          <Panel id={pane} parentId={source} onPlacementChange={() => {}} />
        </LayoutScope>
      </Provider>,
    );
    act(() => {
      expect(() =>
        store.transact(() => {
          store.moveNode(pane, target);
          throw new Error('abort custom move');
        }),
      ).toThrow('abort custom move');
    });
    expect(register).not.toHaveBeenCalled();
    const seenDuringMove = vi.fn();
    store.events.on('node.moved', ({ id }) => {
      if (id === pane) seenDuringMove(register.mock.calls.length);
    });
    act(() => store.moveNode(pane, target));
    expect(seenDuringMove).toHaveBeenCalledWith(0);
    expect(register).toHaveBeenCalledTimes(1);
    expect(release).not.toHaveBeenCalled();
  });

  it('does not divert writes to a store-owned pane reusing a controlled ID', () => {
    const store = new Store();
    const parentId = asNodeId('replacement-parent');
    const id = asNodeId('replacement-pane');
    const changed = vi.fn();
    render(
      <Provider store={store}>
        <Zone id={parentId} hints={{ render: 'flow' }}>
          <Panel id={id} onPlacementChange={changed} />
        </Zone>
      </Provider>,
    );
    const host = new ContainerHost(store, parentId, new Map([['strip', stripStrategy as never]]));
    try {
      act(() => {
        store.transact(() => {
          store.unregisterNode(id);
          store.registerNode(createNode({ id, parentId }));
          store.showNode(id);
        });
        host.writePlacement(id, { size: { w: 75 } }, 'resize');
      });
      expect(changed).not.toHaveBeenCalled();
      expect(store.truth.getNode(id)?.membership?.placement).toMatchObject({ size: { w: 75 } });
    } finally {
      host.destroy();
    }
  });

  it.each(['commit', 'rollback', 'savepoint'])(
    'keeps placement controlled during a batched move and %s',
    async (outcome) => {
      const store = new Store();
      const source = asNodeId('source');
      const target = asNodeId('target');
      const pane = asNodeId('controlled');
      const commit = vi.fn();
      render(
        <Provider store={store}>
          <Zone id={source} hints={{ render: 'flow' }}>
            <Panel id={pane} onPlacementChange={commit} />
          </Zone>
          <Zone id={target} hints={{ render: 'flow' }} />
        </Provider>,
      );
      const registry = new Map([['strip', stripStrategy as never]]);
      const from = new ContainerHost(store, source, registry);
      const to = new ContainerHost(store, target, registry);
      try {
        const moveAndWrite = () => {
          store.moveNode(pane, target);
          to.writePlacement(pane, { size: { w: 75 } }, 'resize');
          if (outcome !== 'commit') throw new Error('rollback');
        };
        await act(async () => {
          if (outcome === 'commit') store.transact(moveAndWrite);
          else if (outcome === 'rollback')
            expect(() => store.transact(moveAndWrite)).toThrow('rollback');
          else
            store.transact(() => {
              expect(() => store.transact(moveAndWrite)).toThrow('rollback');
              from.writePlacement(pane, { size: { w: 95 } }, 'resize');
            });
        });
        expect(commit).toHaveBeenCalledTimes(outcome === 'savepoint' ? 2 : 1);
        expect(store.truth.getNode(pane)?.membership?.parentId).toBe(
          outcome === 'commit' ? target : source,
        );
        expect(store.truth.getNode(pane)?.membership?.placement).not.toHaveProperty('size');
      } finally {
        from.destroy();
        to.destroy();
      }
    },
  );

  it('draws a locked mixed flex zone in Store order', () => {
    const store = new Store();
    const zone = asNodeId('flow');
    const jsx = asNodeId('jsx');
    const imperative = asNodeId('imperative');
    const { container, getByTestId } = render(
      <Provider store={store}>
        <Zone
          id={zone}
          hints={{ render: 'flow' }}
          style={{ display: 'flex' }}
          renderImperative={(node) => node.id}
        >
          <Panel id={jsx} data-testid="jsx" />
        </Zone>
      </Provider>,
    );
    act(() => {
      store.registerNode(createNode({ id: imperative, parentId: zone, kind: 'panel' }));
      store.showNode(imperative);
      store.setLock(zone, { arrange: true });
      store.setChildOrder(zone, [imperative, jsx], { force: true });
      store.flushNow();
    });
    expect(getByTestId('jsx').style.order).toBe('1');
    expect(container.querySelector<HTMLElement>(`[data-node="${imperative}"]`)?.style.order).toBe(
      '0',
    );
  });

  it.each(['zone', 'panel'])('withholds an omitted JSX pane in a %s', (kind) => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private callback: ResizeObserverCallback) {}
        observe(target: Element) {
          this.callback(
            [{ target, contentRect: { width: 80, height: 90 } } as ResizeObserverEntry],
            this as never,
          );
        }
        disconnect() {}
      },
    );
    const store = new Store();
    const drop = asNodeId('omitted');
    const first = asNodeId('placed');
    const strategy: typeof stripStrategy = {
      ...stripStrategy,
      layout: ({ items }) => ({
        placements: new Map(
          items
            .filter(({ id }) => id !== drop)
            .map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 80, h: 45 }]),
        ),
        affordances: [],
      }),
    };
    let geometry!: GeometrySource;
    function Capture() {
      geometry = useGeometrySource();
      return null;
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <GeometryProvider>
          <Capture />
          <StrategyRegistryProvider strategies={{ sample: strategy as never }}>
            {kind === 'zone' ? (
              <Zone strategyId="sample" viewport={{ w: 80, h: 90 }}>
                <Panel id={first} data-testid="placed" />
                <Panel id={drop} data-testid="omitted" />
              </Zone>
            ) : (
              <Zone hints={{ render: 'flow' }}>
                <Panel id={asNodeId('sample-panel')} container={{ strategyId: 'sample' }}>
                  <Panel id={first} data-testid="placed" />
                  <Panel id={drop} data-testid="omitted" />
                </Panel>
              </Zone>
            )}
          </StrategyRegistryProvider>
        </GeometryProvider>
      </Provider>,
    );
    expect(geometry.isPlaced?.(drop)).toBe(false);
    expect(getByTestId('placed').parentElement?.style.position).toBe('absolute');
    expect(getByTestId('omitted').parentElement?.style.display).toBe('none');
    expect(getByTestId('omitted').hasAttribute('data-node')).toBe(false);
  });

  it('preserves unrelated flow slots when one raised group pane reorders or leaves', () => {
    const store = new Store();
    const root = asNodeId('flow-slots');
    const target = asNodeId('destination');
    const ids = ['a', 'b', 'c', 'd'].map(asNodeId);
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone id={root} hints={{ render: 'flow' }} config={{ raise: 'focus' }}>
          {ids.map((id) => (
            <Panel key={id} id={id} data-testid={id} />
          ))}
        </Zone>
        <Zone id={target} strategyId="strip" />
      </Provider>,
    );
    act(() => {
      store.focusNode(asNodeId('a'));
      store.flushNow();
    });
    act(() => {
      store.reorderInParent(asNodeId('c'), 0);
      store.flushNow();
    });
    expect(ids.map((id) => getByTestId(id).style.order)).toEqual(['1', '2', '0', '3']);
    act(() => {
      store.moveNode(asNodeId('c'), target);
      store.flushNow();
    });
    expect(['a', 'b', 'd'].map((id) => getByTestId(id).style.order)).toEqual(['0', '1', '2']);
  });

  it('rejects a reserved placement prop before promoting a mounted Panel', () => {
    const store = new Store();
    const panel = asNodeId('panel');
    const promoted = vi.fn();
    store.events.on('container.added', ({ id }) => {
      if (id === panel) promoted();
    });
    const view = (promote: boolean) => (
      <Provider store={store}>
        <Zone strategyId="strip">
          <Panel
            id={panel}
            {...(promote ? { container: { strategyId: 'strip' }, placement: { pinned: 0 } } : {})}
          />
        </Zone>
      </Provider>
    );
    const { rerender } = render(view(false));
    expect(() => rerender(view(true))).toThrow(/cannot set "pinned"/);
    expect(promoted).not.toHaveBeenCalled();
  });

  it('renders store-owned panes in a recursive Panel when its renderer is supplied', () => {
    const store = new Store();
    const parent = asNodeId('tray');
    const pane = asNodeId('imperative');
    const { getByTestId, queryByTestId, rerender } = render(
      <Provider store={store}>
        <Zone strategyId="strip">
          <Panel id={parent} container={{ strategyId: 'strip' }} hints={{ render: 'flow' }} />
        </Zone>
      </Provider>,
    );
    act(() => {
      store.registerNode(createNode({ id: pane, parentId: parent }));
      store.showNode(pane);
    });
    expect(queryByTestId(pane)).toBeNull();
    rerender(
      <Provider store={store}>
        <Zone strategyId="strip">
          <Panel
            id={parent}
            container={{ strategyId: 'strip' }}
            hints={{ render: 'flow' }}
            renderImperative={(node) => <span data-testid={node.id} />}
          />
        </Zone>
      </Provider>,
    );
    expect(getByTestId(pane).closest('[data-node]')?.getAttribute('data-node')).toBe(pane);
  });

  it('does not use a placed grid’s cell probe while its Panel draws in flow', () => {
    const cellAt = vi.fn();
    expect(dropBag({}, { mode: 'flow', cellAt })?.cellAt).toBeUndefined();
    expect(dropBag({}, { mode: 'placed', cellAt })?.cellAt).toBe(cellAt);
  });

  it('conceals a destroyed preset still declared visible in JSX', () => {
    const store = new Store();
    const root = asNodeId('destroyed-zone');
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone id={root} strategyId="strip" hidden={false} data-testid="root" />
      </Provider>,
    );
    act(() => {
      store.truth.getNode(root)?.lifecycle.send('destroy');
      store.flushNow();
    });
    expect(getByTestId('root').getAttribute('data-node')).toBeNull();
    expect(getByTestId('root').style.display).toBe('none');
    expect(store.truth.getNode(root)?.lifecycle.state).toBe('destroyed');
  });

  it('lets a swipe scroll a draggable pane locked by its parent', () => {
    const store = new Store();
    const root = asNodeId('lock-root');
    const pane = asNodeId('locked-drag');
    const view = (dragOut: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <DragProvider>
            <Zone id={root} strategyId="strip" lock={{ dragOut }}>
              <Panel id={pane} draggable data-testid={pane} />
            </Zone>
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { getByTestId, rerender } = render(view(true));
    expect(getByTestId(pane).style.touchAction).not.toBe('none');
    rerender(view(false));
    expect(getByTestId(pane).style.touchAction).toBe('none');
  });

  it('omits a moved JSX pane from the destination’s focus geometry', async () => {
    const store = new Store();
    const source = asNodeId('source');
    const target = asNodeId('target');
    const child = asNodeId('local-child');
    let geometry!: GeometrySource;
    function Capture() {
      geometry = useGeometrySource();
      return null;
    }
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <Capture />
            <Zone id={source} strategyId="strip" viewport={{ w: 200, h: 100 }}>
              <Panel id={child} />
            </Zone>
            <Zone id={target} strategyId="strip" viewport={{ w: 200, h: 100 }} />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await waitFor(() => expect(geometry.rectOf(child)).not.toBeNull());
    await act(async () => store.moveNode(child, target));
    expect(store.truth.getNode(child)?.membership?.parentId).toBe(target);
    expect(geometry.rectOf(child)).toBeNull();
  });

  it('conceals a pane moved out of a placed Zone and shows it again on return', async () => {
    const store = new Store();
    const source = asNodeId('source');
    const target = asNodeId('target');
    const child = asNodeId('child');
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone id={source} strategyId="strip" viewport={{ w: 200, h: 100 }}>
            <Panel id={child}>
              <button type="button" data-testid="button">
                Act
              </button>
            </Panel>
          </Zone>
          <Zone id={target} strategyId="strip" viewport={{ w: 200, h: 100 }} />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const button = getByTestId('button');
    const concealed = () => {
      for (let el: HTMLElement | null = button; el; el = el.parentElement)
        if (el.style.display === 'none') return true;
      return false;
    };
    expect(concealed()).toBe(false);
    await act(async () => store.moveNode(child, target));
    expect(getByTestId('button')).toBe(button);
    expect(concealed()).toBe(true);
    await act(async () => store.moveNode(child, source));
    expect(getByTestId('button')).toBe(button);
    expect(concealed()).toBe(false);
  });

  it('drops the former parent’s flow order and depth from a moved pane', async () => {
    const store = new Store();
    const source = asNodeId('source');
    const target = asNodeId('target');
    const child = asNodeId('child');
    for (const id of [source, target])
      store.registerNode(createNode({ id, container: { strategyId: 'flow', config: {} } }));
    const scope = {
      containerId: source,
      mode: 'flow' as const,
      placements: new Map(),
      unplaced: [],
      settleMs: 0,
      flowOrder: new Map([[child, 4]]),
      flowDepth: new Map([[child, 3]]),
    };
    const { getByTestId } = render(
      <Provider store={store}>
        <LayoutScope value={scope}>
          <Panel id={child} parentId={source} data-testid="pane" />
        </LayoutScope>
      </Provider>,
    );
    expect(getByTestId('pane').style).toMatchObject({ order: '4', zIndex: '3' });
    await act(async () => store.moveNode(child, target));
    expect(getByTestId('pane').style).toMatchObject({ order: '', zIndex: '' });
  });

  it.each(['Panel', 'Zone'])(
    'retries a pending %s pin against its current parent on unlock',
    async (preset) => {
      const store = new Store();
      const source = asNodeId('source');
      const target = asNodeId('target');
      const pane = asNodeId('pane');
      for (const id of [source, target]) {
        store.registerNode(
          createNode({
            id,
            lock: { arrange: true },
            container: { strategyId: 'grid', config: {} },
          }),
        );
      }
      render(
        <Provider store={store}>
          {preset === 'Panel' ? (
            <Panel id={pane} parentId={source} pinned={0} />
          ) : (
            <Zone id={pane} parentId={source} strategyId="grid" pinned={0} />
          )}
        </Provider>,
      );
      expect(store.getPinnedIndex(pane)).toBeNull();

      await act(async () => store.moveNode(pane, target));
      expect(store.getPinnedIndex(pane)).toBeNull();
      await act(async () => store.setLock(target, false));

      expect(store.getPinnedIndex(pane)).toBe(0);
    },
  );

  it('validates a placement bag before writing the same preset update’s meta or hints', () => {
    const store = new Store();
    const id = asNodeId('pane');
    store.registerNode(createNode({ id, meta: { title: 'before' }, hints: { zoom: false } }));
    const { result } = renderHook(() =>
      usePresetReconciler({
        meta: { title: 'after' },
        hints: { zoom: true },
        placement: { pinned: 0 },
      }),
    );

    expect(() => result.current.reconcile(store, id)).toThrow('cannot set "pinned"');

    expect(store.truth.getNode(id)?.meta?.title).toBe('before');
    expect(store.truth.getNode(id)?.hints?.zoom).toBe(false);
  });

  it('allows copied metadata while preserving both presets’ independent lifetimes', async () => {
    const store = new Store();
    const original = asNodeId('source');
    const copy = asNodeId('copy');
    function tree(copied?: Record<string, unknown>) {
      return (
        <Provider store={store}>
          <Zone hints={{ render: 'flow' }}>
            <Panel id={original} meta={{ title: 'Editor' }} />
            {copied && <Panel id={copy} meta={copied} />}
          </Zone>
        </Provider>
      );
    }
    const view = render(tree());
    view.rerender(tree(store.getNode(original)?.meta as Record<string, unknown>));
    expect(store.truth.getNode(copy)?.meta?.title).toBe('Editor');
    expect(store.truth.getNode(copy)?.lifecycle.state).toBe('visible');
    await act(async () => view.rerender(tree()));
    expect(store.truth.getNode(copy)).toBeUndefined();
    expect(store.truth.getNode(original)?.lifecycle.state).toBe('visible');
  });

  it('leaves a flow Zone in normal CSS sizing when it has fit without a viewport', () => {
    const { getByTestId } = render(
      <Provider store={new Store()}>
        <Zone hints={{ render: 'flow' }} fit="contain" data-testid="unfitted">
          <p>Content sets the height</p>
        </Zone>
      </Provider>,
    );
    const zone = getByTestId('unfitted');
    expect(zone.style.position).toBe('');
    expect(zone.parentElement?.style.display).toBe('contents');
  });

  it('follows Store order in a recursive flow Panel without remounting its children', async () => {
    const store = new Store();
    const tray = asNodeId('tray');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone hints={{ render: 'flow' }}>
          <Panel
            id={tray}
            hints={{ render: 'flow' }}
            container={{ strategyId: 'grid', config: { reorder: true } }}
            style={{ display: 'flex' }}
          >
            <Panel id={a} data-testid="a" />
            <Panel id={b} data-testid="b" />
          </Panel>
        </Zone>
      </Provider>,
    );
    const node = getByTestId('a');
    expect(node.style.order).toBe('0');

    await act(async () => store.reorderInParent(a, 1));

    expect(getByTestId('a')).toBe(node);
    expect(node.style.order).toBe('1');
    expect(getByTestId('b').style.order).toBe('0');
  });

  it('Panel registers and renders DOM', () => {
    const store = new Store();
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone id={asNodeId('root')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('p1')} data-testid="p1" meta={{ title: 'A' }} />
        </Zone>
      </Provider>,
    );
    expect(store.getNode(asNodeId('p1'))).toBeTruthy();
    expect(getByTestId('p1')).toBeTruthy();
    expect(getByTestId('p1').isConnected).toBe(true);
  });

  it('reports a duplicate JSX owner after switching stores', () => {
    const first = new Store();
    const second = new Store();
    const id = asNodeId('duplicate');
    const tree = (store: Store) => (
      <>
        <Context.Provider value={second}>
          <Zone id={id} strategyId="strip" />
        </Context.Provider>
        <Context.Provider value={store}>
          <Zone id={id} strategyId="strip" />
        </Context.Provider>
      </>
    );
    const { rerender } = render(tree(first));
    expect(() => rerender(tree(second))).toThrow(/already mounted by another/);
  });

  it('renders a panel grafted from a store with its original JSX owner', () => {
    const source = new Store();
    const destination = new Store();
    const parent = asNodeId('destination');
    const panel = asNodeId('saved-panel');
    const strategies = { strip: stripStrategy as never };
    render(
      <Provider store={source}>
        <Zone strategyId="strip">
          <Panel id={panel} />
        </Zone>
      </Provider>,
    );
    const view = render(
      <Provider store={destination}>
        <StrategyRegistryProvider strategies={strategies}>
          <Zone
            id={parent}
            strategyId="strip"
            viewport={{ w: 100, h: 100 }}
            renderImperative={(node) => <span>{String(node.id)}</span>}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    act(() => graft(destination, serialize(source, { root: panel }), parent));
    expect(view.getByText('saved-panel')).toBeTruthy();
  });

  it('reapplies a recovering panel pin after its later sibling registers', () => {
    const store = new Store();
    const parent = asNodeId('replaceable');
    const first = asNodeId('persistent-panel');
    const second = asNodeId('replaced-panel');
    const tree = (replacement: number) => (
      <Provider store={store}>
        <Zone key={`zone-${replacement}`} id={parent} strategyId="strip" allowsPinning />
        <Panel id={first} parentId={parent} pinned={1} />
        <Panel key={`panel-${replacement}`} id={second} parentId={parent} />
      </Provider>
    );
    const { rerender } = render(tree(1));
    expect(store.getPinnedIndex(first)).toBe(1);
    rerender(tree(2));
    expect(store.getPinnedIndex(first)).toBe(1);
    expect(store.truth.getNode(parent)?.container?.childOrder).toEqual([second, first]);
  });

  it('promotes a mounted panel before new children register', () => {
    const store = new Store();
    const tray = asNodeId('tray');
    const child = asNodeId('child');
    const tree = (promoted: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Zone strategyId="grid" viewport={{ w: 100, h: 100 }}>
            <Panel
              id={tray}
              {...(promoted ? { container: { strategyId: 'grid' } } : { lock: { arrange: true } })}
            >
              <input data-testid="editor" />
              {promoted && <Panel id={child} />}
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(tree(false));
    const editor = getByTestId('editor');
    rerender(tree(true));
    expect(getByTestId('editor')).toBe(editor);
    expect(store.getNode(child)?.membership?.parentId).toBe(tray);
    expect(store.isLocked(tray, 'arrange')).toBe(false);
  });

  it('adopts a new JSX strategy for a Panel promoted in the store', () => {
    const store = new Store();
    const pane = asNodeId('promoted-panel');
    const tree = (declare: boolean) => (
      <Provider store={store}>
        <Zone hints={{ render: 'flow' }}>
          <Panel
            id={pane}
            {...(declare ? { container: { strategyId: 'grid', config: { cols: 2 } } } : {})}
          />
        </Zone>
      </Provider>
    );
    const { rerender } = render(tree(false));
    act(() => {
      store.ensureContainer(pane, 'strip', { axis: 'x' });
      store.flushNow();
    });
    expect(store.truth.getNode(pane)?.container?.strategyId).toBe('strip');
    rerender(tree(true));
    expect(store.truth.getNode(pane)?.container).toMatchObject({
      strategyId: 'grid',
      config: { cols: 2 },
    });
    rerender(tree(false));
    expect(store.truth.getNode(pane)?.container).toBeUndefined();
  });

  it('stops the hidden mount transition after a visibility listener removes the pane', () => {
    const store = new Store();
    const pane = asNodeId('duplicate');
    store.events.on('node.transitioned', ({ id, to }) => {
      if (id === pane && to === 'visible') store.unregisterNode(id);
    });
    expect(() =>
      render(
        <Provider store={store}>
          <Zone hints={{ render: 'flow' }}>
            <Panel id={pane} hidden />
          </Zone>
        </Provider>,
      ),
    ).not.toThrow();
    expect(store.truth.getNode(pane)).toBeUndefined();
  });

  it.each(['Panel', 'Zone'] as const)(
    'marks an undrawn imperative child of a CSS-flow %s unavailable to focus',
    async (kind) => {
      const store = new Store();
      const pane = asNodeId('flow-tray');
      const imperative = asNodeId('missing-chrome');
      let geometry!: GeometrySource;
      function Capture() {
        geometry = useGeometrySource();
        return null;
      }
      render(
        <Provider store={store}>
          <GeometryProvider>
            <Capture />
            <Zone hints={{ render: 'flow' }}>
              {kind === 'Panel' ? (
                <Panel id={pane} container={{ strategyId: 'flow' }}>
                  <Panel id={asNodeId('jsx-pane')} />
                </Panel>
              ) : (
                <Zone id={pane} hints={{ render: 'flow' }}>
                  <Panel id={asNodeId('jsx-pane')} />
                </Zone>
              )}
            </Zone>
          </GeometryProvider>
        </Provider>,
      );
      act(() => {
        store.registerNode(createNode({ id: imperative, parentId: pane, focus: true }));
        store.showNode(imperative);
        store.flushNow();
      });
      await waitFor(() => expect(geometry.isPlaced?.(imperative)).toBe(false));
    },
  );

  it.each(['jsx', 'store'] as const)(
    'waits for grandchildren until a deferred promotion through %s',
    async (through) => {
      const store = new Store();
      const tray = asNodeId('tray');
      const zone = asNodeId('nested');
      const child = asNodeId('nested-child');
      const tree = (promoted: boolean, locked: boolean) => (
        <Provider store={store}>
          <Zone strategyId="grid">
            <Panel
              id={tray}
              lock={{ arrange: locked }}
              {...(promoted ? { container: { strategyId: 'grid' } } : {})}
            >
              {promoted && (
                <Zone id={zone} strategyId="grid">
                  <Panel id={child}>
                    <input aria-label="Waiting pane" />
                  </Panel>
                </Zone>
              )}
            </Panel>
          </Zone>
        </Provider>
      );
      const { rerender, queryByRole, getByRole } = render(tree(false, true));
      rerender(tree(true, true));
      expect(store.truth.getNode(zone)).toBeUndefined();
      expect(store.truth.getNode(child)).toBeUndefined();
      expect(queryByRole('textbox', { name: 'Waiting pane' })).toBeNull();

      if (through === 'store') {
        await act(async () => store.ensureContainer(tray, 'grid', {}, { force: true }));
        expect(store.isLocked(tray, 'arrange')).toBe(true);
      } else {
        rerender(tree(true, false));
      }

      expect(store.truth.getNode(zone)?.membership?.parentId).toBe(tray);
      expect(store.truth.getNode(child)?.membership?.parentId).toBe(zone);
      expect(getByRole('textbox', { name: 'Waiting pane' })).toBeTruthy();
    },
  );

  it('keeps the published child scope until an imperative Panel demotion publishes', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private callback: ResizeObserverCallback) {}
        observe(target: Element) {
          this.callback(
            [{ target, contentRect: { width: 80, height: 90 } } as ResizeObserverEntry],
            this as never,
          );
        }
        disconnect() {}
      },
    );
    const store = new Store({ throttle: { notifyMs: 100 } });
    const root = asNodeId('demotion-root');
    const panel = asNodeId('demotion-host');
    const child = asNodeId('published-child');
    const strategy: typeof stripStrategy = {
      ...stripStrategy,
      layout: ({ items }) => ({
        placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, w: 80, h: 45, z: 3 }])),
        sticky: new Map(items.map(({ id }) => [id, { y: 0 }])),
        affordances: [],
      }),
    };
    function Probe() {
      const layout = useLayoutContext();
      return (
        <span data-testid="demotion-probe">
          {JSON.stringify([
            layout.sticky?.get(child),
            layout.placedDepth?.get(child),
            layout.settleMs,
          ])}
        </span>
      );
    }
    const view = (title: string) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ sample: strategy as never }}>
          <Zone id={root} hints={{ render: 'flow' }}>
            <Panel id={panel} title={title} settleMs={71} renderImperative={() => <Probe />} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { getByTestId, rerender } = render(view('before'));
    act(() => {
      store.ensureContainer(panel, 'sample', {});
      store.registerNode(createNode({ id: child, parentId: panel }));
      store.showNode(child);
      store.flushNow();
    });
    const before = getByTestId('demotion-probe').textContent;
    expect(before).toContain('"y":0');
    act(() => {
      store.transact(() => {
        store.moveNode(child, root);
        store.removeContainer(panel);
      });
      rerender(view('after'));
    });
    expect(store.published.getNode(panel)?.container).toBeDefined();
    expect(getByTestId('demotion-probe').textContent).toBe(before);
  });

  it('demotes a Panel after its declared children unmount', () => {
    const store = new Store();
    const tray = asNodeId('tray');
    const child = asNodeId('child');
    const tree = (promoted: boolean) => (
      <Provider store={store}>
        <Zone strategyId="grid">
          <Panel id={tray} {...(promoted ? { container: { strategyId: 'grid' } } : {})}>
            <input data-testid="editor" />
            {promoted && <Panel id={child} />}
          </Panel>
        </Zone>
      </Provider>
    );
    const { rerender, getByTestId } = render(tree(true));
    const editor = getByTestId('editor');
    expect(store.truth.getNode(tray)?.container?.childOrder).toEqual([child]);
    rerender(tree(false));
    expect(store.truth.getNode(tray)?.container).toBeUndefined();
    expect(store.truth.getNode(child)).toBeUndefined();
    expect(getByTestId('editor')).toBe(editor);
    rerender(tree(true));
    expect(store.truth.getNode(tray)?.container?.childOrder).toEqual([child]);
  });

  it('promotes before applying a new arrange lock and demotes on unlock', () => {
    const store = new Store();
    const tray = asNodeId('tray');
    const tree = (promote: boolean, locked: boolean) => (
      <Provider store={store}>
        <Zone strategyId="grid">
          <Panel
            id={tray}
            kind={promote ? 'document' : 'tool'}
            lock={{ arrange: locked }}
            {...(promote ? { container: { strategyId: 'grid' } } : {})}
          />
        </Zone>
      </Provider>
    );
    const { rerender } = render(tree(false, false));
    rerender(tree(true, true));
    expect(store.truth.getNode(tray)?.container?.strategyId).toBe('grid');
    expect(store.truth.getNode(tray)?.kind).toBe('document');
    expect(store.isLocked(tray, 'arrange')).toBe(true);
    rerender(tree(false, true));
    expect(store.truth.getNode(tray)?.container?.strategyId).toBe('grid');
    rerender(tree(false, false));
    expect(store.truth.getNode(tray)?.container).toBeUndefined();
  });

  it('leaves the committed leaf alone while its promotion suspends', async () => {
    const store = new Store();
    const id = asNodeId('tray');
    const suspended = new Promise<never>(() => {});
    const attempted = vi.fn();
    function WaitingChild(): never {
      attempted();
      throw suspended;
    }
    function App() {
      const [promoted, setPromoted] = useState(false);
      return (
        <Provider store={store}>
          <button type="button" onClick={() => startTransition(() => setPromoted(true))}>
            promote
          </button>
          <button type="button" onClick={() => setPromoted(false)}>
            cancel
          </button>
          <Suspense fallback={<span>loading</span>}>
            <Zone strategyId="grid">
              <Panel
                id={id}
                {...(promoted
                  ? { container: { strategyId: 'grid' }, lock: { arrange: true } }
                  : {})}
              >
                leaf
                {promoted && <WaitingChild />}
              </Panel>
            </Zone>
          </Suspense>
        </Provider>
      );
    }
    const view = render(<App />);
    fireEvent.click(view.getByRole('button', { name: 'promote' }));
    await waitFor(() => expect(attempted).toHaveBeenCalled());
    fireEvent.click(view.getByRole('button', { name: 'cancel' }));
    expect(view.getByText('leaf')).toBeTruthy();
    expect(store.truth.getNode(id)?.container).toBeUndefined();
    expect(store.isLocked(id, 'arrange')).toBe(false);
  });

  it('reconciles order when only the child with a local order prop updates', async () => {
    const store = new Store();
    const root = asNodeId('root');
    function LatestFirst() {
      const [order, setOrder] = useState(2);
      return (
        <Panel id={asNodeId('second')} order={order}>
          <button type="button" onClick={() => setOrder(0)}>
            move first
          </button>
        </Panel>
      );
    }
    const view = render(
      <Provider store={store}>
        <Zone id={root} hints={{ render: 'flow' }}>
          <Panel id={asNodeId('first')} order={1} />
          <LatestFirst />
        </Zone>
      </Provider>,
    );
    expect(store.getContainerView(root)?.childOrder).toEqual(['first', 'second']);
    const pane = view.container.querySelector<HTMLElement>('[data-node="second"]');
    expect(pane?.style.order).toBe('1');
    fireEvent.click(view.getByRole('button', { name: 'move first' }));
    expect(store.getContainerView(root)?.childOrder).toEqual(['second', 'first']);
    await waitFor(() => expect(pane?.style.order).toBe('0'));
  });

  it('lays out memoized panes in its new order after the list commits local state', async () => {
    const store = new Store();
    const root = asNodeId('locally-reordered');
    const MemoPane = memo(function MemoPane({ id }: { id: string }) {
      return (
        <Panel id={asNodeId(id)}>
          <input aria-label={id} />
        </Panel>
      );
    });
    function LocalPanels() {
      const [reversed, setReversed] = useState(false);
      const [prepended, setPrepended] = useState(false);
      const middle = reversed ? ['b', 'a'] : ['a', 'b'];
      const ids = prepended ? ['new', ...middle] : middle;
      return (
        <>
          <button type="button" onClick={() => setReversed((value) => !value)}>
            Reverse panels
          </button>
          <button type="button" onClick={() => setPrepended(true)}>
            Prepend panel
          </button>
          {ids.map((id) => (
            <MemoPane key={id} id={id} />
          ))}
        </>
      );
    }
    const view = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone
            id={root}
            strategyId="strip"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 240, h: 100 }}
          >
            <Panel id={asNodeId('left')} />
            <LocalPanels />
            <Panel id={asNodeId('right')} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const order = () => store.truth.getNode(root)?.container?.childOrder;
    const leftOf = (id: string) =>
      view.container.querySelector<HTMLElement>(`[data-placement-box="${id}"]`)?.style.left;
    expect(order()).toEqual(['left', 'a', 'b', 'right']);
    const a = view.getByRole('textbox', { name: 'a' }) as HTMLInputElement;
    a.value = 'draft';
    const before = [leftOf('left'), leftOf('a'), leftOf('b'), leftOf('right')];
    expect(new Set(before).size).toBe(4);

    fireEvent.click(view.getByRole('button', { name: 'Reverse panels' }));

    await waitFor(() => expect(order()).toEqual(['left', 'b', 'a', 'right']));
    expect([leftOf('left'), leftOf('b'), leftOf('a'), leftOf('right')]).toEqual(before);
    expect(view.getByRole('textbox', { name: 'a' })).toBe(a);
    expect(a.value).toBe('draft');

    fireEvent.click(view.getByRole('button', { name: 'Prepend panel' }));
    await waitFor(() => expect(order()).toEqual(['left', 'new', 'b', 'a', 'right']));
    expect(view.getByRole('textbox', { name: 'a' })).toBe(a);
  });

  it('leaves sibling order intact across independent updates in the opposite order', async () => {
    const store = new Store();
    const root = asNodeId('independent-commits');
    const update = new Map<string, () => void>();
    function Pane({ id }: { id: string }) {
      const [label, setLabel] = useState(id);
      update.set(id, () => setLabel(id.toUpperCase()));
      return <Panel id={asNodeId(id)}>{label}</Panel>;
    }
    const view = render(
      <Provider store={store}>
        <Zone id={root} hints={{ render: 'flow' }}>
          <Pane id="a" />
          <Pane id="b" />
          <button
            type="button"
            onClick={() => {
              flushSync(update.get('b')!);
              flushSync(update.get('a')!);
            }}
          >
            Update both
          </button>
        </Zone>
      </Provider>,
    );
    const reorder = vi.fn();
    const off = store.events.on('node.reordered', reorder);
    await act(async () => fireEvent.click(view.getByRole('button', { name: 'Update both' })));
    expect(view.getByText('A')).toBeDefined();
    expect(view.getByText('B')).toBeDefined();
    expect(store.truth.getNode(root)?.container?.childOrder).toEqual(['a', 'b']);
    expect(reorder).not.toHaveBeenCalled();
    off();
  });

  it('keeps a flow-only Zone’s pane mounted when it gains a strategy', () => {
    const store = new Store();
    const tree = (placed: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Zone
            {...(placed ? { strategyId: 'grid' } : { hints: { render: 'flow' as const } })}
            viewport={{ w: 100, h: 100 }}
          >
            <Panel>
              <input data-testid="editor" defaultValue="initial" />
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const view = render(tree(false));
    const editor = view.getByTestId('editor') as HTMLInputElement;
    fireEvent.change(editor, { target: { value: 'edited' } });
    view.rerender(tree(true));
    expect(view.getByTestId('editor')).toBe(editor);
    expect(editor.value).toBe('edited');
  });

  it('publishes a nested Zone’s placement during registration', () => {
    const store = new Store();
    const inner = asNodeId('inner');
    const placements: unknown[] = [];
    const off = store.events.on('node.registered', ({ id }) => {
      if (id === inner) placements.push(store.truth.getNode(id)?.membership?.placement);
    });
    render(
      <Provider store={store}>
        <Zone strategyId="grid">
          <Zone id={inner} strategyId="grid" placement={{ size: { w: 160 } }} />
        </Zone>
      </Provider>,
    );
    off();
    expect(placements).toEqual([{ size: { w: 160 } }]);
  });

  it('pans and zooms a Zone whose contents stay in CSS flow', () => {
    const view = render(
      <Provider store={new Store()}>
        <Zone hints={{ render: 'flow' }} view={{ x: 20, y: 0, scale: 2 }} data-testid="flow" />
      </Provider>,
    );
    expect(view.getByTestId('flow').style.transform).toBe('translate(20px, 0px) scale(2)');
  });

  it('raises an imperative desktop pane without moving its DOM slot', () => {
    const store = new Store();
    const zone = asNodeId('desktop');
    const first = asNodeId('first');
    const second = asNodeId('second');
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
          <Zone
            id={zone}
            strategyId="desktop"
            viewport={{ w: 200, h: 100 }}
            config={{ raise: 'focus' }}
            renderImperative={(node) => <button type="button">{node.id}</button>}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    act(() => {
      for (const id of [first, second]) {
        store.registerNode(
          createNode({
            id,
            parentId: zone,
            focus: true,
            placement: { x: 10, y: 10, size: { w: 120, h: 70 } },
          }),
        );
        store.showNode(id);
      }
      store.flushNow();
    });
    const pane = (id: string) => container.querySelector<HTMLElement>(`[data-node="${id}"]`)!;
    const domOrder = () =>
      [...container.querySelectorAll('[data-placement-box]')].map((el) =>
        el.getAttribute('data-node'),
      );
    expect(domOrder()).toEqual([first, second]);
    const firstBox = pane(first);
    act(() => {
      store.focusNode(first);
      store.flushNow();
    });
    expect(store.getContainerView(zone)?.childOrder).toEqual([first, second]);
    expect(store.getPlacement(first).rank).toBe(1);
    expect(pane(first)).toBe(firstBox);
    expect(domOrder()).toEqual([first, second]);
    expect(Number(pane(first).style.zIndex)).toBeGreaterThan(Number(pane(second).style.zIndex));
  });

  it.each(['overlap', 'planar'] as const)(
    'paints equal-depth imperative panes in Store order (%s)',
    async (mode) => {
      const store = new Store();
      const parent = asNodeId('placed');
      const first = asNodeId('first');
      const second = asNodeId('second');
      const planar: typeof stripStrategy = {
        ...stripStrategy,
        layout: ({ items }) => ({
          placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }])),
          affordances: [],
          unplaced: [],
        }),
      };
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider
            strategies={{ strip: stripStrategy as never, planar: planar as never }}
          >
            <Zone
              id={parent}
              strategyId={mode === 'overlap' ? 'strip' : 'planar'}
              viewport={{ w: 140, h: 100 }}
              config={{ axis: 'x', overflowMode: 'overlap' }}
              renderImperative={(node) => node.id}
            />
          </StrategyRegistryProvider>
        </Provider>,
      );
      await act(async () => {
        for (const id of [first, second]) {
          store.registerNode(
            createNode({ id, parentId: parent, kind: 'panel', placement: { size: { w: 100 } } }),
          );
          store.showNode(id);
        }
      });
      const box = (id: string) =>
        container.querySelector<HTMLElement>(`[data-placement-box="${id}"]`)!;
      const original = box(first);
      expect(Number(box(second).style.zIndex)).toBeGreaterThan(Number(original.style.zIndex));
      await act(async () => {
        if (mode === 'overlap') store.setChildOrder(parent, [second, first]);
        else store.raise(first);
      });
      expect(store.getContainerView(parent)?.childOrder).toEqual([second, first]);
      expect(box(first)).toBe(original);
      expect(Number(box(first).style.zIndex)).toBeGreaterThan(Number(box(second).style.zIndex));
    },
  );

  it('reconciles a mounted Zone kind with matching wrapper chrome', () => {
    const store = new Store();
    const id = asNodeId('root');
    const changed = vi.fn();
    const unsubscribe = store.events.on('node.kindChanged', changed);
    const tree = (kind: string) => (
      <Provider store={store}>
        <Zone id={id} strategyId="grid" kind={kind} data-testid="root" />
      </Provider>
    );
    const { rerender, getByTestId } = render(tree('group'));
    expect(store.truth.getNode(id)?.kind).toBe('group');
    expect(getByTestId('root').classList.contains('windease-group')).toBe(true);
    rerender(tree('zone'));
    expect(store.truth.getNode(id)?.kind).toBe('zone');
    expect(getByTestId('root').classList.contains('windease-zone')).toBe(true);
    expect(changed).toHaveBeenCalledExactlyOnceWith({ id, from: 'group', to: 'zone' });
    unsubscribe();
  });

  it('switches Zone chrome when the Store changes the kind', async () => {
    const store = new Store();
    const id = asNodeId('root');
    const { getByTestId, getByText } = render(
      <Provider store={store}>
        <Zone id={id} strategyId="grid" title="Editor group" data-testid="root" />
      </Provider>,
    );
    expect(getByTestId('root').classList.contains('windease-zone')).toBe(true);
    await act(async () => store.setKind(id, 'group'));
    expect(getByTestId('root').classList.contains('windease-group')).toBe(true);
    expect(getByText('Editor group').classList.contains('windease-group__title')).toBe(true);
  });

  it('restores a memoized explicitly parented Zone pin after pinning is re-enabled', async () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const child = asNodeId('child');
    const MemoZone = memo(Zone);
    render(
      <Provider store={store}>
        <Zone id={parent} strategyId="grid" />
        <MemoZone id={child} parentId={parent} strategyId="grid" pinned />
      </Provider>,
    );
    expect(store.getPinnedIndex(child)).toBe(0);
    await act(async () => store.setAllowsPinning(parent, false));
    expect(store.getPinnedIndex(child)).toBeNull();
    await act(async () => store.setAllowsPinning(parent, true));
    expect(store.getPinnedIndex(child)).toBe(0);
  });

  it('puts authored grid and flex item placement on the fitted Zone frame', () => {
    const { getByTestId } = render(
      <Provider store={new Store()}>
        <Zone hints={{ render: 'flow' }} style={{ display: 'grid' }}>
          <Zone
            hints={{ render: 'flow' }}
            viewport={{ w: 100, h: 100 }}
            fit="contain"
            style={{ gridColumn: '2 / span 2', alignSelf: 'start', marginInline: 5 }}
            data-testid="fitted"
          />
        </Zone>
      </Provider>,
    );
    const pane = getByTestId('fitted');
    expect(pane.style.gridColumn).toBe('');
    expect(pane.parentElement?.style).toMatchObject({
      gridColumn: '2 / span 2',
      alignSelf: 'start',
      marginLeft: '5px',
      marginRight: '5px',
    });
  });

  it('passes a nested flow Zone layout through the natural size measurement box', () => {
    const { getByTestId } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone strategyId="strip" viewport={{ w: 200, h: 100 }}>
            <Zone
              hints={{ render: 'flow', sizing: { h: 'content' } }}
              style={{ display: 'grid', gridTemplateAreas: '"main side"', gap: 8 }}
              data-testid="measured-flow"
            >
              <Panel style={{ gridArea: 'main' }} />
              <Panel style={{ gridArea: 'side' }} />
            </Zone>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const measurement =
      getByTestId('measured-flow').querySelector<HTMLElement>('.windease-measure');
    expect(measurement?.style).toMatchObject({ display: 'inherit', gridTemplateAreas: 'inherit' });
  });

  it('rejects going from flow to placed when the Zone has no strategy', () => {
    const store = new Store();
    const tree = (flow: boolean) => {
      // @ts-expect-error JavaScript callers can reach the runtime strategy check.
      const zone = <Zone id={asNodeId('root')} hints={{ render: flow ? 'flow' : 'placed' }} />;
      return <Provider store={store}>{zone}</Provider>;
    };
    const { rerender } = render(tree(true));
    expect(() => rerender(tree(false))).toThrow(/requires a strategyId prop/);
  });

  it.each([undefined, 9])('keeps flow slots during repeated raises with z-index %s', (zIndex) => {
    const store = new Store();
    const zone = asNodeId('flow');
    const first = asNodeId('first');
    const later = asNodeId('later');
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone
          id={zone}
          hints={{ render: 'flow' }}
          config={{ raise: 'focus' }}
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}
          renderImperative={() => <span data-testid="later" />}
        >
          <Panel
            id={first}
            data-testid="first"
            {...(zIndex === undefined ? {} : { style: { zIndex } })}
          />
        </Zone>
      </Provider>,
    );
    act(() => {
      store.registerNode(createNode({ id: later, parentId: zone, focus: true }));
      store.showNode(later);
      store.flushNow();
    });
    const a = getByTestId('first');
    const b = getByTestId('later').closest<HTMLElement>('[data-placement-box]')!;
    expect(a.parentElement?.style.display).toBe('contents');
    expect([a.style.order, b.style.order]).toEqual(['0', '1']);

    act(() => {
      store.focusNode(first);
      store.flushNow();
    });
    expect(store.getContainerView(zone)?.childOrder).toEqual([first, later]);
    expect([a.style.order, b.style.order]).toEqual(['0', '1']);
    expect([a.style.zIndex, b.style.zIndex]).toEqual([String(zIndex ?? 1), '0']);

    act(() => {
      store.focusNode(later);
      store.flushNow();
    });
    expect([a.style.order, b.style.order]).toEqual(['0', '1']);
    expect([a.style.zIndex, b.style.zIndex]).toEqual([String(zIndex ?? 0), '1']);

    act(() => {
      store.reorderInParent(first, 1);
      store.flushNow();
    });
    expect([a.style.order, b.style.order]).toEqual(['1', '0']);
  });

  it('numbers flow paint depth over visible panes only, as Container does', () => {
    const store = new Store();
    const zone = asNodeId('flow');
    const ids = ['a', 'gone', 'c'].map(asNodeId);
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone id={zone} hints={{ render: 'flow' }} config={{ raise: 'focus' }}>
          {ids.map((id) => (
            <Panel key={id} id={id} data-testid={id} />
          ))}
        </Zone>
      </Provider>,
    );
    act(() => {
      store.hideNode(ids[1]!);
      store.focusNode(ids[0]!);
      store.flushNow();
    });
    expect([getByTestId('a').style.zIndex, getByTestId('c').style.zIndex]).toEqual(['1', '0']);
  });

  it('keeps child content mounted when fit is enabled on a measured zone', () => {
    const store = new Store();
    const tree = (fit: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Zone
            strategyId="grid"
            {...(fit ? { viewport: { w: 100, h: 100 }, fit: 'contain' as const } : {})}
          >
            <Panel id={asNodeId('editor')} data-testid="editor" />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(tree(false));
    const editor = getByTestId('editor');
    rerender(tree(true));
    expect(getByTestId('editor')).toBe(editor);
  });

  it('places a recursive panel without replacing the editor when its strategy becomes available', () => {
    const store = new Store();
    const tray = asNodeId('tray');
    const tree = (registerStrip: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider
          strategies={
            registerStrip
              ? { grid: gridStrategy as never, strip: stripStrategy as never }
              : { grid: gridStrategy as never }
          }
        >
          <Zone strategyId="grid" viewport={{ w: 200, h: 100 }}>
            <Panel id={tray} container={{ strategyId: 'strip' }}>
              <Panel id={asNodeId('child')}>
                <input data-testid="editor" />
              </Panel>
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(tree(false));
    const editor = getByTestId('editor') as HTMLInputElement;
    editor.value = 'draft';
    rerender(tree(true));
    expect(getByTestId('editor')).toBe(editor);
    expect(editor.value).toBe('draft');
  });

  it('reacts when the store changes a zone to a registered strategy', async () => {
    const store = new Store();
    const root = asNodeId('reactive');
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Zone id={root} strategyId="unavailable" viewport={{ w: 100, h: 100 }}>
            <Panel id={asNodeId('child')} data-testid="pane" />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const pane = getByTestId('pane');
    expect(pane.parentElement?.style.display).toBe('contents');
    act(() => store.setStrategy(root, 'grid'));
    expect(getByTestId('pane')).toBe(pane);
    await waitFor(() => expect(pane.parentElement?.style.position).toBe('absolute'));
  });

  it('Zone registers as container and propagates parent context', () => {
    const store = new Store();
    render(
      <Provider store={store}>
        <Zone
          id={asNodeId('z1')}
          strategyId="grid"
          config={{ cols: 2 }}
          viewport={{ w: 200, h: 100 }}
        >
          <Panel id={asNodeId('p1')} />
          <Panel id={asNodeId('p2')} />
        </Zone>
      </Provider>,
    );
    expect(store.getNode(asNodeId('z1'))?.container).toBeTruthy();
    expect(store.getContainerView(asNodeId('z1'))?.childOrder).toEqual([
      asNodeId('p1'),
      asNodeId('p2'),
    ]);
  });

  it('reconciles meta prop changes', () => {
    const store = new Store();
    const Tree = ({ title }: { title: string }) => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('p1')} meta={{ title }} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree title="one" />);
    expect((store.getNode(asNodeId('p1'))!.meta as Record<string, unknown>).title).toBe('one');
    rerender(<Tree title="two" />);
    expect((store.getNode(asNodeId('p1'))!.meta as Record<string, unknown>).title).toBe('two');
  });

  it('hidden prop toggles hideNode/showNode', () => {
    const store = new Store();
    const Tree = ({ hidden }: { hidden: boolean }) => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('p1')} hidden={hidden} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree hidden={false} />);
    expect(store.getNode(asNodeId('p1'))?.lifecycle.state).toBe('visible');
    rerender(<Tree hidden={true} />);
    expect(store.getNode(asNodeId('p1'))?.lifecycle.state).toBe('hidden');
    rerender(<Tree hidden={false} />);
    expect(store.getNode(asNodeId('p1'))?.lifecycle.state).toBe('visible');
  });

  it('hidden prop changes lifecycle outside render, so no other component updates mid-render', () => {
    const store = new Store();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Watcher() {
      return <output>{useNode(asNodeId('p1'))?.lifecycle.state}</output>;
    }
    const Tree = ({ hidden }: { hidden: boolean }) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Watcher />
          <Zone
            id={asNodeId('z')}
            strategyId="grid"
            config={{ cols: 1 }}
            viewport={{ w: 100, h: 100 }}
          >
            <Panel id={asNodeId('p1')} hidden={hidden} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender } = render(<Tree hidden={false} />);
    rerender(<Tree hidden={true} />);
    rerender(<Tree hidden={false} />);
    const updateWarnings = errors.mock.calls.filter((c) =>
      String(c[0]).includes('while rendering a different component'),
    );
    errors.mockRestore();
    expect(updateWarnings).toEqual([]);
    expect(store.getNode(asNodeId('p1'))?.lifecycle.state).toBe('visible');
  });

  it('placement and lock prop changes reach the store outside render, so no other component updates mid-render', () => {
    const store = new Store();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Tree = ({ size, locked }: { size: number; locked: boolean }) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Zone
            id={asNodeId('z')}
            strategyId="grid"
            config={{ cols: 1 }}
            viewport={{ w: 100, h: 100 }}
          >
            <Panel
              id={asNodeId('p1')}
              placement={{ size }}
              lock={locked ? { destroy: true } : false}
            />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender } = render(<Tree size={40} locked={false} />);
    rerender(<Tree size={60} locked={true} />);
    rerender(<Tree size={60} locked={false} />);
    const updateWarnings = errors.mock.calls.filter((c) =>
      String(c[0]).includes('while rendering a different component'),
    );
    errors.mockRestore();
    expect(updateWarnings).toEqual([]);
    expect(store.getNode(asNodeId('p1'))?.membership?.placement?.size).toBe(60);
    expect(store.isLocked(asNodeId('p1'), 'destroy')).toBe(false);
  });

  it('a panel added under a mounted zone registers without updating the zone mid-render', async () => {
    const store = new Store();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Tree = ({ ids }: { ids: string[] }) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Zone
            id={asNodeId('z')}
            strategyId="grid"
            config={{ cols: 3 }}
            viewport={{ w: 300, h: 100 }}
          >
            {ids.map((id) => (
              <Panel key={id} id={asNodeId(id)} />
            ))}
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender } = render(<Tree ids={['p1', 'p2']} />);
    await act(async () => {});
    await act(async () => rerender(<Tree ids={['p1', 'p2', 'p3']} />));
    const updateWarnings = errors.mock.calls.filter((c) =>
      String(c[0]).includes('while rendering a different component'),
    );
    errors.mockRestore();
    expect(updateWarnings).toEqual([]);
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2', 'p3']);
  });

  it('reconciles config prop changes on Zone', () => {
    const store = new Store();
    const Tree = ({ cols }: { cols: number }) => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols }}>
          <Panel id={asNodeId('p1')} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree cols={1} />);
    expect(store.getNode(asNodeId('z'))?.container?.config).toMatchObject({ cols: 1 });
    rerender(<Tree cols={3} />);
    expect(store.getNode(asNodeId('z'))?.container?.config).toMatchObject({ cols: 3 });
  });

  it.each(['zone', 'panel'])('keeps live pager options nested in a %s', (kind) => {
    const store = new Store();
    const id = asNodeId('live-pager');
    const pager = pageStrategy(gridStrategy);
    const tree = (config?: object) => (
      <Provider store={store}>
        <StrategyRegistryProvider
          strategies={{ strip: stripStrategy as never, pager: pager as never }}
        >
          {kind === 'zone' ? (
            <Zone id={id} strategyId="strip" config={config} />
          ) : (
            <Zone hints={{ render: 'flow' }}>
              <Panel id={id} container={{ strategyId: 'strip', config }} />
            </Zone>
          )}
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender } = render(tree({ inner: { gap: 8 } }));
    act(() => {
      store.setStrategy(id, 'pager');
      store.updateContainerConfig(id, { inner: { gap: 8, tracks: [100, 200] } });
    });
    rerender(tree());
    expect(store.truth.getNode(id)?.container?.config).toEqual({ inner: { tracks: [100, 200] } });
  });

  it('deletes a config key the prop stops declaring', () => {
    const store = new Store();
    const Tree = ({ gap }: { gap?: number }) => (
      <Provider store={store}>
        <Zone
          id={asNodeId('z')}
          strategyId="grid"
          config={gap === undefined ? { cols: 2 } : { cols: 2, gap }}
        />
      </Provider>
    );
    const { rerender } = render(<Tree gap={8} />);
    expect(store.getNode(asNodeId('z'))?.container?.config).toEqual({ cols: 2, gap: 8 });
    rerender(<Tree />);
    expect(store.getNode(asNodeId('z'))?.container?.config).toEqual({ cols: 2 });
  });

  it('leaves a key a gesture wrote alone when the prop has not moved', () => {
    const store = new Store();
    const Tree = () => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="stack" config={{ headerSize: 24 }}>
          <Panel id={asNodeId('p1')} />
          <Panel id={asNodeId('p2')} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree />);
    store.setActiveChild(asNodeId('z'), asNodeId('p2'));
    rerender(<Tree />);
    expect(store.getNode(asNodeId('z'))?.container?.config).toEqual({
      headerSize: 24,
      activeId: asNodeId('p2'),
    });
  });

  it('reconciles config prop changes on a Panel that is a container', () => {
    const store = new Store();
    const Tree = ({ cols }: { cols: number }) => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('p1')} container={{ strategyId: 'grid', config: { cols } }} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree cols={1} />);
    expect(store.getNode(asNodeId('p1'))?.container?.config).toMatchObject({ cols: 1 });
    rerender(<Tree cols={4} />);
    expect(store.getNode(asNodeId('p1'))?.container?.config).toMatchObject({ cols: 4 });
  });

  it.each([
    { kind: 'zone', locked: false },
    { kind: 'zone', locked: true },
    { kind: 'panel', locked: false },
    { kind: 'panel', locked: true },
  ])(
    'reapplies $kind declarations after container replacement (locked: $locked)',
    ({ kind, locked }) => {
      const store = new Store();
      const id = asNodeId('replaceable');
      const view = (arrange: boolean) => (
        <Provider store={store}>
          {kind === 'zone' ? (
            <Zone
              id={id}
              strategyId="grid"
              config={{ cols: 3 }}
              allowsPinning={false}
              lock={{ arrange }}
            />
          ) : (
            <Zone strategyId="grid">
              <Panel
                id={id}
                container={{ strategyId: 'grid', config: { cols: 3 } }}
                lock={{ arrange }}
              />
            </Zone>
          )}
        </Provider>
      );
      const { rerender } = render(view(locked));
      act(() => {
        store.transact(() => {
          store.removeContainer(id, { force: true });
          store.ensureContainer(id, 'strip', { cols: 1 }, { force: true });
          store.setLock(id, { arrange: locked });
        });
      });
      rerender(view(locked));
      if (locked) expect(store.truth.getNode(id)?.container?.strategyId).toBe('strip');
      rerender(view(false));
      expect(store.truth.getNode(id)?.container).toMatchObject({
        strategyId: 'grid',
        config: { cols: 3 },
        ...(kind === 'zone' ? { allowsPinning: false } : {}),
      });
      act(() => store.setStrategy(id, 'strip'));
      rerender(view(false));
      expect(store.truth.getNode(id)?.container?.strategyId).toBe('strip');
    },
  );

  it('skips the config reconcile while the container is arrange-locked', () => {
    const store = new Store();
    const Tree = ({ cols }: { cols: number }) => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols }} lock={{ arrange: true }} />
      </Provider>
    );
    const { rerender } = render(<Tree cols={1} />);
    rerender(<Tree cols={3} />);
    expect(store.getNode(asNodeId('z'))?.container?.config).toMatchObject({ cols: 1 });
  });

  it('applies a config skipped under the lock once the Zone is unlocked', async () => {
    const store = new Store();
    const z = asNodeId('z');
    const Tree = ({ cols }: { cols: number }) => (
      <Provider store={store}>
        <Zone id={z} strategyId="grid" config={{ cols }} />
      </Provider>
    );
    const { rerender } = render(<Tree cols={1} />);
    store.setLock(z, { arrange: true });
    rerender(<Tree cols={3} />);
    expect(store.getNode(z)?.container?.config).toMatchObject({ cols: 1 });
    await act(async () => store.setLock(z, false));
    expect(store.getNode(z)?.container?.config).toMatchObject({ cols: 3 });
  });

  it('applies a config skipped under the lock once the Panel is unlocked', async () => {
    const store = new Store();
    const p = asNodeId('p1');
    const Tree = ({ cols }: { cols: number }) => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={p} container={{ strategyId: 'grid', config: { cols } }} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree cols={1} />);
    store.setLock(p, { arrange: true });
    rerender(<Tree cols={4} />);
    expect(store.getNode(p)?.container?.config).toMatchObject({ cols: 1 });
    await act(async () => store.setLock(p, false));
    expect(store.getNode(p)?.container?.config).toMatchObject({ cols: 4 });
  });

  it('keeps a tab a gesture chose when an unrelated config key changes', () => {
    const store = new Store();
    const z = asNodeId('z');
    const Tree = ({ headerSize }: { headerSize: number }) => (
      <Provider store={store}>
        <Zone id={z} strategyId="stack" config={{ activeId: asNodeId('p1'), headerSize }}>
          <Panel id={asNodeId('p1')} />
          <Panel id={asNodeId('p2')} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree headerSize={24} />);
    store.setActiveChild(z, asNodeId('p2'));
    rerender(<Tree headerSize={32} />);
    expect(store.getNode(z)?.container?.config).toEqual({
      headerSize: 32,
      activeId: asNodeId('p2'),
    });
  });

  it('names a focusable pane for a screen reader that lands on it', () => {
    const store = new Store();
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }} data-testid="z">
          <Panel id={asNodeId('p1')} data-testid="p1" meta={{ title: 'Alpha' }} />
        </Zone>
      </Provider>,
    );
    // The pane is a tab stop, so arriving there has to say what it is.
    expect(getByTestId('p1').getAttribute('role')).toBe('group');
    expect(getByTestId('p1').getAttribute('aria-label')).toBe('Alpha');
    // A zone declares no focus, takes no tab stop, and gets neither.
    expect(getByTestId('z').getAttribute('role')).toBeNull();
    expect(getByTestId('z').getAttribute('aria-label')).toBeNull();
  });

  it('unmount unregisters the node', () => {
    const store = new Store();
    const { unmount } = render(
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('p1')} />
        </Zone>
      </Provider>,
    );
    expect(store.getNode(asNodeId('p1'))).toBeTruthy();
    unmount();
    expect(store.getNode(asNodeId('p1'))).toBeUndefined();
  });
});
