import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  configureTrace,
  createNode,
  type DragController,
  type Rect,
  Store,
  stripStrategy,
} from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { Container } from './Container.js';
import { DragHandle } from './dnd/DragHandle.js';
import { DragProvider, useDragController } from './dnd/DragProvider.js';
import { useReorderSources } from './dnd/useReorderSources.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(() => {
  cleanup();
  configureTrace(null);
});

const Z = asNodeId('z');
const OTHER = asNodeId('other');

function makeStore(reorder: unknown, s = new Store()): Store {
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'x', fill: true, ...(reorder === undefined ? {} : { reorder }) },
      },
      id: Z,
    }),
  );
  s.showNode(Z);
  for (const c of ['a', 'b', 'c']) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: Z }));
    s.showNode(nid);
  }
  return s;
}

function CaptureController({ into }: { into: (c: DragController) => void }) {
  into(useDragController());
  return null;
}

function stubBox(el: Element, r: Rect): void {
  el.getBoundingClientRect = () =>
    ({
      left: r.x,
      top: r.y,
      right: r.x + r.w,
      bottom: r.y + r.h,
      width: r.w,
      height: r.h,
      x: r.x,
      y: r.y,
      toJSON: () => ({}),
    }) as DOMRect;
}

/** jsdom lays nothing out: the strip's box is 300×100 and its children 100px
 *  columns in DOM order. */
function stubRow(container: HTMLElement, id = 'z'): void {
  const box = container.querySelector(`[data-node-container="${id}"]`);
  if (box) stubBox(box, { x: 0, y: 0, z: 0, w: 300, h: 100 });
  const kids = Array.from(box?.querySelectorAll(':scope > [data-node]') ?? []);
  kids.forEach((el, i) => {
    stubBox(el, { x: i * 100, y: 0, z: 0, w: 100, h: 100 });
  });
}

const tick = () => new Promise((r) => setTimeout(r, 20));

interface Pointer {
  x: number;
  y: number;
}

/** Press on `el`, move through `path` on the window, release at the last point. */
async function press(el: Element, from: Pointer, path: Pointer[]): Promise<void> {
  await act(async () => {
    fireEvent.pointerDown(el, { clientX: from.x, clientY: from.y, pointerId: 1, button: 0 });
  });
  for (const p of path) {
    await act(async () => {
      fireEvent.pointerMove(window, { clientX: p.x, clientY: p.y, pointerId: 1 });
      await tick();
    });
  }
  const end = path.at(-1) ?? from;
  await act(async () => {
    fireEvent.pointerUp(window, { clientX: end.x, clientY: end.y, pointerId: 1 });
    await tick();
  });
}

function order(store: Store, id = Z): string[] {
  return (store.getContainerView(id)?.childOrder ?? []).map(String);
}

function tabChrome(onPick: (id: string) => void, handle = false) {
  return ({ node }: { node: { id: string } }) => (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a test fixture, clicked by id.
    // biome-ignore lint/a11y/noStaticElementInteractions: a test fixture, clicked by id.
    <div data-testid={`tab-${node.id}`} onClick={() => onPick(node.id)}>
      {handle ? <span data-windease-handle data-testid={`grip-${node.id}`} /> : null}
      <span data-testid={`label-${node.id}`}>{node.id}</span>
    </div>
  );
}

function containerTree(store: Store, chrome: ReturnType<typeof tabChrome>, extra?: ReactNode) {
  let controller!: DragController;
  const utils = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <DragProvider dragOverlay={null}>
          <CaptureController
            into={(c) => {
              controller = c;
            }}
          />
          <Container parentId={Z} chrome={chrome as never} viewport={{ w: 300, h: 100 }} />
          {extra}
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  stubRow(utils.container);
  return { ...utils, controller: () => controller };
}

