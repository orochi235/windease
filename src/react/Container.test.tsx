import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { childElementsForContainer } from '../dnd/insertionIndex.js';
import {
  asNodeId,
  createNode,
  type GeometrySource,
  gridStrategy,
  type LayoutStrategy,
  type NodeId,
  Store,
  shelfStrategy,
  stripStrategy,
} from '../index.js';
import {
  GeometryProvider,
  useGeometryRegistry,
  useGeometrySource,
} from './focus/useGeometrySource.js';
import { type ChromeMap, Container, Panel, ParentScope, Zone } from './index.js';
import { useLayoutContext } from './LayoutContext.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const PANEL_CHROME: ChromeMap = {
  panel: ({ node }) => <div data-testid={`p-${node.id}`}>{String(node.id)}</div>,
};

function makeGridStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'grid', config: { cols: 2 } },
      id: asNodeId('z'),
    }),
  );
  s.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('a'),
      parentId: asNodeId('z'),
    }),
  );
  s.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('b'),
      parentId: asNodeId('z'),
    }),
  );
  s.showNode(asNodeId('a'));
  s.showNode(asNodeId('b'));
  return s;
}

function withProviders(store: Store, strategies: Record<string, unknown>, ui: React.ReactNode) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={strategies as never}>{ui}</StrategyRegistryProvider>
    </Provider>
  );
}

it.each([{ h: 'content' }, { w: 'content', h: 'content' }, { w: 'content' }] as const)(
  'wraps a turned content-measured pane at its upright width with %o',
  (sizing) => {
    const store = new Store();
    const shelf = asNodeId('shelf');
    const pane = asNodeId('card');
    store.registerNode(
      createNode({ id: shelf, container: { strategyId: 'shelf', config: { rotate: true } } }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        id: pane,
        parentId: shelf,
        hints: { preferredSize: { w: 120, h: 30 }, sizing },
      }),
    );
    store.showNode(pane);
    const { getByTestId } = render(
      withProviders(
        store,
        { shelf: shelfStrategy },
        <Container parentId={shelf} viewport={{ w: 100, h: 180 }} chrome={PANEL_CHROME} />,
      ),
    );
    const measured = getByTestId('p-card').closest<HTMLElement>('.windease-measure');
    expect(measured?.closest<HTMLElement>('[data-node="card"]')?.style.width).toBe('30px');
    expect(measured?.style.width).toBe('120px');
  },
);

it('measures a pane that takes over an id at the viewport, not at the old width', async () => {
  const store = new Store();
  const zone = asNodeId('zone');
  const card = asNodeId('card');
  const paged: LayoutStrategy<void, NodeId> = {
    name: 'paged',
    layout: ({ options }) =>
      options.show
        ? {
            placements: new Map([[card, { x: 0, y: 0, z: 0, w: 120, h: 40 }]]),
            affordances: [],
          }
        : { placements: new Map(), unplaced: [card], affordances: [] },
  };
  store.registerNode(
    createNode({ id: zone, container: { strategyId: 'paged', config: { show: true } } }),
  );
  const add = () => {
    store.registerNode(
      createNode({ kind: 'panel', id: card, parentId: zone, hints: { sizing: { h: 'content' } } }),
    );
    store.showNode(card);
  };
  add();
  const { getByTestId } = render(
    withProviders(
      store,
      { paged },
      <Container parentId={zone} viewport={{ w: 300, h: 180 }} chrome={PANEL_CHROME} />,
    ),
  );
  const width = () =>
    getByTestId('p-card').closest<HTMLElement>('.windease-measure')?.parentElement?.style.width;
  expect(width()).toBe('120px');
  await act(async () => store.updateContainerConfig(zone, { show: false }));
  expect(width()).toBe('120px');
  await act(async () =>
    store.transact(() => {
      store.unregisterNode(card);
      add();
    }),
  );
  expect(width()).toBe('300px');
});

it('draws an overlay without chrome inside its own layout scope', () => {
  const store = makeGridStore();
  const Overlay = () => (
    <span data-testid="overlay-count">{useLayoutContext().placements.size}</span>
  );
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
        <Container parentId={asNodeId('z')} viewport={{ w: 200, h: 200 }} overlay={Overlay} />
      </StrategyRegistryProvider>
    </Provider>,
  );

  expect(Number(getByTestId('overlay-count').textContent)).toBeGreaterThan(0);
});

