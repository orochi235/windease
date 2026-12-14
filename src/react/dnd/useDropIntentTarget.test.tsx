import { act, cleanup, render } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { asNodeId, createNode, type DragController, Store } from '../../index.js';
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
}

function Fixture({
  preview,
  observe,
  retarget,
  capture,
  flow = false,
}: {
  preview: boolean;
  observe: (ctx: DropIntentContext) => void;
  retarget: boolean;
  capture: (controller: DragController) => void;
  flow?: boolean;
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
      ? { isFlow: true }
      : {
          dropIntent: (ctx: DropIntentContext) => {
            observe(ctx);
            return { kind: 'insert', index: 0 };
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
