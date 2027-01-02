import { act, cleanup, render, waitFor } from '@testing-library/react';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { SPLIT_PREVIEW } from '../../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../../dnd/edgeScroll.js';
import { elementFrame } from '../../element-frame.js';
import {
  asNodeId,
  ContainerHost,
  type ContainerLayout,
  createNode,
  type DragController,
  type DropIntent,
  floatingStrategy,
  gridStrategy,
  IDENTITY_VIEW,
  pageStrategy,
  resolveDropIntent,
  Store,
  stackStrategy,
  stripStrategy,
  swell,
  warp,
} from '../../index.js';
import { FakeClock } from '../../test-utils/fake-clock.js';
import { containerControl } from '../container-controls.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { DragProvider, useDragController } from './DragProvider.js';
import { type DropChild, flowAxis, gridFlow, seamInLines } from './flowSeams.js';
import {
  type DropIntentContext,
  type DropIntentTargetOptions,
  useDropIntentTarget,
} from './useDropIntentTarget.js';
import { previewInLayout, useDropPreview } from './useDropPreview.js';
import { useDropTarget } from './useDropTarget.js';

const Z = asNodeId('z');
const SOURCE = asNodeId('source');
const HEADER = asNodeId('header');
const BODY = asNodeId('body');
const THIRD = asNodeId('third');
const FOURTH = asNodeId('fourth');

function storeWithNodes(store = new Store()) {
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

function PreviewCursor({
  target,
  observe,
}: {
  target: RefObject<HTMLDivElement | null>;
  observe: (point: { x: number; y: number }) => void;
}) {
  const { preview } = useDropPreview(Z, 'none');
  useLayoutEffect(() => {
    if (preview) observe(previewInLayout(preview, target.current).cursor);
  }, [preview, observe, target]);
  return null;
}

function Fixture({
  preview,
  observe,
  retarget,
  capture,
  flow = false,
  flowOrder,
  resolve,
  cellAt,
  requireCell,
  readBaseLayout,
  strategyId,
  measureThird,
  measureFourth,
  stickyAxis = 'y',
  measureSource,
  previewCursor,
  useBuiltin = false,
  splitOnDrop,
  stackOnDrop,
  edgeScroll,
}: {
  preview: boolean;
  observe: (ctx: DropIntentContext) => void;
  retarget: boolean;
  capture: (controller: DragController) => void;
  flow?: boolean | 'inferred';
  flowOrder?: ReadonlyMap<ReturnType<typeof asNodeId>, number>;
  resolve?: (ctx: DropIntentContext) => DropIntent;
  cellAt?: DropIntentTargetOptions['cellAt'];
  requireCell?: boolean;
  readBaseLayout?: () => ContainerLayout;
  strategyId?: string;
  measureThird?: boolean;
  measureFourth?: boolean;
  stickyAxis?: 'x' | 'y' | false;
  measureSource?: boolean;
  previewCursor?: (point: { x: number; y: number }) => void;
  useBuiltin?: boolean;
  splitOnDrop?: boolean;
  stackOnDrop?: boolean;
  edgeScroll?: EdgeScrollOptions;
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
    edgeScroll: edgeScroll ?? { maxRate: 0 },
    sticky: stickyAxis ? new Map([[HEADER, { [stickyAxis]: 0 }]]) : undefined,
    readBaseLayout,
    strategyId,
    flowOrder,
    splitOnDrop,
    stackOnDrop,
    ...(flow
      ? { isFlow: true, ...(flow === true ? { axis: 'x' as const } : {}) }
      : cellAt
        ? { cellAt, requireCell }
        : {}),
    ...(resolve || (!flow && !cellAt && !useBuiltin)
      ? {
          dropIntent: (ctx: DropIntentContext) => {
            observe(ctx);
            return resolve?.(ctx) ?? { kind: 'insert', index: 0 };
          },
        }
      : {}),
  });
  capture(useDragController());
  return (
    <div ref={outer} data-testid="outer">
      {previewCursor && <PreviewCursor target={target} observe={previewCursor} />}
      <div ref={inner} data-testid="inner">
        <div
          dir={flow === true ? 'rtl' : undefined}
          data-testid="target"
          ref={target}
          data-node-container={Z}
          data-preview={preview || undefined}
        >
          <div data-testid="header" data-node={HEADER} />
          <div data-testid="body" data-node={BODY} />
          {measureThird && <div data-testid="third" data-node={THIRD} />}
          {measureFourth && <div data-testid="fourth" data-node={FOURTH} />}
          {measureSource && <div data-testid="source" data-node={SOURCE} />}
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

it('offers the displayed pane geometry until lifecycle dwell publishes its hide', async () => {
  const clock = new FakeClock();
  const store = storeWithNodes(new Store({ clock, throttle: { dwell: { lifecycle: 150 } } }));
  store.flushNow();
  let controller!: DragController;
  const observe = vi.fn<(ctx: DropIntentContext) => void>();
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={observe}
          retarget={false}
        />
      </DragProvider>
    </Provider>,
  );
  for (const id of ['inner', 'target', 'header', 'body']) bounds(getByTestId(id), 0, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
    store.hideNode(HEADER);
  });
  expect(store.getNode(HEADER)?.lifecycle.state).toBe('visible');
  expect(store.truth.getNode(HEADER)?.lifecycle.state).toBe('hidden');
  await sample(controller, 20, 20);
  expect(observe.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([HEADER, BODY]);
  act(() => clock.advance(150));
  await sample(controller, 21, 20);
  expect(observe.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([BODY]);
});

it('provides custom strip drop intent the geometric order after a pane is raised', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const observe = vi.fn<(ctx: DropIntentContext) => void>();
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={observe}
          retarget={false}
          strategyId="strip"
        />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(getByTestId('target'), 0, 200, 100);
  getByTestId('header').getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 20, 20);
  expect(observe.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([BODY, HEADER]);
});

it('inserts between the current grid children when their DOM order is stable', async () => {
  const store = storeWithNodes();
  store.registerNode(createNode({ kind: 'panel', id: THIRD, parentId: Z }));
  store.showNode(THIRD);
  store.reorderInParent(HEADER, 3);
  let controller!: DragController;
  function GridFixture() {
    controller = useDragController();
    const target = useRef<HTMLDivElement>(null);
    useDropIntentTarget(Z, target, { strategyId: 'grid' });
    return (
      <div ref={target} data-testid="target" data-node-container={Z}>
        <div data-testid="header" data-node={HEADER} />
        <div data-testid="body" data-node={BODY} />
        <div data-testid="third" data-node={THIRD} />
      </div>
    );
  }
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <GridFixture />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('target'), 0, 100, 220);
  bounds(getByTestId('header'), 120, 100, 40);
  bounds(getByTestId('body'), 0, 100, 40);
  bounds(getByTestId('third'), 60, 100, 40);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 50, 50);
  expect(controller.state()?.hover?.insertIndex).toBe(1);
});

it('gives a custom grid resolver the same layout order before and during preview', async () => {
  const store = storeWithNodes();
  store.reorderInParent(HEADER, 2);
  let controller!: DragController;
  const observe = vi.fn<(ctx: DropIntentContext) => void>();
  const readBaseLayout = (): ContainerLayout => ({
    placements: new Map([
      [BODY, { x: 0, y: 0, w: 100, h: 40, z: 0 }],
      [HEADER, { x: 0, y: 60, w: 100, h: 40, z: 0 }],
    ]),
    affordances: [],
    unplaced: [],
    isPreview: false,
    mode: 'placed',
    viewport: { w: 100, h: 120 },
    visible: { x: 0, y: 0, w: 0, h: 0 },
    view: IDENTITY_VIEW,
  });
  const tree = (preview: boolean) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            controller = ctl;
          }}
          preview={preview}
          retarget={false}
          observe={observe}
          strategyId="grid"
          readBaseLayout={readBaseLayout}
          resolve={({ rects, point, visibleIndex }) => {
            const intent = resolveDropIntent(rects, point, 'y', { band: 0.4 });
            return intent.kind === 'insert'
              ? { ...intent, index: visibleIndex(intent.index) }
              : intent;
          }}
        />
      </DragProvider>
    </Provider>
  );
  const { getByTestId, rerender } = render(tree(false));
  bounds(getByTestId('inner'), 0, 100, 120);
  bounds(getByTestId('target'), 0, 100, 120);
  bounds(getByTestId('body'), 0, 100, 40);
  bounds(getByTestId('header'), 60, 100, 40);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 50, 30);
  expect(observe.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([BODY, HEADER]);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  observe.mockClear();
  rerender(tree(true));
  await sample(controller, 50, 30);
  expect(observe.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([BODY, HEADER]);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
});

it.each([
  { flow: 'row', rotate: '', axis: 'x', descending: false },
  { flow: 'column', rotate: '', axis: 'y', descending: false },
  { flow: 'row', rotate: '90deg', axis: 'y', descending: false },
  { flow: 'column', rotate: '90deg', axis: 'x', descending: true },
])(
  'hands a custom resolver the main axis of a $flow grid turned "$rotate"',
  async ({ flow, rotate, axis, descending }) => {
    const store = storeWithNodes();
    store.setStrategy(Z, 'grid');
    store.updateContainerConfig(Z, { flow });
    let controller!: DragController;
    const observe = vi.fn<(ctx: DropIntentContext) => void>();
    const built = vi.fn<(intent: DropIntent) => void>();
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            retarget={false}
            observe={observe}
            strategyId="grid"
            resolve={({ resolve }) => {
              const intent = resolve({ split: true });
              built(intent);
              return intent;
            }}
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    target.style.rotate = rotate;
    for (const id of ['inner', 'target']) bounds(getByTestId(id), 0, 200, 200);
    Object.defineProperties(target, { offsetWidth: { value: 200 }, offsetHeight: { value: 200 } });
    const beside = axis === 'x';
    getByTestId('header').getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    getByTestId('body').getBoundingClientRect = () =>
      new DOMRect(beside ? 100 : 0, beside ? 0 : 100, 100, 100);
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    // The cross band of the first cell, at the start of the screen's cross axis.
    await sample(controller, beside ? 50 : 5, beside ? 5 : 50);
    expect(observe.mock.lastCall?.[0]).toMatchObject({ axis, descending });
    expect(built.mock.lastCall?.[0]).toMatchObject({ kind: 'split', axis: beside ? 'y' : 'x' });
  },
);

it('anchors the trailing half of a sticky strip pane before the pane it covers', async () => {
  const store = storeWithNodes();
  store.registerNode(createNode({ kind: 'panel', id: THIRD, parentId: Z }));
  store.showNode(THIRD);
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            controller = ctl;
          }}
          preview={false}
          retarget={false}
          observe={() => {}}
          strategyId="strip"
          stickyAxis="x"
          measureThird
          useBuiltin
        />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(getByTestId('target'), 0, 200, 100);
  bounds(getByTestId('header'), 0, 40, 100);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(-60, 0, 100, 100);
  getByTestId('third').getBoundingClientRect = () => new DOMRect(40, 0, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 30, 20);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
});

it('reads a grid’s frozen row apart from the row scrolled under it', async () => {
  const store = storeWithNodes();
  store.setStrategy(Z, 'grid');
  store.updateContainerConfig(Z, { gap: 20 });
  for (const id of [THIRD, FOURTH]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
  }
  let controller!: DragController;
  function GridFixture() {
    controller = useDragController();
    const target = useRef<HTMLDivElement>(null);
    useDropIntentTarget(Z, target, {
      strategyId: 'grid',
      sticky: new Map([HEADER, BODY].map((id) => [id, { y: 0 }])),
    });
    return (
      <div ref={target} data-testid="target" data-node-container={Z}>
        {[HEADER, BODY].map((id) => (
          <div key={id} data-testid={id} data-node={id} style={{ zIndex: 2 }} />
        ))}
        {[THIRD, FOURTH].map((id) => (
          <div key={id} data-testid={id} data-node={id} />
        ))}
      </div>
    );
  }
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <GridFixture />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('target'), 0, 220, 200);
  for (const [id, x, y] of [
    [HEADER, 0, 0],
    [BODY, 120, 0],
    [THIRD, 0, 50],
    [FOURTH, 120, 50],
  ] as const)
    getByTestId(id).getBoundingClientRect = () => new DOMRect(x, y, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  for (const [x, y, index] of [
    [200, 75, 2],
    [130, 75, 1],
    [110, 75, 1],
    [25, 125, 2],
    [110, 125, 3],
    [200, 125, 4],
  ] as const) {
    await sample(controller, x, y);
    expect(controller.state()?.hover?.insertIndex).toBe(index);
  }
});

