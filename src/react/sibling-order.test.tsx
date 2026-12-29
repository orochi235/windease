// src/react/sibling-order.test.tsx
import { act, cleanup, render } from '@testing-library/react';
import { Fragment, memo, type ReactNode, Suspense, startTransition, useState } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ChildSort, defaultChildSort, preserveStoreOrder } from '../child-sort.js';
import { asNodeId, createNode, type NodeId, Store } from '../index.js';
import { Context, Provider } from './Provider.js';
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

  it('reconciles shell order inside a descendant shadow root', async () => {
    const store = new Store();
    const zone = asNodeId('zone');
    const a = asNodeId('shadow-a');
    const b = asNodeId('shadow-b');
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    render(
      <Provider store={store}>
        <Zone id={zone} strategyId="flow">
          <div
            ref={(el) => {
              el?.append(host);
            }}
          >
            {createPortal(
              <>
                <Panel id={a} />
                <Panel id={b} />
              </>,
              shadow,
            )}
          </div>
        </Zone>
      </Provider>,
    );
    expect(store.getContainerView(zone)?.childOrder).toEqual([a, b]);
    await act(async () => {
      const last = shadow.lastElementChild;
      if (last) shadow.prepend(last);
    });
    expect(store.getContainerView(zone)?.childOrder).toEqual([b, a]);
  });

  it('reorders slotted panes around one no slot takes', async () => {
    const store = new Store();
    const [zone, a, b, c] = ['zone', 'slot-a', 'slot-b', 'slot-c'].map(asNodeId) as NodeId[];
    let shadow!: ShadowRoot;
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone id={zone!} strategyId="flow">
          <div
            ref={(el) => {
              if (!el || el.shadowRoot) return;
              shadow = el.attachShadow({ mode: 'open' });
              shadow.innerHTML = '<slot name="first"></slot><slot name="last"></slot>';
            }}
          >
            <Panel id={a!} data-testid="a" />
            <Panel id={b!} data-testid="b" />
            <Panel id={c!} data-testid="c" />
          </div>
        </Zone>
      </Provider>,
    );
    await act(async () => {
      // A zone boxes each pane, so the box is the web component's light child.
      getByTestId('a').parentElement!.slot = 'first';
      getByTestId('b').parentElement!.slot = 'nowhere';
      getByTestId('c').parentElement!.slot = 'last';
    });
    expect(store.getContainerView(zone!)?.childOrder).toEqual([a, b, c]);
    await act(async () => shadow.prepend(shadow.lastElementChild!));
    expect(store.getContainerView(zone!)?.childOrder).toEqual([c, b, a]);
  });

  it.each([false, true])('follows declared order in a portal (own state: %s)', async (own) => {
    const store = new Store();
    const [zone, a, b, c] = ['zone', 'portal-a', 'portal-b', 'portal-c'].map(asNodeId) as NodeId[];
    const outside = document.createElement('div');
    document.body.append(outside);
    let setIds!: (ids: NodeId[]) => void;
    function Popout({ ids: given }: { ids?: NodeId[] }) {
      const [state, setState] = useState([a!, b!]);
      if (own) setIds = setState;
      return createPortal(
        (given ?? state).map((id) => (
          <section key={id}>
            <Panel id={id} />
          </section>
        )),
        outside,
      );
    }
    function Host() {
      const [ids, setState] = useState([a!, b!]);
      if (!own) setIds = setState;
      return (
        <Zone id={zone!} strategyId="flow">
          {own ? <Popout /> : <Popout ids={ids} />}
        </Zone>
      );
    }
    render(
      <Provider store={store}>
        <Host />
      </Provider>,
    );
    const order = () => store.getContainerView(zone!)?.childOrder;
    expect(order()).toEqual([a, b]);
    await act(async () => setIds([b!, a!]));
    expect(order()).toEqual([b, a]);
    await act(async () => setIds([b!, c!, a!]));
    expect(order()).toEqual([b, c, a]);
    // One pane rendering alone says nothing about where it sits.
    await act(async () => store.setMeta(b!, { title: 'B' }));
    expect(order()).toEqual([b, c, a]);
    outside.remove();
  });

  describe('panes portaled out of the zone', () => {
    const MemoPanel = memo(Panel);
    const [zone, a, b, c, p] = ['zone', 'pa', 'pb', 'pc', 'pp'].map(asNodeId) as NodeId[];
    let outside!: HTMLElement;
    beforeEach(() => {
      outside = document.body.appendChild(document.createElement('div'));
    });
    afterEach(() => outside.remove());

    function mount(Host: () => ReactNode) {
      const store = new Store();
      render(
        <Provider store={store}>
          <Host />
        </Provider>,
      );
      return () => store.getContainerView(zone!)?.childOrder;
    }

    it.each([
      ['parent', 'one portal'],
      ['parent', 'a portal each'],
      ['component inside the zone', 'one portal'],
    ])('follows a reorder of memoized ones by a %s through %s', async (owner, portals) => {
      let setIds!: (ids: NodeId[]) => void;
      const popped = (ids: NodeId[]) =>
        portals === 'one portal'
          ? createPortal(
              ids.map((id) => <MemoPanel key={id} id={id} />),
              outside,
            )
          : ids.map((id) => (
              <Fragment key={id}>{createPortal(<MemoPanel id={id} />, outside)}</Fragment>
            ));
      function Popout() {
        const [ids, set] = useState([a!, b!]);
        setIds = set;
        return popped(ids);
      }
      function Host() {
        const [ids, set] = useState([a!, b!]);
        if (owner === 'parent') setIds = set;
        return (
          <Zone id={zone!} strategyId="flow">
            {owner === 'parent' ? popped(ids) : <Popout />}
          </Zone>
        );
      }
      const order = mount(Host);
      expect(order()).toEqual([a, b]);
      await act(async () => setIds([b!, a!]));
      expect(order()).toEqual([b, a]);
      await act(async () => setIds([c!, b!, a!]));
      expect(order()).toEqual([c, b, a]);
    });

    it('completes a partial declaration pass from separate portals', async () => {
      const second = outside.appendChild(document.createElement('div'));
      let swap!: (on: boolean) => void;
      function Popout() {
        const [swapped, setSwapped] = useState(false);
        swap = setSwapped;
        return (swapped ? [b!, a!] : [a!, b!]).map((pane) =>
          createPortal(
            <MemoPanel id={pane} title={pane === a && swapped ? 'Changed' : undefined} />,
            pane === a ? outside : second,
            pane,
          ),
        );
      }
      const order = mount(() => (
        <Zone id={zone!} strategyId="flow">
          <Popout />
        </Zone>
      ));
      expect(order()).toEqual([a, b]);
      await act(async () => swap(true));
      expect(order()).toEqual([b, a]);
    });

    it.each([
      ['before', 0],
      ['between', 1],
      ['after', 2],
    ])('takes its declared place %s ordinary siblings', async (_, at) => {
      let show!: (on: boolean) => void;
      function Host() {
        const [on, set] = useState(false);
        show = set;
        const panes: ReactNode[] = [a!, b!].map((id) => <MemoPanel key={id} id={id} />);
        if (on)
          panes.splice(
            at,
            0,
            <Fragment key="p">{createPortal(<Panel id={p!} />, outside)}</Fragment>,
          );
        return (
          <Zone id={zone!} strategyId="flow">
            {panes}
          </Zone>
        );
      }
      const order = mount(Host);
      expect(order()).toEqual([a, b]);
      await act(async () => show(true));
      const placed = [a, b];
      placed.splice(at, 0, p);
      expect(order()).toEqual(placed);
    });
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

  it('applies a stable custom sort again when the context Store changes', () => {
    const parent = asNodeId('z');
    const first = asNodeId('a');
    const second = asNodeId('b');
    const sort: ChildSort = () => [second, first];
    const tree = (store: Store) => (
      <Context.Provider value={store}>
        <Zone id={parent} strategyId="grid" sort={sort}>
          <Panel id={first} />
          <Panel id={second} />
        </Zone>
      </Context.Provider>
    );
    const initial = new Store();
    const replacement = new Store();
    const { rerender } = render(tree(initial));
    expect(initial.getContainerView(parent)?.childOrder).toEqual([second, first]);
    rerender(tree(replacement));
    expect(replacement.getContainerView(parent)?.childOrder).toEqual([second, first]);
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
    expect(store.truth.getNode(z)?.container?.childOrder).toEqual([a, b]);
    expect(paneA.style.order).toBe('0');
    expect(Number(paneA.style.zIndex)).toBeGreaterThan(Number(paneB.style.zIndex));

    rerender(sorted(3));
    expect(store.truth.getNode(z)?.container?.childOrder).toEqual([b, a]);
    expect(Number(paneA.style.zIndex)).toBeGreaterThan(Number(paneB.style.zIndex));
    expect(paneA.style.order).toBe('1');
    expect(paneB.style.order).toBe('0');
  });

  it('keeps raised flow slots through removals, ID reuse, and JSX additions', async () => {
    const store = new Store();
    const [z, a, b, c, d] = [
      asNodeId('z'),
      asNodeId('a'),
      asNodeId('b'),
      asNodeId('c'),
      asNodeId('d'),
    ];
    const tree = (includeD: boolean) => (
      <Provider store={store}>
        <Zone
          id={z}
          strategyId="grid"
          hints={{ render: 'flow' }}
          config={{ raise: 'focus' }}
          sort={preserveStoreOrder}
          renderImperative={(node) => node.id}
          style={{ display: 'flex' }}
        >
          <Panel id={a} key={a} />
          <Panel id={c} key={c} />
          {includeD && <Panel id={d} key={d} />}
        </Zone>
      </Provider>
    );
    const { container, rerender } = render(tree(false));
    const slot = (id: string) =>
      container.querySelector<HTMLElement>(`[data-node="${id}"]`)?.style.order;
    const addB = () => {
      store.registerNode(createNode({ id: b, parentId: z, kind: 'panel', focus: true }));
      store.showNode(b);
    };
    await act(async () => addB());
    await act(async () => store.setChildOrder(z, [a, b, c]));
    expect([slot(a), slot(b), slot(c)]).toEqual(['0', '1', '2']);
    await act(async () => store.focusNode(a));
    expect(store.getContainerView(z)?.childOrder).toEqual([a, b, c]);
    expect([slot(a), slot(b), slot(c)]).toEqual(['0', '1', '2']);
    await act(async () => {
      store.unregisterNode(b);
      addB();
    });
    expect([slot(a), slot(c), slot(b)]).toEqual(['0', '1', '2']);
    rerender(tree(true));
    expect([slot(a), slot(c), slot(b), slot(d)]).toEqual(['0', '1', '2', '3']);

    await act(async () => store.setChildOrder(z, [a, d, b, c]));
    expect([slot(a), slot(d), slot(b), slot(c)]).toEqual(['0', '1', '2', '3']);
  });

  it('renders plain flow imperative children in the Store order', async () => {
    const store = new Store();
    const [z, a, b] = [asNodeId('z'), asNodeId('a'), asNodeId('b')];
    const { container } = render(
      <Provider store={store}>
        <Zone
          id={z}
          hints={{ render: 'flow' }}
          style={{ display: 'flex' }}
          renderImperative={(node) => node.id}
        />
      </Provider>,
    );
    const order = () =>
      [...container.querySelectorAll('[data-node="z"] [data-node]')].map((element) =>
        element.getAttribute('data-node'),
      );
    await act(async () => {
      for (const id of [a, b]) {
        store.registerNode(createNode({ id, parentId: z, kind: 'panel', focus: true }));
        store.showNode(id);
      }
    });
    expect(order()).toEqual([a, b]);
    await act(async () => store.reorderInParent(b, 0));
    expect(order()).toEqual([b, a]);
  });

  it('reruns a stable sort when an imperative child arrives or a JSX child is pinned', async () => {
    const store = new Store();
    const [z, a, b, inbox] = [asNodeId('z'), asNodeId('a'), asNodeId('b'), asNodeId('inbox')];
    const sort = vi.fn<ChildSort>((observed, current) => {
      const declared = observed.map((entry) => entry.id);
      return current.includes(inbox) ? [inbox, ...declared] : declared;
    });
    render(
      <Provider store={store}>
        <Zone id={z} strategyId="grid" sort={sort}>
          <Panel id={a} />
          <Panel id={b} />
        </Zone>
      </Provider>,
    );
    await act(async () => {
      store.registerNode(createNode({ id: inbox, parentId: z, kind: 'panel', focus: true }));
      store.showNode(inbox);
    });
    expect(store.getContainerView(z)?.childOrder).toEqual([inbox, a, b]);
    await act(async () => store.setPinned(a, 1));
    expect(sort.mock.lastCall?.[0].map((entry) => entry.id)).toEqual([b]);
    expect(store.getContainerView(z)?.childOrder).toEqual([inbox, a, b]);
  });

  it('reruns a stable sort when the store moves the children it is given', async () => {
    const store = new Store();
    const [z, a, b, tools] = [asNodeId('z'), asNodeId('a'), asNodeId('b'), asNodeId('tools')];
    const sort = vi.fn<ChildSort>((_observed, current) => {
      const [first, ...rest] = current.filter((id) => id !== tools);
      return first ? [first, tools, ...rest] : [tools];
    });
    render(
      <Provider store={store}>
        <Zone id={z} strategyId="grid" sort={sort}>
          <Panel id={a} />
          <Panel id={tools} />
          <Panel id={b} />
        </Zone>
      </Provider>,
    );
    const order = () => store.truth.getContainerView(z)?.childOrder;
    expect(order()).toEqual([a, tools, b]);
    sort.mockClear();
    await act(async () => store.setChildOrder(z, [b, a, tools]));
    expect(order()).toEqual([b, tools, a]);
    expect(sort).toHaveBeenCalledTimes(1);

    // Held back by the lock, then applied once it goes.
    await act(async () => {
      store.setChildOrder(z, [a, b, tools]);
      store.setLock(z, { arrange: true });
    });
    expect(order()).toEqual([a, b, tools]);
    await act(async () => store.setLock(z, false));
    expect(order()).toEqual([a, tools, b]);
  });

  it('sorts children that replace others under the same ids', async () => {
    const store = new Store();
    const [z, a, b] = [asNodeId('z'), asNodeId('a'), asNodeId('b')];
    const byId: ChildSort = (_observed, current) => [...current].sort();
    render(
      <Provider store={store}>
        <Zone id={z} strategyId="grid" sort={byId} />
      </Provider>,
    );
    const add = (id: NodeId) => {
      store.registerNode(createNode({ id, parentId: z, kind: 'panel' }));
      store.showNode(id);
    };
    await act(async () => {
      add(a);
      add(b);
    });
    expect(store.getContainerView(z)?.childOrder).toEqual([a, b]);
    await act(async () =>
      store.transact(() => {
        store.unregisterNode(a);
        store.unregisterNode(b);
        add(b);
        add(a);
      }),
    );
    expect(store.getContainerView(z)?.childOrder).toEqual([a, b]);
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