describe('config.reorder on <Container>', () => {
  it('marks every child wrapper as a drag source', () => {
    const { container } = containerTree(
      makeStore(true),
      tabChrome(() => {}),
    );
    const marked = container.querySelectorAll('[data-node][data-windease-reorder="true"]');
    expect(marked).toHaveLength(3);
  });

  it('claims touches on each wrapper, so a finger drags it instead of scrolling the page', () => {
    const { container } = containerTree(
      makeStore(true),
      tabChrome(() => {}),
    );
    const wrappers = Array.from(container.querySelectorAll<HTMLElement>('[data-windease-reorder]'));
    expect(wrappers.map((el) => el.style.touchAction)).toEqual(['none', 'none', 'none']);
    // The wrapper still sits where the strategy put it.
    expect(wrappers[0]?.style.position).toBe('absolute');
  });

  it.each([true, 'handle'] as const)(
    'leaves locked reorder sources free to scroll in %s mode',
    (mode) => {
      const store = makeStore(mode);
      const { getByTestId } = containerTree(
        store,
        tabChrome(() => {}, true),
      );
      const wrapper = (id: string) =>
        getByTestId(`grip-${id}`).closest<HTMLElement>('[data-windease-reorder]')!;
      const claims = (id: string) =>
        mode === true
          ? wrapper(id).style.touchAction === 'none'
          : getByTestId(`grip-${id}`).getAttribute('data-windease-grip-policy') === 'claim';
      expect(claims('a')).toBe(true);
      act(() => store.setLock(asNodeId('a'), { move: true }));
      expect(claims('a')).toBe(false);
      expect(claims('b')).toBe(true);
      act(() => store.setLock(Z, { dragOut: true }));
      expect(claims('b')).toBe(false);
      act(() => store.setLock(Z, { dragOut: false }));
      expect(claims('b')).toBe(true);
    },
  );

  it('updates child and parent touch policy before throttled publication', async () => {
    const store = makeStore(
      true,
      new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }),
    );
    store.flushNow();
    const child = asNodeId('a');
    function Source() {
      const props = useReorderSources(Z)(child);
      return <div {...props} data-testid="source" />;
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Source />
        </DragProvider>
      </Provider>,
    );
    const wrapper = getByTestId('source');
    expect(wrapper.style.touchAction).toBe('none');
    for (const [id, axis] of [
      [child, 'move'],
      [Z, 'dragOut'],
    ] as const) {
      await act(async () => store.setLock(id, { [axis]: true }));
      expect(store.published.isLocked(id, axis)).toBe(false);
      expect(wrapper.style.touchAction).toBe('');
      await act(async () => store.setLock(id, { [axis]: false }));
      expect(wrapper.style.touchAction).toBe('none');
    }
  });

  it('leaves touches to the page under touchScroll', () => {
    const s = makeStore(true);
    s.updateContainerConfig(Z, { touchScroll: true });
    const { container } = containerTree(
      s,
      tabChrome(() => {}),
    );
    const wrapper = container.querySelector<HTMLElement>('[data-windease-reorder]');
    expect(wrapper?.style.touchAction).toBe('');
    expect(wrapper?.hasAttribute('data-windease-touch-scroll')).toBe(true);
  });

  it("leaves the wrapper's touches alone under 'handle', where only the grip drags", () => {
    const { container } = containerTree(
      makeStore('handle'),
      tabChrome(() => {}, true),
    );
    const wrapper = container.querySelector<HTMLElement>('[data-windease-reorder]');
    expect(wrapper?.style.touchAction).toBe('');
  });

  it('leaves the wrappers alone when the container does not declare it', () => {
    const { container } = containerTree(
      makeStore(undefined),
      tabChrome(() => {}),
    );
    expect(container.querySelector('[data-windease-reorder]')).toBeNull();
  });

  it('reorders a child dragged by its wrapper, with no DragHandle in the chrome', async () => {
    const store = makeStore(true);
    const { getByTestId } = containerTree(
      store,
      tabChrome(() => {}),
    );
    await press(getByTestId('label-a'), { x: 50, y: 50 }, [
      { x: 60, y: 50 },
      { x: 200, y: 50 },
      { x: 290, y: 50 },
    ]);
    expect(order(store)).toEqual(['b', 'c', 'a']);
  });

  it('keeps a press that moves less than the threshold a click', async () => {
    const store = makeStore(true);
    const picked: string[] = [];
    const { getByTestId, controller } = containerTree(
      store,
      tabChrome((id) => picked.push(id)),
    );
    const label = getByTestId('label-b');
    await act(async () => {
      fireEvent.pointerDown(label, { clientX: 150, clientY: 50, pointerId: 1, button: 0 });
      fireEvent.pointerMove(window, { clientX: 152, clientY: 51, pointerId: 1 });
      await tick();
    });
    expect(controller().state()).toBeNull();
    await act(async () => {
      fireEvent.pointerUp(window, { clientX: 152, clientY: 51, pointerId: 1 });
      fireEvent.click(label);
    });
    expect(picked).toEqual(['b']);
    expect(order(store)).toEqual(['a', 'b', 'c']);
  });

  it('swallows the click that follows a drag', async () => {
    const store = makeStore(true);
    const picked: string[] = [];
    const { getByTestId } = containerTree(
      store,
      tabChrome((id) => picked.push(id)),
    );
    const label = getByTestId('label-a');
    await act(async () => {
      fireEvent.pointerDown(label, { clientX: 50, clientY: 50, pointerId: 1, button: 0 });
      fireEvent.pointerMove(window, { clientX: 290, clientY: 50, pointerId: 1 });
      await tick();
    });
    // The browser dispatches the click in the same task as the release.
    act(() => {
      fireEvent.pointerUp(window, { clientX: 290, clientY: 50, pointerId: 1 });
      fireEvent.click(label, { detail: 1, clientX: 290, clientY: 50 });
    });
    expect(picked).toEqual([]);
    expect(order(store)).toEqual(['b', 'c', 'a']);
    await act(tick);
    fireEvent.click(label);
    expect(picked).toEqual(['a']);
  });

  it("'handle' starts a drag only from an element marked data-windease-handle", async () => {
    const store = makeStore('handle');
    const { getByTestId, container } = containerTree(
      store,
      tabChrome(() => {}, true),
    );
    expect(getByTestId('grip-a').getAttribute('data-windease-grip-policy')).toBe('claim');
    expect(container.querySelectorAll('[data-windease-reorder="handle"]')).toHaveLength(3);
    await press(getByTestId('label-a'), { x: 50, y: 50 }, [
      { x: 60, y: 50 },
      { x: 290, y: 50 },
    ]);
    expect(order(store)).toEqual(['a', 'b', 'c']);
    await press(getByTestId('grip-a'), { x: 50, y: 50 }, [
      { x: 60, y: 50 },
      { x: 290, y: 50 },
    ]);
    expect(order(store)).toEqual(['b', 'c', 'a']);
  });

  it('claims touch and starts handle-only reorder from an open shadow grip', async () => {
    const grips = new Map<string, HTMLElement>();
    const store = makeStore('handle');
    const { controller } = containerTree(store, ({ node }) => (
      <span
        ref={(element) => {
          if (!element || element.shadowRoot) return;
          const root = element.attachShadow({ mode: 'open' });
          const grip = root.appendChild(document.createElement('button'));
          grip.setAttribute('data-windease-handle', '');
          grips.set(node.id, grip);
        }}
      />
    ));
    const grip = grips.get('a')!;
    expect(grip.getAttribute('data-windease-grip-policy')).toBe('claim');
    fireEvent.pointerDown(grip, { clientX: 20, clientY: 25, pointerType: 'touch', pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 35, clientY: 25, pointerType: 'touch', pointerId: 1 });
    expect(controller().state()?.draggingId).toBe('a');
    fireEvent.pointerCancel(window, { pointerType: 'touch', pointerId: 1 });
  });

  it('claims touch on a grip that a custom element draws once it is defined', async () => {
    const { container } = containerTree(makeStore('handle'), () =>
      createElement('late-reorder-grip'),
    );
    class LateGrip extends HTMLElement {
      constructor() {
        super();
        const grip = document.createElement('button');
        grip.setAttribute('data-windease-handle', '');
        this.attachShadow({ mode: 'open' }).append(grip);
      }
    }
    await act(async () => customElements.define('late-reorder-grip', LateGrip));
    const hosts = [...container.querySelectorAll('late-reorder-grip')];
    expect(hosts).toHaveLength(3);
    for (const { shadowRoot } of hosts) {
      const grip = shadowRoot?.querySelector('button');
      expect(grip?.getAttribute('data-windease-grip-policy')).toBe('claim');
      expect(shadowRoot?.querySelector('style')?.textContent).toContain('touch-action: none');
    }
  });

  it.each([undefined, 'hold'])(
    'styles a grip in the tree it moves to under touchScroll %s',
    async (touchScroll) => {
      const store = makeStore('handle');
      if (touchScroll) store.updateContainerConfig(Z, { touchScroll });
      const { getByTestId } = containerTree(
        store,
        tabChrome(() => {}, true),
      );
      const grip = getByTestId('grip-a');
      const home = grip.parentElement!;
      const root = getByTestId('label-a').attachShadow({ mode: 'open' });
      await act(async () => root.append(grip));
      expect(root.querySelector('style')?.textContent).toContain('data-windease-grip-policy');
      expect(grip.getAttribute('data-windease-grip-policy')).toBe(touchScroll ?? 'claim');
      await act(async () => home.append(grip));
      expect(root.querySelector('style')).toBeNull();
    },
  );

  it('applies touch grip policy to a marked source wrapper', async () => {
    const { getByTestId, controller } = containerTree(
      makeStore('handle'),
      tabChrome(() => {}),
    );
    const source = getByTestId('label-a').closest('[data-windease-reorder]')!;
    await act(async () => source.setAttribute('data-windease-handle', ''));
    expect(source.getAttribute('data-windease-grip-policy')).toBe('claim');
    fireEvent.pointerDown(source, { clientX: 20, clientY: 25, pointerType: 'touch', pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 35, clientY: 25, pointerType: 'touch', pointerId: 1 });
    expect(controller().state()?.draggingId).toBe('a');
    fireEvent.pointerCancel(window, { pointerType: 'touch', pointerId: 1 });
  });

  it('gives an inline icon grip a touch-action box', () => {
    const { getAllByTestId } = containerTree(makeStore('handle'), () => (
      <i data-testid="inline-grip" data-windease-handle style={{ display: 'inline' }}>
        Grip
      </i>
    ));
    for (const grip of getAllByTestId('inline-grip')) {
      expect(grip.hasAttribute('data-windease-inline-grip')).toBe(true);
      expect(grip.getAttribute('data-windease-grip-policy')).toBe('claim');
    }
  });

  it('keeps an inline handle boxed when it moves to an earlier wrapper', async () => {
    const { getAllByTestId } = containerTree(makeStore('handle'), () => (
      <i data-testid="moving-grip" data-windease-handle style={{ display: 'inline' }}>
        Grip
      </i>
    ));
    const [first, second] = getAllByTestId('moving-grip');
    const originalParent = second!.parentElement!;
    const wrapper = first!.closest('[data-windease-reorder]')!;
    try {
      await act(async () => {
        wrapper.append(second!);
      });
      expect(second!.getAttribute('data-windease-grip-policy')).toBe('claim');
      expect(second!.hasAttribute('data-windease-inline-grip')).toBe(true);
    } finally {
      // Restore React's DOM ownership before unmounting.
      await act(async () => {
        originalParent.append(second!);
      });
    }
  });

  it('refreshes the inline grip box after responsive display changes', async () => {
    let display = 'inline';
    const readStyle = window.getComputedStyle.bind(window);
    const computed = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = readStyle(element, pseudo);
      if (element.getAttribute('data-testid') === 'responsive-grip') {
        Object.defineProperty(style, 'display', { value: display });
      }
      return style;
    });
    try {
      const { getAllByTestId } = containerTree(makeStore('handle'), () => (
        <span data-testid="responsive-grip" data-windease-handle>
          Grip
        </span>
      ));
      const grips = getAllByTestId('responsive-grip');
      const inline = () => grips.map((grip) => grip.hasAttribute('data-windease-inline-grip'));
      const resize = () =>
        act(async () => {
          fireEvent.resize(window);
          await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        });
      expect(inline()).toEqual(grips.map(() => true));
      display = 'flex';
      await resize();
      expect(inline()).toEqual(grips.map(() => false));
      display = 'inline';
      await resize();
      expect(inline()).toEqual(grips.map(() => true));
    } finally {
      computed.mockRestore();
    }
  });

  it('does not begin a pending drag after its grip is unmarked', () => {
    const { getByTestId, controller } = containerTree(
      makeStore('handle'),
      tabChrome(() => {}, true),
    );
    const grip = getByTestId('grip-a');
    fireEvent.pointerDown(grip, { clientX: 20, clientY: 25, pointerType: 'mouse', pointerId: 1 });
    grip.removeAttribute('data-windease-handle');
    fireEvent.pointerMove(window, {
      clientX: 35,
      clientY: 25,
      pointerType: 'mouse',
      pointerId: 1,
      buttons: 1,
    });
    expect(controller().state()).toBeNull();
    fireEvent.pointerUp(window, { pointerType: 'mouse', pointerId: 1 });
  });

  it.each([
    ['handle', 'display', 'none', false],
    ['handle', 'visibility', 'hidden', false],
    ['icon', 'display', 'none', true],
  ] as const)(
    'with the pressed %s set to %s: %s, begins its pending drag: %s',
    (part, property, value, begins) => {
      const { getByTestId, controller } = containerTree(makeStore('handle'), ({ node }) => (
        <span data-windease-handle data-testid={`handle-${node.id}`}>
          <i data-testid={`icon-${node.id}`} />
        </span>
      ));
      const pointer = { pointerType: 'mouse', pointerId: 1, clientY: 25 };
      fireEvent.pointerDown(getByTestId('icon-a'), { ...pointer, clientX: 20 });
      getByTestId(`${part}-a`).style.setProperty(property, value);
      fireEvent.pointerMove(window, { ...pointer, clientX: 35, buttons: 1 });
      expect(controller().state() !== null).toBe(begins);
      fireEvent.pointerCancel(window, pointer);
    },
  );

  it('ignores a press in an editable field inside the child', async () => {
    const store = makeStore(true);
    const { getByTestId } = containerTree(store, (({ node }: { node: { id: string } }) => (
      <input data-testid={`field-${node.id}`} />
    )) as never);
    await press(getByTestId('field-a'), { x: 50, y: 50 }, [
      { x: 60, y: 50 },
      { x: 290, y: 50 },
    ]);
    expect(order(store)).toEqual(['a', 'b', 'c']);
  });

  it('leaves a press on a text field inside an open shadow root alone', async () => {
    const { getByTestId, controller } = containerTree(
      makeStore(true),
      tabChrome(() => {}),
    );
    const host = getByTestId('label-a');
    const shadow = host.attachShadow({ mode: 'open' });
    const field = document.createElement('textarea');
    shadow.appendChild(field);
    const started = vi.fn();
    const unsubscribe = controller().subscribe((state) => {
      if (state) started();
    });
    await press(field, { x: 50, y: 50 }, [{ x: 290, y: 50 }]);
    expect(started).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('leaves a scrollable DragHandle in charge of its marked descendant', () => {
    const { getByTestId } = containerTree(makeStore('handle'), ({ node }) => (
      <DragHandle nodeId={asNodeId(node.id)} touchScroll>
        <span data-windease-handle data-testid={`nested-${node.id}`} />
      </DragHandle>
    ));
    const grip = getByTestId('nested-a');
    expect(grip.hasAttribute('data-windease-grip-policy')).toBe(false);
    expect(grip.hasAttribute('data-windease-inline-grip')).toBe(false);
  });

  it.each([false, true])(
    'only starts a reorder on the interactive side of a modal (inside=%s)',
    (inside) => {
      const { getByTestId, controller } = containerTree(makeStore('handle'), ({ node }) => (
        <div>
          <span data-windease-handle data-testid={`outside-${node.id}`} />
          <dialog data-testid={`dialog-${node.id}`}>
            <span data-windease-handle data-testid={`inside-${node.id}`} />
          </dialog>
        </div>
      ));
      const dialog = getByTestId('dialog-a') as HTMLDialogElement;
      const matches = dialog.matches.bind(dialog);
      vi.spyOn(dialog, 'matches').mockImplementation((selector) =>
        selector === 'dialog:modal' ? dialog.open : matches(selector),
      );
      dialog.open = inside;
      const grip = getByTestId(inside ? 'inside-a' : 'outside-a');
      fireEvent.pointerDown(grip, { clientX: 30, clientY: 25, pointerId: 1, button: 0 });
      dialog.open = true;
      fireEvent.pointerMove(window, { clientX: 70, clientY: 25, pointerId: 1, buttons: 1 });
      expect(controller().state()?.draggingId).toBe(inside ? 'a' : undefined);
      fireEvent.pointerUp(window, { clientX: 70, clientY: 25, pointerId: 1 });
    },
  );

  it('starts a whole-pane reorder inside a modal after replacing the pressed icon', () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.open = true;
    const matches = dialog.matches.bind(dialog);
    vi.spyOn(dialog, 'matches').mockImplementation((selector) =>
      selector === 'dialog:modal' ? dialog.open : matches(selector),
    );
    try {
      const { getByTestId, controller, container } = containerTree(makeStore(true), ({ node }) => (
        <div>
          <span data-testid={`icon-${node.id}`} />
        </div>
      ));
      dialog.append(container);
      const icon = getByTestId('icon-a');
      fireEvent.pointerDown(icon, { clientX: 30, clientY: 25, pointerId: 1, button: 0 });
      icon.replaceWith(document.createElement('span'));
      fireEvent.pointerMove(window, { clientX: 70, clientY: 25, pointerId: 1, buttons: 1 });
      expect(controller().state()?.draggingId).toBe('a');
      fireEvent.pointerUp(window, { clientX: 70, clientY: 25, pointerId: 1 });
    } finally {
      dialog.remove();
    }
  });

  it.each([false, true])(
    'refuses a stale wrapper before publication (DragHandle=%s)',
    async (explicit) => {
      const store = makeStore(
        true,
        new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }),
      );
      store.flushNow();
      const a = asNodeId('a');
      const { getByTestId, controller } = containerTree(
        store,
        explicit
          ? ({ node }) => (
              <DragHandle nodeId={asNodeId(node.id)}>
                <span data-testid={`tab-${node.id}`} />
              </DragHandle>
            )
          : tabChrome(() => {}),
      );
      const grip = getByTestId('tab-a');
      const drawn = store.published.getNode(a);
      await act(async () => {
        store.transact(() => {
          store.unregisterNode(a);
          store.registerNode(createNode({ id: a, kind: 'panel', parentId: Z }));
          store.showNode(a);
        });
      });
      expect(store.published.getNode(a)).toBe(drawn);
      fireEvent.pointerDown(grip, { clientX: 30, clientY: 25, pointerId: 1, button: 0 });
      fireEvent.pointerMove(window, { clientX: 70, clientY: 25, pointerId: 1, buttons: 1 });
      expect(controller().state()).toBeNull();
      fireEvent.pointerUp(window, { clientX: 70, clientY: 25, pointerId: 1 });
    },
  );

  it('does not start a pending reorder of a replacement with the same id', async () => {
    const store = makeStore(true);
    const { getByTestId, controller } = containerTree(
      store,
      tabChrome(() => {}),
    );
    const a = asNodeId('a');
    const wrapper = getByTestId('tab-a').closest('[data-windease-reorder]')!;
    fireEvent.pointerDown(wrapper, { clientX: 30, clientY: 25, pointerId: 1, button: 0 });
    await act(async () => {
      store.transact(() => {
        store.unregisterNode(a);
        store.registerNode(createNode({ id: a, kind: 'panel', parentId: Z }));
        store.showNode(a);
      });
    });
    expect(getByTestId('tab-a').closest('[data-windease-reorder]')).toBe(wrapper);
    fireEvent.pointerMove(window, { clientX: 70, clientY: 25, pointerId: 1, buttons: 1 });
    expect(controller().state()).toBeNull();
    fireEvent.pointerUp(window, { clientX: 70, clientY: 25, pointerId: 1 });
  });

  it('moves a child out to another container that accepts it', async () => {
    const store = makeStore(true);
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
        id: OTHER,
      }),
    );
    store.showNode(OTHER);
    const { getByTestId, container } = containerTree(
      store,
      tabChrome(() => {}),
      <Container parentId={OTHER} chrome={{}} viewport={{ w: 300, h: 100 }} />,
    );
    const other = container.querySelector(`[data-node-container="${OTHER}"]`) as Element;
    stubBox(other, { x: 0, y: 200, z: 0, w: 300, h: 100 });
    await press(getByTestId('label-a'), { x: 50, y: 50 }, [
      { x: 60, y: 50 },
      { x: 150, y: 250 },
    ]);
    expect(order(store)).toEqual(['b', 'c']);
    expect(order(store, OTHER)).toEqual(['a']);
  });

  it('is inert, with a trace, when no DragProvider is mounted', () => {
    configureTrace('dnd');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const { container } = render(
      <Provider store={makeStore(true)}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Container parentId={Z} chrome={{}} viewport={{ w: 300, h: 100 }} />
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(container.querySelector('[data-windease-reorder]')).toBeNull();
    const lines = log.mock.calls.map((c) => c.join(' '));
    expect(lines.some((l) => l.includes('reorder') && l.includes('no DragProvider'))).toBe(true);
    log.mockRestore();
  });
});