it.each([
  'row',
  'column',
  'turned row',
  'row flow with a frozen column',
  'column flow with a frozen row',
] as const)(
  'keeps cell probes and insertion on a frozen %s over the source slot',
  async (track) => {
    const store = storeWithNodes();
    store.registerNode(createNode({ kind: 'panel', id: THIRD, parentId: Z }));
    store.showNode(THIRD);
    store.setStrategy(Z, 'grid');
    const column = track === 'column' || track === 'row flow with a frozen column';
    const mainTrack = track.includes('flow with');
    const turned = track === 'turned row';
    store.updateContainerConfig(Z, { gap: 20, flow: column !== mainTrack ? 'column' : 'row' });
    const held = column ? 'x' : 'y';
    const rect = (x: number, y: number) => ({
      x: column ? y : x,
      y: column ? x : y,
      w: 100,
      h: 100,
      z: 0,
    });
    const base: ContainerLayout = {
      placements: new Map([
        [HEADER, rect(0, 0)],
        [BODY, rect(120, 0)],
        [THIRD, rect(0, 50)],
      ]),
      sticky: new Map([
        [HEADER, { [held]: 0 }],
        [BODY, { [held]: 0 }],
      ]),
      affordances: [],
      unplaced: [],
      isPreview: false,
      mode: 'placed',
      viewport: { w: 220, h: 220 },
      visible: { x: 0, y: 0, w: 220, h: 220 },
      view: IDENTITY_VIEW,
    };
    const cellAt = vi.fn<NonNullable<DropIntentTargetOptions['cellAt']>>(() => null);
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            observe={() => {}}
            preview
            retarget={false}
            strategyId="grid"
            readBaseLayout={() => base}
            stickyAxis={false}
            cellAt={cellAt}
            measureThird
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    const scroller = getByTestId('inner');
    bounds(target, 0, 220, 220);
    bounds(scroller, 0, 220, 220);
    if (column) scroller.scrollLeft = 50;
    else scroller.scrollTop = 50;
    if (turned) {
      target.style.rotate = '90deg';
      Object.defineProperties(target, {
        offsetWidth: { value: 220 },
        offsetHeight: { value: 220 },
      });
    }
    const frame = elementFrame(target);
    const at = frame.toScreen({ ...rect(25, 75), w: 0, h: 0 });
    act(() => expect(controller.tryBegin(HEADER)).toBe(true));
    await sample(controller, at.x, at.y);
    const probe = cellAt.mock.lastCall;
    expect(probe?.[1]).toBe(HEADER);
    expect(probe?.[0].x).toBeCloseTo(25);
    expect(probe?.[0].y).toBeCloseTo(25);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  },
);

it.each(['row', 'column', 'turned row', 'oblique row'] as const)(
  'keeps cell probes and insertion on a frozen %s over a scrolling pane in a gutter',
  async (track) => {
    const store = storeWithNodes();
    store.registerNode(createNode({ kind: 'panel', id: THIRD, parentId: Z }));
    store.showNode(THIRD);
    store.setStrategy(Z, 'grid');
    const column = track === 'column';
    const angle = track === 'turned row' ? 90 : track === 'oblique row' ? 45 : 0;
    store.updateContainerConfig(Z, { gap: 20, flow: column ? 'column' : 'row' });
    const held = column ? 'x' : 'y';
    const rect = (x: number, y: number) => ({
      x: column ? y : x,
      y: column ? x : y,
      w: 100,
      h: 100,
      z: 0,
    });
    const base: ContainerLayout = {
      placements: new Map([
        [HEADER, rect(0, 0)],
        [BODY, rect(120, 0)],
        [THIRD, { ...rect(0, 50), [column ? 'h' : 'w']: 220 }],
      ]),
      sticky: new Map([
        [HEADER, { [held]: 0 }],
        [BODY, { [held]: 0 }],
      ]),
      affordances: [],
      unplaced: [],
      isPreview: false,
      mode: 'placed',
      viewport: { w: 220, h: 220 },
      visible: { x: 0, y: 0, w: 220, h: 220 },
      view: IDENTITY_VIEW,
    };
    const cellAt = vi.fn<NonNullable<DropIntentTargetOptions['cellAt']>>(() => null);
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            observe={() => {}}
            preview
            retarget={false}
            strategyId="grid"
            readBaseLayout={() => base}
            stickyAxis={false}
            cellAt={cellAt}
            measureThird
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    const scroller = getByTestId('inner');
    bounds(target, 0, 220, 220);
    bounds(scroller, 0, 220, 220);
    if (column) scroller.scrollLeft = 50;
    else scroller.scrollTop = 50;
    if (angle) {
      target.style.rotate = `${angle}deg`;
      if (angle === 45) bounds(target, 0, 220 * Math.SQRT2, 220 * Math.SQRT2);
      Object.defineProperties(target, {
        offsetWidth: { value: 220 },
        offsetHeight: { value: 220 },
      });
    }
    const frame = elementFrame(target);
    const at = frame.toScreen({ ...rect(110, 75), w: 0, h: 0 });
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, at.x, at.y);
    const probe = cellAt.mock.lastCall;
    expect(probe?.[1]).toBe(SOURCE);
    expect(probe?.[0].x).toBeCloseTo(column ? 25 : 110);
    expect(probe?.[0].y).toBeCloseTo(column ? 110 : 25);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  },
);

it.each(['configuration', 'sticky pane'] as const)(
  'resolves a placed strip from its resting sample while the %s changes',
  async (change) => {
    const clock = new FakeClock();
    const store = storeWithNodes(new Store({ clock, throttle: { notifyMs: 100 } }));
    const paged = change === 'configuration';
    const strategyId = paged ? 'paged-strip' : 'strip';
    store.setStrategy(Z, strategyId);
    store.updateContainerConfig(Z, paged ? { inner: { axis: 'x' } } : { axis: 'x' });
    store.flushNow();
    const rect = (x: number) => ({ x, y: 0, z: 0, w: 100, h: 100 });
    const readBaseLayout = (): ContainerLayout => ({
      placements: new Map([
        [HEADER, rect(paged ? 0 : 75)],
        [BODY, rect(paged ? 100 : 0)],
      ]),
      ...(!paged ? { sticky: new Map([[HEADER, { x: 0 }]]) } : {}),
      affordances: [],
      unplaced: [],
      isPreview: false,
      mode: 'placed',
      viewport: { w: 200, h: 100 },
      visible: { x: 0, y: 0, w: 200, h: 100 },
      view: IDENTITY_VIEW,
    });
    let controller!: DragController;
    const observe = vi.fn<(ctx: DropIntentContext) => void>();
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider
          strategies={{ 'paged-strip': pageStrategy(stripStrategy) as never }}
        >
          <DragProvider dragOverlay={null}>
            <Fixture
              capture={(value) => {
                controller = value;
              }}
              observe={observe}
              resolve={({ resolve }) => resolve()}
              preview={!paged}
              retarget={false}
              strategyId={strategyId}
              readBaseLayout={readBaseLayout}
              stickyAxis={false}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    for (const id of ['inner', 'target']) bounds(getByTestId(id), 0, 200, 100);
    act(() => {
      expect(controller.tryBegin(SOURCE)).toBe(true);
      if (paged) store.updateContainerConfig(Z, { inner: { axis: 'y' } });
    });
    await sample(controller, 25, 75);
    expect(observe.mock.lastCall?.[0].axis).toBe('x');
    expect(observe.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([HEADER, BODY]);
    if (paged) expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  },
);

it('rebuilds an active preview from the no-preview placements after resize or hidden children', async () => {
  const store = storeWithNodes();
  let c!: DragController;
  const observed = vi.fn<(ctx: DropIntentContext) => void>();
  const rect = (x: number, w: number) => ({ x, y: 0, w, h: 100, z: 0 });
  let placements = new Map([
    [HEADER, rect(0, 100)],
    [BODY, rect(100, 100)],
  ]);
  const readBaseLayout = (): ContainerLayout => ({
    placements,
    affordances: [],
    unplaced: [],
    isPreview: false,
    mode: 'placed',
    viewport: { w: 400, h: 100 },
    visible: { x: 0, y: 0, w: 0, h: 0 },
    view: IDENTITY_VIEW,
  });
  const tree = (preview: boolean) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={preview}
          observe={observed}
          retarget={false}
          readBaseLayout={readBaseLayout}
        />
      </DragProvider>
    </Provider>
  );
  const { rerender, getByTestId } = render(tree(false));
  const el = getByTestId('target');
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: 200 });
  bounds(getByTestId('inner'), 0, 400, 100);
  bounds(el, 0, 200, 100);
  bounds(getByTestId('header'), 0, 100, 100);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 20, 20);
  rerender(tree(true));
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: 400 });
  bounds(el, 0, 400, 100);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(300, 0, 100, 100);
  placements = new Map([
    [HEADER, rect(0, 200)],
    [BODY, rect(200, 200)],
  ]);
  await sample(c, 22, 20);
  expect(observed.mock.lastCall?.[0].rects).toEqual([
    { id: HEADER, rect: rect(0, 200) },
    { id: BODY, rect: rect(200, 200) },
  ]);

  act(() => store.reorderInParent(BODY, 0));
  placements = new Map([
    [BODY, rect(0, 200)],
    [HEADER, rect(200, 200)],
  ]);
  await sample(c, 23, 20);
  expect(observed.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([BODY, HEADER]);

  act(() => store.hideNode(HEADER));
  placements = new Map([[BODY, rect(0, 200)]]);
  await sample(c, 24, 20);
  expect(observed.mock.lastCall?.[0].rects).toEqual([{ id: BODY, rect: rect(0, 200) }]);
});

it('uses a resized base pane for the release seam while the preview is unchanged', async () => {
  const store = storeWithNodes();
  const from = asNodeId('from');
  store.registerNode(
    createNode({ kind: 'zone', id: from, container: { strategyId: 'strip', config: {} } }),
  );
  store.moveNode(SOURCE, from);
  let c!: DragController;
  const rect = (x: number, w: number) => ({ x, y: 0, w, h: 100, z: 0 });
  let width = 100;
  const readBaseLayout = (): ContainerLayout => ({
    placements: new Map([
      [HEADER, rect(0, width)],
      [BODY, rect(width, 400 - width)],
    ]),
    affordances: [],
    unplaced: [],
    isPreview: false,
    mode: 'placed',
    viewport: { w: 400, h: 100 },
    visible: { x: 0, y: 0, w: 0, h: 0 },
    view: IDENTITY_VIEW,
  });
  const tree = (preview: boolean) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={preview}
          observe={() => {}}
          retarget={false}
          resolve={({ rects, point }) => resolveDropIntent(rects, point, 'x')}
          readBaseLayout={readBaseLayout}
        />
      </DragProvider>
    </Provider>
  );
  const { rerender, getByTestId } = render(tree(false));
  bounds(getByTestId('inner'), 0, 400, 100);
  bounds(getByTestId('target'), 0, 400, 100);
  bounds(getByTestId('header'), 0, 100, 100);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(100, 0, 300, 100);
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 125, 25);
  expect(c.state()?.hover?.insertIndex).toBe(1);
  rerender(tree(true));
  await sample(c, 125, 26);
  expect(c.state()?.hover?.insertIndex).toBe(1);

  act(() => {
    width = 300;
    store.patchPlacement(HEADER, { size: { w: width } });
    c.drop({ x: 125, y: 26 });
  });
  expect(store.truth.getNode(Z)?.container?.childOrder).toEqual([SOURCE, HEADER, BODY]);
});

it('keeps concealed measurement wrappers out of custom drop geometry', async () => {
  const store = storeWithNodes();
  let c!: DragController;
  const observed = vi.fn<(ctx: DropIntentContext) => void>();
  const tree = (preview: boolean) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            c = ctl;
          }}
          preview={preview}
          observe={observed}
          retarget={false}
          readBaseLayout={() => ({
            placements: new Map([
              [HEADER, { x: 0, y: 0, w: 100, h: 100, z: 0 }],
              [BODY, { x: 0, y: 0, w: 100, h: 100, z: 0 }],
            ]),
            affordances: [],
            unplaced: [],
            isPreview: false,
            mode: 'placed',
            viewport: { w: 100, h: 100 },
            visible: { x: 0, y: 0, w: 0, h: 0 },
            view: IDENTITY_VIEW,
          })}
        />
      </DragProvider>
    </Provider>
  );
  const { getByTestId, rerender } = render(tree(false));
  for (const id of ['inner', 'target', 'header', 'body']) bounds(getByTestId(id), 0, 100, 100);
  getByTestId('body').setAttribute('aria-hidden', 'true');
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 20, 20);
  expect(observed.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([HEADER]);
  observed.mockClear();
  rerender(tree(true));
  await sample(c, 21, 20);
  expect(observed.mock.lastCall?.[0].rects.map(({ id }) => id)).toEqual([HEADER]);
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

it.each([
  { writingMode: 'horizontal-tb', direction: 'ltr', first: [25, 20], second: [75, 20] },
  { writingMode: 'vertical-rl', direction: 'rtl', first: [25, 75], second: [25, 25] },
])(
  'reads the direction of a $writingMode $direction flex row with one pane',
  async ({ writingMode, direction, first, second }) => {
    const store = storeWithNodes();
    const sourceZone = asNodeId('from');
    store.registerNode(
      createNode({ kind: 'zone', id: sourceZone, container: { strategyId: 'strip', config: {} } }),
    );
    store.moveNode(SOURCE, sourceZone);
    store.unregisterNode(BODY);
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
            flow="inferred"
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    target.style.display = 'flex';
    target.style.flexDirection = 'row';
    target.style.writingMode = writingMode;
    target.style.direction = direction;
    bounds(getByTestId('inner'), 0, 200, 100);
    bounds(target, 0, 200, 100);
    bounds(getByTestId('header'), 0, 100, 100);
    act(() => {
      expect(c.tryBegin(SOURCE)).toBe(true);
    });
    await sample(c, first[0]!, first[1]!);
    expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
    await sample(c, second[0]!, second[1]!);
    expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  },
);

it('uses the flex row’s main axis when the pointer is in cross-axis padding', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          flow="inferred"
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  Object.assign(target.style, { display: 'flex', flexWrap: 'nowrap' });
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(target, 0, 200, 100);
  getByTestId('header').getBoundingClientRect = () => new DOMRect(0, 0, 80, 35);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(120, 40, 80, 30);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });

  await sample(controller, 100, 90);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
});

it('uses the shared row of unequal, center-aligned grid children', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          flow="inferred"
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  target.style.display = 'grid';
  bounds(getByTestId('inner'), 0, 200, 300);
  bounds(target, 0, 200, 300);
  getByTestId('header').getBoundingClientRect = () => new DOMRect(0, 0, 100, 300);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(100, 140, 100, 20);

  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 190, 145);

  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 2 });
});

