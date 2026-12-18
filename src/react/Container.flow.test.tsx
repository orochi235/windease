import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { type RefObject, useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  type DragController,
  deserialize,
  gridStrategy,
  type NodeHints,
  Store,
  serialize,
  stripStrategy,
} from '../index.js';
import { Container, type ContainerProps } from './Container.js';
import { DragProvider, useDragController } from './dnd/DragProvider.js';
import { GeometryProvider } from './focus/useGeometrySource.js';
import type { Chrome } from './NodeRenderer.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';
import { useContainerLayout } from './useContainerLayout.js';

const Z = asNodeId('z');

function makeStore(hints?: NodeHints, reorder = false): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: Z,
      container: {
        strategyId: 'strip',
        config: { axis: 'x', fill: true, resizable: true, reorder },
      },
      ...(hints ? { hints } : {}),
    }),
  );
  s.showNode(Z);
  for (const c of ['a', 'b']) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: Z }));
    s.showNode(nid);
  }
  return s;
}

function tree(
  store: Store,
  chrome: Chrome = () => null,
  overlay?: Extract<ContainerProps, { parentId: typeof Z }>['overlay'],
) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <DragProvider>
            <Container
              parentId={Z}
              chrome={chrome}
              viewport={{ w: 200, h: 100 }}
              overlay={overlay}
            />
          </DragProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

const panes = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('[data-node]')).map((el) => el.getAttribute('data-node'));

