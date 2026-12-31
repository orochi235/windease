import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, collapse, createNode, Store, stripStrategy } from '../../index.js';
import { onScreen, toPage } from '../../space.js';
import { FakeClock } from '../../test-utils/fake-clock.js';
import { Container } from '../Container.js';
import { DragProvider } from '../dnd/DragProvider.js';
import { useDropTarget } from '../dnd/useDropTarget.js';
import { Context, Provider } from '../Provider.js';
import { Panel } from '../presets/index.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { layoutHostInPath } from '../useContainerLayout.js';
import { watchAncestry } from './ancestry-watch.js';

import {
  activeElementFor,
  markRenderer,
  nativeModalFor,
  visibleFocusWrapper,
} from './domFocusAdapter.js';
import { FocusProvider, useFocusBinding, usePaneFocusScope } from './FocusProvider.js';
import { watchGeometryShell } from './geometry-watch.js';
import { createPaneScopes } from './pane-scopes.js';
import { placementScroll } from './placement-scroll.js';
import { useFlowGeometry } from './useFlowGeometry.js';
import { GeometryProvider, useGeometryRegistry, useGeometrySource } from './useGeometrySource.js';
import { watchVisibility } from './visibility-watch.js';

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 200, 100),
  );
});

afterEach(() => vi.restoreAllMocks());

function twoZoneStore(): Store {
  const s = new Store();
  for (const z of ['z1', 'z2']) {
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
        id: asNodeId(z),
      }),
    );
    s.showNode(asNodeId(z));
  }
  for (const c of ['a', 'b']) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: asNodeId('z1') }));
    s.showNode(nid);
  }
  return s;
}

function twoZoneTree(store: Store, extra?: ReactNode, paneKey?: string) {
  return (
    <Context.Provider value={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <FocusProvider>
            {extra}
            <Container
              key={paneKey}
              parentId={asNodeId('z1')}
              chrome={() => null}
              viewport={{ w: 200, h: 100 }}
            />
            <Container
              parentId={asNodeId('z2')}
              chrome={() => null}
              viewport={{ w: 200, h: 100 }}
            />
            <hr
              data-affordance-hit="test-gutter"
              aria-orientation="horizontal"
              aria-valuenow={100}
              tabIndex={0}
            />
          </FocusProvider>
          <button type="button" data-testid="outside">
            outside
          </button>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Context.Provider>
  );
}

function makeStore(s = new Store()): Store {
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

function tree(store: Store) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <FocusProvider>
            <Container parentId={asNodeId('z')} chrome={() => null} viewport={{ w: 200, h: 100 }} />
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

it('adopts React autofocus in an unfocused layout on mount', async () => {
  const store = makeStore();
  const { getByRole } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <div data-node="b">
            {/* biome-ignore lint/a11y/noAutofocus: the host autofocus is what the test exercises. */}
            <input autoFocus />
          </div>
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  expect(document.activeElement).toBe(getByRole('textbox'));
  await waitFor(() => expect(store.focusedId).toBe(asNodeId('b')));
});

it('selects the pane that owns an input inside a child shadow root', async () => {
  const store = makeStore();
  store.focusNode(asNodeId('a'));
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <button type="button" data-node="a">
            First pane
          </button>
          <div data-node="b" tabIndex={-1}>
            <div data-testid="shadow-host" />
          </div>
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const shadow = getByTestId('shadow-host').attachShadow({ mode: 'open' });
  const input = shadow.appendChild(document.createElement('input'));

  await act(async () => input.focus());
  expect(store.focusedId).toBe(asNodeId('b'));
  expect(shadow.activeElement).toBe(input);

  await act(async () => store.blurAll());
  expect(shadow.activeElement).toBeNull();
});

it('keeps and clears the focused input inside the layout’s shadow root', async () => {
  const store = makeStore();
  const host = document.createElement('div');
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const container = document.createElement('div');
  shadow.append(container);
  const { unmount } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <div data-node="b" tabIndex={-1}>
            <input />
          </div>
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
    { container },
  );
  try {
    const input = container.querySelector('input')!;
    await act(async () => input.focus());
    await act(async () => store.setMeta(asNodeId('b'), { title: 'Renamed' }));
    expect(shadow.activeElement).toBe(input);
    await act(async () => store.blurAll());
    expect(shadow.activeElement).toBeNull();
  } finally {
    unmount();
    host.remove();
  }
});

it('switches the tab entry when custom chrome removes the focused wrapper', async () => {
  const store = makeStore();
  const a = asNodeId('a');
  const b = asNodeId('b');
  store.focusNode(a);
  function Publish() {
    const registry = useGeometryRegistry()!;
    useLayoutEffect(() => {
      registry.rects.set(a, toPage(onScreen({ x: 0, y: 0, w: 100, h: 100, z: 0 }), null));
      registry.rects.set(b, toPage(onScreen({ x: 100, y: 0, w: 100, h: 100, z: 0 }), null));
      registry.commit();
    }, [registry]);
    return null;
  }
  function Pane({ id }: { id: typeof a }) {
    const entry = useFocusBinding()!.entryId;
    return (
      <div
        data-node={id}
        tabIndex={(entry === undefined ? store.focusedId : entry) === id ? 0 : -1}
      />
    );
  }
  const view = (showA: boolean) => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <Publish />
          <FocusProvider>
            {showA && <Pane id={a} />}
            <Pane id={b} />
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
  const { container, rerender } = render(view(true));
  expect(container.querySelector('[tabindex="0"]')?.getAttribute('data-node')).toBe(a);
  rerender(view(false));
  await waitFor(() =>
    expect(container.querySelector('[tabindex="0"]')?.getAttribute('data-node')).toBe(b),
  );
  expect(store.truth.focusedId).toBe(a);
});

it('leaves arrow keys to the editor in a pane wrapper’s open shadow root', async () => {
  const store = makeStore();
  const { container } = render(tree(store));
  const pane = container.querySelector<HTMLElement>('[data-node="b"]')!;
  const shadow = pane.attachShadow({ mode: 'open' });
  const input = shadow.appendChild(document.createElement('input'));
  await act(async () => input.focus());
  expect(store.truth.focusedId).toBe(asNodeId('b'));
  const key = new KeyboardEvent('keydown', {
    key: 'ArrowLeft',
    cancelable: true,
    bubbles: true,
    composed: true,
  });
  fireEvent(input, key);
  expect(key.defaultPrevented).toBe(false);
  expect(shadow.activeElement).toBe(input);
  expect(store.truth.focusedId).toBe(asNodeId('b'));
});

function FlowGeometryFixture({ children }: { children?: ReactNode }) {
  const element = useRef<HTMLDivElement>(null);
  useFlowGeometry(asNodeId('z'), element, true);
  return <div ref={element}>{children}</div>;
}

it.each([false, true])(
  'tracks flow pane geometry and inert state in a shadow=%s',
  async (portal) => {
    const store = makeStore();
    let registry!: ReturnType<typeof useGeometryRegistry>;
    function Capture() {
      registry = useGeometryRegistry();
      return null;
    }
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const child = <div data-node="b" data-testid="flow-pane" />;
    const { getByTestId } = render(
      <Provider store={store}>
        <GeometryProvider>
          <Capture />
          <FlowGeometryFixture>
            {portal ? (
              <div
                ref={(el) => {
                  el?.append(host);
                }}
              >
                {createPortal(child, shadow)}
              </div>
            ) : (
              child
            )}
          </FlowGeometryFixture>
        </GeometryProvider>
      </Provider>,
    );
    await waitFor(() => expect(registry?.rects.has('b')).toBe(true));
    const pane = portal ? shadow.querySelector('[data-node="b"]')! : getByTestId('flow-pane');
    pane.setAttribute('inert', '');
    await waitFor(() => expect(registry?.rects.has('b')).toBe(false));
    pane.removeAttribute('inert');
    await waitFor(() => expect(registry?.rects.has('b')).toBe(true));
  },
);

it('moves the keyboard entry when a measured flow pane shrinks to zero', async () => {
  const store = twoZoneStore();
  store.setHints(asNodeId('z1'), { render: 'flow' });
  store.focusNode(asNodeId('a'));
  let registry!: NonNullable<ReturnType<typeof useGeometryRegistry>>;
  function Capture() {
    registry = useGeometryRegistry()!;
    return null;
  }
  const { container } = render(twoZoneTree(store, <Capture />));
  const a = container.querySelector<HTMLElement>('[data-node="a"]')!;
  const b = container.querySelector<HTMLElement>('[data-node="b"]')!;
  expect(a.tabIndex).toBe(0);
  expect(registry.rects.get('b')).toMatchObject({ w: 200, h: 100 });
  const box = new DOMRect(0, 0, 0, 100);
  a.getBoundingClientRect = () => box;
  vi.spyOn(a, 'getClientRects').mockReturnValue([box] as unknown as DOMRectList);
  fireEvent(window, new Event('resize'));
  expect(registry.rects.has('a')).toBe(false);
  expect(registry.rects.get('b')).toMatchObject({ w: 200, h: 100 });
  await waitFor(() => expect(b.tabIndex).toBe(0));
  expect(a.tabIndex).toBe(-1);
});

it('keeps a surviving renderer’s sibling-reorder policy', () => {
  const store = makeStore();
  const zone = asNodeId('z');
  let registry!: NonNullable<ReturnType<typeof useGeometryRegistry>>;
  function Capture() {
    registry = useGeometryRegistry()!;
    return null;
  }
  render(
    <Provider store={store}>
      <GeometryProvider>
        <Capture />
      </GeometryProvider>
    </Provider>,
  );
  const removeFirst = registry.registerSiblingReorder(zone, false);
  const removeSecond = registry.registerSiblingReorder(zone, false);
  removeSecond();
  expect(registry.allowsSiblingReorder(zone)).toBe(false);
  removeFirst();
  expect(registry.allowsSiblingReorder(zone)).toBe(true);
});

it('observes a flow pane mounted later without changing Store membership', async () => {
  const store = makeStore();
  const observe = vi.fn();
  const unobserve = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = observe;
      unobserve = unobserve;
      disconnect() {}
    },
  );
  const flow = (show: boolean) => (
    <Provider store={store}>
      <GeometryProvider>
        <FlowGeometryFixture>
          {show && <div data-node="b" data-testid="flow-pane" />}
        </FlowGeometryFixture>
      </GeometryProvider>
    </Provider>
  );
  try {
    const { getByTestId, rerender } = render(flow(false));
    rerender(flow(true));
    const pane = getByTestId('flow-pane');
    await waitFor(() => expect(observe).toHaveBeenCalledWith(pane));
    rerender(flow(false));
    await waitFor(() => expect(unobserve).toHaveBeenCalledWith(pane));
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps visible flow geometry when a second rendering of the same panes is hidden', async () => {
  const store = makeStore();
  let registry!: ReturnType<typeof useGeometryRegistry>;
  function Capture() {
    registry = useGeometryRegistry();
    return null;
  }
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.closest('[data-hidden-view]')) return new DOMRect();
    return new DOMRect(60, 25, 40, 20);
  });
  render(
    <Provider store={store}>
      <GeometryProvider>
        <Capture />
        <FlowGeometryFixture>
          <div data-node="b" />
        </FlowGeometryFixture>
        <div data-hidden-view="" style={{ display: 'none' }}>
          <FlowGeometryFixture>
            <div data-node="b" />
          </FlowGeometryFixture>
        </div>
      </GeometryProvider>
    </Provider>,
  );
  await act(async () => registry?.refreshFlowGeometry());
  expect(registry?.rects.get('b')).toMatchObject({ x: 60, w: 40, h: 20 });
});