it.each([
  { css: { display: 'block', writingMode: 'vertical-rl' }, before: 80, after: 20 },
  { css: { display: 'grid', gridTemplateColumns: '100px 100px' }, before: 20, after: 80 },
])(
  'uses the CSS axis and direction next to a single $css.display child',
  async ({ css, before, after }) => {
    const store = storeWithNodes();
    store.unregisterNode(BODY);
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(ctl) => {
              controller = ctl;
            }}
            preview={false}
            retarget={false}
            observe={() => {}}
            flow="inferred"
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    Object.assign(target.style, css);
    bounds(getByTestId('inner'), 0, 200, 100);
    bounds(target, 0, 200, 100);
    bounds(getByTestId('header'), 0, 100, 100);
    act(() => {
      expect(controller.tryBegin(SOURCE)).toBe(true);
    });
    await sample(controller, before, 20);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
    await sample(controller, after, 20);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  },
);

it.each([
  {
    name: 'the gutter before a zero-height grid row',
    css: { display: 'grid', gridTemplateColumns: '150px 150px', rowGap: '20px' },
    boxes: [
      [0, 0, 150, 100],
      [150, 0, 150, 100],
      [0, 120, 150, 0],
    ],
    point: [25, 110],
    index: 2,
  },
  {
    name: 'side padding beside a single-track grid',
    css: { display: 'grid', gridTemplateColumns: '150px' },
    boxes: [
      [0, 0, 150, 60],
      [0, 60, 150, 60],
      [0, 120, 150, 60],
    ],
    point: [200, 80],
    index: 1,
  },
  {
    name: 'a full-width heading',
    css: { display: 'grid', gridTemplateRows: '80px 100px', gridTemplateColumns: '150px 150px' },
    boxes: [
      [0, 0, 300, 80],
      [0, 80, 150, 100],
      [150, 80, 150, 100],
    ],
    point: [155, 120],
    index: 2,
  },
  {
    name: 'the lower half of a multirow occupant',
    css: { display: 'grid', gridTemplateRows: '100px 100px', gridTemplateColumns: '150px 150px' },
    boxes: [
      [0, 0, 150, 200],
      [150, 0, 150, 100],
      [150, 100, 150, 100],
    ],
    point: [15, 135],
    index: 0,
  },
  {
    name: 'a pane spanning two rows of a placed grid',
    strategyId: 'grid',
    boxes: [
      [0, 0, 150, 200],
      [150, 0, 150, 100],
      [150, 100, 150, 100],
    ],
    point: [25, 150],
    index: 0,
  },
  {
    name: 'a placed grid row that no pane starts in',
    strategyId: 'grid',
    boxes: [
      [150, 0, 150, 60],
      [0, 0, 150, 130],
      [0, 140, 150, 60],
    ],
    point: [160, 100],
    index: 2,
    gap: 10,
  },
  {
    name: 'an empty placed grid row under the last pane beside a spanning one',
    strategyId: 'grid',
    boxes: [
      [0, 0, 150, 100],
      [150, 0, 150, 200],
      [0, 200, 150, 100],
    ],
    point: [25, 150],
    index: 1,
  },
  {
    name: 'a placed grid row that only a spanning pane starts in',
    strategyId: 'grid',
    boxes: [
      [0, 0, 150, 200],
      [150, 100, 150, 100],
      [0, 200, 150, 100],
    ],
    point: [125, 50],
    index: 1,
  },
  ...['grid', 'css'].flatMap((layout) =>
    [
      { point: [175, 105], index: 2 },
      { point: [175, 115], index: 2 },
      { point: [25, 110], index: 0 },
    ].map((sample) => ({
      name: `a pane spanning the ${layout} gutter at ${sample.point}`,
      strategyId: layout === 'grid' ? 'grid' : undefined,
      gap: layout === 'grid' ? 20 : undefined,
      css:
        layout === 'css'
          ? { display: 'grid', gridTemplateColumns: '150px 150px', rowGap: '20px' }
          : undefined,
      margins: undefined,
      positions: undefined,
      boxes: [
        [0, 0, 150, 220],
        [150, 0, 150, 100],
        [150, 120, 150, 100],
      ],
      viewportHeight: 220,
      ...sample,
    })),
  ),
  ...[
    { point: [70, 150], index: 2 },
    { point: [80, 150], index: 3 },
    { point: [160, 150], index: 0 },
  ].map((sample) => ({
    name: `a later pane beside a spanning first one at x=${sample.point[0]}`,
    css: { display: 'grid', gridTemplateRows: '100px 100px', gridTemplateColumns: '150px 150px' },
    boxes: [
      [150, 0, 150, 200],
      [0, 0, 150, 100],
      [0, 100, 150, 100],
    ],
    ...sample,
  })),
  {
    name: 'right-aligned grid columns',
    css: {
      display: 'grid',
      gridAutoFlow: 'column',
      gridTemplateRows: '100px 100px',
      gridTemplateColumns: '80px 80px',
      justifyContent: 'right',
    },
    boxes: [
      [160, 30, 40, 40],
      [160, 130, 40, 40],
      [240, 130, 40, 40],
    ],
    point: [210, 15],
    index: 0,
  },
  {
    name: 'blank trailing space after one right-to-left column',
    css: {
      display: 'grid',
      gridAutoFlow: 'column',
      direction: 'rtl',
      gridTemplateRows: '65px 65px 70px',
      gridTemplateColumns: '80px',
    },
    boxes: [
      [220, 0, 80, 65],
      [220, 65, 80, 65],
      [220, 130, 80, 70],
    ],
    point: [25, 25],
    index: 3,
  },
  ...[
    { point: [160, 50], index: 1 },
    { point: [240, 50], index: 2 },
  ].map((sample) => ({
    name: `two panes whose order runs through another row at x=${sample.point[0]}`,
    css: { display: 'grid', gridTemplateRows: '100px 100px', gridTemplateColumns: '150px 150px' },
    boxes: [
      [0, 0, 150, 100],
      [0, 100, 150, 100],
      [250, 0, 50, 100],
    ],
    ...sample,
  })),
  {
    name: 'a wrapped row separated by an ordinary flex item',
    css: { display: 'flex', flexWrap: 'wrap', flexDirection: 'row' },
    boxes: [
      [0, 0, 100, 50],
      [250, 50, 50, 50],
      [0, 100, 100, 50],
    ],
    point: [290, 25],
    index: 1,
  },
  {
    name: 'overlapping main-axis boxes on the nearer wrapped row',
    css: { display: 'flex', flexWrap: 'wrap', flexDirection: 'row', rowGap: '0px' },
    boxes: [
      [0, 0, 100, 50],
      [0, 100, 100, 100],
      [80, 100, 100, 30],
    ],
    point: [150, 85],
    index: 3,
  },
  {
    name: 'a reversed gutter before overlapping RTL panes',
    css: {
      display: 'flex',
      flexWrap: 'wrap',
      flexDirection: 'row',
      direction: 'rtl',
      rowGap: '20px',
    },
    boxes: [
      [200, 0, 100, 50],
      [100, 70, 200, 50],
      [150, 70, 50, 50],
    ],
    point: [240, 60],
    index: 1,
  },
  {
    name: 'start- and end-aligned cards on the same flex line',
    css: { display: 'flex', flexWrap: 'wrap', flexDirection: 'row' },
    boxes: [
      [0, 0, 150, 20],
      [150, 80, 150, 20],
      [0, 100, 150, 100],
    ],
    point: [290, 10],
    index: 1,
  },
  {
    name: 'start- and end-aligned cards on a reverse flex line',
    css: { display: 'flex', flexWrap: 'wrap-reverse', flexDirection: 'row' },
    boxes: [
      [0, 180, 150, 20],
      [150, 100, 150, 20],
      [0, 0, 150, 100],
    ],
    point: [290, 190],
    index: 1,
  },
  {
    name: 'the second flex line after its translate overlaps the first',
    css: { display: 'flex', flexWrap: 'wrap' },
    boxes: [
      [0, 0, 100, 80],
      [100, 0, 100, 80],
      [0, 60, 100, 80],
    ],
    point: [25, 130],
    index: 2,
  },
  {
    name: 'empty space in a stretched flex line with centered cards',
    css: { display: 'flex', flexWrap: 'wrap', alignContent: 'stretch', alignItems: 'center' },
    boxes: [
      [0, 35, 100, 30],
      [100, 35, 100, 30],
      [0, 135, 100, 30],
    ],
    point: [25, 80],
    index: 0,
  },
  {
    name: 'the declared gutter between two lines',
    css: { display: 'flex', flexWrap: 'wrap', rowGap: '20px' },
    boxes: [
      [0, 0, 150, 90],
      [150, 0, 150, 90],
      [0, 110, 150, 90],
    ],
    point: [25, 95],
    index: 2,
  },
  {
    name: 'space between two lines that no gap declares',
    css: { display: 'flex', flexWrap: 'wrap', rowGap: '0px' },
    boxes: [
      [0, 0, 150, 90],
      [150, 0, 150, 90],
      [0, 110, 150, 90],
    ],
    point: [25, 95],
    index: 0,
  },
  {
    name: 'a multirow occupant',
    css: { display: 'grid', gridTemplateRows: '100px 100px', gridTemplateColumns: '150px 150px' },
    boxes: [
      [0, 0, 150, 200],
      [150, 0, 150, 100],
      [150, 100, 150, 100],
    ],
    point: [155, 120],
    index: 2,
  },
  {
    name: 'two aligned cards in one row',
    css: { display: 'grid', gridTemplateRows: '120px 80px', gridTemplateColumns: '150px 150px' },
    boxes: [
      [0, 0, 150, 30],
      [150, 90, 150, 30],
      [0, 120, 150, 80],
    ],
    point: [260, 10],
    index: 1,
  },
  {
    name: 'an overflowing centered grid',
    css: {
      display: 'grid',
      gridTemplateRows: '100px 100px',
      gridTemplateColumns: '150px 150px',
      alignContent: 'center',
    },
    boxes: [
      [55, 5, 40, 40],
      [205, 5, 40, 40],
      [205, 105, 40, 40],
    ],
    point: [30, 80],
    index: 2,
    viewportHeight: 150,
  },
  {
    name: 'a percentage gap before the second grid row',
    css: {
      display: 'grid',
      gridTemplateRows: '100px 100px',
      gridTemplateColumns: '150px 150px',
      rowGap: '10%',
    },
    boxes: [
      [0, 0, 150, 100],
      [150, 0, 150, 100],
      [0, 140, 150, 100],
    ],
    point: [25, 115],
    index: 2,
    viewportHeight: 400,
  },
  {
    name: 'a block column beside an absolutely positioned pane',
    css: { display: 'block' },
    boxes: [
      [0, 0, 100, 100],
      [100, 0, 100, 100],
      [0, 100, 100, 100],
    ],
    positions: ['', 'absolute', ''],
    point: [75, 25],
    index: 0,
  },
  {
    name: 'offset block children',
    css: { display: 'block' },
    boxes: [
      [0, 0, 100, 40],
      [200, 40, 100, 40],
      [0, 80, 100, 40],
    ],
    point: [275, 50],
    index: 1,
  },
  {
    name: 'offset block children in vertical writing',
    css: { display: 'block', writingMode: 'vertical-lr' },
    boxes: [
      [0, 0, 40, 100],
      [40, 200, 40, 100],
      [80, 0, 40, 100],
    ],
    point: [50, 275],
    viewportHeight: 300,
    index: 1,
  },
  {
    name: 'inline children that wrap onto another line',
    css: { display: 'block' },
    boxes: [
      [0, 0, 100, 40],
      [100, 0, 100, 40],
      [0, 40, 100, 40],
    ],
    point: [175, 10],
    index: 2,
  },
  {
    name: 'a wrapped flex line whose margins use the available room',
    css: { display: 'flex', flexWrap: 'wrap' },
    boxes: [
      [60, 0, 100, 50],
      [180, 80, 100, 50],
      [0, 160, 300, 40],
    ],
    margins: [60, 180, 0],
    point: [50, 100],
    index: 1,
  },
  {
    name: 'an auto-aligned card on a wrapped line',
    css: { display: 'flex', flexWrap: 'wrap', columnGap: '40px' },
    boxes: [
      [0, 0, 60, 50],
      [100, 0, 70, 50],
      [200, 80, 100, 50],
    ],
    point: [25, 100],
    index: 2,
  },
])(
  'preserves the flow seam around $name',
  async ({ css, strategyId, boxes, point, index, margins, viewportHeight, gap, positions }) => {
    const store = storeWithNodes();
    if (gap) {
      store.setStrategy(Z, 'grid');
      store.updateContainerConfig(Z, { gap });
    }
    store.registerNode(createNode({ kind: 'panel', id: THIRD, parentId: Z }));
    store.showNode(THIRD);
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            retarget={false}
            observe={() => {}}
            flow={css ? 'inferred' : false}
            {...(strategyId === undefined ? {} : { strategyId })}
            useBuiltin
            measureThird
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    Object.assign(target.style, css);
    bounds(getByTestId('inner'), 0, 300, viewportHeight ?? 200);
    bounds(target, 0, 300, viewportHeight ?? 200);
    for (const [i, id] of ['header', 'body', 'third'].entries()) {
      const element = getByTestId(id);
      element.getBoundingClientRect = () => new DOMRect(...boxes[i]!);
      if (margins) element.style.marginLeft = `${margins[i]}px`;
      if (positions) element.style.position = positions[i]!;
    }
    act(() => {
      expect(controller.tryBegin(SOURCE)).toBe(true);
    });
    await sample(controller, point[0]!, point[1]!);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index });
  },
);

it('supplies the target default when a second view disables split previews', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          flow="inferred"
          splitOnDrop
        />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(getByTestId('target'), 0, 200, 100);
  bounds(getByTestId('header'), 0, 100, 100);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
  const off = controller.registerSplitPreview(Z, 'none');
  try {
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, 50, 95);
    const intent = controller.state()?.hover?.intent;
    expect(intent?.kind).toBe('split');
    expect(intent?.kind === 'split' && intent[SPLIT_PREVIEW]).toBe('layout');
  } finally {
    off();
  }
});

