import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { StrictMode, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pointerDragSource } from '../../dnd/DragController.js';
import { asNodeId, createNode, Store } from '../../index.js';
import { Provider } from '../Provider.js';
import { DragHandle } from './DragHandle.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { useDropPreview } from './useDropPreview.js';
import { useDropTarget } from './useDropTarget.js';

afterEach(cleanup);

function mockOpenPopover(this: HTMLElement) {
  const matches = HTMLElement.prototype.matches;
  Object.defineProperty(this, 'matches', {
    configurable: true,
    value: (selector: string) => selector === ':popover-open' || matches.call(this, selector),
  });
}

function TgtBox({ nodeId, acceptPolicy }: { nodeId: string; acceptPolicy?: () => boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useDropTarget(asNodeId(nodeId), ref, acceptPolicy ? { acceptPolicy } : {});
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 100,
        bottom: 100,
        width: 100,
        height: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
  }, []);
  return <div ref={ref} data-testid={nodeId} style={{ width: 100, height: 100 }} />;
}

function ControllerHandle({
  onReady,
}: {
  onReady: (c: ReturnType<typeof useDragController>) => void;
}) {
  const c = useDragController();
  onReady(c);
  return null;
}

describe('DragProvider overlay', () => {
  function dragScene() {
    const store = new Store();
    const parent = asNodeId('parent');
    const source = asNodeId('source');
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id: source, parentId: parent }));
    store.showNode(source);
    return { store, source, parent };
  }

  it('limits the default chip along both viewport axes', () => {
    const { store, source } = dragScene();
    let controller!: ReturnType<typeof useDragController>;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider>
          <ControllerHandle
            onReady={(value) => {
              controller = value;
            }}
          />
        </DragProvider>
      </Provider>,
    );
    act(() => expect(controller.tryBegin(source)).toBe(true));
    const chip = getByTestId('windease-drag-overlay');
    expect(chip.style.maxHeight).toContain('--windease-visible-bottom');
  });

  it('restores the mouse cursor style when the document head changes', async () => {
    const { store, source } = dragScene();
    let controller!: ReturnType<typeof useDragController>;
    render(
      <Provider store={store}>
        <DragProvider>
          <ControllerHandle
            onReady={(value) => {
              controller = value;
            }}
          />
        </DragProvider>
      </Provider>,
    );
    act(() => expect(controller.tryBegin(source, { pointerType: 'mouse' })).toBe(true));
    const head = document.head;
    const replacement = document.createElement('head');
    head.replaceWith(replacement);
    try {
      await waitFor(() =>
        expect(replacement.querySelector('style')?.textContent).toContain('cursor: grabbing'),
      );
    } finally {
      replacement.replaceWith(head);
    }
  });

  it('refreshes a stationary split preview when creation defaults change', async () => {
    const { store, source, parent } = dragScene();
    const onto = asNodeId('onto');
    store.registerNode(createNode({ id: onto, parentId: parent }));
    store.showNode(onto);
    let controller!: ReturnType<typeof useDragController>;
    function Preview() {
      const preview = useDropPreview(parent, 'layout');
      return <output data-testid="gap">{String(preview.drawSplit?.config?.gap ?? '')}</output>;
    }
    const tree = (gap: number) => (
      <Provider store={store}>
        <DragProvider splitConfig={{ gap }} stackConfig={{ headerSize: gap }}>
          <ControllerHandle
            onReady={(value) => {
              controller = value;
            }}
          />
          <Preview />
          <TgtBox nodeId={parent} />
        </DragProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(tree(4));
    const original = controller;
    const target = getByTestId(parent);
    const unregister = original.registerDropTarget(parent, target, {
      splits: true,
      getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'y', edge: 'start' }),
    });
    try {
      act(() => {
        expect(controller.tryBegin(source)).toBe(true);
        controller.updateHoverByPoint(10, 10);
      });
      await waitFor(() => expect(getByTestId('gap').textContent).toBe('4'));
      rerender(tree(20));
      expect(controller).toBe(original);
      expect(controller.state()?.draggingId).toBe(source);
      expect(controller.splitConfig).toEqual({ gap: 20 });
      await waitFor(() => expect(getByTestId('gap').textContent).toBe('20'));
      act(() => controller.drop({ x: 10, y: 10 }));
      const group = store.truth.getNode(source)?.membership?.parentId;
      expect(group).not.toBe(parent);
      expect(group && store.truth.getNode(group)?.container?.config).toMatchObject({ gap: 20 });
    } finally {
      unregister();
    }
  });

  it('drops from a child layout effect with the creation defaults of the same commit', () => {
    const { store, source, parent } = dragScene();
    const onto = asNodeId('onto');
    store.registerNode(createNode({ id: onto, parentId: parent }));
    store.showNode(onto);
    let controller!: ReturnType<typeof useDragController>;
    function DropAt({ gap }: { gap: number }) {
      controller = useDragController();
      useLayoutEffect(() => {
        if (gap === 20) controller.drop({ x: 10, y: 10 });
      }, [gap]);
      return null;
    }
    const tree = (gap: number) => (
      <Provider store={store}>
        <DragProvider splitConfig={{ gap }}>
          <DropAt gap={gap} />
          <TgtBox nodeId={parent} />
        </DragProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(tree(4));
    const unregister = controller.registerDropTarget(parent, getByTestId(parent), {
      splits: true,
      getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'y', edge: 'start' }),
    });
    try {
      act(() => {
        expect(controller.tryBegin(source)).toBe(true);
        controller.updateHoverByPoint(10, 10);
      });
      rerender(tree(20));
      const group = store.truth.getNode(source)?.membership?.parentId;
      expect(group).not.toBe(parent);
      expect(group && store.truth.getNode(group)?.container?.config).toMatchObject({ gap: 20 });
    } finally {
      unregister();
    }
  });

  it('refuses a drag that a subscriber starts while its provider unmounts', () => {
    const { store, source } = dragScene();
    let controller!: ReturnType<typeof useDragController>;
    const { unmount } = render(
      <StrictMode>
        <Provider store={store}>
          <DragProvider>
            <ControllerHandle
              onReady={(value) => {
                controller = value;
              }}
            />
          </DragProvider>
        </Provider>
      </StrictMode>,
    );
    // StrictMode has already taken the provider down once and brought it back.
    act(() => expect(controller.tryBegin(source)).toBe(true));
    const restarted: boolean[] = [];
    controller.subscribe((state) => {
      if (!state) restarted.push(controller.tryBegin(source));
    });
    unmount();
    expect(restarted).toEqual([false]);
    expect(controller.state()).toBeNull();
  });

  it('cancels a visible provider’s drag when Suspense hides it', () => {
    const { store, source } = dragScene();
    let controller!: ReturnType<typeof useDragController>;
    const pending = new Promise<never>(() => {});
    function Body({ suspend }: { suspend: boolean }) {
      if (suspend) throw pending;
      return (
        <ControllerHandle
          onReady={(value) => {
            controller = value;
          }}
        />
      );
    }
    const tree = (suspend: boolean) => (
      <Provider store={store}>
        <Suspense fallback={<p>Waiting</p>}>
          <DragProvider>
            <Body suspend={suspend} />
          </DragProvider>
        </Suspense>
      </Provider>
    );
    const { rerender, getByText } = render(tree(false));
    act(() => {
      expect(controller.tryBegin(source)).toBe(true);
    });
    rerender(tree(true));
    expect(getByText('Waiting')).toBeDefined();
    expect(controller.state()).toBeNull();
  });

  it('accepts a child layout-effect drag when Suspense reveals the provider', () => {
    const { store, source } = dragScene();
    const pending = new Promise<never>(() => {});
    const starts: boolean[] = [];

    function Child({ suspend }: { suspend: boolean }) {
      const controller = useDragController();
      useLayoutEffect(() => {
        starts.push(controller.tryBegin(source));
      }, [controller]);
      if (suspend) throw pending;
      return null;
    }

    const tree = (suspend: boolean) => (
      <Provider store={store}>
        <Suspense fallback={<p>Waiting</p>}>
          <DragProvider>
            <Child suspend={suspend} />
          </DragProvider>
        </Suspense>
      </Provider>
    );
    const { rerender } = render(tree(false));
    expect(starts).toEqual([true]);
    rerender(tree(true));
    rerender(tree(false));
    expect(starts).toEqual([true, true]);
  });

  it.each(['open', 'closed'] as const)(
    'styles %s source and registered target shadow roots for the default mouse overlay',
    (mode) => {
      const { store, source, parent } = dragScene();
      let controller!: ReturnType<typeof useDragController>;
      render(
        <Provider store={store}>
          <DragProvider>
            <ControllerHandle
              onReady={(value) => {
                controller = value;
              }}
            />
          </DragProvider>
        </Provider>,
      );
      const sourceHost = document.body.appendChild(document.createElement('div'));
      const targetHost = document.body.appendChild(document.createElement('div'));
      const sourceShadow = sourceHost.attachShadow({ mode });
      const targetShadow = targetHost.attachShadow({ mode });
      const grip = sourceShadow.appendChild(document.createElement('button'));
      const target = targetShadow.appendChild(document.createElement('div'));
      const unregister = controller.registerDropTarget(parent, target);
      try {
        act(() => {
          expect(
            controller.tryBegin(source, { pointerType: 'mouse', [pointerDragSource]: grip }),
          ).toBe(true);
        });
        expect(sourceShadow.querySelector('style')?.textContent).toContain('cursor: grabbing');
        expect(targetShadow.querySelector('style')?.textContent).toContain('cursor: grabbing');
        act(() => controller.cancel());
        expect(sourceShadow.querySelector('style')).toBeNull();
        expect(targetShadow.querySelector('style')).toBeNull();
      } finally {
        unregister();
        sourceHost.remove();
        targetHost.remove();
      }
    },
  );

  it('tracks an iframe pointer pressed before the first grip press', () => {
    const { store, source } = dragScene();
    const iframe = document.body.appendChild(document.createElement('iframe'));
    const doc = iframe.contentDocument!;
    const win = iframe.contentWindow! as Window & typeof globalThis;
    const view = render(
      <Provider store={store}>
        <DragProvider>
          {createPortal(
            <>
              <div id="editor" />
              <DragHandle nodeId={source} touchScroll>
                <span id="grip">Grip</span>
              </DragHandle>
            </>,
            doc.body,
          )}
        </DragProvider>
      </Provider>,
    );
    const editor = doc.querySelector('#editor')!;
    const grip = doc.querySelector('#grip')!;
    const press = (target: Element, pointerId: number, pointerType: string) => {
      const event = new win.MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 });
      Object.assign(event, { pointerId, pointerType, isPrimary: true });
      fireEvent(target, event);
    };
    try {
      press(editor, 1, 'mouse');
      press(grip, 2, 'pen');
      expect(
        editor.dispatchEvent(new win.Event('selectstart', { bubbles: true, cancelable: true })),
      ).toBe(true);
    } finally {
      view.unmount();
      iframe.remove();
    }
  });

  it('renders an imperative iframe drag in the controller’s document', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const source = asNodeId('source');
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({ id: source, parentId: parent, meta: { title: 'Iframe pane' } }),
    );
    store.showNode(source);
    let controller!: ReturnType<typeof useDragController>;
    render(
      <Provider store={store}>
        <DragProvider>
          <ControllerHandle
            onReady={(value) => {
              controller = value;
            }}
          />
        </DragProvider>
      </Provider>,
    );
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    try {
      const win = iframe.contentWindow!;
      act(() => {
        expect(controller.tryBegin(source, { targetWindow: win, cursor: { x: 40, y: 70 } })).toBe(
          true,
        );
      });
      expect(document.querySelector('[data-testid="windease-drag-overlay"]')).toBeNull();
      expect(
        win.document.querySelector('[data-testid="windease-drag-overlay"]')?.textContent,
      ).toContain('Iframe pane');
      expect(win.document.head.textContent).toContain('cursor: grabbing');
      act(() => controller.cancel());
      expect(controller.dragDocument).toBeUndefined();
      expect(win.document.querySelector('[data-testid="windease-drag-overlay"]')).toBeNull();
      expect(win.document.head.textContent).not.toContain('cursor: grabbing');
    } finally {
      iframe.remove();
    }
  });

  it.each([false, true])(
    'mounts the overlay in a manual popover and cleans it up: %s',
    (custom) => {
      const store = new Store();
      const parent = asNodeId('parent');
      const source = asNodeId('source');
      store.registerNode(
        createNode({ id: parent, container: { strategyId: 'strip', config: {} } }),
      );
      store.registerNode(
        createNode({ id: source, parentId: parent, meta: { title: 'Modal pane' } }),
      );
      store.showNode(source);
      const showPopover = vi.fn(mockOpenPopover);
      const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover');
      Object.defineProperty(HTMLElement.prototype, 'showPopover', {
        value: showPopover,
        configurable: true,
      });
      try {
        let controller!: ReturnType<typeof useDragController>;
        const { getByTestId } = render(
          <Provider store={store}>
            <DragProvider
              {...(custom ? { dragOverlay: () => <div data-testid="custom-overlay" /> } : {})}
            >
              <ControllerHandle
                onReady={(value) => {
                  controller = value;
                }}
              />
            </DragProvider>
          </Provider>,
        );
        act(() => {
          expect(controller.tryBegin(source)).toBe(true);
        });

        const overlay = getByTestId(custom ? 'custom-overlay' : 'windease-drag-overlay');
        const mount = overlay.parentElement!;
        expect(mount.getAttribute('popover')).toBe('manual');
        expect(mount.style.pointerEvents).toBe('none');
        expect(showPopover).toHaveBeenCalledOnce();
        expect(showPopover.mock.contexts[0]).toBe(mount);
        if (!custom) expect(overlay.getAttribute('aria-hidden')).toBe('true');
        act(() => controller.cancel());
        expect(mount.isConnected).toBe(false);
      } finally {
        if (descriptor) Object.defineProperty(HTMLElement.prototype, 'showPopover', descriptor);
        else Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
      }
    },
  );

  it('reopens the active drag popover after external dismissal', () => {
    const { store, source } = dragScene();
    let controller!: ReturnType<typeof useDragController>;
    const show = vi.fn(mockOpenPopover);
    const previousShow = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover');
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      configurable: true,
      value: show,
    });
    try {
      const { getByTestId } = render(
        <Provider store={store}>
          <DragProvider>
            <ControllerHandle
              onReady={(value) => {
                controller = value;
              }}
            />
          </DragProvider>
        </Provider>,
      );
      act(() => {
        expect(controller.tryBegin(source)).toBe(true);
      });
      const host = getByTestId('windease-drag-overlay').parentElement!;
      Reflect.deleteProperty(host, 'matches');
      const dismiss = () =>
        host.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
      dismiss();
      expect(show).toHaveBeenCalledTimes(2);
      dismiss();
      expect(show).toHaveBeenCalledTimes(2);
      act(() => controller.cancel());
    } finally {
      if (previousShow) Object.defineProperty(HTMLElement.prototype, 'showPopover', previousShow);
      else Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
    }
  });

  it.each(['document', 'closed shadow'] as const)(
    'raises the manual drag popover after a dialog opens in the %s',
    async (surface) => {
      const { store, source } = dragScene();
      let controller!: ReturnType<typeof useDragController>;
      const show = vi.fn(mockOpenPopover);
      const hide = vi.fn();
      const shadowHost = document.body.appendChild(document.createElement('div'));
      const shadow = shadowHost.attachShadow({ mode: 'closed' });
      const dialog = shadow.appendChild(document.createElement('dialog'));
      const grip = shadow.appendChild(document.createElement('button'));
      const previousShow = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover');
      const previousHide = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidePopover');
      Object.defineProperty(HTMLElement.prototype, 'showPopover', {
        configurable: true,
        value: show,
      });
      Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
        configurable: true,
        value: hide,
      });
      try {
        const { getByTestId } = render(
          <Provider store={store}>
            <DragProvider>
              <ControllerHandle
                onReady={(value) => {
                  controller = value;
                }}
              />
              <dialog data-testid="editor" />
            </DragProvider>
          </Provider>,
        );
        act(() => {
          const options = surface === 'closed shadow' ? { [pointerDragSource]: grip } : undefined;
          expect(controller.tryBegin(source, options)).toBe(true);
        });
        expect(show).toHaveBeenCalledOnce();
        const modal = surface === 'closed shadow' ? dialog : getByTestId('editor');
        modal.setAttribute('open', '');
        await waitFor(() => expect(show).toHaveBeenCalledTimes(2));
        expect(hide).toHaveBeenCalledOnce();
        expect(show.mock.contexts[0]).toBe(show.mock.contexts[1]);
        act(() => controller.cancel());
      } finally {
        shadowHost.remove();
        if (previousShow) Object.defineProperty(HTMLElement.prototype, 'showPopover', previousShow);
        else Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
        if (previousHide) Object.defineProperty(HTMLElement.prototype, 'hidePopover', previousHide);
        else Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
      }
    },
  );

  it('binds a fallback ghost to the top modal through background edits and modal removal', async () => {
    const { store, source } = dragScene();
    let controller!: ReturnType<typeof useDragController>;
    const one = document.body.appendChild(document.createElement('dialog'));
    const two = document.body.appendChild(document.createElement('dialog'));
    const three = document.body.appendChild(document.createElement('dialog'));
    const grip = one.appendChild(document.createElement('button'));
    const last = two.appendChild(document.createElement('div'));
    for (const dialog of [one, two, three]) {
      const matches = dialog.matches.bind(dialog);
      vi.spyOn(dialog, 'matches').mockImplementation((selector) =>
        selector === 'dialog:modal' ? dialog.open : matches(selector),
      );
    }
    one.open = true;
    two.open = true;
    const show = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover');
    const hit = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(document, 'elementFromPoint', { value: () => last, configurable: true });
    try {
      const { getByTestId } = render(
        <Provider store={store}>
          <DragProvider>
            <ControllerHandle
              onReady={(c) => {
                controller = c;
              }}
            />
          </DragProvider>
        </Provider>,
      );
      act(() => {
        expect(
          controller.tryBegin(source, { cursor: { x: 8, y: 8 }, [pointerDragSource]: grip }),
        ).toBe(true);
      });
      const mount = getByTestId('windease-drag-overlay').parentElement;
      expect(mount?.parentElement).toBe(two);
      three.open = true;
      await waitFor(() => expect(mount?.parentElement).toBe(three));
      await act(async () => {
        one.appendChild(document.createElement('span'));
      });
      expect(mount?.parentElement).toBe(three);
      three.remove();
      await waitFor(() => expect(mount?.parentElement).toBe(two));
      act(() => controller.cancel());
    } finally {
      for (const dialog of [one, two, three]) dialog.remove();
      if (show) Object.defineProperty(HTMLElement.prototype, 'showPopover', show);
      else Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
      if (hit) Object.defineProperty(document, 'elementFromPoint', hit);
      else Reflect.deleteProperty(document, 'elementFromPoint');
    }
  });

  describe('top-layer changes', () => {
    const undo: (() => void)[] = [];
    afterEach(() => {
      for (const restore of undo.splice(0).reverse()) restore();
    });

    function define(owner: object, key: string, descriptor: PropertyDescriptor) {
      const previous = Object.getOwnPropertyDescriptor(owner, key);
      Object.defineProperty(owner, key, { configurable: true, ...descriptor });
      undo.push(() => {
        if (previous) Object.defineProperty(owner, key, previous);
        else Reflect.deleteProperty(owner, key);
      });
    }

    function attach<T extends Element>(parent: Node | ShadowRoot, element: T): T {
      parent.appendChild(element);
      undo.push(() => element.remove());
      return element;
    }

    /** A dialog that counts as modal whenever it is open. */
    function modalDialog(parent: Node | ShadowRoot): HTMLDialogElement {
      const dialog = attach(parent, document.createElement('dialog'));
      const matches = dialog.matches.bind(dialog);
      vi.spyOn(dialog, 'matches').mockImplementation((selector) =>
        selector === 'dialog:modal' ? dialog.open : matches(selector),
      );
      return dialog;
    }

    function dragging(cursor = { x: 0, y: 0 }) {
      const { store, source, parent } = dragScene();
      let controller!: ReturnType<typeof useDragController>;
      const view = render(
        <Provider store={store}>
          <DragProvider>
            <ControllerHandle
              onReady={(value) => {
                controller = value;
              }}
            />
          </DragProvider>
        </Provider>,
      );
      const begin = (grip?: Element) =>
        act(() => {
          expect(
            controller.tryBegin(source, { cursor, ...(grip ? { [pointerDragSource]: grip } : {}) }),
          ).toBe(true);
        });
      undo.push(() => act(() => controller.cancel()));
      const register = (target: Element) => controller.registerDropTarget(parent, target);
      const mount = (root?: ShadowRoot | HTMLElement) =>
        (root
          ? root.querySelector('[data-testid="windease-drag-overlay"]')
          : view.getByTestId('windease-drag-overlay')
        )?.parentElement?.parentElement;
      return {
        begin,
        register,
        mount,
        controller,
        move: (x: number) => controller.updateHoverByPoint(x, 0),
      };
    }

    function popovers() {
      const show = vi.fn(mockOpenPopover);
      define(HTMLElement.prototype, 'showPopover', { value: show });
      define(HTMLElement.prototype, 'hidePopover', { value: vi.fn() });
      return show;
    }

    it.each(['initial show', 'raise'])(
      'uses the fallback when a popover cancels its %s',
      async (when) => {
        const opened = new WeakSet<Element>();
        const matches = HTMLElement.prototype.matches;
        define(HTMLElement.prototype, 'matches', {
          value(this: HTMLElement, selector: string) {
            return selector === ':popover-open' ? opened.has(this) : matches.call(this, selector);
          },
        });
        let cancel = when === 'initial show';
        define(HTMLElement.prototype, 'showPopover', {
          value(this: HTMLElement) {
            if (!cancel) opened.add(this);
          },
        });
        define(HTMLElement.prototype, 'hidePopover', {
          value(this: HTMLElement) {
            opened.delete(this);
          },
        });
        const { begin, mount } = dragging();
        begin();
        if (when === 'raise') {
          cancel = true;
          const dialog = modalDialog(document.body);
          dialog.open = true;
          await waitFor(() => expect(mount()).toBe(dialog));
        }
        expect(mount()?.querySelector('[popover]')).toBeNull();
      },
    );

    it('compensates document zoom on the native overlay host', () => {
      popovers();
      define(document.body, 'currentCSSZoom', { value: 1.25 });
      const { begin } = dragging();
      begin();
      const host = document.querySelector<HTMLElement>('[popover]');
      expect(host?.style.zoom).toBe('0.8');
    });

    it('leaves the fallback host zero-sized inside a transformed scrollable modal', () => {
      define(HTMLElement.prototype, 'showPopover', { value: undefined });
      const dialog = modalDialog(document.body);
      dialog.open = true;
      Object.assign(dialog.style, { transform: 'scale(1.25)', overflow: 'auto' });
      const { begin } = dragging();
      begin(attach(dialog, document.createElement('button')));
      const host = dialog.querySelector('[data-testid="windease-drag-overlay"]')?.parentElement;
      expect(host?.style.width).toBe('0px');
      expect(host?.style.height).toBe('0px');
    });

    it('starts a fresh fallback host when drags hand off in one batch', () => {
      const { begin, controller } = dragging();
      begin();
      const chip = document.querySelector('[data-testid="windease-drag-overlay"]');
      const host = chip?.parentElement;
      act(() => {
        controller.cancel();
        begin();
      });
      expect(host?.isConnected).toBe(false);
      expect(document.querySelector('[data-testid="windease-drag-overlay"]')).toBeTruthy();
    });

    it('raises the ghost over a modal already open in a root a new target brings in', () => {
      const show = popovers();
      const { begin, register } = dragging();
      begin();
      const host = attach(document.body, document.createElement('div'));
      const dialog = modalDialog(host.attachShadow({ mode: 'closed' }));
      dialog.open = true;
      expect(show).toHaveBeenCalledOnce();
      act(() => undo.push(register(dialog.appendChild(document.createElement('div')))));
      expect(show).toHaveBeenCalledTimes(2);
    });

    it('raises the ghost over a modal opened just before a shadow target leaves', () => {
      const show = popovers();
      const { begin, register } = dragging();
      const host = attach(document.body, document.createElement('div'));
      const target = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
      const unregister = register(target);
      begin();
      expect(show).toHaveBeenCalledOnce();
      modalDialog(document.body).open = true;
      act(() => unregister());
      expect(show).toHaveBeenCalledTimes(2);
    });

    function openedPopover(element: HTMLElement) {
      element.setAttribute('popover', 'manual');
      const toggle = new Event('toggle');
      Object.defineProperty(toggle, 'newState', { value: 'open' });
      element.dispatchEvent(toggle);
    }

    it('follows the cursor into popovers opened before the fallback drag', async () => {
      const layers = [0, 1].map(() => {
        const layer = attach(document.body, document.createElement('div'));
        layer.setAttribute('popover', 'manual');
        const matches = layer.matches.bind(layer);
        vi.spyOn(layer, 'matches').mockImplementation(
          (selector) => selector === ':popover-open' || matches(selector),
        );
        return layer;
      });
      let hit: Element = document.body;
      define(document, 'elementFromPoint', { value: () => hit });
      const { begin, mount, move } = dragging();
      begin();
      expect(mount()).toBe(layers[1]);
      for (const [index, layer] of layers.entries()) {
        hit = layer;
        act(() => move(20 * (index + 1)));
        await waitFor(() => expect(mount()).toBe(layer));
      }
    });

    it.each([false, true])(
      'keeps layer entry order with delayed toggles, closed root: %s',
      async (closed) => {
        const parent = closed
          ? attach(document.body, document.createElement('div')).attachShadow({ mode: 'closed' })
          : document.body;
        const { begin, mount, register } = dragging();
        if (closed) undo.push(register(attach(parent, document.createElement('div'))));
        begin();
        const popover = attach(parent, document.createElement('div'));
        popover.setAttribute('popover', 'manual');
        const matches = popover.matches.bind(popover);
        let open = false;
        vi.spyOn(popover, 'matches').mockImplementation((selector) =>
          selector === ':popover-open' ? open : matches(selector),
        );
        const dialog = modalDialog(parent);
        const beforeToggle = () => {
          const event = new Event('beforetoggle');
          Object.defineProperty(event, 'newState', { value: 'open' });
          popover.dispatchEvent(event);
          open = true;
        };
        await act(async () => {
          beforeToggle();
          dialog.open = true;
        });
        openedPopover(popover);
        expect(mount(parent)).toBe(dialog);
        // A second opening is newer, even if both changes are delivered together.
        await act(async () => {
          open = false;
          dialog.open = false;
          dialog.open = true;
          beforeToggle();
        });
        openedPopover(popover);
        expect(mount(parent)).toBe(popover);
      },
    );

    it('seeds the fallback with an open popover in a watched root', () => {
      const { begin, mount, register } = dragging();
      const root = attach(document.body, document.createElement('div')).attachShadow({
        mode: 'closed',
      });
      const layer = attach(root, document.createElement('div'));
      layer.setAttribute('popover', 'manual');
      const matches = layer.matches.bind(layer);
      vi.spyOn(layer, 'matches').mockImplementation(
        (selector) => selector === ':popover-open' || matches(selector),
      );
      undo.push(register(layer));
      begin();
      expect(mount(root)).toBe(layer);
    });

    it('keeps the source modal above a later sibling after a background edit', async () => {
      const { begin, mount } = dragging();
      const source = modalDialog(document.body);
      const background = modalDialog(document.body);
      source.open = background.open = true;
      begin(attach(source, document.createElement('button')));
      expect(mount()).toBe(source);
      await act(async () => {
        attach(background, document.createElement('span'));
      });
      expect(mount()).toBe(source);
    });

    it.each([false, true])(
      'orders a reentrant popover before its outer opening, canceled: %s',
      (cancel) => {
        const { begin, mount } = dragging();
        begin();
        const layer = () => {
          const element = attach(document.body, document.createElement('div'));
          element.setAttribute('popover', 'manual');
          const matches = element.matches.bind(element);
          let open = false;
          vi.spyOn(element, 'matches').mockImplementation((selector) =>
            selector === ':popover-open' ? open : matches(selector),
          );
          return {
            element,
            show() {
              const event = new Event('beforetoggle', { cancelable: true });
              Object.defineProperty(event, 'newState', { value: 'open' });
              open = element.dispatchEvent(event);
            },
          };
        };
        const outer = layer();
        const inner = layer();
        outer.element.addEventListener('beforetoggle', (event) => {
          inner.show();
          if (cancel) event.preventDefault();
        });
        outer.show();
        openedPopover(inner.element);
        if (!cancel) openedPopover(outer.element);
        expect(mount()).toBe(cancel ? inner.element : outer.element);
      },
    );

    it('moves a fallback ghost into a newly opened popover', () => {
      const { begin, mount } = dragging();
      begin();
      const popover = attach(document.body, document.createElement('div'));
      const matches = popover.matches.bind(popover);
      vi.spyOn(popover, 'matches').mockImplementation(
        (selector) => selector === ':popover-open' || matches(selector),
      );
      openedPopover(popover);
      expect(mount()).toBe(popover);
    });

    it('keeps the fallback visible inside a hidden popover', () => {
      const { begin, mount } = dragging();
      begin();
      const popover = attach(document.body, document.createElement('div'));
      const matches = popover.matches.bind(popover);
      vi.spyOn(popover, 'matches').mockImplementation(
        (selector) => selector === ':popover-open' || matches(selector),
      );
      openedPopover(popover);
      popover.style.visibility = 'hidden';
      const chip = popover.querySelector('[data-testid="windease-drag-overlay"]')!;
      expect(mount()).toBe(popover);
      expect(getComputedStyle(chip).visibility).toBe('visible');
    });

    it('keeps watching a registered root through a detach and reattach', async () => {
      const show = popovers();
      const { begin, register } = dragging();
      const host = attach(document.body, document.createElement('div'));
      const root = host.attachShadow({ mode: 'closed' });
      undo.push(register(attach(root, document.createElement('div'))));
      begin();
      host.remove();
      // Let the mutation observer run without crossing a drag sampling frame.
      await Promise.resolve();
      document.body.append(host);
      openedPopover(attach(root, document.createElement('div')));
      expect(show).toHaveBeenCalledTimes(2);
    });

    it('raises over a popover whose shadow target just left', () => {
      const show = popovers();
      const { begin, register } = dragging();
      const host = attach(document.body, document.createElement('div'));
      const root = host.attachShadow({ mode: 'closed' });
      const target = attach(root, document.createElement('div'));
      const unregister = register(target);
      begin();
      act(() => unregister());
      openedPopover(attach(root, document.createElement('div')));
      expect(show).toHaveBeenCalledTimes(2);
    });

    it('reattaches a popover ghost after its body is replaced', async () => {
      popovers();
      const { begin } = dragging();
      begin();
      const body = document.body;
      const overlayHost = body.querySelector('[popover]');
      const replacement = document.createElement('body');
      body.replaceWith(replacement);
      try {
        await waitFor(() => expect(overlayHost?.parentNode).toBe(replacement));
      } finally {
        replacement.replaceWith(body);
      }
    });

    it('ignores a departed shadow root after it moves to another document', async () => {
      const { begin, register, mount } = dragging();
      const host = attach(document.body, document.createElement('div'));
      const root = host.attachShadow({ mode: 'closed' });
      const dialog = modalDialog(root);
      const unregister = register(dialog.appendChild(document.createElement('div')));
      const iframe = attach(document.body, document.createElement('iframe'));
      begin();
      act(() => unregister());
      const overlayHost = mount()?.querySelector(
        '[data-testid="windease-drag-overlay"]',
      )?.parentElement;
      iframe.contentDocument?.body.append(host);
      dialog.open = true;
      await Promise.resolve();
      expect(overlayHost?.parentNode).toBe(document.body);
    });

    it('raises the ghost over content that goes fullscreen and stops the event', () => {
      const show = popovers();
      const { begin } = dragging();
      begin();
      const player = attach(document.body, document.createElement('section'));
      player.addEventListener('fullscreenchange', (event) => event.stopPropagation());
      act(() => {
        player.dispatchEvent(new Event('fullscreenchange', { bubbles: true, composed: true }));
      });
      expect(show).toHaveBeenCalledTimes(2);
    });

    it('mounts the fallback ghost in the fullscreen element of a nested shadow root', () => {
      define(HTMLElement.prototype, 'showPopover', { value: undefined });
      const { begin, register, mount } = dragging();
      const outer = attach(document.body, document.createElement('div')).attachShadow({
        mode: 'closed',
      });
      const grip = outer.appendChild(document.createElement('button'));
      const host = outer.appendChild(document.createElement('div'));
      const inner = host.attachShadow({ mode: 'closed' });
      const full = inner.appendChild(document.createElement('section'));
      undo.push(register(full.appendChild(document.createElement('div'))));
      begin(grip);
      expect(mount()).toBe(document.body);
      define(document, 'fullscreenElement', { value: outer.host });
      define(outer, 'fullscreenElement', { value: host });
      define(inner, 'fullscreenElement', { value: full });
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      // A closed root hides the ghost from document queries.
      expect(full.querySelector('[data-testid="windease-drag-overlay"]')).not.toBeNull();
    });

    it.each(['open', 'closed'] as const)(
      'mounts the fallback ghost inside a fullscreen host’s %s shadow root',
      (mode) => {
        define(HTMLElement.prototype, 'showPopover', { value: undefined });
        const { begin, register } = dragging();
        const player = attach(document.body, document.createElement('div'));
        const shadow = player.attachShadow({ mode });
        const grip = shadow.appendChild(document.createElement('button'));
        undo.push(register(shadow.appendChild(document.createElement('div'))));
        define(document, 'fullscreenElement', { value: player });
        begin(grip);
        expect(shadow.querySelector('[data-testid="windease-drag-overlay"]')).not.toBeNull();
      },
    );

    it('mounts the fullscreen fallback in the source SVG foreignObject', () => {
      define(HTMLElement.prototype, 'showPopover', { value: undefined });
      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = attach(document.body, document.createElementNS(svgNS, 'svg'));
      const foreign = attach(svg, document.createElementNS(svgNS, 'foreignObject'));
      const grip = attach(foreign, document.createElement('button'));
      define(document, 'fullscreenElement', { value: svg });
      const { begin, mount } = dragging();
      begin(grip);
      expect(mount()).toBe(foreign);
    });

    it('mounts the fallback ghost in a fullscreen section of the source dialog', () => {
      define(HTMLElement.prototype, 'showPopover', { value: undefined });
      const dialog = modalDialog(document.body);
      dialog.open = true;
      const full = dialog.appendChild(document.createElement('section'));
      const grip = full.appendChild(document.createElement('button'));
      define(document, 'fullscreenElement', { value: full });
      const { begin, mount } = dragging();
      begin(grip);
      expect(mount()).toBe(full);
    });

    it('moves the fallback ghost to the modal under the pointer when the one it began in closes', async () => {
      define(HTMLElement.prototype, 'showPopover', { value: undefined });
      const [a, b, c] = [document.body, document.body, document.body].map(modalDialog);
      for (const dialog of [b!, a!, c!]) dialog.open = true;
      let front = c!;
      define(document, 'elementFromPoint', { value: () => front });
      const { begin, mount } = dragging();
      begin(c!.appendChild(document.createElement('button')));
      expect(mount()).toBe(c);
      front = a!;
      c!.open = false;
      await waitFor(() => expect(mount()).toBe(a));
    });

    it.each(['root joins', 'front closes'])(
      'resolves a provisional fallback mount when the cursor returns after %s',
      async (change) => {
        define(HTMLElement.prototype, 'showPopover', { value: undefined });
        const { begin, register, mount, move } = dragging();
        const a = modalDialog(document.body);
        const shadow = attach(document.body, document.createElement('div')).attachShadow({
          mode: 'open',
        });
        const b = modalDialog(shadow);
        const grip = b.appendChild(document.createElement('button'));
        let hit: Element | null = null;
        define(document, 'elementFromPoint', { value: () => hit });
        define(shadow, 'elementFromPoint', { value: () => grip });
        if (change === 'root joins') {
          begin();
          a.open = true;
          await waitFor(() => expect(mount()).toBe(a));
          b.open = true;
          act(() => undo.push(register(grip)));
        } else {
          const c = modalDialog(document.body);
          a.open = b.open = c.open = true;
          undo.push(register(grip));
          begin(c);
          expect(mount()).toBe(c);
          c.open = false;
          await waitFor(() => expect(mount()).toBe(a));
        }
        hit = shadow.host;
        act(() => move(20));
        await waitFor(() =>
          expect(shadow.querySelector('[data-testid="windease-drag-overlay"]')).not.toBeNull(),
        );
      },
    );

    it('leaves a closed fallback modal after its last shadow target unregisters', async () => {
      define(HTMLElement.prototype, 'showPopover', { value: undefined });
      const { begin, register, mount } = dragging();
      const shadow = attach(document.body, document.createElement('div')).attachShadow({
        mode: 'open',
      });
      const dialog = modalDialog(shadow);
      const unregister = register(dialog);
      begin();
      dialog.open = true;
      await waitFor(() =>
        expect(shadow.querySelector('[data-testid="windease-drag-overlay"]')).not.toBeNull(),
      );
      act(() => unregister());
      dialog.open = false;
      await waitFor(() => expect(mount()).toBe(document.body));
    });

    it('keeps a modal above fullscreen when its mutation precedes fullscreenchange', async () => {
      define(HTMLElement.prototype, 'showPopover', { value: undefined });
      const { begin, mount } = dragging();
      const full = attach(document.body, document.createElement('section'));
      const dialog = modalDialog(document.body);
      begin();
      define(document, 'fullscreenElement', { value: full });
      dialog.open = true;
      await waitFor(() => expect(mount()).toBe(dialog));
      act(() => document.dispatchEvent(new Event('fullscreenchange')));
      expect(mount()).toBe(dialog);
    });

    it('moves the fallback ghost between fullscreen content and modals as each opens', async () => {
      define(HTMLElement.prototype, 'showPopover', { value: undefined });
      const full = attach(document.body, document.createElement('section'));
      const { begin, mount } = dragging();
      define(document, 'fullscreenElement', { value: full });
      begin();
      expect(mount()).toBe(full);
      const dialog = modalDialog(document.body);
      dialog.open = true;
      await waitFor(() => expect(mount()).toBe(dialog));
      const next = attach(document.body, document.createElement('section'));
      define(document, 'fullscreenElement', { value: next });
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(mount()).toBe(next);
    });
  });

  it('keeps the default chip inside the part of the page on screen, zoomed or beside a scrollbar', () => {
    const { store, source } = dragScene();
    const visual = Object.assign(new EventTarget(), {
      offsetLeft: 0,
      offsetTop: 0,
      width: 983,
      height: 700,
    });
    const previous = Object.getOwnPropertyDescriptor(window, 'visualViewport');
    Object.defineProperty(window, 'visualViewport', { value: visual, configurable: true });
    let controller!: ReturnType<typeof useDragController>;
    try {
      const { getByTestId } = render(
        <Provider store={store}>
          <DragProvider>
            <ControllerHandle
              onReady={(value) => {
                controller = value;
              }}
            />
          </DragProvider>
        </Provider>,
      );
      act(() => {
        controller.tryBegin(source, { cursor: { x: 980, y: 300 } });
      });
      const chip = getByTestId('windease-drag-overlay');
      const box = () =>
        ['left', 'top', 'right', 'bottom'].map((edge) =>
          chip.parentElement?.style.getPropertyValue(`--windease-visible-${edge}`),
        );
      expect(box()).toEqual(['0px', '0px', '983px', '700px']);
      Object.assign(visual, { offsetLeft: 200, offsetTop: 100, width: 400, height: 280 });
      act(() => {
        visual.dispatchEvent(new Event('scroll'));
      });
      expect(box()).toEqual(['200px', '100px', '600px', '380px']);
    } finally {
      act(() => controller.cancel());
      if (previous) Object.defineProperty(window, 'visualViewport', previous);
      else Reflect.deleteProperty(window, 'visualViewport');
    }
  });

  it('renders the default overlay during drag with the node title', async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('src'),
        parentId: asNodeId('z'),
        meta: { title: 'My Panel' },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('tgt'),
        parentId: asNodeId('z'),
      }),
    );
    store.ensureContainer(asNodeId('tgt'), 'stack', {});
    let controller: ReturnType<typeof useDragController> | null = null;
    const { queryByTestId, findByTestId, getByTestId } = render(
      <Provider store={store}>
        <DragProvider>
          <ControllerHandle
            onReady={(c) => {
              controller = c;
            }}
          />
          <TgtBox nodeId="tgt" />
        </DragProvider>
      </Provider>,
    );
    expect(queryByTestId('windease-drag-overlay')).toBeNull();
    await act(async () => {
      controller!.tryBegin(asNodeId('src'));
      controller!.updateHoverByPoint(10, 10);
      await new Promise((r) => setTimeout(r, 20));
    });
    const overlay = await findByTestId('windease-drag-overlay');
    expect(overlay.textContent).toBe('My Panel');
    expect(overlay.getAttribute('data-rejected')).toBe('false');
    expect(getComputedStyle(getByTestId('tgt')).cursor).toBe('grabbing');
    await act(async () => store.setMeta(asNodeId('src'), { title: 'Renamed without moving' }));
    expect(overlay.textContent).toBe('Renamed without moving');
    act(() => controller!.cancel());
    expect(getComputedStyle(getByTestId('tgt')).cursor).not.toBe('grabbing');
  });

  it('passes rejected=true when the hover is rejected', async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('src'),
        parentId: asNodeId('z'),
        meta: { title: 'S' },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('tgt'),
        parentId: asNodeId('z'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    let controller: ReturnType<typeof useDragController> | null = null;
    const { findByTestId } = render(
      <Provider store={store}>
        <DragProvider>
          <ControllerHandle
            onReady={(c) => {
              controller = c;
            }}
          />
          <TgtBox nodeId="tgt" acceptPolicy={() => false} />
        </DragProvider>
      </Provider>,
    );
    await act(async () => {
      controller!.tryBegin(asNodeId('src'));
      controller!.updateHoverByPoint(10, 10);
      await new Promise((r) => setTimeout(r, 20));
    });
    const overlay = await findByTestId('windease-drag-overlay');
    expect(overlay.getAttribute('data-rejected')).toBe('true');
  });

  it('keeps a concurrent touch drag from changing the mouse drag cursor', async () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const mouseSource = asNodeId('mouse-source');
    const touchSource = asNodeId('touch-source');
    const reject = asNodeId('reject');
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id: reject, container: { strategyId: 'strip', config: {} } }));
    for (const id of [mouseSource, touchSource]) {
      store.registerNode(createNode({ id, parentId: parent }));
      store.showNode(id);
    }
    let mouse!: ReturnType<typeof useDragController>;
    let touch!: ReturnType<typeof useDragController>;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider>
          <ControllerHandle
            onReady={(value) => {
              mouse = value;
            }}
          />
        </DragProvider>
        <DragProvider>
          <ControllerHandle
            onReady={(value) => {
              touch = value;
            }}
          />
          <TgtBox nodeId={reject} acceptPolicy={() => false} />
        </DragProvider>
      </Provider>,
    );
    await act(async () => {
      expect(mouse.tryBegin(mouseSource, { pointerId: 1, pointerType: 'mouse' })).toBe(true);
      expect(touch.tryBegin(touchSource, { pointerId: 2, pointerType: 'touch' })).toBe(true);
      touch.updateHoverByPoint(10, 10);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const target = getByTestId(reject);
    expect(touch.state()?.hover?.accepted).toBe(false);
    expect(getComputedStyle(target).cursor).toBe('grabbing');

    act(() => touch.cancel());
    expect(getComputedStyle(target).cursor).toBe('grabbing');
    act(() => mouse.cancel());
    expect(getComputedStyle(target).cursor).not.toBe('grabbing');
  });

  it('accepts a custom dragOverlay renderer', async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('src'),
        parentId: asNodeId('z'),
        meta: { title: 'Custom' },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('tgt'),
        parentId: asNodeId('z'),
      }),
    );
    let controller: ReturnType<typeof useDragController> | null = null;
    const { findByTestId } = render(
      <Provider store={store}>
        <DragProvider
          dragOverlay={(ctx) => <div data-testid="my-overlay">drag:{ctx.draggingId}</div>}
        >
          <ControllerHandle
            onReady={(c) => {
              controller = c;
            }}
          />
          <TgtBox nodeId="tgt" />
        </DragProvider>
      </Provider>,
    );
    await act(async () => {
      controller!.tryBegin(asNodeId('src'));
      controller!.updateHoverByPoint(10, 10);
      await new Promise((r) => setTimeout(r, 20));
    });
    const el = await findByTestId('my-overlay');
    expect(el.textContent).toBe('drag:src');
  });
});
