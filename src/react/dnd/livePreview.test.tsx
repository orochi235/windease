import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, Store, stackStrategy } from '../../index.js';
import { gridStrategy } from '../../layout/grid/index.js';
import { stripStrategy } from '../../layout/strip/index.js';
import { Container } from '../Container.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { useStack } from './useStack.js';

afterEach(cleanup);

function Handle({ onReady }: { onReady: (c: ReturnType<typeof useDragController>) => void }) {
  const c = useDragController();
  onReady(c);
  return null;
}

describe('Container — live drop preview', () => {
  it('passes preview to strategy when hovered + accepted and stamps data-preview', async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('src-parent'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('tgt'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('src'),
        parentId: asNodeId('src-parent'),
        meta: { title: 'S' },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('tgt'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('tgt'),
      }),
    );
    store.showNode(asNodeId('src'));
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    let controller: ReturnType<typeof useDragController> | null = null;
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ stack: stripStrategy }}>
          <DragProvider>
            <Handle
              onReady={(c) => {
                controller = c;
              }}
            />
            <Container
              parentId={asNodeId('tgt')}
              viewport={{ w: 200, h: 600 }}
              chrome={() => <div data-testid="chrome" />}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const tgtElPre = container.querySelector('[data-node-container="tgt"]')!;
    tgtElPre.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 200,
        bottom: 600,
        width: 200,
        height: 600,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    await act(async () => {
      controller!.tryBegin(asNodeId('src'));
      controller!.updateHoverByPoint(50, 300);
      await new Promise((r) => setTimeout(r, 20));
    });
    const containerEl = container.querySelector('[data-node-container="tgt"]')!;
    expect(containerEl.getAttribute('data-preview')).toBe('true');
  });

  it('reverts to real layout on rejection (canAccept=false)', async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { maxItems: 1 } },
        id: asNodeId('tgt'),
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
        id: asNodeId('occupant'),
        parentId: asNodeId('tgt'),
      }),
    );
    store.showNode(asNodeId('src'));
    store.showNode(asNodeId('occupant'));
    let controller: ReturnType<typeof useDragController> | null = null;
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
          <DragProvider>
            <Handle
              onReady={(c) => {
                controller = c;
              }}
            />
            <Container
              parentId={asNodeId('tgt')}
              viewport={{ w: 200, h: 200 }}
              chrome={(args) => <div data-testid={`chrome-${args.node.id}`} />}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const tgtElPre = container.querySelector('[data-node-container="tgt"]')!;
    tgtElPre.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 200,
        bottom: 200,
        width: 200,
        height: 200,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    await act(async () => {
      controller!.tryBegin(asNodeId('src'));
      controller!.updateHoverByPoint(50, 50);
      await new Promise((r) => setTimeout(r, 20));
    });
    const tgtEl = container.querySelector('[data-node-container="tgt"]')!;
    expect(tgtEl.getAttribute('data-drop-rejected')).toBe('true');
    expect(tgtEl.getAttribute('data-preview')).not.toBe('true');
  });

  it("suppresses the source's chrome during preview (rendered as ghost only)", async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('tgt'),
      }),
    );
    // Source is already a child of tgt — same-parent preview.
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('src'),
        parentId: asNodeId('tgt'),
        meta: { title: 'S' },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('tgt'),
      }),
    );
    store.showNode(asNodeId('src'));
    store.showNode(asNodeId('a'));
    let controller: ReturnType<typeof useDragController> | null = null;
    const { queryByTestId, container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ stack: stripStrategy }}>
          <DragProvider>
            <Handle
              onReady={(c) => {
                controller = c;
              }}
            />
            <Container
              parentId={asNodeId('tgt')}
              viewport={{ w: 200, h: 600 }}
              chrome={(args) => <div data-testid={`chrome-${args.node.id}`} />}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const tgtElPre = container.querySelector('[data-node-container="tgt"]')!;
    tgtElPre.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 200,
        bottom: 600,
        width: 200,
        height: 600,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    await act(async () => {
      controller!.tryBegin(asNodeId('src'));
      controller!.updateHoverByPoint(50, 500);
      await new Promise((r) => setTimeout(r, 20));
    });
    // Source's chrome is rendered (so DragHandle pointer capture survives)
    // but visually hidden via its wrapper. The data-preview-source attribute
    // marks the wrapper.
    expect(queryByTestId('chrome-src')).not.toBeNull();
    expect(queryByTestId('chrome-a')).not.toBeNull();
    const previewWrapper = container.querySelector('[data-preview-source="true"]');
    expect(previewWrapper).not.toBeNull();
    expect((previewWrapper as HTMLElement).style.opacity).toBe('0');
  });
});