it.each([
  { cssScale: '-1 1', point: { x: 2, y: 30 }, expected: { kind: 'insert', index: 2 } },
  {
    cssScale: '-1 1',
    custom: true,
    point: { x: 2, y: 30 },
    expected: { kind: 'insert', index: 2 },
  },
  {
    cssScale: '1 -1',
    point: { x: 55, y: 5 },
    expected: { kind: 'split', ontoId: HEADER, axis: 'y', edge: 'end', [SPLIT_PREVIEW]: 'layout' },
  },
  {
    cssScale: '1 -1',
    custom: true,
    point: { x: 55, y: 5 },
    expected: { kind: 'split', ontoId: HEADER, axis: 'y', edge: 'end', [SPLIT_PREVIEW]: 'layout' },
  },
])(
  'uses layout direction for a $cssScale reflection (custom $custom)',
  async ({ cssScale, point, expected, custom }) => {
    const store = storeWithNodes();
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            observe={() => {}}
            retarget={false}
            useBuiltin={!custom}
            {...(custom
              ? {
                  resolve: ({ rects, point, axis, descending }: DropIntentContext) =>
                    resolveDropIntent(rects, point, axis, { split: true, descending }),
                }
              : {})}
            splitOnDrop
            strategyId="strip"
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    target.style.scale = cssScale;
    bounds(getByTestId('inner'), 0, 200, 100);
    bounds(target, 0, 200, 100);
    Object.defineProperties(target, { offsetWidth: { value: 200 }, offsetHeight: { value: 100 } });
    const reflectedX = cssScale === '-1 1';
    getByTestId('header').getBoundingClientRect = () =>
      new DOMRect(reflectedX ? 100 : 5, 0, 95, 100);
    getByTestId('body').getBoundingClientRect = () => new DOMRect(reflectedX ? 5 : 100, 0, 95, 100);

    act(() => {
      expect(controller.tryBegin(SOURCE)).toBe(true);
    });
    await sample(controller, point.x, point.y);

    expect(controller.state()?.hover?.intent).toEqual(expected);
  },
);

it('resolves stack and split bands on a pane spanning an empty grid track', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          flow="inferred"
          stackOnDrop
          splitOnDrop
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  Object.assign(target.style, {
    display: 'grid',
    gridTemplateRows: '100px 100px',
    gridTemplateColumns: '150px 150px',
  });
  bounds(getByTestId('inner'), 0, 300, 200);
  bounds(target, 0, 300, 200);
  bounds(getByTestId('header'), 0, 150, 200);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(150, 0, 150, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });

  await sample(controller, 15, 130);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  await sample(controller, 75, 130);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'stack', ontoId: HEADER });
  await sample(controller, 75, 193);
  expect(controller.state()?.hover?.intent).toEqual({
    kind: 'split',
    ontoId: HEADER,
    axis: 'y',
    edge: 'end',
    [SPLIT_PREVIEW]: 'layout',
  });
});

it('leaves a CSS-hidden pane out of flow geometry and anchors the seam to the drawn pane', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const { getByTestId, rerender } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          flow="inferred"
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(target, 0, 200, 100);
  bounds(getByTestId('header'), 0, 100, 50);
  getByTestId('body').style.display = 'none';
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 30, 80);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });

  const rects = vi.fn();
  rerender(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={rects}
          retarget={false}
        />
      </DragProvider>
    </Provider>,
  );
  await sample(controller, 30, 80);
  expect(rects.mock.lastCall?.[0].rects.map(({ id }: { id: string }) => id)).toEqual([HEADER]);
});

it('uses a paged strip’s inner axis to distinguish horizontal seams', async () => {
  const store = storeWithNodes();
  store.setStrategy(Z, 'paged');
  store.updateContainerConfig(Z, { inner: { axis: 'x' } });
  const strategies = { paged: pageStrategy(stripStrategy) as never };
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={strategies}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            observe={() => {}}
            retarget={false}
            strategyId="paged"
            useBuiltin
          />
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(getByTestId('target'), 0, 200, 100);
  bounds(getByTestId('header'), 0, 100, 100);
  getByTestId('body').getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 15, 55);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  await sample(controller, 170, 55);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 2 });
});

it('refreshes a stationary offer when stackOnDrop changes', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const tree = (stackOnDrop: boolean) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          useBuiltin
          stackOnDrop={stackOnDrop}
        />
      </DragProvider>
    </Provider>
  );
  const { getByTestId, rerender } = render(tree(true));
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(getByTestId('target'), 0, 200, 100);
  bounds(getByTestId('header'), 0, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 50, 50);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'stack', ontoId: HEADER });
  rerender(tree(false));
  await waitFor(() => expect(controller.state()?.hover?.intent?.kind).toBe('insert'));
});

it('refreshes a stationary offer when its custom resolver changes', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const tree = (resolve: () => DropIntent) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(c) => {
            controller = c;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          resolve={resolve}
        />
      </DragProvider>
    </Provider>
  );
  const { getByTestId, rerender } = render(tree(() => ({ kind: 'insert', index: 0 })));
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(getByTestId('target'), 0, 200, 100);
  bounds(getByTestId('header'), 0, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 20, 30);
  expect(controller.state()?.hover?.accepted).toBe(true);

  rerender(tree(() => ({ kind: 'reject' })));

  await waitFor(() =>
    expect(controller.state()?.hover).toMatchObject({
      accepted: false,
      intent: { kind: 'reject' },
    }),
  );
});

it('uses a wrapped flex row’s declared axis when every pane fills its line', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          observe={() => {}}
          retarget={false}
          flow="inferred"
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  Object.assign(target.style, { display: 'flex', flexWrap: 'wrap' });
  bounds(getByTestId('inner'), 0, 100, 200);
  bounds(target, 0, 100, 200);
  bounds(getByTestId('header'), 0, 100, 100);
  bounds(getByTestId('body'), 100, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 75, 45);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
});

it.each([false, true])(
  'groups a CSS-reordered short pane with its tall neighbor (reverse: %s)',
  (reverse) => {
    const tall: DropChild = {
      id: HEADER,
      rect: { x: reverse ? 0 : 100, y: 0, w: 100, h: 100, z: 0 } as DropChild['rect'],
      flowInline: false,
    };
    const short: DropChild = {
      id: BODY,
      rect: { x: reverse ? 100 : 0, y: 0, w: 100, h: 30, z: 0 } as DropChild['rect'],
      flowInline: false,
    };
    expect(
      seamInLines([tall, short], undefined, { x: reverse ? 125 : 75, y: 70 }, 'x', {
        oneLine: false,
        gutter: 0,
        spanningGutter: 0,
        descending: reverse,
        backwards: false,
      }),
    ).toBe(2);
  },
);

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

it.each([false, true])(
  'uses the active wrapped row when customizing bands, RTL=%s',
  async (rtl) => {
    const store = storeWithNodes();
    for (const id of [THIRD, FOURTH]) {
      store.registerNode(createNode({ id, parentId: Z }));
      store.showNode(id);
    }
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            observe={() => {}}
            retarget={false}
            flow="inferred"
            measureThird
            measureFourth
            resolve={({ resolve }) => resolve({ split: true, band: 0.4 })}
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    Object.assign(target.style, {
      display: 'flex',
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: '20px',
      direction: rtl ? 'rtl' : 'ltr',
    });
    bounds(getByTestId('inner'), 0, 180, 200);
    bounds(target, 0, 180, 200);
    const first = rtl ? 100 : 0;
    const second = rtl ? 0 : 100;
    getByTestId('header').getBoundingClientRect = () => new DOMRect(first, 0, 80, 70);
    getByTestId('body').getBoundingClientRect = () => new DOMRect(second, 0, 80, 70);
    getByTestId('third').getBoundingClientRect = () => new DOMRect(first, 100, 80, 70);
    getByTestId('fourth').getBoundingClientRect = () => new DOMRect(second, 100, 80, 70);
    act(() => {
      expect(controller.tryBegin(SOURCE)).toBe(true);
    });

    await sample(controller, 90, 130);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 3 });
    await sample(controller, first + 40, 125);
    expect(controller.state()?.hover?.intent).toEqual({
      kind: 'split',
      ontoId: THIRD,
      axis: 'y',
      edge: 'start',
      [SPLIT_PREVIEW]: 'layout',
    });
  },
);

it.each([
  { reverse: false, shortY: 0, sourceY: 130, point: { x: 25, y: 70 } },
  { reverse: true, shortY: 100, sourceY: 0, point: { x: 25, y: 70 } },
])(
  'resolves wrapped tracks as a whole, including reverse flow ($reverse)',
  async ({ reverse, shortY, sourceY, point }) => {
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
            measureSource
          />
        </DragProvider>
      </Provider>,
    );
    bounds(getByTestId('inner'), 0, 200, 230);
    const target = getByTestId('target');
    bounds(target, 0, 200, 230);
    if (reverse) Object.assign(target.style, { display: 'flex', flexWrap: 'wrap-reverse' });
    getByTestId('header').getBoundingClientRect = () =>
      new DOMRect(100, shortY, 100, reverse ? 40 : 100);
    getByTestId('body').getBoundingClientRect = () => new DOMRect(0, shortY, 100, 40);
    getByTestId('source').getBoundingClientRect = () => new DOMRect(100, sourceY, 100, 40);
    act(() => {
      expect(c.tryBegin(SOURCE)).toBe(true);
    });
    await sample(c, point.x, point.y);
    expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 2 });
  },
);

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

it('uses the same turned and scrolled content point for grid cells and previews', async () => {
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      readonly a = 0;
      readonly b = 1;
      readonly c = -1;
      readonly d = 0;
    },
  );
  try {
    const store = storeWithNodes();
    let c!: DragController;
    const cellAt = vi.fn((point: { x: number; y: number }) => ({
      col: Math.floor(point.x / 50),
      row: Math.floor(point.y / 50),
    }));
    const previewCursor = vi.fn();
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
            previewCursor={previewCursor}
          />
        </DragProvider>
      </Provider>,
    );
    const inner = getByTestId('inner');
    const target = getByTestId('target');
    inner.style.transform = 'matrix(0, 1, -1, 0, 0, 0)';
    bounds(inner, 0, 400, 400);
    Object.defineProperties(inner, { offsetWidth: { value: 400 }, offsetHeight: { value: 400 } });
    bounds(target, 20, 120, 240);
    target.getBoundingClientRect = () => new DOMRect(10, 20, 120, 240);
    Object.defineProperties(target, {
      offsetWidth: { value: 240 },
      offsetHeight: { value: 120 },
      clientLeft: { value: 2 },
      clientTop: { value: 4 },
      clientWidth: { value: 238 },
      clientHeight: { value: 116 },
    });
    target.scrollLeft = 12;
    target.scrollTop = 24;
    act(() => {
      expect(c.tryBegin(SOURCE)).toBe(true);
    });
    await sample(c, 115, 40);
    expect(cellAt).toHaveBeenCalledWith({ x: 30, y: 35 }, SOURCE);
    expect(c.state()?.hover?.intent).toEqual({ kind: 'cell', cell: { col: 0, row: 0 } });
    expect(previewCursor).toHaveBeenLastCalledWith({ x: 30, y: 35 });
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([false, true])(
  'accepts ordinary strip drops with strict cell fitting (custom=%s)',
  async (custom) => {
    const store = storeWithNodes();
    const from = asNodeId('from');
    store.registerNode(
      createNode({ kind: 'zone', id: from, container: { strategyId: 'strip', config: {} } }),
    );
    store.moveNode(SOURCE, from);
    const host = new ContainerHost(store, Z, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 100, h: 100 });
    let controller!: DragController;
    try {
      const { getByTestId } = render(
        <Provider store={store}>
          <DragProvider dragOverlay={null}>
            <Fixture
              capture={(value) => {
                controller = value;
              }}
              preview={false}
              retarget={false}
              observe={() => {}}
              cellAt={(point, source) => host.cellAt(point, source)}
              requireCell
              {...(custom
                ? {
                    resolve: ({ cell, resolve }: DropIntentContext) =>
                      cell === null ? resolve() : { kind: 'reject' },
                  }
                : {})}
            />
          </DragProvider>
        </Provider>,
      );
      bounds(getByTestId('inner'), 0, 100, 100);
      bounds(getByTestId('target'), 0, 100, 100);
      act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
      await sample(controller, 20, 25);
      expect(controller.state()?.hover).toMatchObject({
        accepted: true,
        intent: { kind: 'insert' },
      });
    } finally {
      host.destroy();
    }
  },
);

it.each([
  { noCell: undefined, source: SOURCE },
  { noCell: null, source: SOURCE },
  { noCell: undefined, source: asNodeId('') },
])(
  'routes strict-fit drops when the cell probe returns $noCell for $source',
  async ({ noCell, source }) => {
    const store = storeWithNodes();
    const from = asNodeId('from');
    store.registerNode(
      createNode({ kind: 'zone', id: from, container: { strategyId: 'strip', config: {} } }),
    );
    if (source !== SOURCE) {
      store.registerNode(createNode({ id: source, parentId: Z }));
      store.showNode(source);
    }
    store.moveNode(source, from);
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
            cellAt={(point) => (point.y < 50 ? { col: 0, row: 0 } : noCell)}
            requireCell
          />
        </DragProvider>
      </Provider>,
    );
    bounds(getByTestId('inner'), 0, 100, 100);
    bounds(getByTestId('target'), 0, 100, 100);
    act(() => {
      expect(c.tryBegin(source)).toBe(true);
    });
    await sample(c, 20, 25);
    expect(c.state()?.hover).toMatchObject({ accepted: true, intent: { kind: 'cell' } });
    await sample(c, 20, 75);
    const accepted = noCell === null;
    expect(c.state()?.hover).toMatchObject({
      accepted,
      intent: { kind: accepted ? 'insert' : 'reject' },
    });
    act(() => c.drop());
    expect(store.truth.getNode(source)?.membership?.parentId).toBe(accepted ? Z : from);
  },
);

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

