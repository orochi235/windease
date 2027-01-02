import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, Store, stripStrategy } from '../../index.js';
import { Container } from '../Container.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { DragHandle } from './DragHandle.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { isEditable } from './nativeDrag.js';
import { bindHoldGrip } from './useReorderSources.js';

afterEach(cleanup);

const Z = asNodeId('z');

/**
 * A handle the browser is allowed to drag natively takes the pointer gesture
 * away mid-drag — WebKit stops delivering `pointermove`, `pointerup` and
 * `pointercancel` alike, so the drag freezes and never ends. jsdom dispatches
 * no native drag of its own, so this asserts the refusal rather than the
 * symptom.
 */
function expectsRefusesNativeDrag(el: HTMLElement): void {
  expect(el.getAttribute('draggable')).toBe('false');
  const dragStart = new Event('dragstart', { bubbles: true, cancelable: true });
  fireEvent(el, dragStart);
  expect(dragStart.defaultPrevented).toBe(true);
}

describe('a pointer-driven handle refuses the browser its own drag', () => {
  it('only suppresses native dragging after taking a visible grip’s press', () => {
    const store = new Store();
    const id = asNodeId('p');
    store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider>
          <DragHandle nodeId={id} style={{ display: 'inline' }}>
            <a
              data-testid="grip"
              href="/draft"
              draggable
              onDragStart={(event) => event.stopPropagation()}
            >
              Grip
            </a>
          </DragHandle>
        </DragProvider>
      </Provider>,
    );
    const link = getByTestId('grip');
    const handle = link.parentElement as HTMLElement;
    const dragStart = () =>
      fireEvent(link, new Event('dragstart', { bubbles: true, cancelable: true }));
    const press = { pointerType: 'mouse', pointerId: 1, button: 0, buttons: 1 };
    expect(handle.style.touchAction).not.toBe('none');
    fireEvent.pointerDown(link, press);
    expect(dragStart()).toBe(true);

    act(() => {
      store.showNode(id);
      store.flushNow();
    });
    expect(handle.getAttribute('data-windease-drag-handle')).toBe('p');
    expect(handle.style.display).toBe('inline');
    expect(handle.style.touchAction).toBe('none');
    expect(dragStart()).toBe(true);
    fireEvent.pointerDown(link, press);
    expect(dragStart()).toBe(false);
    fireEvent.pointerCancel(link, press);

    act(() => {
      store.hideNode(id);
      store.flushNow();
    });
    expect(handle.style.display).toBe('inline');
    expect(handle.style.touchAction).not.toBe('none');
    expect(dragStart()).toBe(true);
  });

  it('keeps a waiting touch hold when a mouse also presses the grip', () => {
    const store = new Store();
    const id = asNodeId('p');
    store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
    let controller!: ReturnType<typeof useDragController>;
    function Grip() {
      controller = useDragController();
      return (
        <DragHandle nodeId={id} touchScroll="hold">
          <span data-testid="label" style={{ display: 'inline' }}>
            Grip
          </span>
        </DragHandle>
      );
    }
    vi.useFakeTimers();
    try {
      const { getByTestId } = render(
        <Provider store={store}>
          <DragProvider dragThreshold={0} dragOverlay={null}>
            <Grip />
          </DragProvider>
        </Provider>,
      );
      const label = getByTestId('label');
      const touch = { pointerType: 'touch', pointerId: 1, button: 0, buttons: 1 };
      const mouse = { ...touch, pointerType: 'mouse', pointerId: 2 };
      fireEvent.pointerDown(label, touch);
      fireEvent.pointerDown(label, mouse);
      expect(controller.state()).toBeNull();
      act(() => vi.advanceTimersByTime(500));
      expect(controller.state()?.draggingId).toBe(id);
      fireEvent.pointerCancel(window, mouse);
      expect(controller.state()?.draggingId).toBe(id);
      fireEvent.pointerCancel(window, touch);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a touch press that has not traveled yet when a mouse presses the same grip', () => {
    const store = new Store();
    const id = asNodeId('p');
    store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
    let controller!: ReturnType<typeof useDragController>;
    function Grip() {
      controller = useDragController();
      return (
        <DragHandle nodeId={id}>
          <span data-testid="label">Grip</span>
        </DragHandle>
      );
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Grip />
        </DragProvider>
      </Provider>,
    );
    const label = getByTestId('label');
    const touch = { pointerType: 'touch', pointerId: 2, button: 0, buttons: 1 };
    fireEvent.pointerDown(label, touch);
    fireEvent.pointerDown(label, { ...touch, pointerType: 'mouse', pointerId: 1 });
    act(() => {
      fireEvent.pointerMove(window, { ...touch, button: -1, clientX: 10 });
    });
    expect(controller.state()?.draggingId).toBe(id);
    act(() => controller.cancel());
  });

  it.each(['move', 'dragOut'] as const)(
    'updates touch grip availability while publication withholds %s lock changes',
    (key) => {
      const store = new Store({ throttle: { notifyMs: 100 } });
      const id = asNodeId('p');
      const locked = key === 'move' ? id : Z;
      store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
      store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
      store.showNode(id);
      store.setLock(locked, { [key]: true });
      store.flushNow();
      let controller!: ReturnType<typeof useDragController>;
      function Grip() {
        controller = useDragController();
        return (
          <DragHandle nodeId={id}>
            <span data-testid="label">Grip</span>
          </DragHandle>
        );
      }
      const { getByTestId } = render(
        <Provider store={store}>
          <DragProvider dragThreshold={0} dragOverlay={null}>
            <Grip />
          </DragProvider>
        </Provider>,
      );
      const label = getByTestId('label');
      const touch = { pointerType: 'touch', pointerId: 1, button: 0, buttons: 1 };
      expect(label.parentElement?.getAttribute('draggable')).toBeNull();
      act(() => store.setLock(locked, { [key]: false }));
      expect(store.published.isLocked(locked, key)).toBe(true);
      expect(label.parentElement?.getAttribute('draggable')).toBe('false');
      fireEvent.pointerDown(label, touch);
      expect(controller.state()?.draggingId).toBe(id);
      fireEvent.pointerCancel(window, touch);
      act(() => store.flushNow());
      act(() => store.setLock(locked, { [key]: true }));
      expect(store.published.isLocked(locked, key)).toBe(false);
      expect(label.parentElement?.getAttribute('draggable')).toBeNull();
      fireEvent.pointerDown(label, touch);
      expect(controller.state()).toBeNull();
    },
  );

  it('leaves a press on a locked grip in a closed shadow root alone in the outer pane', () => {
    const outer = new Store();
    const pane = asNodeId('pane');
    outer.registerNode(
      createNode({ id: Z, container: { strategyId: 'strip', config: { reorder: true } } }),
    );
    outer.registerNode(createNode({ kind: 'panel', id: pane, parentId: Z }));
    outer.showNode(pane);
    const inner = new Store();
    const id = asNodeId('p');
    inner.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
    inner.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    inner.showNode(id);
    inner.setLock(id, { move: true });
    let controller!: ReturnType<typeof useDragController>;
    function Capture() {
      controller = useDragController();
      return null;
    }
    const { getByTestId } = render(
      <Provider store={outer}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <DragProvider dragOverlay={null}>
            <Capture />
            <Container
              parentId={Z}
              chrome={{ panel: () => <div data-testid="host" /> }}
              viewport={{ w: 100, h: 100 }}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const root = getByTestId('host').attachShadow({ mode: 'closed' });
    const embedded = render(
      <Provider store={inner}>
        <DragProvider dragOverlay={null}>
          <DragHandle nodeId={id}>
            <span data-testid="grip">Grip</span>
          </DragHandle>
        </DragProvider>
      </Provider>,
      { container: root.appendChild(document.createElement('div')) },
    );
    const press = { pointerType: 'mouse', pointerId: 1, button: 0, buttons: 1, composed: true };
    const pressAndMove = (at: Element) => {
      fireEvent(at, new PointerEvent('pointerdown', { ...press, bubbles: true }));
      act(() => {
        fireEvent.pointerMove(window, { ...press, button: -1, clientX: 20 });
      });
    };
    pressAndMove(embedded.getByTestId('grip'));
    expect(controller.state()).toBeNull();
    fireEvent.pointerUp(window, press);
    pressAndMove(getByTestId('host'));
    expect(controller.state()?.draggingId).toBe(pane);
    act(() => controller.cancel());
  });

  it.each([
    ['abandons', 'replace node'],
    ['keeps', 'replace target'],
    ['abandons', 'begin editing'],
  ])('%s a pending explicit press after %s', (outcome, change) => {
    const store = new Store();
    const id = asNodeId('p');
    store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
    const register = () => {
      store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
      store.showNode(id);
    };
    register();
    let controller!: ReturnType<typeof useDragController>;
    function Grip({ version }: { version: number }) {
      controller = useDragController();
      return (
        <DragHandle nodeId={id}>
          <button key={version} data-testid="target" type="button">
            Grip
          </button>
        </DragHandle>
      );
    }
    const tree = (version: number) => (
      <Provider store={store}>
        <DragProvider>
          <Grip version={version} />
        </DragProvider>
      </Provider>
    );
    const { getByTestId, rerender } = render(tree(0));
    const press = { pointerType: 'mouse', pointerId: 1, button: 0, buttons: 1 };
    fireEvent.pointerDown(getByTestId('target'), press);
    if (change === 'begin editing') {
      getByTestId('target').setAttribute('contenteditable', 'true');
    } else if (change === 'replace target') rerender(tree(1));
    else {
      act(() => {
        store.unregisterNode(id);
        register();
      });
    }
    fireEvent.pointerMove(getByTestId('target'), { ...press, clientX: 20 });
    expect(controller.state()?.draggingId).toBe(outcome === 'keeps' ? id : undefined);
    fireEvent.pointerUp(window, press);
  });

  it('lets native drags bubble through a locked grip', () => {
    const store = new Store();
    const id = asNodeId('p');
    store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z, lock: { move: true } }));
    expect(store.isLocked(id, 'move')).toBe(true);
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider>
          <DragHandle nodeId={id}>
            <a data-testid="link" href="/draft" draggable>
              Draft
            </a>
          </DragHandle>
        </DragProvider>
      </Provider>,
    );
    const dragStart = new Event('dragstart', { bubbles: true, cancelable: true });
    fireEvent(getByTestId('link'), dragStart);
    expect(dragStart.defaultPrevented).toBe(false);
  });

  it('an affordance hit area', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'y', resizeMode: 'neighbor' } },
        id: Z,
      }),
    );
    store.showNode(Z);
    for (const c of ['a', 'b']) {
      const nid = asNodeId(c);
      store.registerNode(
        createNode({ kind: 'panel', id: nid, parentId: Z, hints: { minSize: { w: 0, h: 20 } } }),
      );
      store.showNode(nid);
      store.patchPlacement(nid, { size: { h: 100 } });
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Container parentId={Z} chrome={{}} viewport={{ w: 200, h: 400 }} affordances />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const hit = container.querySelector('.windease-affordance-hit') as HTMLElement;
    expect(hit).not.toBeNull();
    expectsRefusesNativeDrag(hit);
  });

  it.each(['move', 'dragOut'] as const)(
    'allows a native drag when reorder is locked by %s',
    (key) => {
      const store = new Store();
      const id = asNodeId('p');
      store.registerNode(
        createNode({ id: Z, container: { strategyId: 'strip', config: { reorder: true } } }),
      );
      store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
      store.showNode(id);
      const { getByTestId } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <DragProvider>
              <Container
                parentId={Z}
                viewport={{ w: 200, h: 200 }}
                chrome={{
                  panel: () => (
                    <a data-testid="link" href="/draft" draggable>
                      Draft
                    </a>
                  ),
                }}
              />
            </DragProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      const link = getByTestId('link');
      const dragStart = () => new Event('dragstart', { bubbles: true, cancelable: true });
      expect(fireEvent(link, dragStart())).toBe(false);
      store.setLock(key === 'move' ? id : Z, { [key]: true });
      expect(fireEvent(link, dragStart())).toBe(true);
    },
  );

  it('uses inherited editability and leaves a contenteditable=false island available for reorder', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: Z, container: { strategyId: 'strip', config: { reorder: true } } }),
    );
    store.showNode(Z);
    const id = asNodeId('p');
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <DragProvider>
            <div contentEditable suppressContentEditableWarning>
              <Container
                parentId={Z}
                chrome={{
                  panel: () => (
                    <>
                      <span data-testid="editable">Editable</span>
                      <span data-testid="island" contentEditable={false}>
                        Island
                      </span>
                    </>
                  ),
                }}
                viewport={{ w: 100, h: 100 }}
              />
            </div>
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const dragStart = () => new Event('dragstart', { bubbles: true, cancelable: true });
    expect(fireEvent(getByTestId('editable'), dragStart())).toBe(true);
    expect(fireEvent(getByTestId('island'), dragStart())).toBe(false);
  });
});

