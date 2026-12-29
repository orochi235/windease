import { act, cleanup, render } from '@testing-library/react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { asNodeId, createNode, type ScreenPoint, Store } from '../../index.js';
import { Provider } from '../Provider.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { type UseDropTargetOptions, useDropTarget } from './useDropTarget.js';

afterEach(cleanup);

function Target({
  nodeId,
  onIndex,
  withIntent,
}: {
  nodeId: string;
  onIndex: (p: { x: number; y: number }) => number | undefined;
  withIntent?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useDropTarget(asNodeId(nodeId), ref, {
    getInsertionIndex: onIndex,
    ...(withIntent ? { getDropIntent: () => undefined } : {}),
  });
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

function ControllerCapture({
  onReady,
}: {
  onReady: (c: ReturnType<typeof useDragController>) => void;
}) {
  const c = useDragController();
  onReady(c);
  return null;
}

describe('useDropTarget — getInsertionIndex', () => {
  it('passes the insertion index callback through to DragController', async () => {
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
    const spy = vi.fn(() => 7);
    let controller: ReturnType<typeof useDragController> | null = null;
    render(
      <Provider store={store}>
        <DragProvider>
          <ControllerCapture
            onReady={(c) => {
              controller = c;
            }}
          />
          <Target nodeId="tgt" onIndex={spy} />
        </DragProvider>
      </Provider>,
    );
    expect(controller).not.toBeNull();
    controller!.tryBegin(asNodeId('src'));
    controller!.updateHoverByPoint(10, 10);
    await new Promise((r) => setTimeout(r, 20));
    expect(spy).toHaveBeenCalled();
    expect(controller!.state()?.hover?.insertIndex).toBe(7);
  });

  it('appends when the intent resolver declines despite a legacy index callback', async () => {
    const store = new Store();
    const from = asNodeId('from');
    const to = asNodeId('to');
    const source = asNodeId('source');
    const incumbent = asNodeId('incumbent');
    for (const id of [from, to]) {
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
      store.showNode(id);
    }
    for (const [id, parentId] of [
      [source, from],
      [incumbent, to],
    ] as const) {
      store.registerNode(createNode({ id, parentId }));
      store.showNode(id);
    }
    const index = vi.fn(() => 0);
    let controller!: ReturnType<typeof useDragController>;
    render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <ControllerCapture
            onReady={(value) => {
              controller = value;
            }}
          />
          <Target nodeId={to} onIndex={index} withIntent />
        </DragProvider>
      </Provider>,
    );
    act(() => {
      expect(controller.tryBegin(source)).toBe(true);
    });
    await act(async () => {
      controller.updateHoverByPoint(50, 50);
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
    act(() => controller.drop());

    expect(index).not.toHaveBeenCalled();
    expect(store.truth.getNode(to)?.container?.childOrder).toEqual([incumbent, source]);
  });

  it('removes a disabled drop policy before its host’s layout effect runs', () => {
    const id = asNodeId('z');
    const store = new Store();
    store.registerNode(createNode({ id, container: { strategyId: 'stack', config: {} } }));
    const seen = vi.fn();
    const policy = () => false;
    function WatchedTarget({ enabled }: { enabled: boolean }) {
      const controller = useDragController();
      const ref = useRef<HTMLDivElement>(null);
      useDropTarget(id, ref, { enabled, acceptPolicy: policy });
      useLayoutEffect(() => {
        seen(controller.acceptPolicyFor(id) !== undefined);
      });
      return <div ref={ref} />;
    }
    const view = (enabled: boolean) => (
      <Provider store={store}>
        <DragProvider>
          <WatchedTarget enabled={enabled} />
        </DragProvider>
      </Provider>
    );
    const { rerender } = render(view(true));
    expect(seen).toHaveBeenLastCalledWith(true);
    rerender(view(false));
    expect(seen).toHaveBeenLastCalledWith(false);
  });
});

it('accepts screen-point and plain-point resolvers', () => {
  const index = (point: ScreenPoint) => point.x;
  const intent = (point: ScreenPoint) => ({ kind: 'insert' as const, index: point.x });
  const plainIndex = (point: { x: number; y: number }) => point.x;
  const plainIntent = (point: { x: number; y: number }) => ({
    kind: 'insert' as const,
    index: point.x,
  });
  expectTypeOf({
    getInsertionIndex: index,
    getDropIntent: intent,
  }).toExtend<UseDropTargetOptions>();
  expectTypeOf({
    getInsertionIndex: plainIndex,
    getDropIntent: plainIntent,
  }).toExtend<UseDropTargetOptions>();
});