it.each([
  { strategyId: 'stack', innerSplits: false },
  { strategyId: 'stack', innerSplits: true },
  { strategyId: 'warped-stack', innerSplits: false },
])(
  'routes a nested $strategyId handoff to an outer custom target when innerSplits=$innerSplits',
  async ({ strategyId, innerSplits }) => {
    const store = storeWithNodes();
    const stack = asNodeId('stack');
    store.registerNode(
      createNode({ id: stack, parentId: Z, container: { strategyId, config: {} } }),
    );
    store.showNode(stack);
    store.moveNode(BODY, stack);
    let c!: DragController;
    const outer = { kind: 'split', ontoId: stack, axis: 'x', edge: 'start' } as const;
    const inner = { kind: 'split', ontoId: BODY, axis: 'y', edge: 'start' } as const;
    function Nested() {
      const outerRef = useRef<HTMLDivElement>(null);
      const innerRef = useRef<HTMLDivElement>(null);
      useDropTarget(Z, outerRef, { getDropIntent: () => outer });
      useDropIntentTarget(stack, innerRef, {
        strategyId,
        dropIntent: () => (innerSplits ? inner : { kind: 'insert', index: 0 }),
      });
      c = useDragController();
      return (
        <div ref={outerRef} data-testid="outer" data-node-container={Z}>
          <div ref={innerRef} data-testid="stack" data-node={stack} data-node-container={stack}>
            <div data-testid="pane" data-node={BODY} />
          </div>
        </div>
      );
    }
    const strategy = warp(stackStrategy, [swell({})]);
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider
          strategies={{ stack: stackStrategy as never, 'warped-stack': strategy as never }}
        >
          <DragProvider dragOverlay={null}>
            <Nested />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    for (const id of ['outer', 'stack', 'pane']) bounds(getByTestId(id), 0, 100, 100);
    act(() => {
      expect(c.tryBegin(SOURCE)).toBe(true);
    });
    await sample(c, 20, 20);
    expect(c.state()?.hover).toMatchObject({
      targetId: innerSplits ? stack : Z,
      intent: innerSplits ? inner : outer,
    });
    if (innerSplits) {
      getByTestId('stack').setAttribute('inert', '');
      await sample(c, 21, 20);
      expect(c.state()?.hover).toMatchObject({ targetId: Z, intent: outer });
    }
  },
);

it('keeps a drop in the middle of a nested stack, however near the outer split band', async () => {
  const store = storeWithNodes();
  const stack = asNodeId('stack');
  store.registerNode(
    createNode({ id: stack, parentId: Z, container: { strategyId: 'stack', config: {} } }),
  );
  store.showNode(stack);
  store.moveNode(BODY, stack);
  let c!: DragController;
  // The outer container asks for a split everywhere, as a large ancestor's
  // edge band does over the whole of a small pane beside its edge.
  const outer = { kind: 'split', ontoId: stack, axis: 'y', edge: 'end' } as const;
  function Nested() {
    const outerRef = useRef<HTMLDivElement>(null);
    const innerRef = useRef<HTMLDivElement>(null);
    useDropTarget(Z, outerRef, { getDropIntent: () => outer });
    useDropIntentTarget(stack, innerRef, { strategyId: 'stack' });
    c = useDragController();
    return (
      <div ref={outerRef} data-testid="outer" data-node-container={Z}>
        <div ref={innerRef} data-testid="stack" data-node={stack} data-node-container={stack}>
          <div data-testid="pane" data-node={BODY} />
        </div>
      </div>
    );
  }
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ stack: stackStrategy as never }}>
        <DragProvider dragOverlay={null}>
          <Nested />
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  for (const id of ['outer', 'stack', 'pane']) bounds(getByTestId(id), 0, 100, 100);
  act(() => {
    expect(c.tryBegin(SOURCE)).toBe(true);
  });
  await sample(c, 50, 50);
  expect(c.state()?.hover?.targetId).toBe(stack);
  await sample(c, 50, 90);
  expect(c.state()?.hover).toMatchObject({ targetId: Z, intent: outer });
});

it.each([30, 100, 150])(
  'finds ends and split bands on a placed strip turned %s degrees',
  async (angle) => {
    const store = storeWithNodes();
    store.updateContainerConfig(Z, { axis: 'x' });
    let controller!: DragController;
    const size = { w: 300, h: 100 };
    const base: ContainerLayout = {
      placements: new Map([
        [HEADER, { x: 0, y: 0, w: 100, h: 100, z: 0 }],
        [BODY, { x: 180, y: 0, w: 70, h: 100, z: 0 }],
      ]),
      affordances: [],
      unplaced: [],
      isPreview: false,
      mode: 'placed',
      viewport: size,
      visible: { ...size, x: 0, y: 0 },
      view: IDENTITY_VIEW,
    };
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            retarget={false}
            observe={() => {}}
            strategyId="strip"
            readBaseLayout={() => base}
            stickyAxis={false}
            useBuiltin
            splitOnDrop
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    target.style.rotate = `${angle}deg`;
    const radians = (angle * Math.PI) / 180;
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    const w = size.w * cos + size.h * sin;
    const h = size.w * sin + size.h * cos;
    bounds(target, 0, w, h);
    bounds(getByTestId('inner'), 0, w, h);
    Object.defineProperties(target, {
      offsetWidth: { value: size.w },
      offsetHeight: { value: size.h },
      clientWidth: { value: size.w },
      clientHeight: { value: size.h },
    });
    const frame = elementFrame(target);
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    for (const [x, index] of [
      [0, 0],
      [290, 2],
    ] as const) {
      const at = frame.toScreen({ x, y: 50, z: 0, w: 0, h: 0 });
      await sample(controller, at.x, at.y);
      expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index });
    }
    const edge = frame.toScreen({ x: 30, y: 95, z: 0, w: 0, h: 0 });
    await sample(controller, edge.x, edge.y);
    expect(controller.state()?.hover?.intent).toEqual({
      kind: 'split',
      ontoId: HEADER,
      axis: 'y',
      edge: 'end',
      [SPLIT_PREVIEW]: 'layout',
    });
  },
);

it.each(
  [30, 45, 100, 150].flatMap((angle) => ['flex', 'grid'].map((layout) => ({ angle, layout }))),
)('uses the local midpoint of a $layout pane turned $angle degrees', async ({ angle, layout }) => {
  const store = storeWithNodes();
  const placed = layout === 'grid';
  if (placed) store.setStrategy(Z, 'grid');
  const size = { w: 100, h: 200 };
  const base: ContainerLayout = {
    placements: new Map([
      [HEADER, { x: 0, y: 0, z: 0, w: 100, h: 100 }],
      [BODY, { x: 0, y: 100, z: 0, w: 100, h: 100 }],
    ]),
    affordances: [],
    unplaced: [],
    isPreview: false,
    mode: 'placed',
    viewport: size,
    visible: { ...size, x: 0, y: 0 },
    view: IDENTITY_VIEW,
  };
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          retarget={false}
          observe={() => {}}
          {...(placed
            ? { strategyId: 'grid', readBaseLayout: () => base, stickyAxis: false as const }
            : { flow: 'inferred' as const, stickyAxis: false as const })}
          splitOnDrop={!placed}
          stackOnDrop={!placed}
          useBuiltin
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  Object.assign(target.style, {
    rotate: `${angle}deg`,
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
  });
  const radians = (angle * Math.PI) / 180;
  const extent = 100 * (Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians)));
  bounds(target, 0, extent, 2 * extent);
  bounds(getByTestId('inner'), 0, extent, 2 * extent);
  Object.defineProperties(target, { offsetWidth: { value: 100 }, offsetHeight: { value: 200 } });
  const frame = elementFrame(target);
  for (const [name, y] of [
    ['header', 0],
    ['body', 100],
  ] as const) {
    const pane = getByTestId(name);
    Object.assign(pane.style, { width: '100px', height: '100px' });
    const box = frame.toScreen({ x: 0, y, z: 0, w: 100, h: 100 });
    pane.getBoundingClientRect = () => new DOMRect(box.x, box.y, box.w, box.h);
  }
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  if (!placed) {
    const edge = frame.toScreen({ x: 50, y: 5, z: 0, w: 0, h: 0 });
    await sample(controller, edge.x, edge.y);
    expect(controller.state()?.hover?.intent).toMatchObject({
      kind: 'split',
      ontoId: HEADER,
      axis: 'y',
      edge: 'start',
    });
    const center = frame.toScreen({ x: 50, y: 50, z: 0, w: 0, h: 0 });
    await sample(controller, center.x, center.y);
    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'stack', ontoId: HEADER });
    const outside = frame.toScreen({ x: -5, y: 50, z: 0, w: 0, h: 0 });
    await sample(controller, outside.x, outside.y);
    expect(controller.state()?.hover?.intent?.kind).toBe('insert');
    return;
  }
  const at = frame.toScreen({ x: 55, y: 90, z: 0, w: 0, h: 0 });
  await sample(controller, at.x, at.y);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
});

it.each(['strip', 'desktop'])(
  'reports the screen direction of a quarter-turned %s',
  async (strategyId) => {
    const store = storeWithNodes();
    store.setStrategy(Z, strategyId);
    const seen = vi.fn<(ctx: DropIntentContext) => void>();
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            retarget={false}
            observe={seen}
            strategyId={strategyId}
            resolve={({ rects, point, axis, descending }) =>
              resolveDropIntent(rects, point, axis, { descending, split: true })
            }
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    target.style.rotate = '90deg';
    bounds(getByTestId('inner'), 0, 100, 200);
    bounds(target, 0, 100, 200);
    bounds(getByTestId('header'), 0, 100, 100);
    bounds(getByTestId('body'), 100, 100, 100);
    act(() => {
      expect(controller.tryBegin(SOURCE)).toBe(true);
    });
    if (strategyId === 'desktop') {
      await sample(controller, 50, 105);
      expect(seen.mock.lastCall?.[0]).toMatchObject({ axis: 'x' });
      expect(controller.state()?.hover?.intent).toMatchObject({
        kind: 'split',
        ontoId: BODY,
        axis: 'x',
        edge: 'start',
      });
      return;
    }
    await sample(controller, 50, 20);
    expect(seen.mock.lastCall?.[0]).toMatchObject({ axis: 'y', descending: false });
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
    await sample(controller, 50, 185);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 2 });
    await sample(controller, 5, 150);
    expect(controller.state()?.hover?.intent).toMatchObject({
      kind: 'split',
      ontoId: BODY,
      axis: 'y',
    });
  },
);

it('refreshes a stationary flow offer after the committed CSS order changes', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const scene = (flowOrder: ReadonlyMap<ReturnType<typeof asNodeId>, number>) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          preview={false}
          retarget={false}
          observe={() => {}}
          flow="inferred"
          flowOrder={flowOrder}
        />
      </DragProvider>
    </Provider>
  );
  const normal = new Map([
    [HEADER, 0],
    [BODY, 1],
  ]);
  const reverse = new Map([
    [BODY, 0],
    [HEADER, 1],
  ]);
  const { getByTestId, rerender } = render(scene(normal));
  const target = getByTestId('target');
  target.style.display = 'flex';
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(target, 0, 200, 100);
  const header = getByTestId('header');
  const body = getByTestId('body');
  header.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  body.getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
  act(() => {
    expect(controller.tryBegin(SOURCE)).toBe(true);
  });
  await sample(controller, 20, 50);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  body.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  header.getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
  rerender(scene(reverse));
  await waitFor(() =>
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 }),
  );
});

it.each([false, true])(
  'keeps the wrapped stack target above a floating pane, displaced=%s',
  async (displaced) => {
    const store = storeWithNodes();
    const root = asNodeId('stack');
    const floatingStack = floatingStrategy(stackStrategy);
    store.registerNode(
      createNode({
        id: root,
        parentId: Z,
        container: { strategyId: 'floating-stack', config: {} },
      }),
    );
    store.showNode(root);
    store.moveNode(HEADER, root);
    store.moveNode(BODY, root);
    store.patchPlacement(BODY, { floating: true });
    let controller!: DragController;
    function Nested() {
      const outerRef = useRef<HTMLDivElement>(null);
      const innerRef = useRef<HTMLDivElement>(null);
      useDropTarget(Z, outerRef, {
        getDropIntent: () => ({
          kind: 'split',
          ontoId: root,
          axis: 'x',
          edge: 'start',
        }),
      });
      useDropIntentTarget(root, innerRef, {
        strategyId: 'floating-stack',
        readBaseLayout: () => ({
          placements: new Map([
            [HEADER, { x: 0, y: 0, w: 100, h: 100, z: 0 }],
            [BODY, { x: 0, y: 0, w: 100, h: 100, z: 10 }],
          ]),
          affordances: [],
          unplaced: [],
          isPreview: false,
          mode: 'placed',
          viewport: { w: 100, h: 100 },
          visible: { x: 0, y: 0, w: 0, h: 0 },
          view: IDENTITY_VIEW,
        }),
      });
      controller = useDragController();
      return (
        <div ref={outerRef} data-testid="outside">
          <div ref={innerRef} data-testid="stack" data-preview={displaced || undefined}>
            <div data-testid="tiled" data-node={HEADER} />
            <div data-testid="pane" data-node={BODY} style={{ zIndex: 10 }} />
          </div>
        </div>
      );
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ 'floating-stack': floatingStack as never }}>
          <DragProvider dragOverlay={null}>
            <Nested />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    for (const id of ['outside', 'stack', 'tiled', 'pane']) bounds(getByTestId(id), 0, 100, 100);
    act(() => {
      expect(controller.tryBegin(SOURCE)).toBe(true);
    });
    await sample(controller, 20, 20);
    expect(controller.state()?.hover).toMatchObject({ targetId: root });
  },
);