it('publishes positions changed by a viewport resize without any Store or React update', () => {
  const store = makeStore();
  let registry!: ReturnType<typeof useGeometryRegistry>;
  let position = 60;
  function Capture() {
    registry = useGeometryRegistry();
    return null;
  }
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(
    () => new DOMRect(position, 20, 40, 20),
  );
  render(
    <Provider store={store}>
      <GeometryProvider>
        <Capture />
        <FlowGeometryFixture>
          <div data-node="b" />
        </FlowGeometryFixture>
      </GeometryProvider>
    </Provider>,
  );
  expect(registry?.rects.get('b')?.x).toBe(60);
  position = 110;
  act(() => window.dispatchEvent(new Event('resize')));
  expect(registry?.rects.get('b')?.x).toBe(110);
});

/** Moving a node reparents its wrapper, which unmounts and remounts it. The
 *  adapter presents from a store subscription, and that runs before React
 *  commits — so the element it looks for may not be there yet. */
describe('FocusProvider — the caret across a remount', () => {
  const activeNode = () =>
    document.activeElement?.closest('[data-node]')?.getAttribute('data-node') ?? null;

  it.each([false, true])(
    'restores a DOM-only remount unless an outside press moved the caret (%s)',
    async (outside) => {
      const store = makeStore();
      const id = asNodeId('a');
      store.focusNode(id);
      const view = (key: number | null) => (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <GeometryProvider>
              <FocusProvider>
                {key !== null && (
                  <Container
                    key={key}
                    parentId={asNodeId('z')}
                    chrome={() => null}
                    viewport={{ w: 200, h: 100 }}
                  />
                )}
              </FocusProvider>
            </GeometryProvider>
            <div data-testid="outside">Outside</div>
          </StrategyRegistryProvider>
        </Provider>
      );
      const { rerender, getByTestId } = render(view(1));
      await waitFor(() => expect(activeNode()).toBe(id));
      rerender(view(null));
      if (outside) fireEvent.pointerDown(getByTestId('outside'));
      await act(async () => rerender(view(2)));
      await waitFor(() => expect(activeNode()).toBe(outside ? null : id));
      expect(store.focusedId).toBe(id);
    },
  );

  it.each([false, true])(
    'proposes visible-target Shift+Arrow changes (hidden neighbor %s)',
    async (hideNeighbor) => {
      const store = makeStore();
      const commit = vi.fn();
      if (hideNeighbor) {
        store.registerNode(createNode({ id: asNodeId('c'), parentId: asNodeId('z'), focus: true }));
        store.showNode(asNodeId('c'));
      }
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <GeometryProvider>
              <DragProvider>
                <FocusProvider>
                  <Container
                    parentId={asNodeId('z')}
                    chrome={() => null}
                    viewport={{ w: 200, h: 100 }}
                    onChildOrderChange={commit}
                  />
                </FocusProvider>
              </DragProvider>
            </GeometryProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      act(() => store.focusNode(asNodeId('a')));
      const pane = container.querySelector<HTMLElement>('[data-node="a"]')!;
      await waitFor(() => expect(document.activeElement).toBe(pane));

      if (hideNeighbor)
        container.querySelector<HTMLElement>('[data-node="b"]')!.style.visibility = 'hidden';
      fireEvent.keyDown(pane, { key: 'ArrowRight', shiftKey: true });

      expect(commit).toHaveBeenCalledWith(hideNeighbor ? ['b', 'c', 'a'] : ['b', 'a'], {
        movedId: 'a',
        fromParentId: 'z',
        toParentId: 'z',
        insertIndex: hideNeighbor ? 2 : 1,
      });
      expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(
        hideNeighbor ? ['a', 'b', 'c'] : ['a', 'b'],
      );
    },
  );

  it('proposes a Shift+Arrow reorder to the order’s owner with no DragProvider', async () => {
    const store = makeStore();
    const commit = vi.fn();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <Container
                parentId={asNodeId('z')}
                chrome={() => null}
                viewport={{ w: 200, h: 100 }}
                onChildOrderChange={commit}
              />
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    act(() => store.focusNode(asNodeId('a')));
    const pane = container.querySelector<HTMLElement>('[data-node="a"]')!;
    await waitFor(() => expect(document.activeElement).toBe(pane));
    fireEvent.keyDown(pane, { key: 'ArrowRight', shiftKey: true });
    expect(commit.mock.calls[0]?.[0]).toEqual(['b', 'a']);
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'b']);
  });

  it.each([
    { answer: false, custom: false },
    { answer: undefined, custom: false },
    { answer: false, custom: true },
    { answer: undefined, custom: true },
  ])(
    'uses the destination’s keyboard policy ($answer) with a custom target: $custom',
    async ({ answer, custom }) => {
      const store = new Store();
      const row = { strategyId: 'strip', config: { axis: 'x', fill: true } };
      for (const [id, parent] of [
        ['root'],
        ['z1', 'root'],
        ['z2', 'root'],
        ['a', 'z1'],
        ['b', 'z2'],
      ]) {
        store.registerNode(
          createNode({
            id: asNodeId(id!),
            ...(parent ? { parentId: asNodeId(parent) } : {}),
            ...(id === 'a' || id === 'b' ? { focus: true } : { container: row }),
          }),
        );
        store.showNode(asNodeId(id!));
      }
      function CustomTarget({ nodeId }: { nodeId: ReturnType<typeof asNodeId> }) {
        const ref = useRef<HTMLDivElement>(null);
        useDropTarget(nodeId, ref, { acceptPolicy: () => answer });
        return <div ref={ref} />;
      }
      const root = (
        <Container
          parentId={asNodeId('root')}
          viewport={{ w: 400, h: 100 }}
          chrome={({ node }) =>
            node.container ? (
              <>
                <Container
                  parentId={node.id}
                  viewport={{ w: 200, h: 100 }}
                  chrome={() => null}
                  {...(custom ? {} : { acceptPolicy: () => answer })}
                />
                {custom && <CustomTarget nodeId={node.id} />}
              </>
            ) : null
          }
        />
      );
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <GeometryProvider>
              <FocusProvider>
                {custom ? <DragProvider dragOverlay={null}>{root}</DragProvider> : root}
              </FocusProvider>
            </GeometryProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      act(() => store.focusNode(asNodeId('a')));
      const pane = container.querySelector<HTMLElement>('[data-node="a"]')!;
      await waitFor(() => expect(document.activeElement).toBe(pane));
      await act(async () => {
        fireEvent.keyDown(pane, { key: 'ArrowRight', shiftKey: true });
      });
      expect(store.truth.getNode(asNodeId('a'))?.membership?.parentId).toBe(
        answer === false ? 'z1' : 'z2',
      );
    },
  );

  it('navigates across a focused gutter on the axis the gutter does not resize', async () => {
    const store = twoZoneStore();
    const { getByRole } = render(twoZoneTree(store));
    act(() => store.focusNode(asNodeId('a')));
    const gutter = getByRole('separator');
    gutter.focus();
    act(() => {
      gutter.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(store.focusedId).toBe('b');
    await waitFor(() => expect(activeNode()).toBe('b'));
  });

  it('keeps the caret on a node that moves to another parent', async () => {
    const store = twoZoneStore();
    store.focusNode(asNodeId('a'));
    const { container } = render(twoZoneTree(store));
    (container.querySelector('[data-node="a"]') as HTMLElement).focus();
    expect(activeNode()).toBe('a');

    await act(async () => {
      store.moveNode(asNodeId('a'), asNodeId('z2'));
    });

    await waitFor(() => expect(activeNode()).toBe('a'));
    expect(container.querySelector('[data-node-container="z2"] [data-node="a"]')).not.toBeNull();
  });

  it('restores caret after an inside pointer press and remount in a shadow root', async () => {
    const store = twoZoneStore();
    const id = asNodeId('a');
    store.focusNode(id);
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const container = shadow.appendChild(document.createElement('div'));
    const { unmount } = render(twoZoneTree(store), { container });
    try {
      const pane = container.querySelector<HTMLElement>('[data-node="a"]')!;
      expect(shadow.activeElement).toBe(pane);
      await act(async () => {
        fireEvent.pointerDown(pane, { composed: true, pointerId: 1 });
        // A drag preview marks the old wrapper while its focus is leaving.
        pane.setAttribute('data-preview-source', 'true');
        fireEvent.focusOut(pane, { relatedTarget: null });
      });
      await act(async () => store.moveNode(id, asNodeId('z2')));
      const moved = container.querySelector('[data-node-container="z2"] [data-node="a"]');
      expect(moved).not.toBeNull();
      expect(shadow.activeElement).toBe(moved);
    } finally {
      unmount();
      host.remove();
    }
  });

  it('leaves a caret that was outside the layout alone', async () => {
    const store = twoZoneStore();
    store.focusNode(asNodeId('a'));
    const { getByTestId } = render(twoZoneTree(store));
    const outside = getByTestId('outside') as HTMLElement;
    outside.focus();
    expect(document.activeElement).toBe(outside);

    await act(async () => {
      store.moveNode(asNodeId('b'), asNodeId('z2'));
    });

    expect(document.activeElement).toBe(outside);
  });
});