describe('config.reorder on presets', () => {
  function presetTree(children: ReactNode) {
    const store = new Store();
    let controller!: DragController;
    const utils = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <DragProvider dragOverlay={null}>
            <CaptureController
              into={(c) => {
                controller = c;
              }}
            />
            <Zone
              id={Z}
              strategyId="strip"
              config={{ axis: 'x', fill: true, reorder: true }}
              viewport={{ w: 300, h: 100 }}
              acceptsDrops
            >
              {children}
            </Zone>
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    return { ...utils, store, controller: () => controller };
  }

  it("makes each child preset's own wrapper the drag source", async () => {
    const { container, store, getByTestId } = presetTree(
      ['a', 'b', 'c'].map((id) => (
        <Panel key={id} id={asNodeId(id)}>
          <span data-testid={`label-${id}`}>{id}</span>
        </Panel>
      )),
    );
    const marked = container.querySelectorAll<HTMLElement>(
      '.windease-panel[data-windease-reorder="true"]',
    );
    expect(marked).toHaveLength(3);
    expect(marked[0]?.style.touchAction).toBe('none');
    const box = container.querySelector('[data-node-container="z"]') as Element;
    stubBox(box, { x: 0, y: 0, z: 0, w: 300, h: 100 });
    // The preset hit-test harvests the placement boxes around each shell.
    const kids = Array.from(box.querySelectorAll(':scope > div > [data-node]'));
    kids.forEach((el, i) => {
      stubBox(el, { x: i * 100, y: 0, z: 0, w: 100, h: 100 });
    });
    await press(getByTestId('label-a'), { x: 50, y: 50 }, [
      { x: 60, y: 50 },
      { x: 290, y: 50 },
    ]);
    expect(order(store)).toEqual(['b', 'c', 'a']);
  });

  it('does not start a reorder from a seam inside a child', async () => {
    const { container, controller } = presetTree(
      <Zone
        id={asNodeId('inner')}
        strategyId="strip"
        config={{ axis: 'y', resizeMode: 'neighbor' }}
        viewport={{ w: 300, h: 100 }}
        affordances
      >
        <Panel id={asNodeId('i1')} placement={{ size: { h: 40 } }} />
        <Panel id={asNodeId('i2')} placement={{ size: { h: 40 } }} />
      </Zone>,
    );
    const seam = container.querySelector('.windease-affordance-hit');
    expect(seam).not.toBeNull();
    expect(seam?.closest('[data-windease-reorder]')?.getAttribute('data-node')).toBe('inner');
    await act(async () => {
      fireEvent.pointerDown(seam as Element, { clientX: 50, clientY: 40, pointerId: 1, button: 0 });
      fireEvent.pointerMove(window, { clientX: 50, clientY: 70, pointerId: 1 });
      await tick();
    });
    expect(controller().state()).toBeNull();
    await act(async () => {
      fireEvent.pointerUp(window, { clientX: 50, clientY: 70, pointerId: 1 });
    });
  });
});