describe('pressed element editability', () => {
  it('ignores an editable shadow wrapper around a slotted label', () => {
    const host = document.createElement('div');
    const label = document.createElement('span');
    host.append(label);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<div contenteditable="true"><slot></slot></div>';
    const wrapper = root.firstElementChild as HTMLElement;
    expect(isEditable([label, wrapper.firstElementChild as Element, wrapper], host)).toBe(false);
  });

  it('inherits document design mode unless an ancestor disables editing', () => {
    const doc = document.implementation.createHTMLDocument();
    doc.designMode = 'on';
    const grip = doc.body.appendChild(doc.createElement('div'));
    const label = grip.appendChild(doc.createElement('span'));
    expect(isEditable([label], grip)).toBe(true);
    grip.setAttribute('contenteditable', 'false');
    expect(isEditable([label], grip)).toBe(false);
  });
});

it.each(
  ['mouse', 'pen', 'touch'].flatMap((pointerType) =>
    [false, true].map((reorder) => ({ pointerType, reorder })),
  ),
)(
  'applies updated hold timing to a pending $pointerType press (reorder $reorder)',
  ({ pointerType, reorder }) => {
    const store = new Store();
    const node = asNodeId('pane');
    store.registerNode(
      createNode({
        id: Z,
        container: { strategyId: 'strip', config: { reorder, touchScroll: 'hold' } },
      }),
    );
    store.showNode(Z);
    store.registerNode(createNode({ id: node, kind: 'panel', parentId: Z }));
    store.showNode(node);
    let controller!: ReturnType<typeof useDragController>;
    function Grip() {
      controller = useDragController();
      if (reorder)
        return (
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Container
              parentId={Z}
              chrome={{ panel: () => <span data-testid="label">Grip</span> }}
              viewport={{ w: 100, h: 100 }}
            />
          </StrategyRegistryProvider>
        );
      return (
        <DragHandle nodeId={node} touchScroll="hold">
          <span data-testid="label">Grip</span>
        </DragHandle>
      );
    }
    const tree = (delay: number) => (
      <Provider store={store}>
        <DragProvider touchHold={{ delay }} dragOverlay={null}>
          <Grip />
        </DragProvider>
      </Provider>
    );
    vi.useFakeTimers();
    try {
      const { getByTestId, rerender } = render(tree(100));
      const press = { pointerType, pointerId: 1, button: 0, buttons: 1 };
      fireEvent.pointerDown(getByTestId('label'), press);
      rerender(tree(200));
      act(() => vi.advanceTimersByTime(300));
      fireEvent.pointerMove(window, { ...press, clientX: 12, button: -1 });
      expect(controller.state()?.draggingId).toBe(pointerType === 'touch' ? undefined : node);
      fireEvent.pointerUp(window, press);
    } finally {
      vi.useRealTimers();
    }
  },
);

