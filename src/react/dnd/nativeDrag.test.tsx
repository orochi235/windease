import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, Store, stripStrategy } from '../../index.js';
import { Container } from '../Container.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { DragHandle } from './DragHandle.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { isEditable } from './nativeDrag.js';
import { bindGripDisplay } from './useReorderSources.js';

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
    expect(handle.style.display).toBe('inline-block');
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

  it('gives an inline child of a contents grip a touch-action box', () => {
    const store = new Store();
    const id = asNodeId('p');
    store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
    const { getByTestId, unmount } = render(
      <Provider store={store}>
        <DragProvider>
          <DragHandle nodeId={id} style={{ display: 'contents' }}>
            <span style={{ display: 'contents' }}>
              <span data-testid="label" style={{ display: 'inline' }}>
                Grip
              </span>
            </span>
          </DragHandle>
        </DragProvider>
      </Provider>,
    );
    const label = getByTestId('label');
    expect(label.hasAttribute('data-windease-inline-grip-content')).toBe(true);
    unmount();
    expect(label.hasAttribute('data-windease-inline-grip-content')).toBe(false);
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

it('refreshes a claim grip after its query container changes without a window resize', () => {
  const container = document.body.appendChild(document.createElement('div'));
  const grip = container.appendChild(document.createElement('span'));
  let display = 'block';
  const readStyle = window.getComputedStyle.bind(window);
  const computed = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = readStyle(element, pseudo);
    if (element === container)
      Object.defineProperty(style, 'containerType', { value: 'inline-size' });
    if (element === grip) Object.defineProperty(style, 'display', { value: display });
    return style;
  });
  let resize!: ResizeObserverCallback;
  const observe = vi.fn();
  class GripResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resize = callback;
    }
    observe = observe;
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
  vi.stubGlobal('ResizeObserver', GripResizeObserver);
  const release = bindGripDisplay(grip);
  try {
    expect(observe).toHaveBeenCalledWith(container);
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
    display = 'inline';
    resize([], new GripResizeObserver(resize));
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    display = 'contents';
    resize([], new GripResizeObserver(resize));
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
    expect(grip.hasAttribute('data-windease-contents-grip')).toBe(true);
  } finally {
    release();
    vi.unstubAllGlobals();
    computed.mockRestore();
    container.remove();
  }
});

it('places the claim styles beside grips in a shadow root', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  const grip = root.appendChild(document.createElement('span'));
  grip.style.display = 'inline';
  const release = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    expect(root.querySelector('style')?.textContent).toContain('display: inline-block');
    expect(root.querySelector('style')?.textContent).toContain('data-windease-contents-grip');
  } finally {
    release();
    expect(root.querySelector('style')).toBeNull();
    host.remove();
  }
});

it('boxes a contents grip with direct text so it can claim touch', async () => {
  const grip = document.body.appendChild(document.createElement('span'));
  grip.style.display = 'contents';
  const text = grip.appendChild(document.createTextNode('Drag'));
  const stop = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    text.data = ' ';
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
    expect(grip.hasAttribute('data-windease-contents-grip')).toBe(true);
  } finally {
    stop();
    grip.remove();
  }
});

it('leaves a contents grip holding text beside an element out of the layout', async () => {
  const grip = document.body.appendChild(document.createElement('span'));
  grip.style.display = 'contents';
  grip.append('Drag');
  const stop = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    const icon = grip.appendChild(document.createElement('i'));
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
    expect(icon.hasAttribute('data-windease-grip-content')).toBe(true);
  } finally {
    stop();
    grip.remove();
  }
});

it('claims the rendered slot assignment of a contents grip and releases replaced assignments', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  const grip = root.appendChild(document.createElement('span'));
  grip.style.display = 'contents';
  const slot = grip.appendChild(document.createElement('slot'));
  slot.name = 'grip';
  // jsdom's stylesheet leaves out what browsers give a slot.
  slot.style.display = 'contents';
  const first = host.appendChild(document.createElement('span'));
  const second = host.appendChild(document.createElement('span'));
  first.slot = 'grip';
  first.style.display = 'inline';
  const release = bindGripDisplay(grip);
  try {
    expect(first.hasAttribute('data-windease-grip-content')).toBe(true);
    expect(first.hasAttribute('data-windease-inline-grip-content')).toBe(true);
    first.slot = '';
    second.slot = 'grip';
    slot.dispatchEvent(new Event('slotchange'));
    expect(first.hasAttribute('data-windease-grip-content')).toBe(false);
    expect(second.hasAttribute('data-windease-grip-content')).toBe(true);
  } finally {
    release();
    expect(second.hasAttribute('data-windease-grip-content')).toBe(false);
    host.remove();
  }
});