describe('drag threshold', () => {
  function handleTree(threshold?: number) {
    const store = makeStore(undefined);
    let controller!: DragController;
    const utils = render(
      <Provider store={store}>
        <DragProvider
          dragOverlay={null}
          {...(threshold !== undefined ? { dragThreshold: threshold } : {})}
        >
          <CaptureController
            into={(c) => {
              controller = c;
            }}
          />
          <DragHandle nodeId={asNodeId('a')}>
            <span data-testid="grip">grip</span>
          </DragHandle>
        </DragProvider>
      </Provider>,
    );
    return { ...utils, store, controller: () => controller };
  }

  it('DragHandle waits for 4px of travel by default', async () => {
    const { getByTestId, controller } = handleTree();
    await act(async () => {
      fireEvent.pointerDown(getByTestId('grip'), { clientX: 0, clientY: 0, pointerId: 1 });
    });
    expect(controller().state()).toBeNull();
    await act(async () => {
      fireEvent.pointerMove(window, { clientX: 3, clientY: 0, pointerId: 1 });
    });
    expect(controller().state()).toBeNull();
    await act(async () => {
      fireEvent.pointerMove(window, { clientX: 3, clientY: 3, pointerId: 1 });
    });
    expect(controller().state()?.draggingId).toBe('a');
    await act(async () => {
      fireEvent.pointerUp(window, { clientX: 3, clientY: 3, pointerId: 1 });
    });
    expect(controller().state()).toBeNull();
  });

  it('DragHandle hidden during a pending press does not start its drag', () => {
    const { getByTestId, controller } = handleTree();
    const grip = getByTestId('grip').parentElement!;
    fireEvent.pointerDown(grip, { clientX: 20, clientY: 25, pointerId: 1 });
    grip.style.display = 'none';
    fireEvent.pointerMove(window, { clientX: 35, clientY: 25, pointerId: 1, buttons: 1 });
    expect(controller().state()).toBeNull();
    fireEvent.pointerUp(window, { pointerId: 1 });
  });

  it('DragHandle claims touches, so a finger drags it instead of scrolling the page', () => {
    const { getByTestId } = handleTree();
    const handle = getByTestId('grip').parentElement as HTMLElement;
    expect(handle.style.touchAction).toBe('none');
  });

  it('lets a locked DragHandle scroll until the move and drag-out locks clear', async () => {
    const { getByTestId, store } = handleTree();
    const handle = getByTestId('grip').parentElement!;
    await act(async () => store.setLock(asNodeId('a'), { move: true }));
    expect(handle.style.touchAction).toBe('');
    await act(async () => {
      store.setLock(asNodeId('a'), { move: false });
      store.setLock(Z, { dragOut: true });
    });
    expect(handle.style.touchAction).toBe('');
    await act(async () => store.setLock(Z, { dragOut: false }));
    expect(handle.style.touchAction).toBe('none');
  });

  it('DragHandle touchScroll leaves touches to the page', () => {
    const { getByTestId } = render(
      <Provider store={makeStore(undefined)}>
        <DragProvider dragOverlay={null}>
          <DragHandle nodeId={asNodeId('a')} touchScroll style={{ color: 'red' }}>
            <span data-testid="grip">grip</span>
          </DragHandle>
        </DragProvider>
      </Provider>,
    );
    const handle = getByTestId('grip').parentElement as HTMLElement;
    expect(handle.style.touchAction).toBe('');
    expect(handle.style.color).toBe('red');
  });

  it('dragThreshold={0} starts the drag on press', async () => {
    const { getByTestId, controller } = handleTree(0);
    await act(async () => {
      fireEvent.pointerDown(getByTestId('grip'), { clientX: 0, clientY: 0, pointerId: 1 });
    });
    expect(controller().state()?.draggingId).toBe('a');
    await act(async () => {
      fireEvent.pointerUp(window, { clientX: 0, clientY: 0, pointerId: 1 });
    });
  });

  it('ignores a secondary-button press', async () => {
    const { getByTestId, controller } = handleTree(0);
    await act(async () => {
      fireEvent.pointerDown(getByTestId('grip'), {
        clientX: 0,
        clientY: 0,
        pointerId: 1,
        button: 2,
      });
    });
    expect(controller().state()).toBeNull();
  });
});

