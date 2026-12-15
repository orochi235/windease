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
      act(() => controller.updateHoverByPoint(150, 50));
      await waitFor(() => expect(second.getAttribute('data-drop-target')).toBe('true'));
      expect(first.hasAttribute('data-drop-target')).toBe(false);
      act(() => controller.drop());
      expect(store.getParentTruth(source)?.id).toBe(target);
    },
  );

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
    expect(store.getParentTruth(source)?.id).toBe(from);
  });
});