it.each([
  {
    name: 'collapsed auto-fit tracks',
    css: { display: 'grid', gridTemplateColumns: '300px 0px 0px', gridTemplateRows: '100px 100px' },
    boxes: [
      [0, 0, 300, 100],
      [0, 100, 300, 100],
    ],
    samples: [
      [150, 25, 0],
      [150, 75, 1],
    ],
  },
  {
    name: 'rows around an authored zero-height one',
    css: {
      display: 'grid',
      gridTemplateColumns: '150px 150px',
      gridTemplateRows: '40px 0px 40px',
      rowGap: '20px',
    },
    boxes: [
      [0, 80, 150, 40],
      [150, 80, 150, 40],
    ],
    samples: [
      [25, 110, 0],
      [125, 110, 1],
    ],
  },
  {
    name: 'a row after a collapsed auto-fit one',
    css: {
      display: 'grid',
      gridTemplateColumns: '150px 150px',
      gridTemplateRows: '40px 0px 40px',
      rowGap: '20px',
    },
    boxes: [
      [0, 0, 150, 40],
      [0, 60, 150, 40],
    ],
    samples: [[125, 75, 2]],
  },
  {
    name: 'both centered and already stretched flex lines',
    css: { display: 'flex', flexWrap: 'wrap', alignContent: 'stretch', alignItems: 'center' },
    firstStyle: { alignSelf: 'stretch' },
    boxes: [
      [0, 0, 300, 150],
      [0, 200, 300, 50],
    ],
    samples: [
      [275, 165, 1],
      [275, 185, 2],
    ],
  },
  {
    name: 'fixed-height flex items under default stretch alignment',
    css: { display: 'flex', flexWrap: 'wrap', alignContent: 'stretch' },
    boxes: [
      [0, 0, 300, 50],
      [0, 150, 300, 50],
    ],
    samples: [[275, 75, 1]],
  },
  {
    name: 'a fixed-height stretch item above a centered one',
    css: { display: 'flex', flexWrap: 'wrap', alignContent: 'stretch', alignItems: 'center' },
    firstStyle: { alignSelf: 'stretch' },
    boxes: [
      [0, 0, 300, 50],
      [0, 200, 300, 50],
    ],
    samples: [
      [25, 75, 0],
      [25, 175, 1],
    ],
  },
  {
    name: 'a fixed-height stretch item above an auto-sized one',
    css: { display: 'flex', flexWrap: 'wrap', alignContent: 'stretch' },
    boxes: [
      [0, 0, 300, 50],
      [0, 165, 300, 135],
    ],
    samples: [
      [275, 100, 1],
      [25, 100, 0],
      [275, 140, 2],
      [25, 140, 1],
    ],
  },
  {
    name: 'a fixed-height stretch item in a reversed wrap',
    css: { display: 'flex', flexWrap: 'wrap-reverse', alignContent: 'stretch' },
    firstStyle: { marginBottom: '10px' },
    boxes: [
      [0, 240, 300, 50],
      [0, 0, 300, 130],
    ],
    samples: [
      [25, 200, 0],
      [25, 160, 1],
    ],
  },
  {
    name: 'the vertical seams beside block children',
    css: { display: 'block' },
    boxes: [
      [0, 0, 180, 100],
      [0, 100, 180, 100],
    ],
    samples: [
      [250, 25, 0],
      [250, 75, 1],
      [250, 175, 2],
    ],
  },
  {
    name: 'index-based placed grid cells on the same row',
    strategyId: 'grid',
    boxes: [
      [0, 0, 140, 100],
      [160, 0, 140, 100],
    ],
    samples: [[150, 50, 1]],
  },
  {
    name: 'the screen direction of a quarter-turned flow row',
    css: { display: 'flex', rotate: '90deg' },
    boxes: [
      [0, 0, 100, 100],
      [0, 100, 100, 100],
    ],
    samples: [
      [50, 25, 0],
      [50, 100, 1],
      [50, 175, 2],
    ],
  },
])(
  'resolves insertion seams for $name',
  async ({ css, firstStyle, strategyId, boxes, samples }) => {
    const store = storeWithNodes();
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(ctl) => {
              controller = ctl;
            }}
            flow={css ? 'inferred' : false}
            observe={() => {}}
            preview={false}
            retarget={false}
            {...(strategyId === undefined ? {} : { strategyId })}
            useBuiltin
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    Object.assign(target.style, css);
    const turned = !!css?.rotate;
    const width = turned ? 100 : 300;
    bounds(target, 0, width, 300);
    bounds(getByTestId('inner'), 0, width, 300);
    if (turned)
      Object.defineProperties(target, {
        offsetWidth: { value: 300 },
        offsetHeight: { value: 100 },
        clientWidth: { value: 300 },
        clientHeight: { value: 100 },
      });
    for (const [i, id] of ['header', 'body'].entries()) {
      const element = getByTestId(id);
      element.getBoundingClientRect = () => new DOMRect(...boxes[i]!);
      if (i === 0) Object.assign(element.style, firstStyle);
    }
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    for (const [x, y, index] of samples) {
      await sample(controller, x!, y!);
      expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index });
    }
  },
);

it.each([
  {
    name: 'CSS order puts the first child on the second line',
    css: {},
    styles: [{ order: '3' }, { order: '2' }, { order: '1' }, { order: '4' }],
    // Lines: third, second | first, fourth.
    boxes: [
      [0, 40, 100, 40],
      [200, 0, 100, 40],
      [0, 0, 180, 40],
      [100, 40, 100, 40],
    ],
    samples: [
      [290, 20, 2],
      [10, 60, 0],
      [110, 60, 3],
      [190, 60, 4],
    ],
  },
  ...[
    { name: 'a row', css: {}, margin: 'marginBottom', y: [0, 60], at: [50, 110] },
    {
      name: 'a reversed wrap',
      css: { flexWrap: 'wrap-reverse' },
      margin: 'marginTop',
      y: [260, 200],
      at: [250, 190],
    },
  ].map(({ name, css, margin, y, at }) => ({
    name: `the pointer is in the item margins of ${name}`,
    css: { ...css, justifyContent: 'center' },
    styles: Array.from({ length: 4 }, () => ({ [margin]: '20px' })),
    boxes: [
      [50, y[0], 100, 40],
      [150, y[0], 100, 40],
      [50, y[1], 100, 40],
      [150, y[1], 100, 40],
    ],
    samples: [
      [20, at[0], 0],
      [280, at[0], 2],
      // Past the last line's panes is the end.
      [20, at[1], 4],
      [280, at[1], 4],
    ],
  })),
  {
    name: 'the pointer is in the item margins of a right-to-left column',
    css: { flexDirection: 'column', direction: 'rtl' },
    styles: Array.from({ length: 4 }, () => ({ marginLeft: '20px' })),
    boxes: [
      [260, 0, 40, 150],
      [260, 150, 40, 150],
      [200, 0, 40, 150],
      [200, 150, 40, 150],
    ],
    samples: [
      [250, 280, 2],
      [250, 20, 0],
      [190, 20, 4],
    ],
  },
  {
    name: 'the pointer is in the item margins of a quarter-turned row',
    // The local bottom margin falls to the left on screen.
    css: { rotate: '90deg' },
    styles: Array.from({ length: 4 }, () => ({ marginBottom: '20px' })),
    boxes: [
      [260, 0, 40, 150],
      [260, 150, 40, 150],
      [200, 0, 40, 150],
      [200, 150, 40, 150],
    ],
    samples: [
      [250, 280, 2],
      [250, 20, 0],
      [190, 20, 4],
    ],
  },
  {
    name: 'negative margins pull the second line over the first',
    css: {},
    styles: Array.from({ length: 4 }, () => ({ marginBottom: '-20px' })),
    boxes: [
      [0, 0, 150, 60],
      [150, 0, 150, 60],
      [0, 40, 150, 60],
      [150, 40, 150, 60],
    ],
    samples: [
      [290, 20, 2],
      [290, 50, 4],
      [10, 50, 2],
      // Past the last line, but still over the panes that hang out of it.
      [10, 95, 2],
    ],
  },
])('reads wrapped flex lines as CSS fills them when $name', async (fixture) => {
  const store = storeWithNodes();
  for (const id of [THIRD, FOURTH]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
  }
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            controller = ctl;
          }}
          flow="inferred"
          observe={() => {}}
          preview={false}
          retarget={false}
          measureThird
          measureFourth
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  const base = { display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start' };
  Object.assign(target.style, base, fixture.css);
  for (const id of ['inner', 'target']) bounds(getByTestId(id), 0, 300, 300);
  Object.defineProperties(target, { offsetWidth: { value: 300 }, offsetHeight: { value: 300 } });
  for (const [i, id] of ['header', 'body', 'third', 'fourth'].entries()) {
    const element = getByTestId(id);
    const [x, y, w, h] = fixture.boxes[i]!;
    element.getBoundingClientRect = () => new DOMRect(x, y, w, h);
    Object.assign(element.style, fixture.styles[i]);
  }
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  for (const [x, y, index] of fixture.samples) {
    await sample(controller, x!, y!);
    expect({ x, y, intent: controller.state()?.hover?.intent }).toEqual({
      x,
      y,
      intent: { kind: 'insert', index },
    });
  }
});

it.each([false, true])('uses the painted overlapping flex pane (hidden %s)', async (hidden) => {
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={storeWithNodes()}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            controller = ctl;
          }}
          flow="inferred"
          observe={() => {}}
          preview={false}
          retarget={false}
          stackOnDrop
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  Object.assign(target.style, { display: 'flex', flexWrap: 'wrap' });
  bounds(target, 0, 300, 200);
  bounds(getByTestId('inner'), 0, 300, 200);
  bounds(getByTestId('header'), 0, 300, 50);
  const body = getByTestId('body');
  bounds(body, 30, 300, 50);
  if (hidden) body.style.visibility = 'hidden';
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, 150, 40);
  expect(controller.state()?.hover?.intent).toMatchObject({
    kind: 'stack',
    ontoId: hidden ? HEADER : BODY,
  });
});

it.each([
  { name: 'placed', preview: false, hide: 'pane' },
  { name: 'placed', preview: false, hide: 'box' },
  { name: 'placed', preview: false, hide: 'contents of box' },
  { name: 'placed', preview: true, hide: 'pane' },
  { name: 'flow', preview: false, hide: 'pane' },
])(
  'does not aim a $name drop at a pane whose $hide CSS hides, previewed=$preview',
  async ({ name, preview, hide }) => {
    const store = storeWithNodes();
    let controller!: DragController;
    const flow = name === 'flow';
    const readBaseLayout = (): ContainerLayout => ({
      placements: new Map([
        [HEADER, { x: 0, y: 0, w: 100, h: 100, z: 0 }],
        [BODY, { x: 100, y: 0, w: 100, h: 100, z: 0 }],
      ]),
      affordances: [],
      unplaced: [],
      isPreview: false,
      mode: 'placed',
      viewport: { w: 200, h: 100 },
      visible: { x: 0, y: 0, w: 0, h: 0 },
      view: IDENTITY_VIEW,
    });
    function Boxed() {
      const target = useRef<HTMLDivElement>(null);
      controller = useDragController();
      useDropIntentTarget(Z, target, {
        stackOnDrop: true,
        ...(flow ? { isFlow: true } : { strategyId: 'strip', readBaseLayout }),
      });
      return (
        <div
          ref={target}
          data-testid="target"
          data-node-container={Z}
          data-node-container-root=""
          data-preview={preview || undefined}
        >
          <div data-testid="header" data-node={HEADER} />
          <div data-testid="box" data-node-container={Z}>
            <div data-testid="body" data-node={BODY} />
          </div>
        </div>
      );
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Boxed />
        </DragProvider>
      </Provider>,
    );
    bounds(getByTestId('target'), 0, 200, 100);
    bounds(getByTestId('header'), 0, 100, 100);
    const body = getByTestId('body');
    body.getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, 150, 50);
    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'stack', ontoId: BODY });
    const hidden = hide === 'pane' ? body : getByTestId('box');
    if (hide === 'contents of box') hidden.style.contentVisibility = 'hidden';
    else hidden.style.display = 'none';
    if (flow) body.getBoundingClientRect = () => new DOMRect();
    await sample(controller, 151, 50);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  },
);

it.each([
  {
    name: 'a reversed gutter near a spanning grid pane',
    css: {
      display: 'grid',
      writingMode: 'vertical-rl',
      gridAutoFlow: 'row',
      alignContent: 'stretch',
      gridTemplateRows: '100px 100px 100px',
      gridTemplateColumns: '100px 100px 100px',
      rowGap: '20px',
    },
    boxes: [
      [400, 0, 100, 100],
      [160, 120, 220, 100],
      [280, 240, 100, 100],
      [160, 0, 100, 100],
    ],
    point: [390, 50],
    scrollTop: 0,
  },
  {
    name: 'a scrolled gutter over a row with a bottom-aligned leading pane',
    css: {
      display: 'grid',
      gridAutoFlow: 'row',
      gridTemplateRows: '100px 100px 100px 100px',
      gridTemplateColumns: '100px 100px',
      rowGap: '20px',
      overflowY: 'auto',
    },
    boxes: [
      [0, 60, 100, 100],
      [0, 240, 100, 40],
      [120, 180, 100, 100],
      [0, 300, 100, 100],
    ],
    point: [180, 170],
    scrollTop: 60,
  },
])('inserts before the leading pane after $name', async ({ css, boxes, point, scrollTop }) => {
  const store = storeWithNodes();
  for (const id of [THIRD, FOURTH]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
  }
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          flow="inferred"
          preview={false}
          retarget={false}
          observe={() => {}}
          measureThird
          measureFourth
        />
      </DragProvider>
    </Provider>,
  );
  const target = getByTestId('target');
  Object.assign(target.style, css);
  for (const id of ['target', 'inner']) bounds(getByTestId(id), 0, 500, 500);
  Object.defineProperties(target, { offsetWidth: { value: 500 }, offsetHeight: { value: 500 } });
  target.scrollTop = scrollTop;
  for (const [index, id] of ['header', 'body', 'third', 'fourth'].entries())
    getByTestId(id).getBoundingClientRect = () => new DOMRect(...boxes[index]!);
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, point[0]!, point[1]!);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
});