describe('Container — overlay callback', () => {
  it('keeps inline overlay content mounted through parent renders', () => {
    const store = makeGridStore();
    const tree = (label: string) =>
      withProviders(
        store,
        { grid: gridStrategy },
        <Container
          parentId={asNodeId('z')}
          viewport={{ w: 200, h: 100 }}
          overlay={() => <input aria-label={label} />}
        />,
      );
    const { getByRole, rerender } = render(tree('initial'));
    const editor = getByRole('textbox') as HTMLInputElement;
    editor.value = 'draft';
    editor.focus();

    rerender(tree('updated'));

    expect(getByRole('textbox', { name: 'updated' })).toBe(editor);
    expect(editor.value).toBe('draft');
    expect(document.activeElement).toBe(editor);
  });

  it('overlay function receives live layout (placements + viewport)', () => {
    const store = makeGridStore();
    let captured: { placementsCount?: number; w?: number | undefined; h?: number | undefined } = {};
    const overlay = ({
      placements,
      viewport,
    }: {
      placements: Map<string, unknown>;
      viewport: { w: number; h: number } | null;
    }) => {
      captured = {
        placementsCount: placements.size,
        w: viewport?.w,
        h: viewport?.h,
      };
      return null;
    };
    render(
      withProviders(
        store,
        { grid: gridStrategy },
        <Container
          parentId={asNodeId('z')}
          chrome={PANEL_CHROME}
          viewport={{ w: 200, h: 100 }}
          overlay={overlay}
        />,
      ),
    );
    expect(captured.placementsCount).toBe(2);
    expect(captured.w).toBe(200);
    expect(captured.h).toBe(100);
  });

  it('overlay function exposes draggingAffordanceId (null at rest)', () => {
    const store = makeGridStore();
    let seenId: string | null | undefined;
    render(
      withProviders(
        store,
        { grid: gridStrategy },
        <Container
          parentId={asNodeId('z')}
          chrome={PANEL_CHROME}
          viewport={{ w: 200, h: 100 }}
          overlay={(ctx) => {
            seenId = ctx.draggingAffordanceId;
            return null;
          }}
        />,
      ),
    );
    expect(seenId).toBeNull();
  });
});

describe('Container — affordances callback', () => {
  it('custom affordance renderer replaces the default per affordance', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x' } },
        id: asNodeId('s'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('s'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('s'),
      }),
    );
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    const { container } = render(
      withProviders(
        store,
        { strip: stripStrategy },
        <Container
          parentId={asNodeId('s')}
          chrome={PANEL_CHROME}
          viewport={{ w: 200, h: 100 }}
          affordances={({ affordance }) => (
            <div data-testid={`custom-${affordance.id}`} data-kind={affordance.kind} />
          )}
        />,
      ),
    );
    // Custom marker present; the default [data-affordance-hit] outer div is not.
    expect(container.querySelector('[data-testid="custom-resize-x-a"]')).not.toBeNull();
    expect(container.querySelector('[data-affordance-hit]')).toBeNull();
  });

  it('custom affordance dispatch updates persisted placement size', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
        id: asNodeId('s'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('s'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('s'),
      }),
    );
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    let capturedDispatch: ((e: import('../index.js').LayoutEvent) => void) | null = null;
    render(
      withProviders(
        store,
        { strip: stripStrategy },
        <Container
          parentId={asNodeId('s')}
          chrome={PANEL_CHROME}
          viewport={{ w: 200, h: 100 }}
          affordances={({ affordance, dispatch }) => {
            capturedDispatch = dispatch;
            return <div data-id={affordance.id} />;
          }}
        />,
      ),
    );
    expect(capturedDispatch).not.toBeNull();
    act(() => {
      capturedDispatch?.({ affordanceId: 'resize-x-a', kind: 'drag', payload: { dx: 40 } });
    });
    expect(store.getPlacement(asNodeId('a')).size).toMatchObject({ w: 140 });
  });

  it('a custom renderer marks the pane it arms through onArm', async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
        id: asNodeId('s'),
      }),
    );
    for (const id of ['a', 'b']) {
      store.registerNode(
        createNode({ kind: 'panel', focus: true, id: asNodeId(id), parentId: asNodeId('s') }),
      );
      store.showNode(asNodeId(id));
    }
    let arm: ((id: import('../index.js').NodeId | null) => void) | null = null;
    const { container } = render(
      withProviders(
        store,
        { strip: stripStrategy },
        <Container
          parentId={asNodeId('s')}
          chrome={PANEL_CHROME}
          viewport={{ w: 200, h: 100 }}
          affordances={({ affordance, onArm }) => {
            arm = onArm;
            return <div data-id={affordance.id} />;
          }}
        />,
      ),
    );
    const armedIds = () =>
      [...container.querySelectorAll('[data-bury-armed]')].map((el) =>
        el.getAttribute('data-node'),
      );
    expect(armedIds()).toEqual([]);
    await act(async () => arm?.(asNodeId('b')));
    expect(armedIds()).toEqual(['b']);
    await act(async () => arm?.(null));
    expect(armedIds()).toEqual([]);
  });
});

