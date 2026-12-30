import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { type ReactNode, type RefObject, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DragController } from '../../dnd/DragController.js';
import { asNodeId, createNode, Store } from '../../index.js';
import { Provider } from '../Provider.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { useDropIntentTarget } from './useDropIntentTarget.js';
import { useDropTarget } from './useDropTarget.js';

const source = asNodeId('source');
const from = asNodeId('from');
const target = asNodeId('target');

function fixture() {
  const store = new Store();
  for (const id of [from, target]) {
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
    store.showNode(id);
  }
  store.registerNode(createNode({ id: source, parentId: from }));
  store.showNode(source);
  return store;
}

function box(el: Element | null, x = 0) {
  if (el) el.getBoundingClientRect = () => new DOMRect(x, 0, 100, 100);
}

function Replaceable({ targetRef }: { targetRef: RefObject<HTMLElement | null> }) {
  const [swap, setSwap] = useState(false);
  return (
    <>
      <button onClick={() => setSwap(true)} type="button">
        Replace
      </button>
      {swap ? (
        <div
          ref={(el) => {
            targetRef.current = el;
            box(el, 100);
          }}
          data-testid="second"
        />
      ) : (
        <section
          ref={(el) => {
            targetRef.current = el;
            box(el);
          }}
          data-testid="first"
        />
      )}
    </>
  );
}

