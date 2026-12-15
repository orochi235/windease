// src/react/sibling-order.test.tsx
import { act, cleanup, render } from '@testing-library/react';
import { memo, Suspense, startTransition, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ChildSort, defaultChildSort } from '../child-sort.js';
import { asNodeId, createNode, Store } from '../index.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';

function Tree({ reversed, locked }: { reversed: boolean; locked: boolean }) {
  return (
    <Zone
      id={asNodeId('z')}
      strategyId="grid"
      config={{ cols: 1 }}
      lock={locked ? { arrange: true } : false}
    >
      {reversed ? (
        <>
          <Panel key="c" id={asNodeId('c')} />
          <Panel key="b" id={asNodeId('b')} />
          <Panel key="a" id={asNodeId('a')} />
        </>
      ) : (
        <>
          <Panel key="a" id={asNodeId('a')} />
          <Panel key="b" id={asNodeId('b')} />
          <Panel key="c" id={asNodeId('c')} />
        </>
      )}
    </Zone>
  );
}

afterEach(cleanup);

describe('sibling order reconciliation', () => {
  it('JSX child order is reflected in store childOrder', () => {
    const store = new Store();
    render(
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('a')} />
          <Panel id={asNodeId('b')} />
          <Panel id={asNodeId('c')} />
        </Zone>
      </Provider>,
    );
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('a'),
      asNodeId('b'),
      asNodeId('c'),
    ]);
  });

  it('reordering JSX siblings updates the store', () => {
    const store = new Store();
    const Tree = ({ reversed }: { reversed: boolean }) => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          {reversed ? (
            <>
              <Panel key="c" id={asNodeId('c')} />
              <Panel key="b" id={asNodeId('b')} />
              <Panel key="a" id={asNodeId('a')} />
            </>
          ) : (
            <>
              <Panel key="a" id={asNodeId('a')} />
              <Panel key="b" id={asNodeId('b')} />
              <Panel key="c" id={asNodeId('c')} />
            </>
          )}
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree reversed={false} />);
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('a'),
      asNodeId('b'),
      asNodeId('c'),
    ]);
    rerender(<Tree reversed={true} />);
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('c'),
      asNodeId('b'),
      asNodeId('a'),
    ]);
  });

  it('numeric `order` prop overrides JSX position', () => {
    const store = new Store();
    render(
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('a')} order={20} />
          <Panel id={asNodeId('b')} order={10} />
          <Panel id={asNodeId('c')} />
        </Zone>
      </Provider>,
    );
    // b (order 10) < a (order 20) < c (undefined → +Infinity)
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('b'),
      asNodeId('a'),
      asNodeId('c'),
    ]);
  });

  it('retains the declared order of children whose memoized render is skipped', () => {
    const store = new Store();
    const MemoPanel = memo(Panel);
    const z = asNodeId('z');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const tree = (order: number) => (
      <Provider store={store}>
        <Zone id={z} strategyId="grid">
          <MemoPanel id={a} order={order} />
          <MemoPanel id={b} order={2} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(tree(1));
    expect(store.getContainerView(z)?.childOrder).toEqual([a, b]);
    rerender(tree(3));
    expect(store.getContainerView(z)?.childOrder).toEqual([b, a]);
  });

  it('keeps a suspended panel order from reaching an independent parent commit', () => {
    const store = new Store();
    const z = asNodeId('z');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const blocked = new Promise<never>(() => {});
    const suspended = vi.fn();
    let start = () => {};
    let refreshParent = () => {};
    function Suspend(): never {
      suspended();
      throw blocked;
    }
    const MemoPanel = memo(({ order }: { order: number }) => (
      <Panel id={a} order={order}>
        {order > 2 && <Suspend />}
      </Panel>
    ));
    function Tree() {
      const [order, setOrder] = useState(1);
      const [gap, setGap] = useState(0);
      start = () => startTransition(() => setOrder(3));
      refreshParent = () => setGap(8);
      return (
        <Provider store={store}>
          <Zone id={z} strategyId="grid" config={{ gap }}>
            <Suspense fallback={null}>
              <MemoPanel order={order} />
            </Suspense>
            <Panel id={b} order={2} />
          </Zone>
        </Provider>
      );
    }
    render(<Tree />);
    act(() => start());
    expect(suspended).toHaveBeenCalled();
    act(() => refreshParent());
    expect(store.getContainerView(z)?.childOrder).toEqual([a, b]);
  });

  it('custom `sort` prop fully overrides', () => {
    const store = new Store();
    const reverseSort: ChildSort = (jsx) => jsx.map((e) => e.id).reverse();
    render(
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }} sort={reverseSort}>
          <Panel id={asNodeId('a')} />
          <Panel id={asNodeId('b')} />
          <Panel id={asNodeId('c')} />
        </Zone>
      </Provider>,
    );
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('c'),
      asNodeId('b'),
      asNodeId('a'),
    ]);
  });

  it('keeps a flow pane raised until the explicit sort declaration changes', () => {
    const store = new Store();
    const z = asNodeId('z');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const sorted = (order: number) => (
      <Provider store={store}>
        <Zone
          id={z}
          strategyId="grid"
          hints={{ render: 'flow' }}
          config={{ raise: 'focus' }}
          sort={defaultChildSort}
          style={{ display: 'flex' }}
        >
          <Panel id={a} order={order} />
          <Panel id={b} order={2} />
        </Zone>
      </Provider>
    );
    const { container, rerender } = render(sorted(1));
    const paneA = container.querySelector<HTMLElement>('[data-node="a"]')!;
    const paneB = container.querySelector<HTMLElement>('[data-node="b"]')!;
    expect(paneA.style.order).toBe('0');

    act(() => store.focusNode(a));
    rerender(sorted(1));
    expect(store.getNodeTruth(z)?.container?.childOrder).toEqual([b, a]);
    expect(paneA.style.order).toBe('0');
    expect(Number(paneA.style.zIndex)).toBeGreaterThan(Number(paneB.style.zIndex));

    // The updated declaration already matches store order, but it changes the CSS slots.
    rerender(sorted(3));
    expect(store.getNodeTruth(z)?.container?.childOrder).toEqual([b, a]);
    expect(paneA.style.order).toBe('1');
    expect(paneB.style.order).toBe('0');
  });

  it('mixed JSX + imperative children: JSX first (sorted by order), imperative tail in store order', () => {
    const store = new Store();
    const Stage = () => (
      <Provider store={store}>
        <Zone id={asNodeId('z')} strategyId="grid" config={{ cols: 1 }}>
          <Panel id={asNodeId('jsx-a')} />
          <Panel id={asNodeId('jsx-b')} order={5} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Stage />);
    // Now add an imperative child. Then trigger a re-render so the parent's
    // useChildren subscription fires the layout effect and reconciles.
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('imp-1'),
        parentId: asNodeId('z'),
      }),
    );
    rerender(<Stage />);
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('jsx-b'),
      asNodeId('jsx-a'),
      asNodeId('imp-1'),
    ]);
  });

  it('lock.arrange blocks reconciliation: reordering JSX siblings does not throw and leaves childOrder unchanged', () => {
    const store = new Store();
    const { rerender } = render(
      <Provider store={store}>
        <Tree reversed={false} locked={true} />
      </Provider>,
    );
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('a'),
      asNodeId('b'),
      asNodeId('c'),
    ]);
    expect(() =>
      rerender(
        <Provider store={store}>
          <Tree reversed={true} locked={true} />
        </Provider>,
      ),
    ).not.toThrow();
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('a'),
      asNodeId('b'),
      asNodeId('c'),
    ]);
  });

  it('without the lock, the same JSX reorder does reorder childOrder (control)', () => {
    const store = new Store();
    const { rerender } = render(
      <Provider store={store}>
        <Tree reversed={false} locked={false} />
      </Provider>,
    );
    rerender(
      <Provider store={store}>
        <Tree reversed={true} locked={false} />
      </Provider>,
    );
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([
      asNodeId('c'),
      asNodeId('b'),
      asNodeId('a'),
    ]);
  });
});