it('renders a reorderable Container on the server', () => {
  expect(
    renderToString(
      <Provider store={makeStore(true)}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <DragProvider>
            <Container parentId={Z} viewport={{ w: 300, h: 100 }} chrome={{}} />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    ),
  ).toContain('data-node-container="z"');
});

it('lets a nested implicit hold grip arm before its enclosing explicit grip', () => {
  vi.useFakeTimers();
  try {
    const store = new Store();
    let c!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null} touchHold={{ delay: 50 }}>
          <CaptureController
            into={(controller) => {
              c = controller;
            }}
          />
          <Zone hints={{ render: 'flow' }}>
            <Panel
              id={asNodeId('outer')}
              container={{ strategyId: 'flow', config: { reorder: 'handle', touchScroll: 'hold' } }}
              draggable
            >
              <Panel id={asNodeId('inner')}>
                <button type="button" data-windease-handle data-testid="inner-grip">
                  Grip
                </button>
              </Panel>
            </Panel>
          </Zone>
        </DragProvider>
      </Provider>,
    );
    expect(getByTestId('inner-grip').getAttribute('data-windease-grip-policy')).toBe('hold');
    act(() => {
      fireEvent.pointerDown(getByTestId('inner-grip'), {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 0,
        clientY: 0,
      });
      fireEvent.pointerMove(window, { pointerType: 'touch', pointerId: 1, clientX: 5, clientY: 0 });
    });
    expect(c.state()).toBeNull();
    act(() => vi.advanceTimersByTime(50));
    expect(c.state()?.draggingId).toBe('inner');
    act(() => fireEvent.pointerCancel(window, { pointerId: 1 }));
  } finally {
    vi.useRealTimers();
  }
});