it('keeps the last shadow grip as the last child when installing styles', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  const grip = root.appendChild(document.createElement('button'));
  Object.defineProperty(root, 'adoptedStyleSheets', { value: [], writable: true });
  const replaceSync = vi.fn();
  Object.defineProperty(CSSStyleSheet.prototype, 'replaceSync', {
    configurable: true,
    value: replaceSync,
  });
  const release = bindHoldGrip(grip)!;
  try {
    expect(root.lastElementChild).toBe(grip);
    expect(root.adoptedStyleSheets).toHaveLength(1);
    expect(replaceSync).toHaveBeenCalledWith(expect.stringContaining('user-select: none'));
  } finally {
    release();
    Reflect.deleteProperty(CSSStyleSheet.prototype, 'replaceSync');
    host.remove();
  }
  expect(root.adoptedStyleSheets).toHaveLength(0);
});

it('keeps shadow child selectors and restores authored styles without constructable sheets', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  const grip = root.appendChild(document.createElement('button'));
  grip.style.setProperty('user-select', 'text', 'important');
  const release = bindHoldGrip(grip)!;
  try {
    expect(root.lastElementChild).toBe(grip);
    expect(grip.style.userSelect).toBe('none');
  } finally {
    release();
    host.remove();
  }
  expect(grip.style.userSelect).toBe('text');
  expect(grip.style.getPropertyPriority('user-select')).toBe('important');
});