describe('<Container> — flow mode', () => {
  it('renders every visible child', () => {
    const { container } = render(tree(makeStore({ render: 'flow' })));
    expect(panes(container)).toEqual(['a', 'b']);
  });

  it('keeps the same normal-flow positioning before and after the first raise', () => {
    const store = makeStore({ render: 'flow' });
    const { container } = render(tree(store));
    const a = container.querySelector<HTMLElement>('[data-node="a"]')!;
    const position = a.style.position;
    expect(a.style.left).toBe('');
    expect(a.style.width).toBe('');
    act(() => {
      store.raise(asNodeId('a'));
      store.flushNow();
    });
    expect(a.style.position).toBe(position);
    expect(a.style.zIndex).toBe('1');
  });

  it.each(['strip', 'grid'] as const)('uses CSS drop slots with a dormant %s', async (strategy) => {
    const store = makeStore({ render: 'flow' }, true);
    if (strategy === 'grid') {
      store.setStrategy(Z, 'grid');
      store.updateContainerConfig(Z, { drop: { cell: true, fit: 'refuse' } });
    }
    let controller!: DragController;
    function Capture() {
      controller = useDragController();
      return null;
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider
          strategies={{ grid: gridStrategy, strip: stripStrategy } as never}
        >
          <DragProvider dragOverlay={null}>
            <Capture />
            <Container
              parentId={Z}
              chrome={() => <span>Pane</span>}
              style={{ display: 'flex', flexDirection: 'column' }}
              viewport={{ w: 100, h: 200 }}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const zone = container.querySelector<HTMLElement>('[data-node-container="z"]')!;
    zone.getBoundingClientRect = () => new DOMRect(0, 0, 100, 200);
    container.querySelectorAll<HTMLElement>('[data-node]').forEach((el, row) => {
      el.getBoundingClientRect = () => new DOMRect(0, row * 100, 100, 100);
    });
    act(() => {
      expect(controller.tryBegin(asNodeId('b'))).toBe(true);
    });
    act(() => controller.updateHoverByPoint(80, 20));
    await waitFor(() =>
      expect(controller.state()?.hover).toMatchObject({
        targetId: Z,
        accepted: true,
        intent: { kind: 'insert', index: 0 },
      }),
    );
  });

  it('publishes paint depth for declarative panes under a flow container', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        id: Z,
        hints: { render: 'flow' },
        container: { strategyId: 'flow', config: { raise: 'click' } },
      }),
    );
    store.showNode(Z);
    const { getByTestId } = render(
      <Provider store={store}>
        <Container parentId={Z}>
          <Panel id={asNodeId('a')} data-testid="first" />
          <Panel id={asNodeId('b')} data-testid="second" />
        </Container>
      </Provider>,
    );
    const first = getByTestId('first');
    expect(first.style.zIndex).toBe('0');
    act(() => {
      fireEvent.click(first);
      store.flushNow();
    });
    expect(store.getPlacement(asNodeId('a')).rank).toBe(1);
    expect(first.style.zIndex).toBe('1');
    expect(getByTestId('second').style.zIndex).toBe('0');
  });

  it('claims touch drags on reorderable flow panes', () => {
    const { container } = render(tree(makeStore({ render: 'flow' }, true)));
    const pane = container.querySelector<HTMLElement>('[data-node="a"]');
    expect(pane?.style.touchAction).toBe('none');
  });

  it('emits no affordances even from a resizable strategy', () => {
    const { container } = render(tree(makeStore({ render: 'flow' })));
    expect(container.querySelectorAll('[data-affordance]').length).toBe(0);
  });

  it('drops a hidden child from the flow', () => {
    const store = makeStore({ render: 'flow' });
    store.hideNode(asNodeId('a'));
    const { container } = render(tree(store));
    expect(panes(container)).toEqual(['b']);
  });

  it('keeps the container element the drop target', () => {
    const { container } = render(tree(makeStore({ render: 'flow' })));
    expect(container.querySelector('[data-node-container="z"]')).not.toBeNull();
  });

  it('keeps chrome and focus mounted when a placed pane switches from flow and back', async () => {
    const store = makeStore({ render: 'flow' });
    const { getByRole } = render(tree(store, ({ node }) => <input aria-label={node.id} />));
    const input = getByRole('textbox', { name: 'a' }) as HTMLInputElement;
    input.value = 'draft';
    input.focus();
    await act(async () => store.setHints(Z, { render: undefined }));
    expect(getByRole('textbox', { name: 'a' })).toBe(input);
    expect(input.value).toBe('draft');
    expect(input.ownerDocument.activeElement).toBe(input);
    await act(async () => store.setHints(Z, { render: 'flow' }));
    expect(getByRole('textbox', { name: 'a' })).toBe(input);
    expect(input.ownerDocument.activeElement).toBe(input);
  });

  it('keeps the same overlay editor when the Container switches layout modes', async () => {
    const store = makeStore({ render: 'flow' });
    function Editor() {
      const [label, setLabel] = useState('');
      return (
        <input
          aria-label="Overlay label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      );
    }
    const { getByRole } = render(tree(store, undefined, () => <Editor />));
    const input = getByRole('textbox', { name: 'Overlay label' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'draft' } });
    input.focus();

    await act(async () => store.setHints(Z, { render: undefined }));
    expect(getByRole('textbox', { name: 'Overlay label' })).toBe(input);
    expect(input.value).toBe('draft');
    expect(input.ownerDocument.activeElement).toBe(input);
    await act(async () => store.setHints(Z, { render: 'flow' }));
    expect(getByRole('textbox', { name: 'Overlay label' })).toBe(input);
  });

  it('inserts cross-parent arrivals in the requested flow slots with raise enabled', async () => {
    const store = makeStore({ render: 'flow' });
    store.updateContainerConfig(Z, { raise: 'click' });
    const peer = asNodeId('peer');
    store.registerNode(createNode({ id: peer, container: { strategyId: 'strip', config: {} } }));
    const entering = ['c', 'd'].map(asNodeId);
    for (const id of entering) {
      store.registerNode(createNode({ id, kind: 'panel', parentId: peer }));
      store.showNode(id);
    }
    const { container } = render(tree(store));
    expect(panes(container)).toEqual(['a', 'b']);
    await act(async () => store.moveNodes(entering, Z, 1));
    expect(store.truth.getNode(Z)?.container?.childOrder).toEqual(['a', 'c', 'd', 'b']);
    expect(panes(container)).toEqual(['a', 'c', 'd', 'b']);
  });

  it('preserves a pane editor when its parent supplies a fresh inline chrome callback', () => {
    const store = makeStore();
    function Editor({ id, revision }: { id: string; revision: number }) {
      const [draft, setDraft] = useState('');
      return (
        <input
          aria-label={id}
          data-revision={revision}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
        />
      );
    }
    function Parent() {
      const [revision, setRevision] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setRevision((n) => n + 1)}>
            Refresh chrome
          </button>
          {tree(store, ({ node }) => (
            <Editor id={node.id} revision={revision} />
          ))}
        </>
      );
    }
    const { getByRole } = render(<Parent />);
    const draft = getByRole('textbox', { name: 'a' }) as HTMLInputElement;
    draft.focus();
    fireEvent.change(draft, { target: { value: 'unsaved edit' } });
    fireEvent.click(getByRole('button', { name: 'Refresh chrome' }));
    expect(getByRole('textbox', { name: 'a' })).toBe(draft);
    expect(draft.value).toBe('unsaved edit');
    expect(draft.dataset.revision).toBe('1');
    expect(document.activeElement).toBe(draft);
  });

  it('the placed default still positions absolutely', () => {
    const { container } = render(tree(makeStore()));
    const a = container.querySelector('[data-node="a"]') as HTMLElement;
    expect(a.style.position).toBe('absolute');
  });
});

