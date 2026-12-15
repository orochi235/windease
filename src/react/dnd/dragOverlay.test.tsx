import { act, cleanup, render } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { asNodeId, createNode, Store } from '../../index.js';
import { Provider } from '../Provider.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { useDropTarget } from './useDropTarget.js';

afterEach(cleanup);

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