describe('FocusProvider', () => {
  it('skips wrappers that are unslotted or use display: contents', () => {
    const scope = document.createElement('div');
    scope.className = 'windease-focus-root';
    const host = scope.appendChild(document.createElement('div'));
    const light = host.appendChild(document.createElement('div'));
    const contents = scope.appendChild(document.createElement('div'));
    const available = scope.appendChild(document.createElement('div'));
    for (const wrapper of [light, contents, available]) wrapper.dataset.node = 'a';
    host.attachShadow({ mode: 'open' });
    contents.style.display = 'contents';
    expect(visibleFocusWrapper(scope, asNodeId('a'))).toBe(available);
  });

  it('reads the active light-DOM editor assigned to its shadow slot', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const scope = shadow.appendChild(document.createElement('div'));
    scope.appendChild(document.createElement('slot'));
    const input = host.appendChild(document.createElement('input'));
    try {
      input.focus();
      expect(document.activeElement).toBe(input);
      expect(activeElementFor(scope)).toBe(input);
    } finally {
      host.remove();
    }
  });
  it.each(['visibility', 'inert'])(
    'restores the entry when an outer %s restriction is removed',
    async (restriction) => {
      const store = makeStore();
      const host = document.createElement('div');
      document.body.append(host);
      if (restriction === 'inert') host.setAttribute('inert', '');
      else host.style.visibility = 'hidden';
      const { unmount } = render(tree(store), { container: host });
      try {
        expect(host.querySelector('[data-node][tabindex="0"]')).toBeNull();
        if (restriction === 'inert') host.removeAttribute('inert');
        else host.style.visibility = '';
        await waitFor(() => expect(host.querySelector('[data-node][tabindex="0"]')).not.toBeNull());
      } finally {
        unmount();
        host.remove();
      }
    },
  );

  it('gives a parent the entry stop when its placed children are concealed', async () => {
    const store = makeStore();
    const a = asNodeId('a');
    store.ensureContainer(a, 'strip', { fill: true });
    const inner = asNodeId('inner');
    store.registerNode(createNode({ id: inner, parentId: a, focus: true }));
    store.showNode(inner);
    store.hideNode(asNodeId('b'));
    const { container, getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <Container
                parentId={asNodeId('z')}
                viewport={{ w: 200, h: 100 }}
                chrome={() => (
                  <details data-testid="drawer">
                    <summary>Show pane</summary>
                    <Container parentId={a} viewport={{ w: 200, h: 100 }} chrome={() => null} />
                  </details>
                )}
              />
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const tabStop = () =>
      container.querySelector('[data-node][tabindex="0"]')?.getAttribute('data-node');
    await waitFor(() => expect(tabStop()).toBe('a'));
    const details = getByTestId('drawer');
    details.setAttribute('open', '');
    await waitFor(() => expect(tabStop()).toBe('inner'));
    details.style.contentVisibility = 'hidden';
    await waitFor(() => expect(tabStop()).toBe('a'));
  });

  it('presents store focus inside a pane portaled through nested open shadows', async () => {
    const store = makeStore();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const inner = shadow.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <div
              ref={(el) => {
                el?.append(host);
              }}
            />
            {createPortal(<div data-node="b" tabIndex={-1} />, inner)}
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await act(async () => store.focusNode(asNodeId('b')));
    expect(inner.activeElement).toBe(inner.querySelector('[data-node="b"]'));
  });

  it('finds a visible wrapper after an earlier hidden copy of the same pane', async () => {
    const store = makeStore();
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <div style={{ visibility: 'hidden' }}>
              <div data-node="a" tabIndex={-1} />
            </div>
            <div data-node="a" tabIndex={-1} data-testid="visible" />
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await act(async () => store.focusNode(asNodeId('a')));
    expect(document.activeElement).toBe(getByTestId('visible'));
  });

  it('updates the sole tab stop when a pane is CSS-hidden inside an open shadow root', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <div
                ref={(element) => {
                  element?.append(host);
                }}
              />
              {createPortal(
                <Container
                  parentId={asNodeId('z')}
                  chrome={() => null}
                  viewport={{ w: 200, h: 100 }}
                />,
                shadow,
              )}
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const a = shadow.querySelector<HTMLElement>('[data-node="a"]')!;
    const b = shadow.querySelector<HTMLElement>('[data-node="b"]')!;
    expect(a.tabIndex).toBe(0);
    a.style.display = 'none';
    await waitFor(() => expect(b.tabIndex).toBe(0));
    expect(a.tabIndex).toBe(-1);
  });

  it('moves the tab stop when a stylesheet hides the selected pane', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const a = container.querySelector<HTMLElement>('[data-node="a"]')!;
    const b = container.querySelector<HTMLElement>('[data-node="b"]')!;
    expect(a.tabIndex).toBe(0);
    const sheet = document.createElement('style');
    sheet.textContent = '[data-node="a"] { display: none }';
    try {
      await act(async () => document.head.append(sheet));
      expect([a.tabIndex, b.tabIndex]).toEqual([-1, 0]);
      await act(async () => {
        sheet.firstChild!.nodeValue = '[data-node="b"] { display: none }';
      });
      expect([a.tabIndex, b.tabIndex]).toEqual([0, -1]);
    } finally {
      sheet.remove();
    }
  });

  it.each(['the focus root', 'an ancestor of the focus root'])(
    'moves the tab stop when an element inserted before %s hides the selected pane',
    async (where) => {
      const store = makeStore();
      store.focusNode(asNodeId('a'));
      const { container } = render(
        <>
          <style>{'.hide-first + * [data-node="a"] { display: none }'}</style>
          <section>{tree(store)}</section>
        </>,
      );
      const a = container.querySelector<HTMLElement>('[data-node="a"]')!;
      const b = container.querySelector<HTMLElement>('[data-node="b"]')!;
      const root = a.closest('.windease-focus-root')!;
      expect(a.tabIndex).toBe(0);
      const flag = document.createElement('i');
      flag.className = 'hide-first';
      await act(async () => (where === 'the focus root' ? root : root.parentElement!).before(flag));
      expect([a.tabIndex, b.tabIndex]).toEqual([-1, 0]);
      await act(async () => flag.remove());
      expect(a.tabIndex).toBe(0);
    },
  );

  it.each([false, true])(
    'follows a pane projected inside another projected pane, outer first=%s',
    async (outerFirst) => {
      const refresh = vi.fn();
      const host = document.createElement('div');
      const root = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
      root.append(document.createElement('slot'));
      const outer = host.appendChild(document.createElement('div'));
      const wrapper = outer.appendChild(document.createElement('div'));
      const inner = wrapper.appendChild(document.createElement('div'));
      document.body.append(host);
      const panes = createPaneScopes();
      const visibility = watchVisibility(root, panes, vi.fn(), refresh, vi.fn());
      try {
        for (const pane of outerFirst ? [outer, inner] : [inner, outer]) panes.observe(pane);
        visibility.follow();
        wrapper.className = 'hides-inner';
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
        outer.append(document.createElement('i'));
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
      } finally {
        visibility.stop();
        host.remove();
      }
    },
  );

  it('leaves an external caret alone after it moves while selected chrome is withheld', async () => {
    const store = makeStore();
    const strategies = { strip: stripStrategy as never };
    const view = (show: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={strategies}>
          <button type="button" data-testid="first-outer">
            First
          </button>
          <button type="button" data-testid="second-outer">
            Second
          </button>
          <FocusProvider>{show && <div data-node="b" tabIndex={-1} />}</FocusProvider>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { getByTestId, rerender } = render(view(false));
    await act(async () => getByTestId('first-outer').focus());
    await act(async () => store.focusNode(asNodeId('b')));
    const toolbar = getByTestId('second-outer');
    await act(async () => toolbar.focus());
    rerender(view(true));
    await act(async () => {});
    expect(document.activeElement).toBe(toolbar);
  });

  it('does not reclaim focus from a nested provider in an open shadow root', async () => {
    const outer = makeStore();
    const inner = makeStore();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const { getByTestId } = render(
      <Provider store={outer}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <div data-node="a" tabIndex={-1} data-testid="outer-pane" />
            <div
              ref={(element) => {
                element?.append(host);
              }}
            />
            {createPortal(
              <Context.Provider value={inner}>
                <FocusProvider>
                  <div data-node="a" tabIndex={-1}>
                    <input />
                  </div>
                </FocusProvider>
              </Context.Provider>,
              shadow,
            )}
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await act(async () => getByTestId('outer-pane').focus());
    const input = shadow.querySelector('input')!;
    await act(async () => input.focus());
    await act(async () => outer.setMeta(asNodeId('b'), { title: 'Updated' }));
    expect(shadow.activeElement).toBe(input);
    expect(outer.truth.focusedId).toBe(asNodeId('a'));
  });

  it.each([false, true])(
    'consults the navigation policy before the first F6 (shift %s)',
    (shiftKey) => {
      const policy = vi.fn(() => null);
      const store = makeStore(new Store({ navigationPolicy: policy }));
      const { getByRole } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <GeometryProvider>
              <FocusProvider>
                <button type="button">Start cycling</button>
                <Container
                  parentId={asNodeId('z')}
                  chrome={() => null}
                  viewport={{ w: 200, h: 100 }}
                />
              </FocusProvider>
            </GeometryProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      fireEvent.keyDown(getByRole('button'), { key: 'F6', shiftKey });
      expect(policy).toHaveBeenCalledWith(
        expect.objectContaining({ from: null, intent: shiftKey ? 'cyclePrev' : 'cycleNext' }),
      );
      expect(store.truth.focusedId).toBeNull();
    },
  );

  it('tracks focus between panes in the same open shadow root', async () => {
    const store = makeStore();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <div
                ref={(element) => {
                  element?.append(host);
                }}
              />
              {createPortal(
                <Container
                  parentId={asNodeId('z')}
                  chrome={() => <input />}
                  viewport={{ w: 200, h: 100 }}
                />,
                shadow,
              )}
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const a = shadow.querySelector<HTMLElement>('[data-node="a"]')!;
    const b = shadow.querySelector<HTMLElement>('[data-node="b"] input')!;
    await act(async () => a.focus());
    expect(store.truth.focusedId).toBe(asNodeId('a'));
    await act(async () => b.focus());
    expect(store.truth.focusedId).toBe(asNodeId('b'));
    expect(shadow.activeElement).toBe(b);
  });

  it('tracks focus between panes whose mount moves to another shadow root', async () => {
    const store = makeStore();
    const hosts = [document.createElement('div'), document.createElement('div')];
    const [before, after] = hosts.map((host) => host.attachShadow({ mode: 'open' }));
    const mount = document.createElement('div');
    before!.append(mount);
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <div
                ref={(element) => {
                  element?.append(...hosts);
                }}
              />
              {createPortal(
                <Container
                  parentId={asNodeId('z')}
                  chrome={() => null}
                  viewport={{ w: 200, h: 100 }}
                />,
                mount,
              )}
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await act(async () => after!.append(mount));
    await act(async () => mount.querySelector<HTMLElement>('[data-node="a"]')!.focus());
    await act(async () => mount.querySelector<HTMLElement>('[data-node="b"]')!.focus());
    expect(store.truth.focusedId).toBe(asNodeId('b'));
  });

  it('follows visibility in the nested shadow root panes are re-slotted into', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const host = document.createElement('div');
    const outer = host.attachShadow({ mode: 'open' });
    const frames = ['old', 'new'].map((name) => {
      const inner = document.createElement('div');
      const frame = document.createElement('div');
      frame.append(document.createElement('slot'));
      inner.attachShadow({ mode: 'open' }).append(frame);
      const slot = document.createElement('slot');
      slot.name = name;
      inner.append(slot);
      outer.append(inner);
      return frame;
    });
    const mount = document.createElement('div');
    mount.slot = 'old';
    host.append(mount);
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <div
                ref={(element) => {
                  element?.append(host);
                }}
              />
              {createPortal(
                <Container
                  parentId={asNodeId('z')}
                  chrome={() => null}
                  viewport={{ w: 200, h: 100 }}
                />,
                mount,
              )}
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const a = mount.querySelector<HTMLElement>('[data-node="a"]')!;
    await act(async () => {
      mount.slot = 'new';
    });
    expect(a.tabIndex).toBe(0);
    await act(async () => {
      frames[1]!.style.display = 'none';
    });
    expect(a.tabIndex).toBe(-1);
  });

  it('presents a selected pane when its wrapper mounts late into a shadow root', async () => {
    const store = makeStore();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    function Tree({ mounted }: { mounted: boolean }) {
      return (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <GeometryProvider>
              <FocusProvider>
                <div
                  ref={(element) => {
                    element?.append(host);
                  }}
                />
                {mounted &&
                  createPortal(
                    <Container
                      parentId={asNodeId('z')}
                      chrome={() => null}
                      viewport={{ w: 200, h: 100 }}
                    />,
                    shadow,
                  )}
              </FocusProvider>
            </GeometryProvider>
          </StrategyRegistryProvider>
        </Provider>
      );
    }
    const { rerender } = render(<Tree mounted={false} />);
    await act(async () => store.focusNode(asNodeId('b')));
    expect(shadow.activeElement).toBeNull();
    rerender(<Tree mounted />);
    await waitFor(() => expect(shadow.activeElement).toBe(shadow.querySelector('[data-node="b"]')));
  });

  it('ignores native focus entering a pane during its live hide dwell', async () => {
    const clock = new FakeClock();
    const store = makeStore(new Store({ clock, throttle: { dwell: { lifecycle: 100 } } }));
    const id = asNodeId('b');
    store.flushNow();
    const { getByRole } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <div data-node="b">
              <input aria-label="Hidden input" />
            </div>
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    store.hideNode(id);
    expect(store.getNode(id)?.lifecycle.state).toBe('visible');
    expect(store.truth.getNode(id)?.lifecycle.state).toBe('hidden');
    await act(async () => getByRole('textbox').focus());
    expect(store.truth.focusedId).toBeNull();
  });

  it('puts the tab stop on an open sibling of a selected collapsed pane', async () => {
    const store = makeStore(new Store({ collapsePolicy: collapse({ to: 32 }) }));
    const id = asNodeId('a');
    store.ensureContainer(id, 'strip', {});
    store.focusNode(id);
    const { container } = render(tree(store));
    await waitFor(() => {
      expect(container.querySelector('[data-node="a"]')?.getAttribute('tabindex')).toBe('-1');
      expect(container.querySelector('[data-node="b"]')?.getAttribute('tabindex')).toBe('0');
    });
  });

  it.each([
    ['withheld', 'F6'],
    ['missing', 'F6'],
    ['withheld', 'ArrowRight'],
    ['missing', 'ArrowRight'],
  ])('skips a %s DOM target with a retained rect when using %s', async (state, key) => {
    const store = makeStore();
    const c = asNodeId('c');
    store.registerNode(createNode({ id: c, parentId: asNodeId('z'), focus: true }));
    store.showNode(c);
    store.focusNode(asNodeId('a'));
    function Rects() {
      const registry = useGeometryRegistry();
      useLayoutEffect(() => {
        for (const [i, id] of ['a', 'b', 'c'].entries()) {
          registry?.rects.set(id, toPage(onScreen({ x: i * 50, y: 0, w: 40, h: 40, z: 0 }), null));
        }
        registry?.commit();
      }, [registry]);
      return null;
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <Rects />
              <div data-node="a" tabIndex={-1} />
              {state === 'withheld' && (
                <div data-workspace-state="withheld">
                  <div data-node="b" tabIndex={-1} />
                </div>
              )}
              <div data-node="c" tabIndex={-1} />
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const a = container.querySelector<HTMLElement>('[data-node="a"]')!;
    expect(fireEvent.keyDown(a, { key: 'ArrowRight', altKey: true })).toBe(true);
    expect(store.truth.focusedId).toBe(asNodeId('a'));
    fireEvent.keyDown(a, { key });
    await waitFor(() => expect(store.focusedId).toBe(c));
    expect(document.activeElement).toBe(container.querySelector('[data-node="c"]'));
  });
  it('retries focus when an explicitly selected pane mounts later', async () => {
    const store = twoZoneStore();
    const id = asNodeId('b');
    store.hideNode(id);
    const { container, getByTestId } = render(twoZoneTree(store));
    getByTestId('outside').focus();
    await act(async () => {
      store.showNode(id);
      store.focusNode(id);
    });
    await waitFor(() =>
      expect(document.activeElement).toBe(container.querySelector('[data-node="b"]')),
    );
  });

  it('does not focus a replacement store from a previous store presentation', async () => {
    const store = twoZoneStore();
    const id = asNodeId('a');
    store.focusNode(id);
    const { rerender, getByTestId } = render(twoZoneTree(store));
    await act(async () => store.setMeta(id, { title: 'Renamed' }));
    const outside = getByTestId('outside');
    outside.focus();
    const replacement = twoZoneStore();
    replacement.focusNode(id);
    rerender(twoZoneTree(replacement));
    expect(document.activeElement).toBe(outside);
  });

  it('drops caret ownership when a store replacement remounts the selected pane', async () => {
    const store = twoZoneStore();
    const pane = asNodeId('a');
    store.focusNode(pane);
    const { container, rerender } = render(twoZoneTree(store, undefined, 'old'));
    expect(document.activeElement).toBe(container.querySelector('[data-node="a"]'));
    const replacement = twoZoneStore();
    replacement.focusNode(pane);
    rerender(twoZoneTree(replacement, undefined, 'new'));
    expect(document.activeElement).toBe(document.body);
    await act(async () => replacement.setMeta(pane, { title: 'Renamed' }));
    expect(document.activeElement).toBe(document.body);
  });

  it.each([
    [false, false],
    [true, false],
    [true, true],
  ])(
    'restores focus after the mounted root moves (focusout: %s, same turn: %s)',
    async (out, sameTurn) => {
      const store = twoZoneStore();
      store.focusNode(asNodeId('a'));
      const host = document.body.appendChild(document.createElement('div'));
      const next = document.body.appendChild(document.createElement('div'));
      const { container, unmount } = render(twoZoneTree(store), { container: host });
      try {
        const pane = container.querySelector<HTMLElement>('[data-node="a"]')!;
        expect(document.activeElement).toBe(pane);
        await act(async () => {
          if (out) fireEvent.focusOut(pane, { relatedTarget: null });
          host.remove();
          if (sameTurn) next.append(host);
        });
        if (!sameTurn) await act(async () => next.append(host));
        expect(document.activeElement).toBe(pane);
      } finally {
        unmount();
        host.remove();
        next.remove();
      }
    },
  );

  it('presents the replacement store selection while the caret is inside the layout', async () => {
    const store = twoZoneStore();
    store.focusNode(asNodeId('a'));
    const caret = <div data-node="a" data-testid="retained-caret" tabIndex={-1} />;
    const { rerender, container, getByTestId } = render(twoZoneTree(store, caret));
    await act(async () => getByTestId('retained-caret').focus());
    const replacement = twoZoneStore();
    replacement.focusNode(asNodeId('b'));
    rerender(twoZoneTree(replacement, caret));
    await waitFor(() => {
      expect(document.activeElement).toBe(container.querySelector('[data-node="b"]'));
    });
  });

  it('keeps the pane entry inside a modal after its editor blurs', async () => {
    const store = twoZoneStore();
    store.moveNode(asNodeId('b'), asNodeId('z2'));
    store.focusNode(asNodeId('a'));
    const { container, getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <Container
                parentId={asNodeId('z1')}
                chrome={() => null}
                viewport={{ w: 200, h: 100 }}
              />
              <dialog open>
                <input data-testid="modal-editor" />
                <Container
                  parentId={asNodeId('z2')}
                  chrome={() => null}
                  viewport={{ w: 200, h: 100 }}
                />
              </dialog>
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const a = container.querySelector<HTMLElement>('[data-node="a"]')!;
    const b = container.querySelector<HTMLElement>('[data-node="b"]')!;
    const modal = container.querySelector('dialog')!;
    const editor = getByTestId('modal-editor');
    const matches = Element.prototype.matches;
    const native = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector,
    ) {
      return selector === ':modal' || selector === 'dialog:modal'
        ? this === modal && modal.open
        : matches.call(this, selector);
    });
    try {
      await act(async () => editor.focus());
      await waitFor(() => expect(b.tabIndex).toBe(0));
      await act(async () => {
        editor.blur();
        modal.style.margin = '1px';
      });
      expect(b.tabIndex).toBe(0);
      expect(a.tabIndex).toBe(-1);
    } finally {
      native.mockRestore();
    }
  });

  it('starts cycling from a separator when no pane has been focused', async () => {
    const store = twoZoneStore();
    const { container } = render(twoZoneTree(store));
    const separator = container.querySelector<HTMLElement>('[data-affordance-hit="test-gutter"]')!;
    separator.focus();
    fireEvent.keyDown(separator, { key: 'F6' });
    await waitFor(() => expect(store.focusedId).toBe(asNodeId('a')));
  });

  it('releases DOM focus when model focus is cleared', async () => {
    const store = makeStore();
    const id = asNodeId('b');
    store.focusNode(id);
    const { container } = render(tree(store));
    const pane = container.querySelector<HTMLElement>('[data-node="b"]')!;
    await waitFor(() => expect(document.activeElement).toBe(pane));
    await act(async () => store.blurAll());
    expect(document.activeElement).not.toBe(pane);
  });

  it('leaves an independent search field focused when model focus clears', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { getByRole } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <div data-node="a" tabIndex={-1} />
            <div data-node="z">
              <input aria-label="Search" />
            </div>
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const search = getByRole('textbox');
    search.focus();
    expect(store.truth.focusedId).toBe('a');
    await act(async () => store.blurAll());
    expect(document.activeElement).toBe(search);
  });

  it('lets a child React control consume the navigation key', async () => {
    const store = makeStore();
    const { getByRole } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <div data-node="a">
              <input onKeyDown={(event) => event.preventDefault()} />
            </div>
            <div data-node="b" tabIndex={-1} />
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const editor = getByRole('textbox');
    await act(async () => editor.focus());
    expect(store.truth.focusedId).toBe('a');
    fireEvent.keyDown(editor, { key: 'F6' });
    expect(store.truth.focusedId).toBe('a');
    expect(document.activeElement).toBe(editor);
  });

  it('keeps model and DOM focus inside the appropriate nested provider', async () => {
    const outer = makeStore();
    const inner = makeStore();
    for (const store of [outer, inner]) {
      const id = asNodeId('editor');
      store.registerNode(createNode({ kind: 'panel', focus: true, id, parentId: asNodeId('z') }));
      store.showNode(id);
    }
    function Editor({ scope, x }: { scope: string; x: number }) {
      const id = asNodeId('editor');
      const registry = useGeometryRegistry()!;
      const geometry = useGeometrySource();
      const [publishedX, setPublishedX] = useState<number | undefined>();
      useLayoutEffect(() => {
        registry.rects.set(id, toPage(onScreen({ x, y: 0, z: 0, w: 80, h: 30 }), null));
        registry.commit();
        return () => {
          registry.rects.delete(id);
          registry.commit();
        };
      }, [id, registry, x]);
      useLayoutEffect(() => {
        const read = () => setPublishedX(geometry.rectOf(id)?.x);
        read();
        return registry.subscribe(read);
      }, [geometry, id, registry]);
      return <div data-node={id} data-testid={scope} data-x={publishedX} tabIndex={-1} />;
    }
    const tree = (showInner: boolean) => (
      <Provider store={outer}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              {showInner && (
                <Provider store={inner}>
                  <FocusProvider>
                    <Editor scope="inner-editor" x={160} />
                  </FocusProvider>
                </Provider>
              )}
              <Editor scope="outer-editor" x={40} />
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { getByTestId, rerender } = render(tree(true));
    expect(getByTestId('outer-editor').getAttribute('data-x')).toBe('40');
    expect(getByTestId('inner-editor').getAttribute('data-x')).toBe('160');
    const innerEditor = getByTestId('inner-editor');
    await act(async () => innerEditor.focus());
    expect(inner.truth.focusedId).toBe('editor');
    expect(outer.truth.focusedId).toBeNull();
    await act(async () => outer.focusNode(asNodeId('editor')));
    expect(document.activeElement).toBe(getByTestId('outer-editor'));
    rerender(tree(false));
    expect(getByTestId('outer-editor').getAttribute('data-x')).toBe('40');
  });

  it('presents model focus on mount and leaves a subsequent explicit blur alone', async () => {
    const store = makeStore();
    const id = asNodeId('b');
    store.focusNode(id);
    const { container } = render(tree(store));
    const pane = container.querySelector<HTMLElement>('[data-node="b"]')!;
    await waitFor(() => expect(document.activeElement).toBe(pane));

    await act(async () => {
      pane.blur();
      store.setMeta(id, { title: 'Renamed' });
    });
    expect(document.activeElement).not.toBe(pane);
  });

  it('gives exactly one wrapper tabIndex 0', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('b'));
    const { container } = render(tree(store));
    await waitFor(() => {
      const stops = container.querySelectorAll('[data-node][tabindex="0"]');
      expect(stops.length).toBe(1);
      expect(stops[0]?.getAttribute('data-node')).toBe('b');
    });
  });

  it('assigns the tab stop to the rendering that holds focus', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('b'));
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <Container
                parentId={asNodeId('z')}
                chrome={() => null}
                viewport={{ w: 200, h: 100 }}
              />
              <Container
                parentId={asNodeId('z')}
                chrome={() => null}
                viewport={{ w: 200, h: 100 }}
              />
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const [first, second] = container.querySelectorAll<HTMLElement>('[data-node="b"]');
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    await waitFor(() => expect([first?.tabIndex, second?.tabIndex]).toEqual([0, -1]));
    await act(async () => second?.focus());
    expect([first?.tabIndex, second?.tabIndex]).toEqual([-1, 0]);
  });

  it('leaves one tab stop when nothing is focused yet', async () => {
    const store = makeStore();
    const { container } = render(tree(store));
    await waitFor(() => {
      const stops = container.querySelectorAll('[data-node][tabindex="0"]');
      expect(stops.length).toBe(1);
      expect(stops[0]?.getAttribute('data-node')).toBe('a');
    });
    expect(store.focusedId).toBeNull();
  });

  it('raises model focus when a wrapper receives focusin', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const { container } = render(tree(store));
    const wrapper = container.querySelector('[data-node="b"]') as HTMLElement;
    wrapper.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    await waitFor(() => expect(store.focusedId).toBe(asNodeId('b')));
  });

  it('does not oscillate when it moves focus itself', async () => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    render(tree(store));
    let transitions = 0;
    store.events.on('node.transitioned', (e) => {
      if (e.machine === 'focus') transitions++;
    });
    store.focusNode(asNodeId('b'));
    await waitFor(() => expect(store.focusedId).toBe(asNodeId('b')));
    // a blurs, b focuses. A feedback loop would keep adding pairs.
    expect(transitions).toBe(2);
  });
});

