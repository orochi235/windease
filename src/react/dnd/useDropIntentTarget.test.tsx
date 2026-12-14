import { act, cleanup, render } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { asNodeId, createNode, type DragController, type DropIntent, Store } from '../../index.js';
import { Provider } from '../Provider.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { type DropIntentContext, useDropIntentTarget } from './useDropIntentTarget.js';

const Z = asNodeId('z');
const SOURCE = asNodeId('source');
const HEADER = asNodeId('header');
const BODY = asNodeId('body');

function storeWithNodes() {
  const store = new Store();
  store.registerNode(
    createNode({ kind: 'zone', id: Z, container: { strategyId: 'strip', config: {} } }),
  );
  for (const id of [Z, SOURCE, HEADER, BODY]) {
    if (id !== Z) store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
  }
  return store;
}

function bounds(el: Element, top: number, width: number, height: number): void {
  el.getBoundingClientRect = () => new DOMRect(0, top, width, height);
  // These fixtures have no borders or scrollbars, so the client viewport
  // matches the synthetic bounding box.
  Object.defineProperties(el, {
    clientWidth: { configurable: true, value: width },
    clientHeight: { configurable: true, value: height },
  });
}

function Fixture({
  preview,
  observe,
  retarget,
  capture,
  flow = false,
  resolve,
  cellAt,
}: {
  preview: boolean;
  observe: (ctx: DropIntentContext) => void;
  retarget: boolean;
  capture: (controller: DragController) => void;
  flow?: boolean;
  resolve?: (ctx: DropIntentContext) => DropIntent;
  cellAt?: (point: { x: number; y: number }) => { col: number; row: number };
}) {
  const target = useRef<HTMLDivElement>(null);
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    scrollRef.current = retarget ? outer.current : inner.current;
  }, [retarget]);
  useDropIntentTarget(Z, target, {
    scrollRef,
    edgeScroll: { maxRate: 0 },
    sticky: new Map([[HEADER, { y: 0 }]]),
    ...(flow
      ? { isFlow: true, axis: 'x' }
      : cellAt
        ? { cellAt }
        : {
            dropIntent: (ctx: DropIntentContext) => {
              observe(ctx);
              return resolve?.(ctx) ?? { kind: 'insert', index: 0 };
            },
          }),
  });
  capture(useDragController());
  return (
    <div ref={outer} data-testid="outer">
      <div ref={inner} data-testid="inner">
        <div
          dir={flow ? 'rtl' : undefined}
          data-testid="target"
          ref={target}
          data-node-container={Z}
          data-preview={preview || undefined}
        >
          <div data-testid="header" data-node={HEADER} />
          <div data-testid="body" data-node={BODY} />
        </div>
      </div>
    </div>
  );
}

async function sample(c: DragController, x: number, y: number) {
  await act(async () => {
    c.updateHoverByPoint(x, y);
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
}

afterEach(cleanup);

it('keeps original geometry across callback updates and reads live sticky positions when scrolled', async () => {
  const store = storeWithNodes();
  let c!: DragController;
  const first = vi.fn<(ctx: DropIntentContext) => void>();
  const next = vi.fn<(ctx: DropIntentContext) => void>();
  const tree = (preview: boolean, observe: (ctx: DropIntentContext) => void) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={preview}
          observe={observe}
          retarget={false}
        />
      </DragProvider>
    </Provider>
  );
  const { rerender, getByTestId } = render(tree(false, first));
  bounds(getByTestId('inner'), 0, 100, 150);
  bounds(getByTestId('target'), 0, 100, 300);
  bounds(getByTestId('header'), 0, 100, 20);
  bounds(getByTestId('body'), 80, 100, 40);
  Object.defineProperties(getByTestId('target'), {
    offsetWidth: { value: 100 },
    offsetHeight: { value: 300 },
  });
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 40, 30);
  expect(first).toHaveBeenCalled();
  rerender(tree(true, next));
  bounds(getByTestId('target'), -40, 100, 300);
  bounds(getByTestId('header'), 0, 100, 20);
  bounds(getByTestId('body'), 95, 100, 40);
  await sample(c, 40, 35);
  expect(next.mock.lastCall?.[0].rects.map(({ rect }) => rect.y)).toEqual([0, 40]);
  bounds(getByTestId('target'), -40, 200, 600);
  await sample(c, 40, 36);
  expect(next.mock.lastCall?.[0].rects).toMatchObject([
    { rect: { y: 0, h: 40 } },
    { rect: { y: 120, h: 80 } },
  ]);
});