it.each([
  {
    name: 'a class on a sibling',
    css: '.expanded + span { display: block }',
    change: (sibling: HTMLElement) => sibling.classList.add('expanded'),
  },
  {
    name: "a class on an ancestor's sibling",
    css: '.expanded + div > span { display: block }',
    change: (sibling: HTMLElement) =>
      sibling.parentElement!.previousElementSibling!.classList.add('expanded'),
  },
  {
    name: 'a checkbox beside it',
    css: ':checked + span { display: block }',
    change: (sibling: HTMLElement) => sibling.click(),
  },
  {
    name: 'a stylesheet added to the head',
    css: '',
    change: () => {
      const sheet = document.head.appendChild(document.createElement('style'));
      sheet.dataset.late = '';
      sheet.textContent = 'section span { display: block }';
    },
  },
  {
    name: 'a class on a nested descendant',
    css: 'section:has(.icon.expanded) span { display: block }',
    change: (sibling: HTMLElement) =>
      sibling.parentElement!.querySelector('.icon')!.classList.add('expanded'),
  },
  {
    name: 'stylesheet text edited in place',
    css: 'section span { display: inline }',
    change: (_: HTMLElement, sheet: HTMLStyleElement) => {
      sheet.firstChild!.nodeValue = 'section span { display: block }';
      // Replace the CSSOM rule too because jsdom does not reparse character data edits.
      sheet.sheet!.deleteRule(0);
      sheet.sheet!.insertRule('section span { display: block }');
    },
  },
  {
    name: 'a stylesheet that finishes loading',
    css: '',
    change: (_: HTMLElement, sheet: HTMLStyleElement) => {
      sheet.sheet?.insertRule('section span { display: block }');
      sheet.dispatchEvent(new Event('load'));
    },
  },
])('follows the display $name gives an inline grip', async ({ css, change }) => {
  const sheet = document.head.appendChild(document.createElement('style'));
  sheet.textContent = css;
  const section = document.body.appendChild(document.createElement('section'));
  section.innerHTML =
    '<i></i><div><input type="checkbox"><span><b><i class="icon"></i></b></span></div>';
  const grip = section.querySelector('span')!;
  const release = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    change(section.querySelector('input')!, sheet);
    await new Promise((resolve) => setTimeout(resolve));
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
  } finally {
    release();
    section.remove();
    for (const late of document.querySelectorAll('[data-late]')) late.remove();
    sheet.remove();
  }
});

it('claims the box an authored display gives a slot inside a contents grip', () => {
  const grip = document.body.appendChild(document.createElement('div'));
  grip.style.display = 'contents';
  const slot = grip.attachShadow({ mode: 'open' }).appendChild(document.createElement('slot'));
  slot.style.display = 'block';
  slot.append('Drag');
  const release = bindGripDisplay(grip);
  try {
    expect(slot.hasAttribute('data-windease-grip-content')).toBe(true);
    expect(slot.hasAttribute('data-windease-inline-grip-content')).toBe(false);
  } finally {
    release();
    grip.remove();
  }
});

it('boxes an inline grip that any attribute on it or an ancestor reveals', async () => {
  const sheet = document.head.appendChild(document.createElement('style'));
  sheet.textContent = '[data-busy] > span { display: none; }';
  const row = document.body.appendChild(document.createElement('div'));
  row.setAttribute('data-busy', '');
  const grip = row.appendChild(document.createElement('span'));
  grip.hidden = true;
  const release = bindGripDisplay(grip);
  try {
    grip.hidden = false;
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
    row.removeAttribute('data-busy');
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    grip.hidden = true;
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
    grip.hidden = false;
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
  } finally {
    release();
    row.remove();
    sheet.remove();
  }
});

it("follows the display a custom element's own shadow styles give it once defined", async () => {
  const grip = document.body.appendChild(document.createElement('late-display-grip'));
  const readStyle = window.getComputedStyle.bind(window);
  // jsdom does not apply `:host` rules.
  const computed = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = readStyle(element, pseudo);
    if (element === grip)
      Object.defineProperty(style, 'display', { value: grip.shadowRoot ? 'flex' : 'inline' });
    return style;
  });
  const release = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    customElements.define(
      'late-display-grip',
      class extends HTMLElement {
        constructor() {
          super();
          this.attachShadow({ mode: 'open' });
        }
      },
    );
    await customElements.whenDefined('late-display-grip');
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
  } finally {
    release();
    computed.mockRestore();
    grip.remove();
  }
});

it('styles the content of a contents grip in the tree it moves to', async () => {
  const grip = document.body.appendChild(document.createElement('span'));
  grip.style.display = 'contents';
  const host = grip.appendChild(document.createElement('div'));
  host.style.display = 'contents';
  const root = host.attachShadow({ mode: 'open' });
  const icon = grip.appendChild(document.createElement('i'));
  const release = bindGripDisplay(grip);
  try {
    expect(root.querySelector('style')).toBeNull();
    root.append(icon);
    await Promise.resolve();
    expect(icon.hasAttribute('data-windease-grip-content')).toBe(true);
    expect(root.querySelector('style')?.textContent).toContain('data-windease-grip-content');
  } finally {
    release();
    expect(root.querySelector('style')).toBeNull();
    grip.remove();
  }
});

it('updates the grip policy when a text-only shadow grip gains an element', async () => {
  const grip = document.body.appendChild(document.createElement('span'));
  grip.style.display = 'contents';
  const shadow = grip.attachShadow({ mode: 'open' });
  shadow.append('Drag');
  const release = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    const icon = shadow.appendChild(document.createElement('i'));
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
    expect(icon.hasAttribute('data-windease-grip-content')).toBe(true);
  } finally {
    release();
    grip.remove();
  }
});