it('does not use a nested non-reorderable pane handle to drag its ancestor', () => {
  const store = new Store();
  let c!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null} dragThreshold={0}>
        <CaptureController
          into={(controller) => {
            c = controller;
          }}
        />
        <Zone hints={{ render: 'flow' }} config={{ reorder: 'handle' }}>
          <Panel id={asNodeId('outer')} container={{ strategyId: 'flow' }}>
            <Panel id={asNodeId('inner')}>
              <button type="button" data-windease-handle data-testid="inner-grip">
                Grip
              </button>
            </Panel>
          </Panel>
        </Zone>
      </DragProvider>
    </Provider>,
  );
  fireEvent.pointerDown(getByTestId('inner-grip'), {
    pointerType: 'mouse',
    pointerId: 1,
    button: 0,
  });
  expect(c.state()).toBeNull();
});

it('leaves text selection to an input inside a nested reorder source', () => {
  const store = new Store();
  let c!: DragController;
  const { getByRole } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <CaptureController
          into={(controller) => {
            c = controller;
          }}
        />
        <Zone hints={{ render: 'flow' }}>
          <Panel
            id={asNodeId('outer')}
            container={{ strategyId: 'flow', config: { reorder: true } }}
            draggable
          >
            <Panel id={asNodeId('inner')}>
              <input aria-label="Draft" />
            </Panel>
          </Panel>
        </Zone>
      </DragProvider>
    </Provider>,
  );
  act(() => {
    fireEvent.pointerDown(getByRole('textbox', { name: 'Draft' }), {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      clientX: 1,
      clientY: 1,
    });
    fireEvent.pointerMove(window, {
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 1,
      clientX: 30,
      clientY: 1,
    });
  });
  expect(c.state()).toBeNull();
  fireEvent.pointerCancel(window, { pointerId: 1 });
});