describe('Container — preview cursor', () => {
  it('hands the strategy the cursor in scrolled content space', async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols: 2 } },
        id: asNodeId('tgt'),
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
        id: asNodeId('a'),
        parentId: asNodeId('tgt'),
      }),
    );
    store.showNode(asNodeId('src'));
    store.showNode(asNodeId('a'));

    const spy = vi.spyOn(gridStrategy, 'layout');
    let controller: ReturnType<typeof useDragController> | null = null;
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy, stack: stripStrategy }}>
          <DragProvider>
            <Handle
              onReady={(c) => {
                controller = c;
              }}
            />
            <Container
              parentId={asNodeId('tgt')}
              viewport={{ w: 200, h: 200 }}
              chrome={(args) => <div data-testid={`chrome-${args.node.id}`} />}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const tgtElPre = container.querySelector('[data-node-container="tgt"]')!;
    tgtElPre.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 200,
        bottom: 200,
        width: 200,
        height: 200,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    (tgtElPre as HTMLElement).scrollTop = 100;
    await act(async () => {
      controller!.tryBegin(asNodeId('src'));
      controller!.updateHoverByPoint(50, 50);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(spy.mock.lastCall?.[0].preview?.cursor).toEqual({ x: 50, y: 150 });
    spy.mockRestore();
  });
});

it('reports the tab the stack lays out during a same-stack insert preview', async () => {
  const parent = asNodeId('stack');
  const store = new Store();
  store.registerNode(
    createNode({ id: parent, kind: 'group', container: { strategyId: 'stack', config: {} } }),
  );
  store.showNode(parent);
  for (const id of [asNodeId('a'), asNodeId('b')]) {
    store.registerNode(createNode({ id, kind: 'panel', parentId: parent }));
    store.showNode(id);
  }
  let c!: ReturnType<typeof useDragController>;
  function Selection() {
    return <output data-testid="selected-tab">{useStack(parent).activeId}</output>;
  }
  const { container, getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ stack: stackStrategy as never }}>
        <DragProvider dragOverlay={null}>
          <Handle
            onReady={(ctrl) => {
              c = ctrl;
            }}
          />
          <Container
            parentId={parent}
            viewport={{ w: 200, h: 100 }}
            chrome={() => null}
            overlay={<Selection />}
            dropIntent={() => ({ kind: 'insert', index: 0 })}
          />
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const box = container.querySelector('[data-node-container="stack"]');
  if (!box) throw new Error('Expected a stack layout');
  box.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
  expect(getByTestId('selected-tab').textContent).toBe('a');
  await act(async () => {
    expect(c.tryBegin(asNodeId('b'))).toBe(true);
    c.updateHoverByPoint(50, 50);
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
  expect(c.state()?.hover).toMatchObject({ targetId: parent, accepted: true, insertIndex: 0 });
  expect(container.querySelector('[data-node="b"]')).not.toBeNull();
  expect(container.querySelector('[data-node="a"]')).toBeNull();
  expect(getByTestId('selected-tab').textContent).toBe('b');
  expect(store.getContainerView(parent)?.childOrder).toEqual(['a', 'b']);
  act(() => c.cancel());
  expect(getByTestId('selected-tab').textContent).toBe('a');
});