describe('<Zone hints> — flow mode declaratively', () => {
  function preset(store: Store, hints?: NodeHints) {
    return (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <Zone
              id={Z}
              strategyId="strip"
              viewport={{ w: 200, h: 100 }}
              {...(hints ? { hints } : {})}
            >
              <Panel id={asNodeId('a')} />
              <Panel id={asNodeId('b')} />
            </Zone>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>
    );
  }

  const declarative = (hints?: NodeHints) => render(preset(new Store(), hints));

  const zonePanes = (container: HTMLElement) => {
    const box = container.querySelector('[data-node="z"]');
    return box
      ? Array.from(box.querySelectorAll('[data-node]')).map((el) => el.getAttribute('data-node'))
      : [];
  };

  it('renders children in flow through the preset', async () => {
    const { container } = declarative({ render: 'flow' });
    await waitFor(() => expect(zonePanes(container)).toEqual(['a', 'b']));
    const a = container.querySelector('[data-node="a"]') as HTMLElement;
    expect(a.style.position).toBe('');
    expect(a.style.left).toBe('');
  });

  it('the hint outranks a registered strategy', async () => {
    const { container } = declarative();
    await waitFor(() => {
      const a = container.querySelector('[data-node="a"]') as HTMLElement | null;
      expect(a?.parentElement?.style.position).toBe('absolute');
    });
    expect(zonePanes(container)).toEqual(['a', 'b']);
  });

  it('preserves pane DOM and ownership when a named zone switches modes', async () => {
    const store = new Store();
    const { container, rerender } = render(preset(store));
    const pane = container.querySelector('[data-node="a"]');
    expect(pane?.parentElement?.style.position).toBe('absolute');
    rerender(preset(store, { render: 'flow' }));
    expect(container.querySelector('[data-node="a"]')).toBe(pane);
    expect(pane?.parentElement?.style.display).toBe('contents');
    rerender(preset(store));
    await waitFor(() => expect(pane?.parentElement?.style.position).toBe('absolute'));
    expect(container.querySelector('[data-node="a"]')).toBe(pane);
  });
});