it('stops refreshing a grip for custom elements it no longer renders', async () => {
  const grip = document.body.appendChild(document.createElement('span'));
  grip.style.display = 'contents';
  const obsolete = grip.appendChild(document.createElement('obsolete-grip-content'));
  const computed = vi.spyOn(window, 'getComputedStyle');
  const release = bindGripDisplay(grip);
  try {
    obsolete.replaceWith(document.createElement('i'));
    await new Promise((resolve) => setTimeout(resolve));
    computed.mockClear();
    customElements.define('obsolete-grip-content', class extends HTMLElement {});
    await Promise.resolve();
    expect(computed).not.toHaveBeenCalled();
  } finally {
    release();
    computed.mockRestore();
    grip.remove();
  }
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

it('boxes a visible grip label beside an icon that takes no layout space', async () => {
  const grip = document.body.appendChild(document.createElement('div'));
  grip.style.display = 'contents';
  grip.append('Drag');
  const icon = grip.appendChild(document.createElement('i'));
  icon.hidden = true;
  const release = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    icon.hidden = false;
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
  } finally {
    release();
    grip.remove();
  }
});

it('follows a shadow stylesheet while a child of a contents grip still has a box', async () => {
  const grip = document.body.appendChild(document.createElement('div'));
  grip.style.display = 'contents';
  const host = grip.appendChild(document.createElement('shadow-grip-probe'));
  const root = host.attachShadow({ mode: 'open' });
  const sheet = root.appendChild(document.createElement('style'));
  const button = root.appendChild(document.createElement('button'));
  const read = window.getComputedStyle.bind(window);
  const style = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const css = read(element, pseudo);
    if (element === host)
      Object.defineProperty(css, 'display', {
        value: sheet.textContent ? 'contents' : 'block',
      });
    return css;
  });
  const release = bindGripDisplay(grip);
  try {
    expect(host.hasAttribute('data-windease-grip-content')).toBe(true);
    sheet.textContent = ':host { display: contents }';
    await Promise.resolve();
    expect(button.hasAttribute('data-windease-grip-content')).toBe(true);
    expect(host.hasAttribute('data-windease-grip-content')).toBe(false);
  } finally {
    release();
    style.mockRestore();
    grip.remove();
  }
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
  const release = bindGripDisplay(grip);
  try {
    expect(root.lastElementChild).toBe(grip);
    expect(root.adoptedStyleSheets).toHaveLength(1);
    expect(replaceSync).toHaveBeenCalledWith(expect.stringContaining('touch-action: none'));
  } finally {
    release();
    Reflect.deleteProperty(CSSStyleSheet.prototype, 'replaceSync');
    host.remove();
  }
  expect(root.adoptedStyleSheets).toHaveLength(0);
});

it('checks a text-only grip when an undefined child gains a box on upgrade', async () => {
  const grip = document.body.appendChild(document.createElement('div'));
  grip.style.display = 'contents';
  grip.append('Move pane', document.createElement('upgrade-boxless-grip-child'));
  const child = grip.lastElementChild!;
  const read = window.getComputedStyle.bind(window);
  const style = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const css = read(element, pseudo);
    if (element === child)
      Object.defineProperty(css, 'display', {
        value: customElements.get(child.localName) ? 'block' : 'none',
      });
    return css;
  });
  const release = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    customElements.define(child.localName, class extends HTMLElement {});
    await Promise.resolve();
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
  } finally {
    release();
    style.mockRestore();
    grip.remove();
  }
});

it('refreshes a grip whose display changes with hover', () => {
  const row = document.body.appendChild(document.createElement('div'));
  const grip = row.appendChild(document.createElement('span'));
  let hovered = false;
  const read = window.getComputedStyle.bind(window);
  const style = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const css = read(element, pseudo);
    if (element === grip)
      Object.defineProperty(css, 'display', { value: hovered ? 'inline-flex' : 'inline' });
    return css;
  });
  const release = bindGripDisplay(grip);
  try {
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
    hovered = true;
    fireEvent.pointerOver(row);
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
  } finally {
    release();
    style.mockRestore();
    row.remove();
  }
});

it('keeps the touch box while a second boxless grip owns it', () => {
  const outer = document.body.appendChild(document.createElement('div'));
  const inner = outer.appendChild(document.createElement('span'));
  const content = inner.appendChild(document.createElement('span'));
  outer.style.display = 'contents';
  inner.style.display = 'contents';
  content.style.display = 'inline';
  const releaseOuter = bindGripDisplay(outer);
  const releaseInner = bindGripDisplay(inner);
  try {
    releaseOuter();
    expect(content.hasAttribute('data-windease-inline-grip-content')).toBe(true);
    expect(content.hasAttribute('data-windease-grip-content')).toBe(true);
  } finally {
    releaseInner();
    outer.remove();
  }
  expect(content.hasAttribute('data-windease-grip-content')).toBe(false);
});
