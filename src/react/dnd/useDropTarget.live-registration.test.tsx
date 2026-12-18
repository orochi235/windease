import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { type RefObject, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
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