describe('<Container> — switching between empty, flow, and placed', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Records which elements are observed, so a test can tell whether the one
   *  being measured is still in the document. */
  function stubObserver() {
    const observers = new Map<Element, Set<RO>>();
    class RO {
      constructor(readonly notify: ResizeObserverCallback) {}
      observe(el: Element) {
        let listeners = observers.get(el);
        if (!listeners) {
          listeners = new Set();
          observers.set(el, listeners);
        }
        listeners.add(this);
      }
      unobserve(el: Element) {
        const listeners = observers.get(el);
        listeners?.delete(this);
        if (listeners?.size === 0) observers.delete(el);
      }
      disconnect() {
        for (const el of observers.keys()) this.unobserve(el);
      }
    }
    vi.stubGlobal('ResizeObserver', RO);
    return observers;
  }

  const measured = (store: Store) => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Container parentId={Z} chrome={{}} />
      </StrategyRegistryProvider>
    </Provider>
  );
  const box = (root: HTMLElement) => root.querySelector(`[data-node-container="${Z}"]`);

  it('keeps one box element from flow to placed and back', async () => {
    const observed = stubObserver();
    const store = makeStore({ render: 'flow' });
    const { container } = render(measured(store));
    const first = box(container);
    await act(async () => store.setHints(Z, { render: undefined }));
    expect(box(container)).toBe(first);
    await act(async () => store.setHints(Z, { render: 'flow' }));
    expect(box(container)).toBe(first);
    expect([...observed.keys()].every((el) => el.isConnected)).toBe(true);
    expect(observed.has(first as Element)).toBe(true);
  });

  it('restarts natural measurement in a retained pane after restoring the store', async () => {
    const observed = stubObserver();
    const store = makeStore();
    const id = asNodeId('a');
    store.setHints(id, { sizing: { w: 'content' } });
    const snapshot = serialize(store);
    const { container } = render(tree(store));
    const measurement = container.querySelector('.windease-measure')!;
    expect(measurement).not.toBeNull();
    expect(observed.get(measurement)?.size).toBe(1);
    const lifecycle = store.truth.getNode(id)?.lifecycle;

    await act(async () => deserialize(store, snapshot));

    expect(store.truth.getNode(id)?.lifecycle).not.toBe(lifecycle);
    expect(container.querySelector('.windease-measure')).toBe(measurement);
    expect(observed.get(measurement)?.size).toBe(1);
  });

  it('keeps one box element when the container node arrives after mount', async () => {
    const observed = stubObserver();
    const store = new Store();
    const { container } = render(measured(store));
    const first = box(container);
    await act(async () => {
      store.registerNode(
        createNode({
          kind: 'zone',
          id: Z,
          container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
        }),
      );
      store.showNode(Z);
    });
    expect(box(container)).toBe(first);
    expect(observed.has(first as Element)).toBe(true);
  });

  it('useContainerLayout follows its ref onto a replacement element', () => {
    const observed = stubObserver();
    function Host({ asSection }: { asSection: boolean }) {
      const ref = useRef<HTMLElement | null>(null);
      useContainerLayout(Z, ref);
      return asSection ? (
        <section ref={ref} data-testid="el" />
      ) : (
        <div
          ref={(el) => {
            ref.current = el;
          }}
          data-testid="el"
        />
      );
    }
    const store = makeStore();
    const tree = (asSection: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Host asSection={asSection} />
        </StrategyRegistryProvider>
      </Provider>
    );
    const view = render(tree(false));
    view.rerender(tree(true));
    const el = view.getByTestId('el');
    expect(el.tagName).toBe('SECTION');
    expect(observed.has(el)).toBe(true);
    expect([...observed.keys()].every((o) => o.isConnected)).toBe(true);
  });

  it('measures a viewport first mounted by a child after the host commits', () => {
    const observers = stubObserver();
    let show = () => {};
    function Viewport({ onElement }: { onElement(el: HTMLElement | null): void }) {
      const [ready, setReady] = useState(false);
      show = () => setReady(true);
      return ready ? <div ref={onElement} data-testid="late-viewport" /> : null;
    }
    function Host() {
      const [element, setElement] = useState<HTMLElement | null>(null);
      const layout = useContainerLayout(Z, element);
      return (
        <>
          <Viewport onElement={setElement} />
          <output>{layout.viewport?.w ?? 'unmeasured'}</output>
        </>
      );
    }
    const view = render(
      <Provider store={makeStore()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Host />
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(view.getByText('unmeasured')).toBeTruthy();
    act(show);
    const element = view.getByTestId('late-viewport');
    expect(observers.has(element)).toBe(true);
    act(() => {
      for (const observer of observers.get(element) ?? []) {
        observer.notify(
          [
            {
              target: element,
              contentRect: new DOMRect(0, 0, 240, 120),
              borderBoxSize: [],
              contentBoxSize: [],
              devicePixelContentBoxSize: [],
            },
          ],
          observer as unknown as ResizeObserver,
        );
      }
    });
    expect(view.getByText('240')).toBeTruthy();
  });
  it('rebinds when only the viewport child renders a replacement', () => {
    const observed = stubObserver();
    let replace: () => void = () => {};
    function Viewport({ elementRef }: { elementRef: RefObject<HTMLElement | null> }) {
      const [asSection, setAsSection] = useState(false);
      replace = () => setAsSection(true);
      const Tag = asSection ? 'section' : 'article';
      return <Tag ref={elementRef} data-testid="el" />;
    }
    function Host() {
      const ref = useRef<HTMLElement | null>(null);
      useContainerLayout(Z, ref);
      return <Viewport elementRef={ref} />;
    }
    const view = render(
      <Provider store={makeStore()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Host />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const old = view.getByTestId('el');
    act(replace);
    expect(old.isConnected).toBe(false);
    const replacement = view.getByTestId('el');
    expect(replacement.tagName).toBe('SECTION');
    act(() => {
      for (const observer of [...(observed.get(old) ?? [])]) {
        observer.notify([], observer as unknown as ResizeObserver);
      }
    });
    expect(observed.has(replacement)).toBe(true);
    expect(observed.has(old)).toBe(false);
  });
});