it('does not cancel a native drag in an exempt nested reorder region', () => {
  const store = new Store();
  const { getByRole } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Zone hints={{ render: 'flow' }}>
          <Panel
            id={asNodeId('outer')}
            container={{ strategyId: 'flow', config: { reorder: 'handle' } }}
            draggable
          >
            <Panel id={asNodeId('inner')}>
              <a href="/draft" draggable>
                Draft
              </a>
            </Panel>
          </Panel>
        </Zone>
      </DragProvider>
    </Provider>,
  );
  expect(fireEvent.dragStart(getByRole('link', { name: 'Draft' }))).toBe(true);
});

it('does not start a handle drag from a control portaled outside its element', () => {
  const store = makeStore(true);
  let c!: DragController;
  const { getByRole } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null} dragThreshold={0}>
        <CaptureController
          into={(ctl) => {
            c = ctl;
          }}
        />
        <DragHandle nodeId={asNodeId('a')}>
          {createPortal(<button type="button">Menu option</button>, document.body)}
        </DragHandle>
      </DragProvider>
    </Provider>,
  );
  fireEvent.pointerDown(getByRole('button', { name: 'Menu option' }), { button: 0, pointerId: 1 });
  expect(c.state()).toBeNull();
});

it('updates an attached drag grip when its parent unlocks dragOut', async () => {
  const store = makeStore(true);
  store.setLock(Z, { dragOut: true });
  let c!: DragController;
  const { getByRole } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null} dragThreshold={0}>
        <CaptureController
          into={(ctl) => {
            c = ctl;
          }}
        />
        <DragHandle nodeId={asNodeId('a')}>
          <button type="button">Grip</button>
        </DragHandle>
      </DragProvider>
    </Provider>,
  );
  const grip = getByRole('button', { name: 'Grip' });
  fireEvent.pointerDown(grip, { button: 0, pointerId: 1 });
  expect(c.state()).toBeNull();
  await act(async () => store.setLock(Z, { dragOut: false }));
  fireEvent.pointerDown(grip, { button: 0, pointerId: 1 });
  expect(c.state()?.draggingId).toBe('a');
  fireEvent.pointerCancel(grip, { pointerId: 1 });
});