describe('Container declarative children', () => {
  it.each(['scope', 'zone'])('uses the order from the registry host under %s', (host) => {
    const store = new Store();
    const z = asNodeId('z');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const sort = () => [b, a];
    const panes = [<Panel key={a} id={a} />, <Panel key={b} id={b} />];
    if (host === 'scope') {
      store.registerNode(createNode({ id: z, container: { strategyId: 'flow', config: {} } }));
      store.showNode(z);
    }
    const { container } = render(
      <Provider store={store}>
        {host === 'zone' ? (
          <Zone id={z} hints={{ render: 'flow' }} sort={sort}>
            <Container parentId={z}>{panes}</Container>
          </Zone>
        ) : (
          <ParentScope parentId={z}>
            <Container parentId={z} sort={sort}>
              {panes}
            </Container>
          </ParentScope>
        )}
      </Provider>,
    );
    expect(store.truth.getNode(z)?.container?.childOrder).toEqual([b, a]);
    const roots = container.querySelectorAll('[data-node-container-root][data-node-container="z"]');
    expect(roots).toHaveLength(1);
    expect(childElementsForContainer(roots[0]!).map(({ id }) => id)).toEqual([a, b]);
    expect(container.querySelector<HTMLElement>('[data-node="a"]')?.style.order).toBe('1');
    expect(container.querySelector<HTMLElement>('[data-node="b"]')?.style.order).toBe('0');
  });

  it('keeps the enclosing preset’s placements through a same-node wrapper', () => {
    const store = new Store();
    const z = asNodeId('z');
    const a = asNodeId('a');
    const { getByTestId } = render(
      withProviders(
        store,
        { strip: stripStrategy },
        <Zone id={z} strategyId="strip" config={{ fill: true }} viewport={{ w: 200, h: 100 }}>
          <Container parentId={z}>
            <Panel id={a} data-testid="placed-pane" />
          </Container>
        </Zone>,
      ),
    );
    expect(getByTestId('placed-pane').parentElement?.style).toMatchObject({
      position: 'absolute',
      width: '200px',
      height: '100px',
    });
  });

  it('renders provided children directly', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols: 1 } },
        id: asNodeId('z'),
      }),
    );
    const { getByText } = render(
      <Provider store={store}>
        <Container parentId={asNodeId('z')}>
          <span>hello</span>
          <Panel id={asNodeId('nested')} />
        </Container>
      </Provider>,
    );
    expect(getByText('hello').textContent).toBe('hello');
    expect(store.getNode(asNodeId('nested'))?.membership?.parentId).toBe('z');
  });
});

it.each([false, true])(
  'omits a pane with no matching chrome from focus and geometry (flow: %s)',
  (flow) => {
    const store = makeGridStore();
    const missing = asNodeId('a');
    const editor = asNodeId('b');
    store.setKind(missing, 'preview');
    if (flow) store.setHints(asNodeId('z'), { render: 'flow' });
    let read!: ReturnType<typeof useGeometryRegistry>;
    let source!: GeometrySource;
    function Probe() {
      read = useGeometryRegistry();
      source = useGeometrySource();
      return null;
    }
    const { container } = render(
      withProviders(
        store,
        { grid: gridStrategy },
        <GeometryProvider>
          <Container parentId={asNodeId('z')} viewport={{ w: 200, h: 100 }} chrome={PANEL_CHROME} />
          <Probe />
        </GeometryProvider>,
      ),
    );

    expect(container.querySelector('[data-node="a"]')).toBeNull();
    expect(container.querySelector('[data-node="b"]')).not.toBeNull();
    expect(read?.rects.has(missing)).toBe(false);
    expect(source.isPlaced?.(missing)).toBe(false);
    expect(source.isPlaced?.(editor)).not.toBe(false);
    if (!flow) expect(read?.rects.has(editor)).toBe(true);
  },
);