it('accounts for scrolling around a slotted absolute containing block', () => {
  const shell = document.createElement('div');
  const host = shell.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const scroller = shadow.appendChild(document.createElement('div'));
  scroller.appendChild(document.createElement('slot'));
  const containing = host.appendChild(document.createElement('div'));
  const pane = containing.appendChild(document.createElement('div'));
  containing.style.position = 'relative';
  pane.style.position = 'absolute';
  scroller.scrollLeft = 37;
  document.body.append(shell);
  try {
    vi.spyOn(containing, 'getBoundingClientRect').mockReturnValue(new DOMRect(-37, 0, 20, 20));
    const projection = placementScroll(pane, shell);
    expect(projection.basis?.frame.toScreen({ x: 0, y: 0, w: 10, h: 10, z: 0 })).toMatchObject({
      x: -37,
      y: 0,
    });
  } finally {
    shell.remove();
  }
});

it('excludes scroll above a viewport-fixed placement frame', () => {
  const shell = document.body.appendChild(document.createElement('div'));
  const fixed = shell.appendChild(document.createElement('div'));
  const pane = fixed.appendChild(document.createElement('div'));
  fixed.style.position = 'fixed';
  pane.style.position = 'absolute';
  shell.scrollLeft = 35;
  fixed.scrollTop = 12;
  try {
    const place = { x: 0, y: 0, w: 10, h: 10, z: 0 };
    const box = vi.spyOn(fixed, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 20, 20));
    expect(placementScroll(pane, shell).basis?.frame.toScreen(place)).toMatchObject({
      x: 0,
      y: -12,
    });
    shell.style.transform = 'translateX(10px)';
    box.mockReturnValue(new DOMRect(-25, 0, 20, 20));
    expect(placementScroll(pane, shell).basis?.frame.toScreen(place)).toMatchObject({
      x: -25,
      y: -12,
    });
  } finally {
    shell.remove();
  }
});