it.each([0, 20])('finds the row gutter beside a spanning pane with inline gap %s', (gap) => {
  const boxes = [
    [0, 0, 100, 220],
    [120, 0, 100, 100],
    [220 + gap, 0, 100, 100],
    [120, 120, 100, 100],
    [220 + gap, 120, 100, 100],
  ];
  const panes: DropChild[] = boxes.map(([x, y, w, h], i) => ({
    id: String(i),
    rect: { x, y, w, h, z: 0 } as DropChild['rect'],
  }));
  expect(
    seamInLines(panes, undefined, { x: 220 + gap * 0.75, y: 111 }, 'x', {
      oneLine: false,
      gutter: 20,
      spanningGutter: 20,
      descending: false,
      backwards: false,
    }),
  ).toBe(3);
});

it('uses the block axis in a one-column CSS subgrid', () => {
  const element = document.createElement('div');
  Object.assign(element.style, {
    display: 'grid',
    gridAutoFlow: 'row',
    gridTemplateColumns: 'subgrid [] [named line]',
  });
  expect(flowAxis([], element.style, false, gridFlow(element.style))).toBe('y');
});

it.each(['inline-block', 'ruby'])(
  'reads a lone %s box in a display-contents pane for its seams',
  async (display) => {
    const store = storeWithNodes();
    store.unregisterNode(BODY);
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            flow="inferred"
            observe={() => {}}
            preview={false}
            retarget={false}
          />
        </DragProvider>
      </Provider>,
    );
    bounds(getByTestId('target'), 0, 300, 200);
    bounds(getByTestId('inner'), 0, 300, 200);
    const header = getByTestId('header');
    header.style.display = 'contents';
    const chip = header.appendChild(document.createElement('span'));
    chip.style.display = display;
    const range = document.createRange();
    range.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range);
    try {
      act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
      await sample(controller, 25, 25);
      expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
      await sample(controller, 75, 25);
      expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
    } finally {
      createRange.mockRestore();
    }
  },
);

it.each([
  { name: 'around what a boxless pane renders', boxed: false },
  { name: 'of a pane with its own', boxed: true },
])('stacks in the middle of the box $name', async ({ boxed }) => {
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={storeWithNodes()}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            controller = ctl;
          }}
          flow="inferred"
          observe={() => {}}
          preview={false}
          retarget={false}
          stackOnDrop
        />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('target'), 0, 300, 200);
  bounds(getByTestId('inner'), 0, 300, 200);
  bounds(getByTestId('header'), 0, 300, 50);
  const body = getByTestId('body');
  if (boxed) bounds(body, 50, 300, 100);
  else {
    body.style.display = 'contents';
    body.getBoundingClientRect = () => new DOMRect();
  }
  const range = document.createRange();
  range.getBoundingClientRect = () => new DOMRect(0, 50, 300, 100);
  const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range);
  try {
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, 150, 100);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'stack', ontoId: BODY });
    await sample(controller, 150, 60);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  } finally {
    createRange.mockRestore();
  }
});

it('resamples a changed scroller and edge-scroll margin under a stationary pointer', async () => {
  const store = storeWithNodes();
  let controller!: DragController;
  const tree = (retarget: boolean, margin: number) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            controller = ctl;
          }}
          edgeScroll={{ margin, maxRate: 12 }}
          flow="inferred"
          observe={() => {}}
          preview={false}
          retarget={retarget}
        />
      </DragProvider>
    </Provider>
  );
  const view = render(tree(false, 20));
  const outer = view.getByTestId('outer');
  const inner = view.getByTestId('inner');
  bounds(outer, 0, 200, 200);
  bounds(inner, 0, 200, 120);
  bounds(view.getByTestId('target'), 0, 200, 200);
  Object.defineProperty(outer, 'scrollHeight', { value: 600 });
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, 100, 170);
  expect(controller.state()?.hover).toBeNull();
  view.rerender(tree(true, 20));
  await waitFor(() => expect(controller.state()?.hover?.targetId).toBe(Z));
  expect(outer.scrollTop).toBe(0);
  view.rerender(tree(true, 48));
  await waitFor(() => expect(outer.scrollTop).toBeGreaterThan(0));
  act(() => controller.cancel());
});

it.each([
  {
    name: 'the gutter after a corner covering a heading',
    x: 105,
    floating: false,
    covered: true,
    at: { x: 105, y: 20 },
  },
  {
    name: 'the distributed gutter in a frozen row',
    x: 150,
    floating: false,
    distributed: true,
    at: { x: 150, y: 20 },
  },
  { name: 'the gutter after a frozen heading', x: 105, floating: false, at: { x: 105, y: 20 } },
  { name: 'a frozen heading', x: 50, floating: false, at: { x: 50, y: 20 } },
  { name: 'past the last heading', x: 250, floating: false, at: { x: 250, y: 140 } },
  { name: 'a pane floating over a heading', x: 50, floating: true, at: { x: 50, y: 140 } },
])(
  'probes the cell under $name of a scrolled grid',
  async ({ x, floating, at, covered, distributed }) => {
    const store = storeWithNodes();
    store.setStrategy(Z, 'grid');
    store.updateContainerConfig(Z, { gap: 10 });
    let controller!: DragController;
    const cellAt = vi.fn(() => ({ col: 0, row: 0 }));
    if (floating || covered) {
      store.registerNode(createNode({ kind: 'panel', id: THIRD, parentId: Z }));
      store.showNode(THIRD);
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(ctl) => {
              controller = ctl;
            }}
            preview={false}
            observe={() => {}}
            retarget={false}
            cellAt={cellAt}
            strategyId="grid"
            readBaseLayout={() => ({
              placements: new Map([
                [HEADER, { x: 0, y: 0, w: 100, h: 40, z: covered ? 3 : 2 }],
                [BODY, { x: distributed ? 200 : 110, y: 0, w: 100, h: 40, z: 2 }],
                [
                  THIRD,
                  covered
                    ? { x: 220, y: 0, w: 100, h: 40, z: 2 }
                    : { x: 30, y: 130, w: 60, h: 60, z: 10 },
                ],
              ]),
              ...(distributed
                ? {
                    gridFlow: {
                      preferred: 'x' as const,
                      tracks: 2,
                      gap: 10,
                      gapX: 100,
                      gapY: 10,
                      cells: new Map([
                        [HEADER, { col: 0, row: 0 }],
                        [BODY, { col: 1, row: 0 }],
                      ]),
                    },
                  }
                : {}),
              sticky: new Map([
                [HEADER, covered ? { x: 0, y: 0 } : { y: 0 }],
                [BODY, { y: 0 }],
                ...(covered ? ([[THIRD, { y: 0 }]] as const) : []),
              ]),
              affordances: [],
              unplaced: [],
              isPreview: false,
              mode: 'placed',
              viewport: { w: 300, h: 200 },
              visible: { x: 0, y: 120, w: 300, h: 200 },
              view: IDENTITY_VIEW,
            })}
          />
        </DragProvider>
      </Provider>,
    );
    bounds(getByTestId('inner'), 0, 300, 200);
    bounds(getByTestId('target'), -120, 300, 600);
    getByTestId('inner').scrollTop = 120;
    if (covered) {
      getByTestId('inner').scrollLeft = 110;
      getByTestId('target').getBoundingClientRect = () => new DOMRect(-110, -120, 300, 600);
    }
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, x, 20);
    expect(cellAt).toHaveBeenLastCalledWith(at, SOURCE);
  },
);

it('inserts beside the content over a sticky pane, not beside the pane it covers', async () => {
  const store = storeWithNodes();
  store.registerNode(createNode({ kind: 'panel', id: THIRD, parentId: Z }));
  store.showNode(THIRD);
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            controller = ctl;
          }}
          observe={() => {}}
          preview={false}
          retarget={false}
          stickyAxis="x"
          strategyId="strip"
          measureThird
          useBuiltin
        />
      </DragProvider>
    </Provider>,
  );
  bounds(getByTestId('inner'), 0, 200, 100);
  bounds(getByTestId('target'), 0, 200, 100);
  const place = (id: string, x: number, w: number, z: number) => {
    getByTestId(id).getBoundingClientRect = () => new DOMRect(x, 0, w, 100);
    getByTestId(id).style.zIndex = String(z);
  };
  place('header', 0, 100, 2);
  place('body', -60, 100, 0);
  place('third', 20, 60, 10);
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, 10, 50);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  await sample(controller, 30, 50);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 2 });
  await sample(controller, 70, 50);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 3 });
});

it('restructures the floating pane that covers a sticky member', async () => {
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={storeWithNodes()}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(ctl) => {
            controller = ctl;
          }}
          observe={() => {}}
          preview={false}
          retarget={false}
          stackOnDrop
          strategyId="strip"
          useBuiltin
        />
      </DragProvider>
    </Provider>,
  );
  for (const id of ['inner', 'target', 'header', 'body']) bounds(getByTestId(id), 0, 100, 100);
  getByTestId('body').style.zIndex = '10';
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, 50, 50);
  expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'stack', ontoId: BODY });
});

it('keeps the registered strip axis while the store switches strategy', async () => {
  const store = storeWithNodes();
  const seen = vi.fn<(ctx: DropIntentContext) => void>();
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            observe={seen}
            preview={false}
            retarget={false}
            strategyId="strip"
          />
        </StrategyRegistryProvider>
      </DragProvider>
    </Provider>,
  );
  for (const id of ['inner', 'target', 'header', 'body']) bounds(getByTestId(id), 0, 100, 100);
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, 50, 50);
  expect(seen.mock.lastCall?.[0].axis).toBe('x');
  act(() => {
    store.setStrategy(Z, 'desktop');
    store.updateContainerConfig(Z, { axis: 'y' });
  });
  await sample(controller, 51, 50);
  expect(seen.mock.lastCall?.[0].axis).toBe('x');
});

it.each(
  [
    {
      name: 'overlapping tiled rows',
      gap: -60,
      boxes: [
        [0, 0, 100, 100],
        [124, 0, 100, 100],
        [0, 40, 100, 100],
        [124, 40, 100, 100],
      ],
      at: [25, 70],
      index: 2,
    },
    {
      name: 'a float by a tile',
      boxes: [
        [0, 0, 100, 100],
        [124, 0, 100, 100],
        [105, 0, 40, 85],
      ],
      at: [130, 90],
      index: 1,
    },
    {
      name: 'a float over a sticky tile',
      sticky: true,
      boxes: [
        [80, 0, 100, 100],
        [180, 0, 100, 100],
        [100, 0, 100, 100],
      ],
      at: [110, 50],
      index: 1,
    },
    {
      name: 'a sticky tile at equal depth',
      sticky: true,
      stack: true,
      boxes: [
        [0, 0, 100, 100],
        [0, 0, 100, 100],
      ],
      at: [50, 50],
    },
  ].flatMap((scene) => [false, true].map((turned) => ({ ...scene, turned }))),
)(
  'resolves the painted pane and tiled seams for $name (turned=$turned)',
  async ({ gap, boxes, at, index, sticky, stack, turned }) => {
    const store = storeWithNodes();
    const floating = gap === undefined && !stack;
    const strategyId = floating ? 'floating-grid' : 'grid';
    store.setStrategy(Z, strategyId);
    store.updateContainerConfig(Z, { gap: gap ?? 24 });
    for (const [i, id] of [THIRD, FOURTH].entries()) {
      if (boxes.length <= i + 2) break;
      store.registerNode(createNode({ id, kind: 'panel', parentId: Z }));
      store.showNode(id);
    }
    if (floating) store.patchPlacement(THIRD, { floating: true });
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <StrategyRegistryProvider
            strategies={{ 'floating-grid': floatingStrategy(gridStrategy) as never }}
          >
            <Fixture
              capture={(value) => {
                controller = value;
              }}
              observe={() => {}}
              preview={false}
              retarget={false}
              strategyId={strategyId}
              stickyAxis={sticky ? 'x' : false}
              stackOnDrop={stack === true}
              measureThird={boxes.length >= 3}
              measureFourth={boxes.length >= 4}
              useBuiltin
            />
          </StrategyRegistryProvider>
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    target.style.rotate = turned ? '90deg' : '';
    bounds(target, 0, turned ? 200 : 300, turned ? 300 : 200);
    bounds(getByTestId('inner'), 0, turned ? 200 : 300, turned ? 300 : 200);
    for (const [i, [x, y, w, h]] of boxes.entries()) {
      const pane = getByTestId(['header', 'body', 'third', 'fourth'][i]!);
      pane.getBoundingClientRect = () =>
        turned ? new DOMRect(200 - y! - h!, x, h, w) : new DOMRect(x, y, w, h);
      if (sticky && floating && i === 2) pane.style.zIndex = '10';
    }
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, turned ? 200 - at[1]! : at[0]!, turned ? at[0]! : at[1]!);
    expect(controller.state()?.hover?.intent).toEqual(
      stack ? { kind: 'stack', ontoId: HEADER } : { kind: 'insert', index },
    );
  },
);

