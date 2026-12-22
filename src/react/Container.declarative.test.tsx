import { act, fireEvent, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, type GeometrySource, type NodeId, Store } from '../index.js';
import { FocusProvider } from './focus/FocusProvider.js';
import { GeometryProvider, useGeometrySource } from './focus/useGeometrySource.js';
import { Container, Panel, Provider, preserveStoreOrder, Zone } from './index.js';
import { StrategyRegistryProvider } from './strategies.js';

const Z = asNodeId('z');
const [A, B, C] = ['a', 'b', 'c'].map(asNodeId) as [NodeId, NodeId, NodeId];
type PanelProps = ComponentProps<typeof Panel>;

afterEach(() => {
  vi.restoreAllMocks();
});

function makeStore(config: Record<string, unknown> = {}): Store {
  const store = new Store();
  store.registerNode(
    createNode({ id: Z, hints: { render: 'flow' }, container: { strategyId: 'flow', config } }),
  );
  store.showNode(Z);
  return store;
}

const order = (store: Store) => store.getContainerView(Z)?.childOrder;

describe('<Container> with declared children', () => {
  const tree = (
    store: Store,
    ids: readonly NodeId[],
    { sort, panel = {} }: { sort?: typeof preserveStoreOrder; panel?: Record<string, object> } = {},
  ) => (
    <Provider store={store}>
      <Container parentId={Z} style={{ display: 'flex' }} {...(sort ? { sort } : {})}>
        {ids.map((id) => (
          <Panel key={id} id={id} data-testid={id} {...(panel[id] as PanelProps)} />
        ))}
      </Container>
    </Provider>
  );

  it('orders the store by JSX position and then by `order`', () => {
    const store = makeStore();
    const { rerender } = render(tree(store, [A, B, C]));
    expect(order(store)).toEqual([A, B, C]);
    rerender(tree(store, [C, A, B]));
    expect(order(store)).toEqual([C, A, B]);
    rerender(tree(store, [C, A, B], { panel: { b: { order: 1 } } }));
    expect(order(store)).toEqual([B, C, A]);
  });

  it('keeps a pinned slot, and the order an arrange lock holds until it lifts', async () => {
    const store = makeStore();
    const { rerender } = render(tree(store, [A, B, C], { panel: { a: { pinned: 0 } } }));
    rerender(tree(store, [C, B, A], { panel: { a: { pinned: 0 } } }));
    expect(order(store)).toEqual([A, C, B]);
    await act(async () => store.setLock(Z, { arrange: true }));
    rerender(tree(store, [A, B, C], { panel: { a: { pinned: 0 } } }));
    expect(order(store)).toEqual([A, C, B]);
    await act(async () => store.setLock(Z, false));
    expect(order(store)).toEqual([A, B, C]);
  });

  it.each([
    ['config.reorder', { reorder: true }, undefined],
    ['preserveStoreOrder', {}, preserveStoreOrder],
  ] as const)('draws and keeps a user arrangement under %s', async (_, config, sort) => {
    const store = makeStore(config);
    const options = sort ? { sort } : {};
    const { rerender, getByTestId } = render(tree(store, [A, B], options));
    await act(async () => store.reorderInParent(B, 0));
    rerender(tree(store, [A, B], options));
    expect(order(store)).toEqual([B, A]);
    expect([getByTestId('b').style.order, getByTestId('a').style.order]).toEqual(['0', '1']);
  });

  it('hides its contents with the container node, and keeps them mounted', async () => {
    const store = makeStore();
    const { getByTestId } = render(tree(store, [A]));
    const pane = getByTestId('a');
    const box = pane.closest<HTMLElement>('[data-node-container-root][data-node-container="z"]')!;
    expect(box.style.display).toBe('flex');
    await act(async () => store.hideNode(Z));
    expect(box.style.display).toBe('none');
    await act(async () => store.showNode(Z));
    expect(box.style.display).toBe('flex');
    expect(getByTestId('a')).toBe(pane);
  });

  it('leaves the children of a preset it sits in to that preset', () => {
    const store = new Store();
    const scene = (ids: readonly NodeId[]) => (
      <Provider store={store}>
        <Zone id={Z} hints={{ render: 'flow' }} sort={(seen) => seen.map(({ id }) => id).reverse()}>
          <Container parentId={Z}>
            {ids.map((id) => (
              <Panel key={id} id={id} />
            ))}
          </Container>
        </Zone>
      </Provider>
    );
    const { rerender } = render(scene([A, B, C]));
    expect(order(store)).toEqual([C, B, A]);
    rerender(scene([B, A, C]));
    expect(order(store)).toEqual([C, A, B]);
  });

  it('publishes where its panes are, so arrow keys move between them', async () => {
    const rects: Record<string, DOMRect> = {
      a: new DOMRect(0, 0, 100, 100),
      b: new DOMRect(100, 0, 100, 100),
    };
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return rects[this.getAttribute('data-node') ?? ''] ?? new DOMRect(0, 0, 200, 100);
    });
    const store = makeStore();
    store.registerNode(createNode({ kind: 'panel', focus: true, id: C, parentId: Z }));
    store.showNode(C);
    let geometry!: GeometrySource;
    function Probe() {
      geometry = useGeometrySource();
      return null;
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{}}>
          <GeometryProvider>
            <FocusProvider>
              <Container parentId={Z}>
                <Panel id={A} data-testid="a" />
                <Panel id={B} data-testid="b" />
              </Container>
              <Probe />
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await act(async () => store.focusNode(A));
    expect(geometry.rectOf(B)).toMatchObject({ x: 100, y: 0, w: 100, h: 100 });
    // Registered in the store, declared nowhere: there is no pane to focus.
    expect(geometry.isPlaced?.(C)).toBe(false);
    await act(async () => {
      fireEvent.keyDown(getByTestId('a'), { key: 'ArrowRight' });
    });
    expect(store.focusedId).toBe(B);
  });
});