it('keeps model focus on a wrapper that delegates focus into a nested pane', async () => {
  const store = makeStore();
  const a = asNodeId('a');
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <div data-node="a" data-testid="delegating" tabIndex={-1} />
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const wrapper = getByTestId('delegating');
  const shadow = wrapper.attachShadow({ mode: 'open' });
  Object.defineProperty(shadow, 'delegatesFocus', { value: true });
  const child = shadow.appendChild(document.createElement('div'));
  child.dataset.node = 'b';
  const editor = child.appendChild(document.createElement('input'));
  const focus = vi.spyOn(wrapper, 'focus').mockImplementation(() => editor.focus());
  try {
    await act(async () => store.focusNode(a));
    expect(shadow.activeElement).toBe(editor);
    expect(store.truth.focusedId).toBe(a);
  } finally {
    focus.mockRestore();
  }
});

it('clears the caret of an editor in a closed shadow root', async () => {
  const store = makeStore();
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <div data-node="a" tabIndex={-1}>
            <div data-testid="host" />
          </div>
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const host = getByTestId('host');
  const shadow = host.attachShadow({ mode: 'closed' });
  const editor = shadow.appendChild(document.createElement('input'));
  await act(async () => editor.focus());
  expect(store.truth.focusedId).toBe(asNodeId('a'));
  await act(async () => store.blurAll());
  expect(store.truth.focusedId).toBeNull();
  expect(document.activeElement).toBe(document.body);
});