it('leaves a disabled custom target inert without providers', () => {
  function Target() {
    const ref = useRef<HTMLDivElement>(null);
    useDropTarget(Z, ref, { enabled: false });
    return <div ref={ref} />;
  }
  expect(() => render(<Target />)).not.toThrow();
});

it.each([false, true])('keeps keyboard target priority with custom target %s', (custom) => {
  const store = storeWithNodes();
  const accept = () => true;
  const refuse = () => false;
  function Older({ enabled }: { enabled?: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    useDropIntentTarget(Z, ref, { acceptPolicy: accept, ...(enabled ? { enabled } : {}) });
    return <div ref={ref} />;
  }
  function Newer() {
    const ref = useRef<HTMLDivElement>(null);
    useDropTarget(Z, ref, { acceptPolicy: refuse });
    return <div ref={ref} />;
  }
  function NewerIntent() {
    const ref = useRef<HTMLDivElement>(null);
    useDropIntentTarget(Z, ref, { acceptPolicy: refuse });
    return <div ref={ref} />;
  }
  const tree = (explicit: boolean) => (
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Older {...(explicit ? { enabled: true } : {})} />
        {custom ? <Newer /> : <NewerIntent />}
      </DragProvider>
    </Provider>
  );
  const view = render(tree(false));
  expect(containerControl(store, Z, 'acceptPolicy')).toBe(refuse);
  view.rerender(tree(true));
  expect(containerControl(store, Z, 'acceptPolicy')).toBe(refuse);
});

it.each([false, true])(
  'prefers visible drop registrations for keyboard moves (controller=%s)',
  (withController) => {
    const store = storeWithNodes();
    const refuse = () => false;
    function Targets({ hideBoth }: { hideBoth: boolean }) {
      const visible = useRef<HTMLDivElement>(null);
      const hidden = useRef<HTMLDivElement>(null);
      useDropIntentTarget(Z, visible, {});
      useDropIntentTarget(Z, hidden, { acceptPolicy: refuse });
      return (
        <>
          <div ref={visible} style={{ display: hideBoth ? 'none' : 'block' }} />
          <div ref={hidden} style={{ display: 'none' }} />
        </>
      );
    }
    const tree = (hideBoth: boolean) => {
      const targets = <Targets hideBoth={hideBoth} />;
      return (
        <Provider store={store}>
          {withController ? <DragProvider dragOverlay={null}>{targets}</DragProvider> : targets}
        </Provider>
      );
    };
    const view = render(tree(false));
    expect(containerControl(store, Z, 'acceptPolicy')).toBeUndefined();
    view.rerender(tree(true));
    expect(containerControl(store, Z, 'acceptPolicy')).toBe(refuse);
  },
);

it('keeps an older keyboard policy behind a newer view after clearing and restoring it', () => {
  const store = storeWithNodes();
  const accept = () => true;
  const refuse = () => false;
  function Target({ policy }: { policy: (() => boolean) | undefined }) {
    const ref = useRef<HTMLDivElement>(null);
    useDropIntentTarget(Z, ref, policy ? { acceptPolicy: policy } : {});
    return <div ref={ref} />;
  }
  const tree = (older: (() => boolean) | undefined) => (
    <Provider store={store}>
      <Target policy={older} />
      <Target policy={refuse} />
    </Provider>
  );
  const view = render(tree(accept));
  expect(containerControl(store, Z, 'acceptPolicy')).toBe(refuse);
  view.rerender(tree(undefined));
  view.rerender(tree(accept));
  expect(containerControl(store, Z, 'acceptPolicy')).toBe(refuse);
});

it.each([
  { name: 'hidden boxes', reverse: false },
  { name: 'hidden boxes in reversed RTL lines', reverse: true },
])('uses the flex items taking up each line with $name', async ({ reverse }) => {
  const store = storeWithNodes();
  for (const id of [THIRD, FOURTH]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
  }
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={store}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          flow="inferred"
          observe={() => {}}
          preview={false}
          retarget={false}
          measureThird
          measureFourth
        />
      </DragProvider>
    </Provider>,
  );
  const width = 300;
  for (const id of ['target', 'inner']) bounds(getByTestId(id), 0, width, 80);
  const target = getByTestId('target');
  Object.assign(target.style, {
    display: 'flex',
    flexWrap: reverse ? 'wrap-reverse' : 'wrap',
    direction: reverse ? 'rtl' : 'ltr',
    alignContent: 'flex-start',
  });
  const place = (element: Element, x: number, line: number, w: number) => {
    element.getBoundingClientRect = () =>
      new DOMRect(reverse ? width - x - w : x, (reverse ? 1 - line : line) * 40, w, 40);
  };
  const header = getByTestId('header');
  const body = getByTestId('body');
  const third = getByTestId('third');
  const fourth = getByTestId('fourth');
  place(header, 0, 0, 80);
  place(body, 80, 0, 130);
  place(third, 0, 1, 100);
  place(fourth, 100, 1, 80);
  body.style.visibility = 'hidden';
  third.style.visibility = 'hidden';
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, reverse ? width - 220 : 220, reverse ? 60 : 20);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 3 });
});

it('leaves an absolutely placed pane out of the seams between grid lines', async () => {
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={storeWithNodes()}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          flow="inferred"
          observe={() => {}}
          preview={false}
          retarget={false}
        />
      </DragProvider>
    </Provider>,
  );
  for (const id of ['inner', 'target']) bounds(getByTestId(id), 0, 300, 300);
  Object.assign(getByTestId('target').style, {
    display: 'grid',
    gridTemplateColumns: '100px 100px',
  });
  const header = getByTestId('header');
  const body = getByTestId('body');
  const place = (element: Element, x: number, y: number) => {
    element.getBoundingClientRect = () => new DOMRect(x, y, 80, 50);
  };
  header.style.position = 'absolute';
  place(header, 0, 200);
  place(body, 100, 0);
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, 10, 225);
  expect(controller.state()?.hover?.intent).toEqual({
    kind: 'insert',
    index: 2,
  });
});

it('keeps the inline insertion axis with one pane', async () => {
  let controller!: DragController;
  const { getByTestId } = render(
    <Provider store={storeWithNodes()}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          flow="inferred"
          observe={() => {}}
          preview={false}
          retarget={false}
        />
      </DragProvider>
    </Provider>,
  );
  for (const id of ['inner', 'target']) bounds(getByTestId(id), 0, 300, 100);
  const pane = getByTestId('header');
  pane.style.display = 'inline-block';
  bounds(pane, 0, 100, 50);
  getByTestId('body').style.display = 'none';
  act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
  await sample(controller, 25, 25);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  await sample(controller, 75, 25);
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
});

it.each([false, true])('uses paint order at rest (sticky source: %s)', async (stickySource) => {
  let controller!: DragController;
  const readBaseLayout = (): ContainerLayout => ({
    placements: new Map([
      [HEADER, { x: 0, y: 0, w: 100, h: 100, z: 0 }],
      [BODY, { x: 0, y: 0, w: 100, h: 100, z: 1 }],
    ]),
    ...(stickySource
      ? {
          placements: new Map([
            [HEADER, { x: 0, y: 0, w: 100, h: 100, z: 0 }],
            [SOURCE, { x: 0, y: 0, w: 100, h: 100, z: 0 }],
          ]),
          sticky: new Map([[SOURCE, { y: 0 }]]),
        }
      : {}),
    affordances: [],
    unplaced: [],
    isPreview: false,
    mode: 'placed',
    viewport: { w: 100, h: 100 },
    visible: { x: 0, y: 0, w: 100, h: 100 },
    view: IDENTITY_VIEW,
  });
  const { getByTestId } = render(
    <Provider store={storeWithNodes()}>
      <DragProvider dragOverlay={null}>
        <Fixture
          capture={(value) => {
            controller = value;
          }}
          readBaseLayout={readBaseLayout}
          strategyId="strip"
          useBuiltin
          observe={() => {}}
          preview={false}
          retarget={false}
          measureSource={stickySource}
          stackOnDrop
        />
      </DragProvider>
    </Provider>,
  );
  for (const id of ['inner', 'target', 'header', 'body']) bounds(getByTestId(id), 0, 100, 100);
  const target = getByTestId('target');
  const header = getByTestId('header');
  const body = getByTestId('body');
  const source = stickySource ? getByTestId('source') : body;
  if (stickySource) bounds(source, 0, 100, 100);
  const old = Object.getOwnPropertyDescriptor(document, 'elementsFromPoint');
  Object.defineProperty(document, 'elementsFromPoint', {
    configurable: true,
    value: () => [header, source, target],
  });
  try {
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, 50, 50);
    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'stack', ontoId: HEADER });
    if (stickySource) {
      source.style.pointerEvents = 'none';
      await sample(controller, 51, 50);
      expect(controller.state()?.hover?.intent?.kind).toBe('insert');
      return;
    }
    target.setAttribute('data-preview', 'true');
    await sample(controller, 51, 50);
    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'stack', ontoId: BODY });
    target.removeAttribute('data-preview');
    body.getBoundingClientRect = () => new DOMRect(20, 0, 100, 100);
    await sample(controller, 52, 50);
    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'stack', ontoId: BODY });
  } finally {
    if (old) Object.defineProperty(document, 'elementsFromPoint', old);
    else Reflect.deleteProperty(document, 'elementsFromPoint');
  }
});

it.each([
  { config: { cols: 1 }, point: [290, 101], index: 1 },
  { config: { cols: 1 }, point: [10, 190], index: 2 },
  { config: { maxCols: 1 }, point: [290, 101], index: 1 },
  { config: { flow: 'column', rows: 2, gap: 8, justify: 'between' }, point: [110, 115], index: 1 },
  { config: { flow: 'column', rows: 2, gap: 0, justify: 'between' }, point: [110, 110], index: 1 },
])(
  'uses the resolved placed grid flow with $config at $point',
  async ({ config, point, index }) => {
    const store = storeWithNodes();
    store.setStrategy(Z, 'grid');
    store.updateContainerConfig(Z, config);
    store.registerNode(createNode({ kind: 'panel', id: THIRD, parentId: Z }));
    store.showNode(THIRD);
    const size = { w: 300, h: 300 };
    const columnFlow = config.flow === 'column';
    const result = gridStrategy.layout({
      items: [HEADER, BODY, THIRD].map((id) => ({ id })),
      options: columnFlow ? { ...config, cell: { w: 100, h: 100 } } : config,
      state: undefined,
      container: size,
    });
    const base: ContainerLayout = {
      placements: new Map(result.placements) as ContainerLayout['placements'],
      ...(result.gridFlow ? { gridFlow: result.gridFlow } : {}),
      affordances: [],
      unplaced: [],
      isPreview: false,
      mode: 'placed',
      viewport: size,
      visible: { ...size, x: 0, y: 0 },
      view: IDENTITY_VIEW,
    };
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            retarget={false}
            observe={() => {}}
            strategyId="grid"
            readBaseLayout={() => base}
            stickyAxis={false}
            useBuiltin
            measureThird
          />
        </DragProvider>
      </Provider>,
    );
    for (const id of ['target', 'inner']) bounds(getByTestId(id), 0, size.w, size.h);
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, point[0]!, point[1]!);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index });
  },
);

it.each(['CSS', 'placed'])(
  'keeps a spanning %s pane on its starting row in a gutter',
  async (layout) => {
    const store = storeWithNodes();
    const placed = layout === 'placed';
    const config = { cols: 3, rows: 3, gap: 20, cell: { w: 100, h: 100 } };
    if (placed) {
      store.setStrategy(Z, 'grid');
      store.updateContainerConfig(Z, config);
    }
    for (const id of [THIRD, FOURTH]) {
      store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
      store.showNode(id);
    }
    const size = { w: 340, h: 340 };
    const cells = [
      [HEADER, 0, 0, 1],
      [BODY, 1, 1, 2],
      [THIRD, 2, 1, 1],
      [FOURTH, 0, 2, 1],
    ] as const;
    const result = gridStrategy.layout({
      items: cells.map(([id, col, row, rows]) => ({
        id,
        placement: { cell: { col, row }, span: { cols: 1, rows } },
      })),
      options: config,
      state: undefined,
      container: size,
    });
    const base: ContainerLayout = {
      placements: result.placements as ContainerLayout['placements'],
      ...(result.gridFlow ? { gridFlow: result.gridFlow } : {}),
      affordances: [],
      unplaced: [],
      isPreview: false,
      mode: 'placed',
      viewport: size,
      visible: { ...size, x: 0, y: 0 },
      view: IDENTITY_VIEW,
    };
    let controller!: DragController;
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Fixture
            capture={(value) => {
              controller = value;
            }}
            preview={false}
            retarget={false}
            observe={() => {}}
            {...(placed
              ? { strategyId: 'grid', readBaseLayout: () => base }
              : { flow: 'inferred' as const })}
            stickyAxis={false}
            useBuiltin
            measureThird
            measureFourth
          />
        </DragProvider>
      </Provider>,
    );
    const target = getByTestId('target');
    Object.assign(target.style, {
      display: 'grid',
      gridTemplateColumns: '100px 100px 100px',
      gridTemplateRows: '100px 100px 100px',
      rowGap: '20px',
      columnGap: '20px',
    });
    for (const testId of ['target', 'inner']) bounds(getByTestId(testId), 0, size.w, size.h);
    for (const [i, testId] of ['header', 'body', 'third', 'fourth'].entries()) {
      const rect = result.placements.get(cells[i]![0])!;
      getByTestId(testId).getBoundingClientRect = () => new DOMRect(rect.x, rect.y, rect.w, rect.h);
    }
    act(() => expect(controller.tryBegin(SOURCE)).toBe(true));
    await sample(controller, 50, 110);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  },
);
