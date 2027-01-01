import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { type ReactNode, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  type GeometrySource,
  gridStrategy,
  type NodeId,
  Store,
  stripStrategy,
} from '../../index.js';
import { onScreen, toPage } from '../../space.js';
import { Container } from '../Container.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { useFlowGeometry } from './useFlowGeometry.js';
import {
  GeometryOwnership,
  GeometryProvider,
  type GeometryRegistry,
  useGeometryRegistry,
  useGeometrySource,
  useScopedGeometrySource,
} from './useGeometrySource.js';
import { usePublishGeometry } from './usePublishGeometry.js';

function makeStore(): Store {
  const s = new Store();
  const z = asNodeId('z');
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
      id: z,
    }),
  );
  s.showNode(z);
  for (const c of ['a', 'b']) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: z }));
    s.showNode(nid);
  }
  return s;
}

/** Hands the source out so the test can read it after mount, the way a keydown
 *  handler does. A render-phase read is always empty: `<Container>` fills the
 *  registry from an effect, and nothing re-renders a reader when it does. */
function Probe({ onSource }: { onSource: (g: GeometrySource) => void }) {
  onSource(useGeometrySource());
  return null;
}

function Flow({
  id,
  placed,
  shell,
  children,
}: {
  id: NodeId;
  placed?: boolean;
  shell?: boolean;
  children: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  useFlowGeometry(id, element, true, undefined, placed);
  return (
    <div ref={element} data-node={shell ? id : undefined}>
      {children}
    </div>
  );
}

function RegistryProbe({ onRegistry }: { onRegistry: (registry: GeometryRegistry) => void }) {
  const registry = useGeometryRegistry();
  if (registry) onRegistry(registry);
  return null;
}

function flowRegistry(store: Store) {
  let registry: GeometryRegistry | undefined;
  return {
    tree(children: ReactNode) {
      return (
        <Provider store={store}>
          <GeometryProvider>
            {children}
            <RegistryProbe
              onRegistry={(value) => {
                registry = value;
              }}
            />
          </GeometryProvider>
        </Provider>
      );
    },
    get registry() {
      if (!registry) throw new Error('Geometry registry was not mounted');
      return registry;
    },
  };
}

function mount(store = makeStore(), strategy = stripStrategy) {
  let geometry: GeometrySource | null = null;
  render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: strategy as never }}>
        <GeometryProvider>
          <Container parentId={asNodeId('z')} chrome={() => null} viewport={{ w: 200, h: 100 }} />
          <Probe
            onSource={(g) => {
              geometry = g;
            }}
          />
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  if (!geometry) throw new Error('Probe never rendered');
  return geometry as GeometrySource;
}