it('adopts an app redirect during model-to-DOM focus presentation', async () => {
  const store = makeStore();
  const aId = asNodeId('a');
  const bId = asNodeId('b');
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <button
            type="button"
            data-node="a"
            tabIndex={-1}
            onFocus={() => getByTestId('redirect').focus()}
          >
            Pane
          </button>
          <div data-node="b" tabIndex={-1}>
            <button type="button" data-testid="redirect">
              Redirect
            </button>
          </div>
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  await act(async () => store.focusNode(aId));
  expect(document.activeElement).toBe(getByTestId('redirect'));
  expect(store.truth.focusedId).toBe(bId);
});

it('adopts a synchronous focus redirect back to the requested pane', async () => {
  const store = makeStore();
  const id = asNodeId('a');
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <button type="button" data-node="a" data-testid="first" tabIndex={-1} />
          <div data-node="b" tabIndex={-1}>
            <button type="button" data-testid="second" />
          </div>
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const first = getByTestId('first');
  const second = getByTestId('second');
  document.addEventListener(
    'focusin',
    (event) => {
      if (event.target === first) second.focus();
    },
    { once: true },
  );
  second.addEventListener('focusin', () => first.focus(), { once: true });
  await act(async () => store.focusNode(id));
  expect(document.activeElement).toBe(first);
  expect(store.truth.focusedId).toBe(id);
});

it('resolves reorder permission against the renderer handling the key', () => {
  const store = makeStore();
  const zone = asNodeId('z');
  let registry!: NonNullable<ReturnType<typeof useGeometryRegistry>>;
  function Capture() {
    registry = useGeometryRegistry()!;
    return null;
  }
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <FocusProvider>
            <Capture />
            <div data-testid="visible">
              <button type="button" data-testid="origin">
                Move
              </button>
            </div>
            <div data-testid="hidden" style={{ display: 'none' }} />
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const source = getByTestId('origin');
  const root = source.closest<HTMLElement>('.windease-focus-root')!;
  const visible = getByTestId('visible');
  registry.registerSiblingReorder(zone, true, visible);
  registry.registerSiblingReorder(zone, false, getByTestId('hidden'));
  expect(registry.allowsSiblingReorder(zone, source, root)).toBe(true);
  const outside = document.createElement('button');
  expect(registry.allowsSiblingReorder(zone, outside, root)).toBe(true);
});

it('resolves reorder permission against the innermost view in the scope handling the key', () => {
  let registry!: NonNullable<ReturnType<typeof useGeometryRegistry>>;
  function Capture() {
    registry = useGeometryRegistry()!;
    return null;
  }
  const { getByTestId } = render(
    <Provider store={makeStore()}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <Capture />
          <FocusProvider>
            <div data-testid="outer">
              <button type="button" data-testid="outer-origin" />
              <div data-testid="middle">
                <button type="button" data-testid="middle-origin" />
              </div>
              <FocusProvider>
                <div data-testid="inner">
                  <button type="button" data-testid="inner-origin" />
                </div>
              </FocusProvider>
            </div>
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const zone = asNodeId('z');
  const allowed = { inner: true, middle: true, outer: false };
  for (const [name, allows] of Object.entries(allowed)) {
    registry.registerSiblingReorder(zone, allows, getByTestId(name));
  }
  for (const [name, allows] of Object.entries(allowed)) {
    const origin = getByTestId(`${name}-origin`);
    const root = origin.closest<HTMLElement>('.windease-focus-root')!;
    expect(registry.allowsSiblingReorder(zone, origin, root)).toBe(allows);
  }
  const outerRoot = getByTestId('outer').closest<HTMLElement>('.windease-focus-root')!;
  expect(registry.allowsSiblingReorder(zone, getByTestId('inner-origin'), outerRoot)).toBe(false);
});

it('rebinds flow scroll measurement when a mounted container changes slots', async () => {
  const store = makeStore();
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  const frames = ['old', 'new'].map((name) => {
    const frame = document.createElement('div');
    const slot = document.createElement('slot');
    slot.name = name;
    frame.append(slot);
    shadow.append(frame);
    return frame;
  });
  const oldFrame = frames[0]!;
  const newFrame = frames[1]!;
  const addNew = vi.spyOn(newFrame, 'addEventListener');
  const removeOld = vi.spyOn(oldFrame, 'removeEventListener');
  const slotted = document.createElement('div');
  slotted.slot = 'old';
  host.append(slotted);
  render(
    <Provider store={store}>
      <GeometryProvider>
        <div
          ref={(node) => {
            if (node) node.append(host);
          }}
        />
        {createPortal(
          <FlowGeometryFixture>
            <div data-node="b" />
          </FlowGeometryFixture>,
          slotted,
        )}
      </GeometryProvider>
    </Provider>,
  );
  await act(async () => {
    slotted.slot = 'new';
  });
  expect(removeOld).toHaveBeenCalledWith('scroll', expect.any(Function));
  expect(addNew).toHaveBeenCalledWith('scroll', expect.any(Function));
});

it.each(['together', 'apart'])(
  'follows a mounted flow shell reparented into another scroller (%s)',
  async (timing) => {
    const store = makeStore();
    let registry!: ReturnType<typeof useGeometryRegistry>;
    let position = 60;
    function Capture() {
      registry = useGeometryRegistry();
      return null;
    }
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(
      () => new DOMRect(position, 20, 40, 20),
    );
    const mount = document.createElement('div');
    const { getByTestId } = render(
      <Provider store={store}>
        <GeometryProvider>
          <Capture />
          <div
            ref={(element) => {
              element?.append(mount);
            }}
          />
          <div data-testid="next" />
          {createPortal(
            <FlowGeometryFixture>
              <div data-node="b" />
            </FlowGeometryFixture>,
            mount,
          )}
        </GeometryProvider>
      </Provider>,
    );
    const next = getByTestId('next');
    if (timing === 'apart') await act(async () => mount.remove());
    await act(async () => next.append(mount));
    position = 110;
    act(() => {
      next.dispatchEvent(new Event('scroll'));
    });
    expect(registry?.rects.get('b')?.x).toBe(110);
  },
);

it.each([false, true])(
  'keeps another store’s pane out of flow geometry (own FocusProvider %s)',
  async (provided) => {
    const store = makeStore();
    const other = new Store();
    other.registerNode(
      createNode({ id: asNodeId('home'), container: { strategyId: 'strip', config: {} } }),
    );
    other.showNode(asNodeId('home'));
    let registry!: ReturnType<typeof useGeometryRegistry>;
    function Capture() {
      registry = useGeometryRegistry();
      return null;
    }
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (
      this: HTMLElement,
    ) {
      return new DOMRect(this.closest('[data-foreign]') ? 500 : 60, 20, 40, 20);
    });
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const pane = <Panel id={asNodeId('b')} parentId={asNodeId('home')} />;
    render(
      <Provider store={store}>
        <GeometryProvider>
          <Capture />
          <FlowGeometryFixture>
            <div
              ref={(element) => {
                element?.append(host);
              }}
            />
            {createPortal(
              <>
                <div data-node="b" />
                <div data-foreign="">
                  <Provider store={other}>
                    <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
                      {provided ? <FocusProvider>{pane}</FocusProvider> : pane}
                    </StrategyRegistryProvider>
                  </Provider>
                </div>
              </>,
              shadow,
            )}
          </FlowGeometryFixture>
        </GeometryProvider>
      </Provider>,
    );
    expect(shadow.querySelectorAll('[data-node="b"]')).toHaveLength(2);
    await act(async () => registry?.refreshFlowGeometry());
    expect(registry?.rects.get('b')?.x).toBe(60);
  },
);

it('keeps a one-time host focus redirect when presenting a selection', async () => {
  const store = makeStore();
  const outside = document.createElement('button');
  document.body.append(outside);
  const redirect = vi.fn(() => outside.focus());
  try {
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{}}>
          <FocusProvider>
            <button
              type="button"
              data-node="a"
              onFocus={() => {
                if (redirect.mock.calls.length === 0) redirect();
              }}
            >
              Pane
            </button>
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await act(async () => store.focusNode(asNodeId('a')));
    expect(document.activeElement).toBe(outside);
  } finally {
    outside.remove();
  }
});