describe('live drop target registrations', () => {
  it.each(['index', 'intent'] as const)(
    'tracks a child-owned element swap through the %s hook',
    async (kind) => {
      const store = fixture();
      let controller!: ReturnType<typeof useDragController>;
      const parentRenders = vi.fn();
      function Parent() {
        parentRenders();
        controller = useDragController();
        const ref = useRef<HTMLElement | null>(null);
        useDropTarget(target, ref, { enabled: kind === 'index' });
        useDropIntentTarget(target, ref, { enabled: kind === 'intent' });
        return <Replaceable targetRef={ref} />;
      }
      const view = render(
        <Provider store={store}>
          <DragProvider dragOverlay={null}>
            <Parent />
          </DragProvider>
        </Provider>,
      );
      const first = view.getByTestId('first');
      act(() => {
        expect(controller.tryBegin(source, { cursor: { x: 50, y: 50 } })).toBe(true);
        controller.updateHoverByPoint(50, 50);
      });
      await waitFor(() => expect(first.getAttribute('data-drop-target')).toBe('true'));
      const renders = parentRenders.mock.calls.length;

      fireEvent.click(view.getByRole('button', { name: 'Replace' }));
      expect(parentRenders).toHaveBeenCalledTimes(renders);
      const second = view.getByTestId('second');
      await waitFor(() => {
        expect(controller.state()?.hover).toBeNull();
        expect(first.hasAttribute('data-drop-target')).toBe(false);
      });
      act(() => controller.updateHoverByPoint(150, 50));
      await waitFor(() => expect(second.getAttribute('data-drop-target')).toBe('true'));
      expect(first.hasAttribute('data-drop-target')).toBe(false);
      act(() => controller.drop());
      expect(store.truth.getParent(source)?.id).toBe(target);
    },
  );

  it('refreshes stationary bounds for style changes and out-of-branch reinsertion', async () => {
    const store = fixture();
    let controller!: ReturnType<typeof useDragController>;
    function Target() {
      const ref = useRef<HTMLDivElement>(null);
      controller = useDragController();
      useDropTarget(target, ref);
      return (
        <>
          <section data-testid="first-branch" />
          <section data-testid="second-branch" />
          <div
            data-testid="moving-target"
            ref={(el) => {
              ref.current = el;
              if (!el) return;
              el.getBoundingClientRect = () => new DOMRect(el.className ? 100 : 0, 0, 100, 100);
            }}
          />
        </>
      );
    }
    const view = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Target />
        </DragProvider>
      </Provider>,
    );
    const element = view.getByTestId('moving-target');
    const owner = element.parentNode!;
    view.getByTestId('first-branch').append(element);
    try {
      act(() => {
        expect(controller.tryBegin(source)).toBe(true);
        controller.updateHoverByPoint(50, 50);
      });
      await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
      element.className = 'moved';
      await waitFor(() => expect(controller.state()?.hover).toBeNull());
      element.className = '';
      await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
      element.style.contentVisibility = 'hidden';
      await waitFor(() => expect(controller.state()?.hover).toBeNull());
      element.style.removeProperty('content-visibility');
      await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
      element.remove();
      await waitFor(() => expect(controller.state()?.hover).toBeNull());
      view.getByTestId('second-branch').append(element);
      await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
    } finally {
      owner.appendChild(element);
      act(() => controller.cancel());
    }
  });

  it('clears a stationary offer when an ancestor becomes inert', async () => {
    const store = fixture();
    let controller!: ReturnType<typeof useDragController>;
    function Target() {
      const ref = useRef<HTMLDivElement>(null);
      controller = useDragController();
      useDropTarget(target, ref);
      return (
        <section data-testid="region">
          <div
            ref={(element) => {
              ref.current = element;
              box(element);
            }}
          />
        </section>
      );
    }
    const view = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Target />
        </DragProvider>
      </Provider>,
    );
    act(() => {
      expect(controller.tryBegin(source)).toBe(true);
      controller.updateHoverByPoint(50, 50);
    });
    await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
    view.getByTestId('region').setAttribute('inert', '');
    await waitFor(() => expect(controller.state()?.hover).toBeNull());
  });

  it.each(['hidden', 'class'] as const)(
    'resamples nested eligibility under a still pointer via %s',
    async (kind) => {
      const store = fixture();
      const nested = asNodeId('nested');
      store.registerNode(
        createNode({
          id: nested,
          parentId: target,
          container: { strategyId: 'strip', config: {} },
        }),
      );
      store.showNode(nested);
      let controller!: ReturnType<typeof useDragController>;
      function Target() {
        const outer = useRef<HTMLDivElement>(null);
        const inner = useRef<HTMLDivElement>(null);
        controller = useDragController();
        useDropTarget(target, outer);
        useDropTarget(nested, inner);
        return (
          <div ref={outer}>
            <style>{'.scour-concealed { display: none }'}</style>
            <section data-testid="region">
              <div data-testid="nested" ref={inner} />
            </section>
          </div>
        );
      }
      const { getByTestId } = render(
        <Provider store={store}>
          <DragProvider dragOverlay={null}>
            <Target />
          </DragProvider>
        </Provider>,
      );
      const region = getByTestId('region');
      const inner = getByTestId('nested');
      box(inner);
      box(region.parentElement);
      region.setAttribute('inert', '');
      act(() => {
        expect(controller.tryBegin(source)).toBe(true);
        controller.updateHoverByPoint(50, 50);
      });
      await waitFor(() => expect(controller.state()?.hover?.targetId).toBe(target));
      region.removeAttribute('inert');
      await waitFor(() => expect(controller.state()?.hover?.targetId).toBe(nested));
      inner.setAttribute(kind, kind === 'hidden' ? '' : 'scour-concealed');
      await waitFor(() => expect(controller.state()?.hover?.targetId).toBe(target));
    },
  );

  it('clears a still offer when slot reassignment moves the target under inert content', async () => {
    const store = fixture();
    let controller!: ReturnType<typeof useDragController>;
    function Target() {
      const ref = useRef<HTMLDivElement>(null);
      controller = useDragController();
      useDropTarget(target, ref);
      return (
        <section data-testid="host">
          <div data-testid="slot-target" ref={ref} slot="available" />
        </section>
      );
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Target />
        </DragProvider>
      </Provider>,
    );
    const host = getByTestId('host').attachShadow({ mode: 'open' });
    host.innerHTML = '<slot name="available"></slot><div inert><slot name="blocked"></slot></div>';
    const el = getByTestId('slot-target');
    box(el);
    act(() => {
      expect(controller.tryBegin(source)).toBe(true);
      controller.updateHoverByPoint(50, 50);
    });
    await waitFor(() => expect(controller.state()?.hover?.targetId).toBe(target));
    el.setAttribute('slot', 'blocked');
    await waitFor(() => expect(controller.state()?.hover).toBeNull());
  });

  it('accepts drops in a modal dialog under inert content, unless the dialog is inert too', async () => {
    let controller!: ReturnType<typeof useDragController>;
    function Target() {
      const ref = useRef<HTMLDivElement>(null);
      controller = useDragController();
      useDropTarget(target, ref);
      return (
        <div inert>
          <dialog data-testid="dialog">
            <div data-testid="modal-target" ref={ref} />
          </dialog>
        </div>
      );
    }
    const { getByTestId } = render(
      <Provider store={fixture()}>
        <DragProvider dragOverlay={null}>
          <Target />
        </DragProvider>
      </Provider>,
    );
    const dialog = getByTestId('dialog');
    // jsdom has no `showModal`, nor the selector that finds what it opened.
    const matches = dialog.matches.bind(dialog);
    let modal = false;
    dialog.matches = ((selector: string) =>
      selector === 'dialog:modal' ? modal : matches(selector)) as typeof dialog.matches;
    dialog.setAttribute('open', '');
    box(getByTestId('modal-target'));
    act(() => {
      expect(controller.tryBegin(source)).toBe(true);
      controller.updateHoverByPoint(50, 50);
    });
    await waitFor(() => expect(controller.state()?.cursor).toBeDefined());
    expect(controller.state()?.hover).toBeNull();
    modal = true;
    act(() => controller.updateHoverByPoint(51, 50));
    await waitFor(() => expect(controller.state()?.hover?.targetId).toBe(target));
    dialog.setAttribute('inert', '');
    await waitFor(() => expect(controller.state()?.hover).toBeNull());
  });

  it('does not drop on a background pane through a native modal backdrop', async () => {
    const store = fixture();
    let controller!: ReturnType<typeof useDragController>;
    function Targets() {
      const ref = useRef<HTMLDivElement>(null);
      controller = useDragController();
      useDropTarget(target, ref);
      return (
        <>
          <div ref={ref} data-testid="background" />
          <dialog open data-testid="modal" />
        </>
      );
    }
    const view = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Targets />
        </DragProvider>
      </Provider>,
    );
    const dialog = view.getByTestId('modal');
    const matches = dialog.matches.bind(dialog);
    const match = vi
      .spyOn(dialog, 'matches')
      .mockImplementation((selector) => selector === 'dialog:modal' || matches(selector));
    // The browser reports a native backdrop hit as a hit on its dialog.
    const hit = vi.fn(() => dialog);
    const original = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit });
    box(view.getByTestId('background'));
    try {
      act(() => {
        expect(controller.tryBegin(source)).toBe(true);
        controller.updateHoverByPoint(50, 50);
      });
      await waitFor(() => expect(controller.state()?.cursor).toBeDefined());
      expect(controller.state()?.hover).toBeNull();
      act(() => controller.drop({ x: 50, y: 50 }));
      expect(store.truth.getNode(source)?.membership?.parentId).toBe(from);
    } finally {
      controller.cancel();
      match.mockRestore();
      if (original) Object.defineProperty(document, 'elementFromPoint', original);
      else Reflect.deleteProperty(document, 'elementFromPoint');
    }
  });

  it.each(['document', 'closed shadow'])(
    'keeps the %s modal registration through preview and drop',
    async (surface) => {
      const store = fixture();
      const controller = new DragController(store);
      const host = document.body.appendChild(document.createElement('div'));
      const shadow =
        surface === 'closed shadow' ? host.attachShadow({ mode: 'closed' }) : undefined;
      const dialog = (shadow ?? host).appendChild(document.createElement('dialog'));
      dialog.open = true;
      const front = dialog.appendChild(document.createElement('div'));
      const back = host.appendChild(document.createElement('div'));
      const matches = dialog.matches.bind(dialog);
      vi.spyOn(dialog, 'matches').mockImplementation(
        (selector) => selector === 'dialog:modal' || matches(selector),
      );
      const original = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
      Object.defineProperty(document, 'elementFromPoint', {
        configurable: true,
        value: () => (shadow ? host : dialog),
      });
      if (shadow) Object.defineProperty(shadow, 'elementFromPoint', { value: () => dialog });
      box(front);
      box(back);
      controller.registerDropTarget(target, front, { acceptPolicy: () => true });
      controller.registerDropTarget(target, back, { acceptPolicy: () => false });
      try {
        expect(controller.tryBegin(source)).toBe(true);
        controller.updateHoverByPoint(50, 50);
        await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
        expect(front.getAttribute('data-drop-target')).toBe('true');
        expect(back.getAttribute('data-drop-target')).toBeNull();
        expect(controller.previewOutcome?.reader.getParent(source)?.id).toBe(target);
        controller.drop({ x: 50, y: 50 });
        expect(store.truth.getParent(source)?.id).toBe(target);
      } finally {
        controller.cancel();
        host.remove();
        if (original) Object.defineProperty(document, 'elementFromPoint', original);
        else Reflect.deleteProperty(document, 'elementFromPoint');
      }
    },
  );

  describe('under a still pointer', () => {
    async function still(
      Target: (props: { capture: (c: ReturnType<typeof useDragController>) => void }) => ReactNode,
      place?: (view: ReturnType<typeof render>) => void,
    ) {
      let controller!: ReturnType<typeof useDragController>;
      const view = render(
        <Provider store={fixture()}>
          <DragProvider dragOverlay={null}>
            <Target capture={(c) => (controller = c)} />
          </DragProvider>
        </Provider>,
      );
      place?.(view);
      act(() => {
        expect(controller.tryBegin(source)).toBe(true);
        controller.updateHoverByPoint(50, 50);
      });
      await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
      return { view, controller, hover: () => controller.state()?.hover };
    }

    it('asks for the seam again when the target gains a row', async () => {
      const { view, controller, hover } = await still(({ capture }) => {
        const ref = useRef<HTMLDivElement>(null);
        capture(useDragController());
        useDropTarget(target, ref, {
          getInsertionIndex: () => ref.current?.childElementCount ?? 0,
        });
        return (
          <div
            data-testid="rows"
            ref={(element) => {
              ref.current = element;
              box(element);
            }}
          />
        );
      });
      expect(hover()?.insertIndex).toBe(0);
      view.getByTestId('rows').append(document.createElement('p'));
      await waitFor(() => expect(hover()?.insertIndex).toBe(1));
      act(() => controller.cancel());
    });

    it('drops the offer when a new sibling pushes the target away', async () => {
      const { view, controller, hover } = await still(({ capture }) => {
        const ref = useRef<HTMLDivElement>(null);
        capture(useDragController());
        useDropTarget(target, ref);
        return (
          <section data-testid="row">
            <div
              ref={(element) => {
                ref.current = element;
                if (!element) return;
                element.getBoundingClientRect = () =>
                  new DOMRect(element.previousElementSibling ? 100 : 0, 0, 100, 100);
              }}
            />
          </section>
        );
      });
      view.getByTestId('row').prepend(document.createElement('hr'));
      await waitFor(() => expect(hover()).toBeNull());
      act(() => controller.cancel());
    });

    it('drops the offer when any attribute of an ancestor hides the target', async () => {
      const { view, controller, hover } = await still(({ capture }) => {
        const ref = useRef<HTMLDivElement>(null);
        capture(useDragController());
        useDropTarget(target, ref);
        return (
          <section data-testid="disclosure" data-open="true">
            <style>{'[data-open="false"] > div { visibility: hidden }'}</style>
            <div
              ref={(element) => {
                ref.current = element;
                box(element);
              }}
            />
          </section>
        );
      });
      view.getByTestId('disclosure').setAttribute('data-open', 'false');
      await waitFor(() => expect(hover()).toBeNull());
      act(() => controller.cancel());
    });

    it('follows a ref bound to another mounted element', async () => {
      const ref: RefObject<HTMLElement | null> = { current: null };
      const { view, controller, hover } = await still(
        ({ capture }) => {
          capture(useDragController());
          useDropTarget(target, ref);
          return (
            <>
              <div data-testid="near" />
              <div data-testid="far" />
            </>
          );
        },
        (view) => {
          box(view.getByTestId('near'));
          box(view.getByTestId('far'), 100);
          ref.current = view.getByTestId('near');
        },
      );
      ref.current = view.getByTestId('far');
      await waitFor(() => expect(hover()).toBeNull());
      box(view.getByTestId('far'));
      view.getByTestId('far').className = 'back';
      await waitFor(() => expect(hover()?.accepted).toBe(true));
      act(() => controller.cancel());
    });

    it('finds the target again inside another shadow root', async () => {
      const ref: RefObject<HTMLElement | null> = { current: null };
      const element = document.createElement('div');
      box(element);
      const { view, controller, hover } = await still(
        ({ capture }) => {
          capture(useDragController());
          useDropTarget(target, ref);
          return (
            <>
              <section data-testid="one" />
              <section data-testid="two" />
            </>
          );
        },
        (view) => {
          view.getByTestId('two').attachShadow({ mode: 'open' });
          view.getByTestId('one').attachShadow({ mode: 'open' }).append(element);
          ref.current = element;
        },
      );
      element.remove();
      await waitFor(() => expect(hover()).toBeNull());
      view.getByTestId('two').shadowRoot?.append(element);
      await waitFor(() => expect(hover()?.accepted).toBe(true));
      act(() => controller.cancel());
    });

    it('drops the offer once a child clears the ref', async () => {
      const ref: RefObject<HTMLElement | null> = { current: null };
      const { view, controller, hover } = await still(
        ({ capture }) => {
          capture(useDragController());
          useDropTarget(target, ref);
          return <div data-testid="region" />;
        },
        (view) => {
          const element = view.getByTestId('region').appendChild(document.createElement('div'));
          box(element);
          ref.current = element;
        },
      );
      view.getByTestId('region').replaceChildren();
      ref.current = null;
      await waitFor(() => expect(hover()).toBeNull());
      act(() => controller.cancel());
    });
  });

  it('keeps the rejecting upper layer when removing only a lower layer index', async () => {
    const store = fixture();
    let controller!: ReturnType<typeof useDragController>;
    const allow = vi.fn(() => true);
    const reject = vi.fn(() => false);
    function Target({ withIndex }: { withIndex: boolean }) {
      const ref = useRef<HTMLDivElement | null>(null);
      controller = useDragController();
      useDropTarget(target, ref, {
        acceptPolicy: allow,
        ...(withIndex ? { getInsertionIndex: () => 0 } : {}),
      });
      useDropTarget(target, ref, { acceptPolicy: reject });
      return (
        <div
          ref={(el) => {
            ref.current = el;
            box(el);
          }}
        />
      );
    }
    const tree = (withIndex: boolean) => (
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Target withIndex={withIndex} />
        </DragProvider>
      </Provider>
    );
    const view = render(tree(true));
    act(() => {
      expect(controller.tryBegin(source, { cursor: { x: 50, y: 50 } })).toBe(true);
      controller.updateHoverByPoint(50, 50);
    });
    await waitFor(() =>
      expect(controller.state()?.hover).toMatchObject({ accepted: false, insertIndex: 0 }),
    );
    view.rerender(tree(false));
    act(() => controller.drop({ x: 50, y: 50 }));
    expect(allow).not.toHaveBeenCalled();
    expect(reject).toHaveBeenCalled();
    expect(store.truth.getParent(source)?.id).toBe(from);
  });

  it.each(['index', 'intent'] as const)(
    'resamples a stationary %s offer when its policy changes',
    async (kind) => {
      const store = fixture();
      let controller!: ReturnType<typeof useDragController>;
      function Target({ accepted }: { accepted: boolean }) {
        const ref = useRef<HTMLDivElement | null>(null);
        controller = useDragController();
        const acceptPolicy = () => accepted;
        useDropTarget(target, ref, { enabled: kind === 'index', acceptPolicy });
        useDropIntentTarget(target, ref, { enabled: kind === 'intent', acceptPolicy });
        return (
          <div
            ref={(element) => {
              ref.current = element;
              box(element);
            }}
          />
        );
      }
      const tree = (accepted: boolean) => (
        <Provider store={store}>
          <DragProvider dragOverlay={null}>
            <Target accepted={accepted} />
          </DragProvider>
        </Provider>
      );
      const view = render(tree(true));
      act(() => {
        expect(controller.tryBegin(source, { cursor: { x: 50, y: 50 } })).toBe(true);
        controller.updateHoverByPoint(50, 50);
      });
      await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
      view.rerender(tree(false));
      await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(false));
    },
  );

  it('refreshes a stationary offer from the underlying layer when the upper element detaches', async () => {
    const store = fixture();
    let controller!: ReturnType<typeof useDragController>;
    const accept = () => true;
    const reject = () => false;
    const lowerIndex = vi.fn(() => 0);
    const upperIndex = vi.fn(() => 1);
    function Layers({ upper }: { upper: boolean }) {
      const lowerRef = useRef<HTMLDivElement>(null);
      const upperRef = useRef<HTMLDivElement>(null);
      controller = useDragController();
      useDropTarget(target, lowerRef, { acceptPolicy: accept, getInsertionIndex: lowerIndex });
      useDropTarget(target, upperRef, { acceptPolicy: reject, getInsertionIndex: upperIndex });
      return (
        <>
          <div
            ref={(element) => {
              lowerRef.current = element;
              box(element);
            }}
          />
          {upper && (
            <div
              ref={(element) => {
                upperRef.current = element;
                box(element);
              }}
            />
          )}
        </>
      );
    }
    const tree = (upper: boolean) => (
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Layers upper={upper} />
        </DragProvider>
      </Provider>
    );
    const view = render(tree(true));
    act(() => {
      expect(controller.tryBegin(source, { cursor: { x: 50, y: 50 } })).toBe(true);
      controller.updateHoverByPoint(50, 50);
    });
    await waitFor(() => expect(controller.state()?.hover?.accepted).toBe(false));
    expect(upperIndex).toHaveBeenCalled();
    view.rerender(tree(false));
    await waitFor(() =>
      expect(controller.state()?.hover).toMatchObject({ accepted: true, insertIndex: 0 }),
    );
    expect(lowerIndex).toHaveBeenCalled();
    act(() => controller.drop());
    expect(store.truth.getParent(source)?.id).toBe(target);
  });
});