describe('useGeometrySource', () => {
  it('keeps the owning root renderer’s placement status after another renderer commits', () => {
    const store = makeStore();
    const root = asNodeId('z');
    const child = asNodeId('b');
    store.setStrategy(root, 'grid');
    store.updateContainerConfig(root, {
      cols: 1,
      cell: { w: 60, h: 40 },
      overflowMode: 'unplaced',
    });
    let geometry: GeometrySource | undefined;
    function Narrow() {
      const [revision, update] = useState(0);
      return (
        <>
          <button type="button" onClick={() => update(revision + 1)}>
            Refresh narrow
          </button>
          <Container
            parentId={root}
            chrome={() => null}
            viewport={{ w: 60, h: 40 }}
            className={`narrow-${revision}`}
          />
        </>
      );
    }
    const { getByRole, container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <GeometryProvider>
            <Narrow />
            <Container
              parentId={root}
              chrome={() => null}
              viewport={{ w: 120, h: 120 }}
              className="wide"
            />
            <Probe
              onSource={(source) => {
                geometry = source;
              }}
            />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(container.querySelector('.narrow-0 [data-node="b"]')).toBeNull();
    expect(container.querySelector('.wide [data-node="b"]')).not.toBeNull();
    expect(geometry!.isPlaced?.(child)).toBe(true);
    fireEvent.click(getByRole('button', { name: 'Refresh narrow' }));
    expect(container.querySelector('.narrow-1')).not.toBeNull();
    expect(geometry!.rectOf(child)).not.toBeNull();
    expect(geometry!.isPlaced?.(child)).toBe(true);
  });

  it('measures wrapped flow panes belonging to the container', () => {
    const store = makeStore();
    const zone = asNodeId('z');
    const fixture = flowRegistry(store);
    const view = render(
      fixture.tree(
        <Flow id={zone}>
          <div>
            <div data-node="a" data-testid="member" />
          </div>
          <div data-node="foreign" data-testid="foreign" />
        </Flow>,
      ),
    );
    store.registerNode(createNode({ id: asNodeId('foreign') }));
    for (const id of ['member', 'foreign']) {
      view.getByTestId(id).getBoundingClientRect = () => new DOMRect(10, 20, 80, 20);
    }
    fixture.registry.refreshFlowGeometry();
    expect(fixture.registry.rects.get('a')?.y).toBe(20);
    expect(fixture.registry.rects.has('foreign')).toBe(false);
  });

  it('refreshes flow boxes for shadow motion and slotted attribute changes', async () => {
    const fixture = flowRegistry(makeStore());
    const view = render(
      fixture.tree(
        <Flow id={asNodeId('z')}>
          <div data-testid="host">
            <div data-node="a" data-testid="pane" />
          </div>
        </Flow>,
      ),
    );
    const host = view.getByTestId('host');
    const pane = view.getByTestId('pane');
    const shadow = host.attachShadow({ mode: 'open' });
    const wrapper = shadow.appendChild(document.createElement('div'));
    const slot = wrapper.appendChild(document.createElement('slot'));
    let y = 10;
    pane.getBoundingClientRect = () =>
      new DOMRect(0, y, 80, pane.hasAttribute('data-muted') ? 0 : 20);
    await act(async () => host.append(document.createElement('span')));

    await act(async () => slot.dispatchEvent(new Event('slotchange', { bubbles: true })));
    expect(fixture.registry.rects.get('a')?.y).toBe(10);

    y = 30;
    wrapper.dispatchEvent(new Event('transitionend', { bubbles: true }));
    await waitFor(() => expect(fixture.registry.rects.get('a')?.y).toBe(30));

    y = 50;
    await act(async () => wrapper.setAttribute('data-density', 'compact'));
    await waitFor(() => expect(fixture.registry.rects.get('a')?.y).toBe(50));

    await act(async () => pane.setAttribute('data-muted', ''));
    await waitFor(() => expect(fixture.registry.rects.has('a')).toBe(false));
  });

  it('keeps a flow shell inset when its outer placement slot is still settling', () => {
    const store = makeStore();
    const flow = asNodeId('flow');
    const child = asNodeId('child');
    store.registerNode(
      createNode({
        id: flow,
        parentId: asNodeId('z'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.registerNode(createNode({ id: child, parentId: flow }));
    const fixture = flowRegistry(store);
    const view = render(
      fixture.tree(
        <div data-node-container-root="" data-node-container="z">
          <div data-placement-box={flow} data-testid="slot">
            <Flow id={flow} placed shell>
              <div data-node={child} data-testid="child" />
            </Flow>
          </div>
        </div>,
      ),
    );
    const slot = view.getByTestId('slot');
    slot.getBoundingClientRect = () => new DOMRect(0, 80, 80, 70);
    slot.firstElementChild!.getBoundingClientRect = () => new DOMRect(0, 92, 80, 58);
    view.getByTestId('child').getBoundingClientRect = () => new DOMRect(0, 99, 80, 20);
    fixture.registry.rects.set(flow, toPage(onScreen({ x: 0, y: 100, z: 0, w: 80, h: 70 }), null));
    fixture.registry.refreshFlowGeometry();
    expect(fixture.registry.rects.get(child)?.y).toBe(119);
  });

  it('moves flow children with a scroller inside a placed parent', () => {
    const store = makeStore();
    const parent = asNodeId('z');
    const flow = asNodeId('flow');
    const child = asNodeId('child');
    store.registerNode(
      createNode({
        id: flow,
        parentId: parent,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.registerNode(createNode({ id: child, parentId: flow }));
    function PlacedParent({ children }: { children: ReactNode }) {
      const ref = useRef<HTMLDivElement>(null);
      usePublishGeometry(parent, ref, {
        placements: new Map([[flow, { x: 0, y: 100, z: 0, w: 80, h: 80 }]]),
        visible: { x: 0, y: 0, w: 0, h: 0 },
      });
      return (
        <div ref={ref} data-node-container-root="" data-node-container={parent}>
          {children}
        </div>
      );
    }
    const fixture = flowRegistry(store);
    const view = render(
      fixture.tree(
        <PlacedParent>
          <div data-testid="scroller" style={{ overflow: 'auto' }}>
            <div data-node={flow} data-testid="slot">
              <Flow id={flow} placed>
                <div data-node={child} data-testid="child" />
              </Flow>
            </div>
          </div>
        </PlacedParent>,
      ),
    );
    const scroller = view.getByTestId('scroller');
    view.getByTestId('slot').getBoundingClientRect = () =>
      new DOMRect(0, 100 - scroller.scrollTop, 80, 80);
    view.getByTestId('child').getBoundingClientRect = () =>
      new DOMRect(0, 115 - scroller.scrollTop, 80, 20);
    fixture.registry.refreshFlowGeometry();
    expect(fixture.registry.rects.get(child)?.y).toBe(115);

    scroller.scrollTop = 40;
    fixture.registry.refreshFlowGeometry();
    expect(fixture.registry.rects.get(flow)?.y).toBe(60);
    expect(fixture.registry.rects.get(child)?.y).toBe(75);
  });

  it('restores a stationary renderer’s geometry when the last writer unmounts', () => {
    const fixture = flowRegistry(makeStore());
    const root = asNodeId('z');
    const surviving = (
      <Flow id={root}>
        <div data-node="a" data-testid="surviving" />
      </Flow>
    );
    const removed = (
      <Flow id={root}>
        <div data-node="a" data-testid="removed" />
      </Flow>
    );
    const view = render(
      fixture.tree(
        <>
          {surviving}
          {removed}
        </>,
      ),
    );
    view.getByTestId('surviving').getBoundingClientRect = () => new DOMRect(12, 0, 40, 20);
    view.getByTestId('removed').getBoundingClientRect = () => new DOMRect(70, 0, 40, 20);
    fixture.registry.refreshFlowGeometry();
    expect(fixture.registry.rects.get('a')?.x).toBe(70);

    view.rerender(
      fixture.tree(
        <>
          {surviving}
          {null}
        </>,
      ),
    );
    expect(fixture.registry.rects.get('a')?.x).toBe(12);
  });

  it('reports a rect for every placed child', () => {
    const geometry = mount();
    expect(geometry.rectOf(asNodeId('a'))?.w).toBeGreaterThan(0);
    expect(geometry.rectOf(asNodeId('b'))?.w).toBeGreaterThan(0);
  });

  it('lays the two children of a 200px row side by side', () => {
    const geometry = mount();
    const a = geometry.rectOf(asNodeId('a'));
    const b = geometry.rectOf(asNodeId('b'));
    if (!a || !b) throw new Error('both children should be placed');
    expect(b.x).toBeGreaterThanOrEqual(a.x + a.w);
  });

  it('reports null for a node nobody placed', () => {
    const geometry = mount();
    expect(geometry.rectOf(asNodeId('nope'))).toBeNull();
  });

  it('distinguishes explicitly withheld children from unmeasured nodes', async () => {
    const store = makeStore();
    const a = asNodeId('a');
    const b = asNodeId('b');
    const geometry = mount(store);
    expect(geometry.isPlaced?.(a)).toBe(true);
    expect(geometry.isPlaced?.(b)).toBe(true);
    expect(geometry.isPlaced?.(asNodeId('missing'))).toBeUndefined();

    await act(async () => store.updateContainerConfig(asNodeId('z'), { maxItems: 1 }));
    expect(geometry.isPlaced?.(a)).toBe(true);
    expect(geometry.rectOf(b)).toBeNull();
    expect(geometry.isPlaced?.(b)).toBe(false);

    await act(async () => store.updateContainerConfig(asNodeId('z'), { maxItems: 2 }));
    expect(geometry.isPlaced?.(b)).toBe(true);
  });

  it.each(['placed', 'flow'] as const)(
    'withdraws a %s pane hidden by an element inserted beside its container’s ancestor',
    async (mode) => {
      const store = makeStore();
      if (mode === 'flow') store.setHints(asNodeId('z'), { render: 'flow' });
      let geometry!: GeometrySource;
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <style>{'.hide-first + * [data-node="a"] { display: none }'}</style>
            <section>
              <GeometryProvider>
                <Container
                  parentId={asNodeId('z')}
                  chrome={() => null}
                  viewport={{ w: 200, h: 100 }}
                />
                <Probe
                  onSource={(source) => {
                    geometry = source;
                  }}
                />
              </GeometryProvider>
            </section>
          </StrategyRegistryProvider>
        </Provider>,
      );
      const a = asNodeId('a');
      expect(geometry.isPlaced?.(a)).not.toBe(false);
      const flag = document.createElement('i');
      flag.className = 'hide-first';
      await act(async () => container.querySelector('section')!.before(flag));
      await waitFor(() => expect(geometry.isPlaced?.(a)).toBe(false));
      expect(geometry.isPlaced?.(asNodeId('b'))).not.toBe(false);
      await act(async () => flag.remove());
      await waitFor(() => expect(geometry.isPlaced?.(a)).not.toBe(false));
    },
  );

  it('publishes collapse changes even when a pane keeps the same bounds', async () => {
    const store = makeStore();
    const pane = asNodeId('a');
    const geometry = mount(store, {
      ...stripStrategy,
      configSpec: { ...stripStrategy.configSpec, markCollapsed: 'boolean' },
      layout(input) {
        const result = stripStrategy.layout(input);
        const rect = result.placements.get(pane);
        if (rect && input.options.markCollapsed === true) {
          return {
            ...result,
            placements: new Map(result.placements).set(pane, { ...rect, collapsed: true }),
          };
        }
        return result;
      },
    });
    const before = geometry.rectOf(pane);
    expect(geometry.isCollapsed?.(pane)).toBe(false);
    await act(async () => store.updateContainerConfig(asNodeId('z'), { markCollapsed: true }));
    expect(geometry.rectOf(pane)).toMatchObject(before!);
    expect(geometry.isCollapsed?.(pane)).toBe(true);
    await act(async () => store.updateContainerConfig(asNodeId('z'), { markCollapsed: false }));
    expect(geometry.isCollapsed?.(pane)).toBe(false);
  });
});

it.each([false, true])('projects positioning outside the inner scroller (fixed: %s)', (fixed) => {
  const fixture = flowRegistry(makeStore());
  const pane = asNodeId('a');
  function Placed() {
    const shell = useRef<HTMLDivElement>(null);
    const scroller = useRef<HTMLDivElement>(null);
    usePublishGeometry(
      asNodeId('z'),
      shell,
      {
        placements: new Map([[pane, { x: 20, y: 10, z: 0, w: 80, h: 40 }]]),
        visible: { x: 0, y: 40, w: 100, h: 100 },
      },
      scroller,
    );
    return (
      <div ref={shell} data-testid="position-shell" style={{ position: 'relative' }}>
        <div ref={scroller} data-testid="position-scroller" style={{ overflow: 'auto' }}>
          <div data-node={pane} style={{ position: fixed ? 'fixed' : 'absolute' }} />
        </div>
      </div>
    );
  }
  const view = render(fixture.tree(<Placed />));
  view.getByTestId('position-shell').getBoundingClientRect = () => new DOMRect(100, 50, 100, 100);
  view.getByTestId('position-scroller').scrollTop = 40;
  fixture.registry.refreshFlowGeometry();
  expect(fixture.registry.rects.get(pane)).toMatchObject(
    fixed ? { x: 20, y: 10 } : { x: 120, y: 60 },
  );
});

it('resolves the same pane ID in each asking focus scope', () => {
  const fixture = flowRegistry(makeStore());
  const pane = asNodeId('a');
  const root = asNodeId('z');
  const sources = new Map<string, GeometrySource>();
  function Scope({ name }: { name: string }) {
    const ref = useRef<HTMLDivElement>(null);
    sources.set(name, useScopedGeometrySource(ref));
    return (
      <div ref={ref} className="windease-focus-root">
        <Flow id={root}>
          <div data-node={pane} data-testid={name} />
        </Flow>
      </div>
    );
  }
  const view = render(
    fixture.tree(
      <>
        <Scope name="left" />
        <Scope name="right" />
      </>,
    ),
  );
  view.getByTestId('left').getBoundingClientRect = () => new DOMRect(10, 0, 40, 20);
  view.getByTestId('right').getBoundingClientRect = () => new DOMRect(90, 0, 40, 20);
  fixture.registry.refreshFlowGeometry();
  expect(sources.get('left')?.rectOf(pane)?.x).toBe(10);
  expect(sources.get('right')?.rectOf(pane)?.x).toBe(90);
});

it('keeps the outer renderer’s rectangle when a nested copy refreshes', () => {
  const fixture = flowRegistry(makeStore());
  const pane = asNodeId('a');
  const root = asNodeId('z');
  function Outer({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    const owner = usePublishGeometry(root, ref, {
      placements: new Map([[pane, { x: 10, y: 0, z: 0, w: 80, h: 40 }]]),
      visible: { x: 0, y: 0, w: 100, h: 100 },
    });
    return (
      <div ref={ref}>
        <GeometryOwnership.Provider value={owner}>{children}</GeometryOwnership.Provider>
      </div>
    );
  }
  const view = render(
    fixture.tree(
      <Outer>
        <div data-node={pane} />
        <Flow id={root}>
          <div data-node={pane} data-testid="nested-copy" />
        </Flow>
      </Outer>,
    ),
  );
  view.getByTestId('nested-copy').getBoundingClientRect = () => new DOMRect(110, 0, 80, 40);
  fixture.registry.refreshFlowGeometry();
  expect(fixture.registry.rects.get(pane)?.x).toBe(10);
});

it('keeps a measured alternate when the preferred view draws a boxless group', () => {
  const store = makeStore();
  const parent = asNodeId('z');
  const group = asNodeId('a');
  const inner = asNodeId('inner');
  const other = asNodeId('b');
  store.ensureContainer(group, 'strip', {});
  store.registerNode(createNode({ id: inner, parentId: group }));
  store.showNode(inner);
  const fixture = flowRegistry(store);
  let source!: GeometrySource;
  function Preferred() {
    const [show, setShow] = useState(true);
    const shell = useRef<HTMLDivElement>(null);
    usePublishGeometry(parent, shell, {
      placements: new Map([
        [group, { x: 0, y: 0, z: 0, w: 40, h: 40 }],
        [other, { x: 40, y: 0, z: 0, w: 40, h: 40 }],
      ]),
      visible: { x: 0, y: 0, w: 80, h: 40 },
      readDrawn: () => new Set(show ? [group, other] : [other]),
    });
    return (
      <div ref={shell}>
        <button type="button" onClick={() => setShow(false)}>
          Hide group
        </button>
        <div data-node={group} style={{ display: 'contents' }}>
          <div data-node={inner} />
        </div>
        <div data-node={other} />
      </div>
    );
  }
  const view = render(
    fixture.tree(
      <>
        <Flow id={parent}>
          <div data-node={group} data-testid="alternate" />
        </Flow>
        <Preferred />
        <Probe
          onSource={(geometry) => {
            source = geometry;
          }}
        />
      </>,
    ),
  );
  const measure = vi
    .spyOn(view.getByTestId('alternate'), 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(110, 0, 40, 40));
  fixture.registry.refreshFlowGeometry();
  expect(fixture.registry.rects.get(group)?.x).toBe(110);
  measure.mockClear();
  fireEvent.click(view.getByRole('button', { name: 'Hide group' }));
  expect(fixture.registry.rects.get(group)?.x).toBe(110);
  expect(source.isPlaced?.(group)).toBe(true);
  expect(measure).not.toHaveBeenCalled();
});

it('skips a flow measurement removed by an earlier refresh callback', () => {
  const fixture = flowRegistry(makeStore());
  render(fixture.tree(null));
  const later = vi.fn();
  let unregister = () => {};
  fixture.registry.registerFlowMeasurement(() => unregister());
  unregister = fixture.registry.registerFlowMeasurement(later);

  fixture.registry.refreshFlowGeometry();
  expect(later).not.toHaveBeenCalled();
});

it('selects the modal copy from a single flow publication', () => {
  const fixture = flowRegistry(makeStore());
  const pane = asNodeId('a');
  let source!: ReturnType<typeof useScopedGeometrySource>;
  function Scope() {
    const ref = useRef<HTMLDivElement>(null);
    source = useScopedGeometrySource(ref);
    return (
      <div ref={ref} className="windease-focus-root">
        <Flow id={asNodeId('z')}>
          <dialog open data-testid="modal">
            <div data-node={pane} data-testid="modal-copy" />
          </dialog>
          <div data-node={pane} data-testid="background-copy" />
        </Flow>
      </div>
    );
  }
  const view = render(fixture.tree(<Scope />));
  view.getByTestId('modal-copy').getBoundingClientRect = () => new DOMRect(10, 0, 40, 20);
  view.getByTestId('background-copy').getBoundingClientRect = () => new DOMRect(90, 0, 40, 20);
  fixture.registry.refreshFlowGeometry();

  expect(source.rectOf(pane)?.x).toBe(90);
  expect(source.withinModal(view.getByTestId('modal')).rectOf(pane)?.x).toBe(10);
});