it('skips a zero-size pane copy when presenting focus', async () => {
  const store = makeStore();
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{}}>
        <FocusProvider>
          <div data-node="a" tabIndex={-1} data-testid="zero" />
          <div data-node="a" tabIndex={-1} data-testid="usable" />
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  vi.spyOn(getByTestId('zero'), 'getClientRects').mockReturnValue([
    new DOMRect(),
  ] as unknown as DOMRectList);
  await act(async () => store.focusNode(asNodeId('a')));
  expect(document.activeElement).toBe(getByTestId('usable'));
});

it('ignores a foreign renderer with the same pane ID in a shared focus scope', async () => {
  const store = makeStore();
  const foreign = makeStore();
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{}}>
        <FocusProvider>
          <div data-node="a" tabIndex={-1} data-testid="foreign" />
          <div data-node="a" tabIndex={-1} data-testid="owned" />
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const otherPane = getByTestId('foreign');
  markRenderer(otherPane, foreign);
  await act(async () => otherPane.focus());
  expect(store.truth.focusedId).toBeNull();
  await act(async () => store.focusNode(asNodeId('a')));
  expect(document.activeElement).toBe(getByTestId('owned'));
});

function BarePane({ id, children }: { id: string; children?: ReactNode }) {
  const wrapper = useRef<HTMLDivElement | null>(null);
  usePaneFocusScope(wrapper, useFocusBinding());
  return (
    <div ref={wrapper} data-node={id} data-testid={id} tabIndex={-1}>
      {children}
    </div>
  );
}

function barePanes(store: Store, children: ReactNode) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{}}>
        <FocusProvider>{children}</FocusProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

it('selects the pane of a widget that keeps its focus events to itself', async () => {
  const store = makeStore();
  const { getByRole, getByTestId } = render(
    barePanes(store, [
      <BarePane id="a" key="a" />,
      <BarePane id="b" key="b">
        <input />
      </BarePane>,
    ]),
  );
  const input = getByRole('textbox');
  for (const type of ['focusin', 'focusout'])
    input.addEventListener(type, (event) => event.stopPropagation());
  await act(async () => getByTestId('a').focus());
  await act(async () => input.focus());
  expect(store.truth.focusedId).toBe('b');
  await act(async () => input.blur());
  await act(async () => store.setMeta(asNodeId('a'), { title: 'Renamed' }));
  expect(document.activeElement).toBe(document.body);
});

it.each([
  ['adjacent', '.closed + .windease-focus-root', false, false],
  ['general', '.closed ~ .windease-focus-root', false, false],
  ['ancestor', '.closed + .outer .windease-focus-root', true, false],
  ['late adjacent', '.closed + .windease-focus-root', false, true],
] as const)(
  'moves the tab stop when a %s sibling changes class',
  async (_name, selector, higher, late) => {
    const store = makeStore();
    store.focusNode(asNodeId('a'));
    const panes = tree(store);
    const view = render(
      <div>
        <style>{`${selector} [data-node="a"] { visibility: hidden }`}</style>
        {higher && <div data-testid="toggle" />}
        <div className="outer">
          {!higher && !late && <div data-testid="toggle" />}
          {panes}
        </div>
      </div>,
    );
    const a = view.container.querySelector<HTMLElement>('[data-node="a"]')!;
    const b = view.container.querySelector<HTMLElement>('[data-node="b"]')!;
    await waitFor(() => expect(a.tabIndex).toBe(0));
    let toggle: Element = document.createElement('div');
    if (late) {
      await act(async () => a.closest('.windease-focus-root')?.before(toggle));
    } else toggle = view.getByTestId('toggle');
    await act(async () => {
      toggle.classList.add('closed');
    });
    expect(a.tabIndex).toBe(-1);
    expect(b.tabIndex).toBe(0);
  },
);

it('moves the tab stop when a portaled pane’s mount leaves its slotted parent', async () => {
  const store = makeStore();
  const host = document.createElement('div');
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const provider = document.createElement('div');
  shadow.append(provider);
  const [slotted, unprojected] = [document.createElement('div'), document.createElement('div')];
  slotted.slot = 'panes';
  host.append(slotted, unprojected);
  const mount = document.createElement('div');
  slotted.append(mount);
  try {
    const { container } = render(
      barePanes(store, [
        <slot name="panes" key="slot" />,
        createPortal(<BarePane id="a" />, mount, 'a'),
        <BarePane id="b" key="b" />,
        <TabStop key="stop" />,
      ]),
      { container: provider },
    );
    const stop = () => container.querySelector('output')!.textContent;
    await act(async () => store.focusNode(asNodeId('a')));
    expect(stop()).toBe('own');
    await act(async () => unprojected.append(mount));
    expect(stop()).not.toBe('own');
  } finally {
    host.remove();
  }
});

it('moves the tab stop when the new parent of a portaled pane’s mount is hidden', async () => {
  const store = makeStore();
  const host = document.createElement('div');
  document.body.append(host);
  const provider = document.createElement('div');
  host.attachShadow({ mode: 'open' }).append(provider);
  const [first, second] = [document.createElement('div'), document.createElement('div')];
  for (const parent of [first, second]) parent.slot = 'panes';
  host.append(first, second);
  const mount = document.createElement('div');
  first.append(mount);
  try {
    const { container } = render(
      barePanes(store, [
        <slot name="panes" key="slot" />,
        createPortal(<BarePane id="a" />, mount, 'a'),
        <BarePane id="b" key="b" />,
        <TabStop key="stop" />,
      ]),
      { container: provider },
    );
    const stop = () => container.querySelector('output')!.textContent;
    await act(async () => store.focusNode(asNodeId('a')));
    await act(async () => second.append(mount));
    expect(stop()).toBe('own');
    await act(async () => second.setAttribute('inert', ''));
    expect(stop()).not.toBe('own');
  } finally {
    host.remove();
  }
});

it('re-reads the tab stop on Tab after the hidden layout moved between shadow trees', async () => {
  const store = makeStore();
  store.focusNode(asNodeId('a'));
  const hosts = [document.createElement('div'), document.createElement('div')];
  document.body.append(...hosts);
  const [before, after] = hosts.map((host) => host.attachShadow({ mode: 'open' }));
  try {
    const { container } = render(
      barePanes(store, [
        <BarePane id="a" key="a" />,
        <BarePane id="b" key="b" />,
        <TabStop key="stop" />,
      ]),
      { container: before!.appendChild(document.createElement('div')) },
    );
    const root = container.querySelector<HTMLElement>('.windease-focus-root')!;
    const stop = () => root.querySelector('output')!.textContent;
    expect(stop()).toBe('own');
    const home = root.parentElement!;
    await act(async () => root.remove());
    await act(async () => after!.append(root));
    await act(async () => hosts[1]!.setAttribute('inert', ''));
    fireEvent.keyDown(document.body, { key: 'Tab' });
    expect(stop()).not.toBe('own');
    home.append(root);
  } finally {
    for (const host of hosts) host.remove();
  }
});

/** Prints which pane holds the tab stop: the focused one, or a fallback entry. */
function TabStop() {
  const entry = useFocusBinding()?.entryId;
  return <output>{entry === undefined ? 'own' : String(entry)}</output>;
}

describe('a selection replaced during a focus dwell', () => {
  function dwelling() {
    const clock = new FakeClock();
    const store = makeStore(
      new Store({ clock, throttle: { notifyMs: 10, dwell: { focus: 150 } } }),
    );
    store.focusNode(asNodeId('a'));
    store.flushNow();
    return { clock, store };
  }

  it('does not take the caret back when its pane mounts late', async () => {
    const { store } = dwelling();
    const b = <BarePane id="b" key="b" />;
    const { getByTestId, rerender } = render(barePanes(store, [b]));
    await act(async () => getByTestId('b').focus());
    expect([store.focusedId, store.truth.focusedId]).toEqual(['a', 'b']);
    await act(async () => rerender(barePanes(store, [<BarePane id="a" key="a" />, b])));
    expect(document.activeElement).toBe(getByTestId('b'));
  });

  it('does not take the caret back on an unrelated publication', async () => {
    const { clock, store } = dwelling();
    const { getByTestId } = render(
      barePanes(store, [<BarePane id="a" key="a" />, <BarePane id="b" key="b" />]),
    );
    await act(async () => getByTestId('b').focus());
    await act(async () => store.setMeta(asNodeId('z'), { title: 'Renamed' }));
    await act(async () => clock.advance(20));
    expect(store.getNode(asNodeId('z'))?.meta?.title).toBe('Renamed');
    expect(store.focusedId).toBe('a');
    expect(document.activeElement).toBe(getByTestId('b'));
  });
});

it('finds the view a pane is drawn in when two views of one parent share a scroller', () => {
  const store = makeStore();
  const z = asNodeId('z');
  function Views({ both }: { both: boolean }) {
    const scroller = useRef<HTMLDivElement>(null);
    return (
      <div ref={scroller}>
        {(both ? [200, 300] : [200]).map((w) => (
          <Container
            key={w}
            className={`view-${w}`}
            parentId={z}
            chrome={() => null}
            viewport={{ w, h: 100 }}
            scrollRef={scroller}
          />
        ))}
      </div>
    );
  }
  const ui = (both: boolean) => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Views both={both} />
      </StrategyRegistryProvider>
    </Provider>
  );
  const { container, rerender } = render(ui(true));
  const widthAround = (view: number) => {
    const path: Element[] = [];
    let el = container.querySelector(`.view-${view} [data-node="a"]`);
    for (; el; el = el.parentElement) path.push(el);
    return layoutHostInPath(path, z)?.layout().viewport?.w;
  };
  expect([widthAround(200), widthAround(300)]).toEqual([200, 300]);
  rerender(ui(false));
  expect(widthAround(200)).toBe(200);
});