it('clips the target against the element now assigned to the same scroll ref', async () => {
  const store = storeWithNodes();
  let c!: DragController;
  const tree = (retarget: boolean) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={false}
          observe={() => {}}
          retarget={retarget}
        />
      </DragProvider>
    </Provider>
  );
  const { rerender, getByTestId } = render(tree(false));
  bounds(getByTestId('outer'), 0, 100, 100);
  bounds(getByTestId('inner'), 0, 50, 100);
  bounds(getByTestId('target'), 0, 100, 100);
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 70, 30);
  expect(c.state()?.hover).toBeNull();
  rerender(tree(true));
  await sample(c, 70, 31);
  expect(c.state()?.hover?.targetId).toBe(Z);
});

it('inserts at the physical right edge of a right-to-left flow row', async () => {
  const store = storeWithNodes();
  let c!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          flow
        />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(getByTestId('target'), 0, 200, 100);
  getByTestId('header').getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 175, 20);
  expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  await sample(c, 25, 20);
  expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 2 });
});

it('returns the seam between rows when the cursor is in a wrapped cross-axis gap', async () => {
  const store = storeWithNodes();
  let c!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          flow
        />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('inner'), 0, 200, 150);
  bounds(getByTestId('target'), 0, 200, 150);
  getByTestId('header').getBoundingClientRect = () => new DOMRect(0, 0, 100, 40);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(0, 80, 100, 40);
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 5, 60);
  expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
});

it('passes the scrolled box content point to the grid cell resolver', async () => {
  const store = storeWithNodes();
  let c!: DragController;
  const cellAt = vi.fn((point: { x: number; y: number }) => ({
    col: 0,
    row: Math.floor(point.y / 50),
  }));
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          cellAt={cellAt}
        />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('inner'), 0, 100, 100);
  bounds(getByTestId('target'), 0, 100, 100);
  getByTestId('target').scrollTop = 100;
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 20, 15);
  expect(cellAt).toHaveBeenCalledWith({ x: 20, y: 115 }, SOURCE);
  expect(c.state()?.hover?.intent).toEqual({ kind: 'cell', cell: { col: 0, row: 2 } });
});

it('gives depth to a custom splitter and lets it take a nested stack handoff', async () => {
  const store = storeWithNodes();
  const nestedStack = asNodeId('stack');
  store.registerNode(
    createNode({ id: nestedStack, parentId: Z, container: { strategyId: 'stack', config: {} } }),
  );
  store.showNode(nestedStack);
  let c!: DragController;
  const observe = vi.fn<(ctx: DropIntentContext) => void>();
  const split = { kind: 'split', ontoId: HEADER, axis: 'y', edge: 'start' } as const;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={false}
          observe={observe}
          retarget={false}
          resolve={() => split}
        />
      </DragProvider>
    </Provider>,
  );
  for (const key of ['inner', 'target', 'header', 'body']) bounds(getByTestId(key), 0, 100, 100);
  getByTestId('header').style.zIndex = '11';
  act(() => {
    c.registerDropTarget(nestedStack, getByTestId('body'), { cedes: () => true });
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 20, 15);
  expect(observe.mock.lastCall?.[0].rects.find(({ id }) => id === HEADER)?.rect.z).toBe(11);
  expect(c.state()?.hover).toMatchObject({ targetId: Z, intent: split });
});