it('follows a mounted hold grip between the document and shadow roots', async () => {
  const first = document.body.appendChild(document.createElement('div'));
  const second = document.body.appendChild(document.createElement('div'));
  const a = first.attachShadow({ mode: 'open' });
  const b = second.attachShadow({ mode: 'open' });
  const grip = document.body.appendChild(document.createElement('button'));
  const release = bindHoldGrip(grip)!;
  try {
    a.append(grip);
    await Promise.resolve();
    expect(grip.style.userSelect).toBe('none');
    b.append(grip);
    await Promise.resolve();
    expect(grip.style.userSelect).toBe('none');
    document.body.append(grip);
    await Promise.resolve();
    expect(grip.style.userSelect).toBe('');
  } finally {
    release();
    grip.remove();
    first.remove();
    second.remove();
  }
});

it.each(['claim', 'hold'] as const)(
  'moves a reorder handle’s %s stylesheet with its mounted tree',
  async (policy) => {
    const store = new Store();
    const pane = asNodeId('pane');
    store.registerNode(
      createNode({
        id: Z,
        container: { strategyId: 'strip', config: { reorder: 'handle', touchScroll: policy } },
      }),
    );
    store.showNode(Z);
    store.registerNode(createNode({ kind: 'panel', id: pane, parentId: Z }));
    store.showNode(pane);
    const mount = document.body.appendChild(document.createElement('div'));
    const hosts = [0, 1].map(() => document.body.appendChild(document.createElement('div')));
    const roots = hosts.map((host) => host.attachShadow({ mode: 'open' }));
    for (const root of roots)
      Object.defineProperty(root, 'adoptedStyleSheets', { value: [], writable: true });
    Object.defineProperty(CSSStyleSheet.prototype, 'replaceSync', {
      value: vi.fn(),
      configurable: true,
    });
    const view = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Container
              parentId={Z}
              chrome={{
                panel: () => (
                  <button type="button" data-windease-handle="">
                    Move
                  </button>
                ),
              }}
              viewport={{ w: 100, h: 100 }}
            />
          </StrategyRegistryProvider>
        </DragProvider>
      </Provider>,
      { container: mount },
    );
    try {
      await act(async () => roots[0]!.append(mount));
      expect(roots.map((root) => root.adoptedStyleSheets.length)).toEqual([1, 0]);
      await act(async () => roots[1]!.append(mount));
      expect(roots.map((root) => root.adoptedStyleSheets.length)).toEqual([0, 1]);
      await act(async () => document.body.append(mount));
      expect(roots.map((root) => root.adoptedStyleSheets.length)).toEqual([0, 0]);
      await act(async () => roots[0]!.append(mount));
      view.unmount();
      expect(roots.map((root) => root.adoptedStyleSheets.length)).toEqual([0, 0]);
    } finally {
      view.unmount();
      Reflect.deleteProperty(CSSStyleSheet.prototype, 'replaceSync');
      mount.remove();
      for (const host of hosts) host.remove();
    }
  },
);