it.each([false, true])(
  'falls back from an out-of-modal strategy target (shift: %s)',
  async (shiftKey) => {
    const store = makeStore();
    const c = asNodeId('c');
    store.registerNode(createNode({ id: c, parentId: asNodeId('z'), focus: true }));
    store.showNode(c);
    const strategy = { ...stripStrategy, navigate: () => 'b' };
    function Publish() {
      const registry = useGeometryRegistry()!;
      useLayoutEffect(() => {
        for (const [index, id] of ['a', 'b', 'c'].entries()) {
          registry.rects.set(
            asNodeId(id),
            toPage(onScreen({ x: 100 * index, y: 0, w: 100, h: 100, z: 0 }), null),
          );
        }
        registry.commit();
      }, [registry]);
      return null;
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: strategy as never }}>
          <GeometryProvider>
            <Publish />
            <FocusProvider>
              <dialog open>
                <button type="button" data-node="a">
                  A
                </button>
                <div data-node="c" tabIndex={-1} />
              </dialog>
              <div data-node="b" tabIndex={-1} />
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const modal = container.querySelector('dialog')!;
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
      return selector === ':modal' || selector === 'dialog:modal'
        ? this === modal
        : matches.call(this, selector);
    });
    const a = container.querySelector<HTMLElement>('[data-node="a"]')!;
    await act(async () => a.focus());
    fireEvent.keyDown(a, { key: 'ArrowRight', shiftKey });
    if (shiftKey)
      expect(store.truth.getNode(asNodeId('z'))?.container?.childOrder).toEqual(['b', 'c', 'a']);
    else expect(store.truth.focusedId).toBe(c);
  },
);

it('accepts a focus wrapper with a visible fragment after an empty one', () => {
  const root = document.createElement('div');
  root.className = 'windease-focus-root';
  const pane = root.appendChild(document.createElement('span'));
  pane.dataset.node = 'a';
  vi.spyOn(pane, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 0, 20),
    new DOMRect(0, 20, 100, 20),
  ] as unknown as DOMRectList);
  document.body.append(root);
  try {
    expect(visibleFocusWrapper(root, asNodeId('a'))).toBe(pane);
  } finally {
    root.remove();
  }
});

it('leaves navigation keys to an editor with an application data-node', async () => {
  const policy = vi.fn(() => asNodeId('a'));
  const store = makeStore(new Store({ navigationPolicy: policy }));
  const { getByRole } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <div data-node="a" tabIndex={-1} />
          <div data-node="b" tabIndex={-1}>
            <input data-node="editor" />
          </div>
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const editor = getByRole('textbox');
  await act(async () => editor.focus());
  expect(store.truth.focusedId).toBe('b');
  for (const key of ['Home', 'End', 'ArrowLeft', 'ArrowRight']) {
    expect(fireEvent.keyDown(editor, { key })).toBe(true);
    expect(fireEvent.keyDown(editor, { key, shiftKey: true })).toBe(true);
  }
  expect(document.activeElement).toBe(editor);
  expect(policy).not.toHaveBeenCalled();
  fireEvent.keyDown(editor, { key: 'F6' });
  expect(policy).toHaveBeenCalledWith(expect.objectContaining({ from: 'b', intent: 'cycleNext' }));
});

it('finds pane wrappers after adoption into another document', () => {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  const root = iframe.contentDocument!.createElement('div');
  root.className = 'windease-focus-root';
  const pane = root.appendChild(iframe.contentDocument!.createElement('div'));
  pane.dataset.node = 'a';
  document.body.append(root);
  try {
    expect(visibleFocusWrapper(root, asNodeId('a'))).toBe(pane);
  } finally {
    root.remove();
    iframe.remove();
  }
});

it('restores the caret when a focused wrapper moves within the same parent', async () => {
  const store = makeStore();
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <FocusProvider>
          <div data-node="a" data-testid="first" tabIndex={-1} />
          <div data-node="b" tabIndex={-1} />
        </FocusProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const pane = getByTestId('first');
  await act(async () => pane.focus());
  await act(async () => {
    // Simulate the focusout some browsers fire during a keyed DOM move.
    pane.blur();
    pane.parentElement!.appendChild(pane);
  });
  expect(store.truth.focusedId).toBe('a');
  expect(document.activeElement).toBe(pane);
  await act(async () => pane.blur());
  expect(document.activeElement).toBe(document.body);
});

it('observes rendered boxes inside a detached boxless shadow host', async () => {
  const observers = new Map<Element, () => void>();
  class ArrivalObserver {
    constructor(private readonly onSize: () => void) {}
    observe(element: Element) {
      observers.set(element, this.onSize);
    }
    disconnect() {
      observers.clear();
    }
  }
  vi.stubGlobal('ResizeObserver', ArrivalObserver);
  const landing = document.body.appendChild(document.createElement('div'));
  const destination = landing.attachShadow({ mode: 'open' });
  const root = document.body.appendChild(document.createElement('div'));
  const host = root.appendChild(document.createElement('div'));
  host.style.display = 'contents';
  const shadow = host.attachShadow({ mode: 'open' });
  const moved = vi.fn();
  const watch = watchAncestry(root, moved);
  try {
    root.remove();
    await Promise.resolve();
    const pane = shadow.appendChild(document.createElement('div'));
    await Promise.resolve();
    expect(observers.has(pane)).toBe(true);
    moved.mockClear();
    destination.append(root);
    observers.get(pane)?.();
    expect(moved).toHaveBeenCalledOnce();
  } finally {
    watch.stop();
    landing.remove();
    root.remove();
    vi.unstubAllGlobals();
  }
});

it.each([false, true])(
  'keeps closed shadow focus scopes separate (shared store: %s)',
  async (shared) => {
    const outer = makeStore();
    const inner = shared ? outer : makeStore();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'closed' });
    const widget = shadow.appendChild(document.createElement('input'));
    const { getByTestId } = render(
      barePanes(outer, [
        <div key="a" data-node="a" tabIndex={-1} data-testid="outer-first" />,
        <div
          key="b"
          data-node="b"
          tabIndex={-1}
          ref={(element) => {
            element?.append(host);
          }}
        >
          {createPortal(
            barePanes(
              inner,
              <div data-node="a" tabIndex={-1}>
                <input />
              </div>,
            ),
            shadow,
          )}
        </div>,
      ]),
    );
    const editor = shadow.querySelector('.windease-focus-root input') as HTMLInputElement;
    await act(async () => getByTestId('outer-first').focus());
    await act(async () => editor.focus());
    expect(outer.truth.focusedId).toBe('a');
    expect(inner.truth.focusedId).toBe('a');
    expect(shadow.activeElement).toBe(editor);
    await act(async () => getByTestId('outer-first').focus());
    await act(async () => widget.focus());
    expect(outer.truth.focusedId).toBe('b');
  },
);

it('uses top-layer hit order for stacked dialogs without a focused control', () => {
  const lower = document.createElement('dialog');
  const upper = document.createElement('dialog');
  const root = upper.appendChild(document.createElement('div'));
  document.body.append(lower, upper);
  lower.open = upper.open = true;
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
    if (selector === 'dialog:modal') return matches.call(this, 'dialog[open]');
    return matches.call(this, selector);
  });
  const hit = vi.fn(() => upper);
  const previous = document.elementFromPoint;
  document.elementFromPoint = hit;
  try {
    expect(nativeModalFor(root, document.body)).toBe(upper);
    expect(hit).toHaveBeenCalled();
    upper.open = false;
    expect(nativeModalFor(root, document.body)).toBe(lower);
  } finally {
    document.elementFromPoint = previous;
    lower.remove();
    upper.remove();
  }
});

it('invalidates focus and geometry from document-wide CSS inputs', async () => {
  const parent = document.body.appendChild(document.createElement('div'));
  const sibling = parent.appendChild(document.createElement('div'));
  const status = sibling.appendChild(document.createElement('span'));
  const text = status.appendChild(document.createTextNode(''));
  const root = parent.appendChild(document.createElement('div'));
  const sheet = document.head.appendChild(document.createElement('link'));
  sheet.rel = 'stylesheet';
  const refresh = vi.fn();
  const schedule = vi.fn();
  const visibility = watchVisibility(root, createPaneScopes(), vi.fn(), refresh, vi.fn());
  visibility.follow();
  const geometry = watchGeometryShell(root, () => ({ schedule, release() {} }), {});
  try {
    for (const change of [
      () => {
        text.data = 'editing';
      },
      () => {
        status.className = 'editing';
      },
      () => {
        sheet.media = 'screen';
      },
      () => sibling.dispatchEvent(new Event('transitionend', { bubbles: true })),
      () => sibling.dispatchEvent(new Event('animationstart', { bubbles: true })),
    ]) {
      schedule.mockClear();
      refresh.mockClear();
      change();
      await waitFor(() => {
        expect(refresh).toHaveBeenCalled();
        expect(schedule).toHaveBeenCalled();
      });
    }
  } finally {
    geometry.stop();
    visibility.stop();
    parent.remove();
    sheet.remove();
  }
});

it('follows query containers of unregistered panes between slots', async () => {
  const sized = new Set<Element>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(element: Element) {
        sized.add(element);
      }
      unobserve(element: Element) {
        sized.delete(element);
      }
      disconnect() {
        sized.clear();
      }
    },
  );
  const root = document.body.appendChild(document.createElement('div'));
  const host = root.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const first = shadow.appendChild(document.createElement('section'));
  first.appendChild(document.createElement('slot')).name = 'first';
  const second = shadow.appendChild(document.createElement('section'));
  second.appendChild(document.createElement('slot')).name = 'second';
  const marker = host.appendChild(document.createElement('div'));
  marker.dataset.node = 'a';
  marker.slot = 'first';
  const visibility = watchVisibility(root, createPaneScopes(), vi.fn(), vi.fn(), vi.fn());
  try {
    visibility.follow();
    expect(sized.has(first)).toBe(true);
    expect(sized.has(second)).toBe(false);
    marker.slot = 'second';
    await waitFor(() => expect(sized.has(second)).toBe(true));
    expect(sized.has(first)).toBe(false);
  } finally {
    visibility.stop();
    root.remove();
    vi.unstubAllGlobals();
  }
});
