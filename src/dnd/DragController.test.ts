import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { ContainerHost } from '../container-host/index.js';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  type LayoutStrategy,
  type NodeId,
  Store,
  stackStrategy,
} from '../index.js';
import { onScreen } from '../space.js';
import { measuredSize } from '../tear.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { DragController, pointerDragSource } from './DragController.js';

/** Refuses anything but exactly 2 items — enough to exercise
 *  `DragController`'s strategy-level `canAccept` gate. */
const exactlyTwoStrategy: LayoutStrategy<unknown, string, unknown> = {
  name: 'exactly-two',
  canAccept: (items) => items.length <= 2,
  layout: () => ({ placements: new Map(), affordances: [] }),
};

/** Run everything a stubbed `requestAnimationFrame` holds, as one frame would. */
function runFrame(frames: (() => void)[]): void {
  for (const callback of frames.splice(0)) callback();
}

function buildStore(s = new Store()): Store {
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: {} },
      id: asNodeId('z1'),
    }),
  );
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: {} },
      id: asNodeId('z2'),
    }),
  );
  s.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z1'),
    }),
  );
  return s;
}

describe('DragController', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sizes a torn pane from the source stack content extent', () => {
    const s = new Store();
    const root = asNodeId('root');
    const stack = asNodeId('stack');
    const pane = asNodeId('pane');
    const desktop = desktopStrategy();
    s.registerNode(createNode({ id: root, container: { strategyId: 'desktop', config: {} } }));
    s.registerNode(
      createNode({
        id: stack,
        parentId: root,
        container: { strategyId: 'stack', config: { tear: 'float', headerSize: 24 } },
      }),
    );
    s.registerNode(createNode({ id: pane, parentId: stack }));
    s.showNode(stack);
    s.showNode(pane);
    const c = new DragController(s, (id) => (id === 'stack' ? stackStrategy : desktop) as never);
    c.registerDropTarget(root, makeFakeElement(0, 0, 600, 400));
    const el = Object.assign(makeFakeElement(0, 0, 220, 320), {
      clientWidth: 200,
      clientHeight: 300,
      ownerDocument: { defaultView: null },
    });
    c.registerDropTarget(stack, el);

    c.tryBegin(pane);
    c.drop({ x: 400, y: 200 });

    expect(s.truth.getParent(pane)?.id).toBe(root);
    expect(s.truth.getNode(pane)?.hints?.preferredSize).toEqual({ w: 200, h: 276 });
  });

  it('reads a torn pane’s body from the mounted stack’s nested registry', () => {
    const store = new Store();
    const root = asNodeId('root');
    const stack = asNodeId('stack');
    const pane = asNodeId('pane');
    const desktop = desktopStrategy();
    store.registerNode(createNode({ id: root, container: { strategyId: 'desktop', config: {} } }));
    store.registerNode(
      createNode({
        id: stack,
        parentId: root,
        container: { strategyId: 'stack', config: { tear: 'float', headerSize: 24 } },
      }),
    );
    store.registerNode(createNode({ id: pane, parentId: stack }));
    store.showNode(stack);
    store.showNode(pane);
    const mounted = {
      ...stackStrategy,
      layout: (input: Parameters<typeof stackStrategy.layout>[0]) =>
        stackStrategy.layout({ ...input, options: { ...input.options, headerSize: 60 } }),
    };
    const host = new ContainerHost(store, stack, new Map([['stack', mounted as never]]));
    const controller = new DragController(
      store,
      (id) => (id === 'stack' ? stackStrategy : desktop) as never,
    );
    controller.registerDropTarget(root, makeFakeElement(0, 0, 600, 400));
    const frame = Object.assign(makeFakeElement(0, 0, 220, 320), {
      clientWidth: 200,
      clientHeight: 300,
      ownerDocument: { defaultView: null },
    });
    controller.registerDropTarget(stack, frame);

    controller.tryBegin(pane);
    controller.drop({ x: 400, y: 200 });

    expect(store.truth.getParent(pane)?.id).toBe(root);
    expect(store.truth.getNode(pane)?.hints?.preferredSize).toEqual({ w: 200, h: 240 });
    host.destroy();
  });

  it('tryBegin succeeds for a parented unlocked node', () => {
    const s = buildStore();
    const c = new DragController(s);
    expect(c.tryBegin(asNodeId('p'))).toBe(true);
    expect(c.state()?.draggingId).toBe('p');
  });

  it('tryBegin returns false for locked node', () => {
    const s = buildStore();
    s.setLock(asNodeId('p'), { move: true });
    const c = new DragController(s);
    expect(c.tryBegin(asNodeId('p'))).toBe(false);
  });

  it('tryBegin returns false for unparented (root) node', () => {
    const s = buildStore();
    const c = new DragController(s);
    expect(c.tryBegin(asNodeId('z1'))).toBe(false);
  });

  it('drop moves the node to the hovered accepted target', async () => {
    const s = buildStore();
    const c = new DragController(s);
    c.tryBegin(asNodeId('p'));
    // Simulate a drop target rect at known coords
    const fake = makeFakeElement(0, 0, 100, 100);
    c.registerDropTarget(asNodeId('z2'), fake);
    c.updateHoverByPoint(50, 50);
    await new Promise((r) => setTimeout(r, 20));
    expect(c.state()?.hover?.targetId).toBe('z2');
    c.drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['p']);
    expect(c.state()).toBeNull();
  });

  it('prefers an inner shadow-root target over the containing surface', () => {
    const store = buildStore();
    const outerId = asNodeId('z2');
    const innerId = asNodeId('inner');
    store.registerNode(
      createNode({
        id: innerId,
        parentId: outerId,
        container: { strategyId: 'stack', config: {} },
      }),
    );
    const outer = makeFakeElement(0, 0, 100, 100);
    const host = Object.assign(makeFakeElement(0, 0, 100, 100), { parentElement: outer });
    const inner = Object.assign(makeFakeElement(10, 10, 90, 90), {
      getRootNode: () => ({ host }),
    });
    const controller = new DragController(store);
    controller.registerDropTarget(outerId, outer);
    controller.registerDropTarget(innerId, inner);
    expect(controller.tryBegin(asNodeId('p'))).toBe(true);
    controller.drop({ x: 50, y: 50 });
    expect(store.getParent(asNodeId('p'))?.id).toBe(innerId);
  });

  it('schedules drag frames in the window that started the drag', () => {
    const request = vi.fn(() => 1);
    const cancel = vi.fn();
    const targetWindow = Object.assign(new EventTarget(), {
      requestAnimationFrame: request,
      cancelAnimationFrame: cancel,
    }) as unknown as Window;
    const controller = new DragController(buildStore());
    expect(controller.tryBegin(asNodeId('p'), { targetWindow })).toBe(true);
    controller.updateHoverByPoint(50, 50);
    expect(request).toHaveBeenCalledTimes(2);
    controller.cancel();
    expect(cancel).toHaveBeenCalledTimes(2);
  });

  it('uses the visible mirror when an ancestor hides the newer drop registration', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const destination = asNodeId('z2');
    const ancestor = makeFakeElement(0, 0, 100, 100);
    const hidden = Object.assign(makeFakeElement(200, 0, 0, 0), { parentElement: ancestor });
    const document = {
      defaultView: {
        getComputedStyle: (element: Element) => ({
          display: element === ancestor ? 'none' : 'block',
          visibility: 'visible',
        }),
      },
    };
    Object.assign(ancestor, { ownerDocument: document });
    Object.assign(hidden, { ownerDocument: document });
    controller.registerDropTarget(destination, makeFakeElement(0, 0, 100, 100));
    controller.registerDropTarget(destination, hidden);
    expect(controller.tryBegin(asNodeId('p'))).toBe(true);
    controller.drop({ x: 50, y: 50 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe(destination);
  });

  it('ignores foreign targets during a drag in the default window', () => {
    const local = {};
    vi.stubGlobal('window', Object.assign(new EventTarget(), { document: local }));
    const s = buildStore();
    const dest = asNodeId('z2');
    const controller = new DragController(s);
    controller.registerDropTarget(
      dest,
      Object.assign(makeFakeElement(0, 0, 100, 100), {
        ownerDocument: local,
      }),
    );
    controller.registerDropTarget(
      dest,
      Object.assign(makeFakeElement(0, 0, 100, 100), {
        ownerDocument: {},
      }),
    );
    expect(controller.tryBegin(asNodeId('p'), { pointerId: 1 })).toBe(true);
    expect(controller.dragDocument).toBe(local);
    controller.drop({ x: 50, y: 50 });

    expect(s.truth.getParent(asNodeId('p'))?.id).toBe(dest);
  });

  it('uses the earlier registration after the newer element disconnects', () => {
    const s = buildStore();
    const dest = asNodeId('z2');
    const controller = new DragController(s);
    controller.registerDropTarget(dest, makeFakeElement(0, 0, 100, 100));
    controller.registerDropTarget(
      dest,
      Object.assign(makeFakeElement(200, 0, 100, 100), {
        isConnected: false,
      }),
    );
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 50, y: 50 });

    expect(s.truth.getParent(asNodeId('p'))?.id).toBe(dest);
  });

  it.each(['attribute', 'shadow'] as const)(
    'binds the next pointer and scroll listeners when %s teardown starts a drag',
    async (trigger) => {
      const win = stubWindow();
      const controller = new DragController(buildStore());
      const pane = asNodeId('p');
      const root = Object.assign(new EventTarget(), { host: makeFakeElement(0, 0, 100, 100) });
      const source = Object.assign(makeFakeElement(0, 0, 100, 100), { getRootNode: () => root });
      let started = false;
      const beginNext = () => {
        if (started) return;
        started = controller.tryBegin(pane, { pointerId: 2, [pointerDragSource]: source });
      };
      let left = 0;
      const target = Object.assign(makeFakeElement(0, 0, 100, 100), {
        getBoundingClientRect: () => makeFakeElement(left, 0, 100, 100).getBoundingClientRect(),
        removeAttribute: (key: string) => {
          if (trigger === 'attribute' && key === 'data-drop-target') beginNext();
        },
      });
      controller.registerDropTarget(asNodeId('z2'), target);
      controller.watchDragShadows((_root, present) => {
        if (trigger === 'shadow' && !present) beginNext();
      });
      controller.tryBegin(pane, { pointerId: 1, [pointerDragSource]: source });
      controller.updateHoverByPoint(50, 50);
      await vi.waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
      controller.cancel();
      expect(started).toBe(true);

      controller.updateHoverByPoint(50, 50);
      await vi.waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
      left = 200;
      await vi.waitFor(() => expect(controller.state()?.hover).toBeNull());
      win.dispatchEvent(pointer('pointerup', 2));
      expect(controller.state()).toBeNull();
    },
  );

  it('resamples a stationary pointer over a target that moved in a shadow root', async () => {
    const s = buildStore();
    const dest = asNodeId('z2');
    const controller = new DragController(s);
    const host = makeFakeElement(0, 0, 100, 100);
    const root = Object.assign(new EventTarget(), { host });
    let target = makeFakeElement(0, 0, 100, 100);
    const element = Object.assign({}, target, {
      getRootNode: () => root,
      getBoundingClientRect: () => target.getBoundingClientRect(),
    });
    controller.registerDropTarget(dest, element);
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(50, 50);
    await vi.waitFor(() => expect(controller.state()?.hover?.targetId).toBe(dest));

    target = makeFakeElement(200, 0, 100, 100);
    await vi.waitFor(() => expect(controller.state()?.hover).toBeNull());
    controller.cancel();
  });

  it('resamples a slotted target that moved', async () => {
    const controller = new DragController(buildStore());
    const dest = asNodeId('z2');
    const host = makeFakeElement(0, 0, 100, 100);
    const root = Object.assign(new EventTarget(), { host });
    const slot = Object.assign(makeFakeElement(0, 0, 100, 100), { getRootNode: () => root });
    let bounds = makeFakeElement(0, 0, 100, 100);
    const element = Object.assign(makeFakeElement(0, 0, 100, 100), {
      assignedSlot: slot,
      getRootNode: () => new EventTarget(),
      getBoundingClientRect: () => bounds.getBoundingClientRect(),
    });
    controller.registerDropTarget(dest, element);
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(50, 50);
    await vi.waitFor(() => expect(controller.state()?.hover?.targetId).toBe(dest));

    bounds = makeFakeElement(200, 0, 100, 100);
    await vi.waitFor(() => expect(controller.state()?.hover).toBeNull());
    controller.cancel();
  });

  it('does not auto-scroll an older element after another surface takes over the target', async () => {
    const controller = new DragController(buildStore());
    const destination = asNodeId('z2');
    const old = makeFakeElement(0, 0, 100, 100);
    const scroller = Object.assign(makeFakeElement(0, 0, 100, 100), {
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 100,
      clientHeight: 100,
      scrollLeft: 0,
      scrollTop: 0,
      contains: (element: Element) => element === old,
    });
    controller.registerDropTarget(destination, old, { scrollEl: scroller });
    controller.registerDropTarget(destination, makeFakeElement(100, 0, 100, 100));
    expect(controller.tryBegin(asNodeId('p'))).toBe(true);
    controller.updateHoverByPoint(103, 98);
    await vi.waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
    expect(scroller.scrollTop).toBe(0);
    controller.cancel();
  });

  it('uses the dragging view’s measurements for admission and preview', async () => {
    const store = buildStore();
    const source = asNodeId('z1');
    const dest = asNodeId('z2');
    const pane = asNodeId('p');
    store.showNode(pane);
    store.setHints(pane, { sizing: { h: 'content' } });
    const grip = makeFakeElement(0, 0, 80, 40);
    const older = new ContainerHost(store, source, new Map());
    const newer = new ContainerHost(store, source, new Map());
    const laidOut = vi.fn();
    const strategy = {
      ...stackStrategy,
      layout: (args: Parameters<typeof stackStrategy.layout>[0]) => {
        laidOut(args.items.find(({ id }) => id === pane)?.natural);
        return stackStrategy.layout(args);
      },
    };
    const target = new ContainerHost(store, dest, new Map([['stack', strategy as never]]));
    const controller = new DragController(store);
    const small = { w: 80, h: 40 };
    const large = { w: 40, h: 80 };
    try {
      older.setViewport({ w: 80, h: 200 });
      newer.setViewport({ w: 40, h: 200 });
      target.setViewport({ w: 200, h: 200 });
      older.setNaturalSize(pane, small);
      newer.setNaturalSize(pane, large);
      controller.registerNaturalSizeReader(
        source,
        (id) => older.naturalSize(id),
        (el) => el === grip,
      );
      controller.registerNaturalSizeReader(source, (id) => newer.naturalSize(id));
      const admitted = vi.fn((_natural: unknown) => true);
      controller.registerDropTarget(dest, makeFakeElement(0, 0, 200, 200), {
        acceptPolicy: ({ items }) => admitted(items.find(({ id }) => id === pane)?.natural),
      });
      expect(controller.tryBegin(pane, { [pointerDragSource]: grip })).toBe(true);
      const cursor = { x: 50, y: 50 };
      controller.updateHoverByPoint(cursor.x, cursor.y);
      await vi.waitFor(() => expect(controller.previewOutcome).toBeDefined());
      const outcome = controller.previewOutcome;
      target.setPreview({ insertId: pane, cursor, outcome: outcome! });
      target.layout();
      expect(admitted).toHaveBeenCalledWith(small);
      expect(laidOut).toHaveBeenCalledWith(small);
      controller.cancel();
      expect(controller.tryBegin(pane)).toBe(true);
      controller.updateHoverByPoint(cursor.x, cursor.y);
      await vi.waitFor(() => expect(admitted).toHaveBeenLastCalledWith(large));
    } finally {
      controller.cancel();
      target.destroy();
      newer.destroy();
      older.destroy();
    }
  });

  it.each(['first', 'second'] as const)(
    'measures each of two drags in its own view when the %s ends sooner',
    async (sooner) => {
      const s = buildStore();
      const source = asNodeId('z1');
      const dest = asNodeId('z2');
      const [p, q, r] = ['p', 'q', 'r'].map(asNodeId) as [NodeId, NodeId, NodeId];
      for (const pane of [q, r]) s.registerNode(createNode({ id: pane, parentId: source }));
      for (const pane of [p, q, r]) {
        s.setHints(pane, { sizing: { h: 'content' } });
        s.showNode(pane);
      }
      const drags = ([p, q] as const).map((pane, view) => {
        const size = { w: 100 + view, h: 40 };
        const grip = makeFakeElement(0, 0, 80, 40);
        const controller = new DragController(s);
        controller.registerNaturalSizeReader(
          source,
          () => size,
          (el) => el === grip,
        );
        controller.registerNaturalSizeReader(source, () => ({ w: 1, h: 1 }));
        const admitted = vi.fn((_natural: unknown) => true);
        controller.registerDropTarget(dest, makeFakeElement(0, 0, 200, 200), {
          acceptPolicy: ({ items }) => admitted(items.find(({ id }) => id === pane)?.natural),
        });
        expect(controller.tryBegin(pane, { [pointerDragSource]: grip })).toBe(true);
        return { controller, admitted, size, pane };
      });
      const [first, second] = drags as [(typeof drags)[0], (typeof drags)[0]];
      for (const { controller, admitted, size, pane } of [first, second]) {
        controller.updateHoverByPoint(50, 50);
        await vi.waitFor(() => expect(admitted).toHaveBeenLastCalledWith(size));
        expect(measuredSize(s, source, pane)).toEqual(size);
      }
      expect(measuredSize(s, source, r)).toEqual(second.size);

      const [ended, left] = sooner === 'first' ? [first, second] : [second, first];
      ended.controller.cancel();
      expect(measuredSize(s, source, r)).toEqual(left.size);
      left.controller.cancel();
      expect(measuredSize(s, source, r)).toBeUndefined();
    },
  );

  it('leaves a newer natural size registration with the same reader intact', () => {
    const s = buildStore();
    const source = asNodeId('z1');
    const dest = asNodeId('z2');
    const pane = asNodeId('p');
    s.showNode(pane);
    s.setHints(pane, { sizing: { w: 'content' } });
    const c = new DragController(s);
    const read = () => ({ w: 100, h: 50 });
    const old = c.registerNaturalSizeReader(source, read);
    c.registerNaturalSizeReader(source, read);
    old();
    old();
    c.registerDropTarget(dest, makeFakeElement(0, 0, 200, 200), {
      acceptPolicy: ({ items }) =>
        items.some(({ id, natural }) => id === pane && natural?.w === 100),
    });
    c.tryBegin(pane);
    expect(c.collapseDrag()?.accepts(dest)).toBe(true);
    c.cancel();
  });

  it('keeps the client viewport clipping through an additional policy layer', async () => {
    const controller = new DragController(buildStore());
    const node = asNodeId('p');
    const destination = asNodeId('z2');
    const target = makeFakeElement(0, 0, 200, 200);
    const scroller = Object.assign(makeFakeElement(0, 0, 100, 100), {
      clientLeft: 4,
      clientTop: 4,
      clientWidth: 78,
      clientHeight: 92,
      scrollLeft: 0,
      scrollTop: 0,
      contains: (element: Element) => element === target,
    });
    const detachScroll = controller.registerDropTarget(destination, target, { scrollEl: scroller });
    controller.registerDropTarget(destination, target, { acceptPolicy: () => true });
    controller.tryBegin(node);
    controller.updateHoverByPoint(50, 50);
    await vi.waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));

    controller.updateHoverByPoint(90, 50);
    await vi.waitFor(() => expect(controller.state()?.hover).toBeNull());

    detachScroll();
    controller.updateHoverByPoint(90, 50);
    await vi.waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
    controller.cancel();
  });

  it('inherits the enclosing scroll viewport when another element supplies policy', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const destination = asNodeId('z2');
    const scroller = Object.assign(makeFakeElement(0, 0, 100, 100), {
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 100,
      clientHeight: 100,
    });
    const body = Object.assign(makeFakeElement(0, 0, 200, 200), { parentElement: scroller });
    controller.registerDropTarget(destination, scroller, { scrollEl: scroller });
    controller.registerDropTarget(destination, body, { acceptPolicy: () => true });
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 150, y: 50 });
    expect(store.getParent(asNodeId('p'))?.id).toBe('z1');
  });

  it('clips an inner target at a containing overflow ancestor without a registered scroller', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const target = makeFakeElement(0, 0, 200, 200);
    const clip = Object.assign(makeFakeElement(0, 0, 112, 110), {
      clientLeft: 4,
      clientTop: 0,
      clientWidth: 100,
      clientHeight: 110,
    });
    Object.assign(target, {
      parentElement: clip,
      ownerDocument: {
        defaultView: {
          HTMLElement: Object,
          getComputedStyle: () => ({ overflowX: 'auto', overflowY: 'visible' }),
        },
      },
    });
    controller.registerDropTarget(asNodeId('z2'), target);
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 110, y: 50 });
    expect(store.getParent(asNodeId('p'))?.id).toBe('z1');
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 90, y: 150 });
    expect(store.getParent(asNodeId('p'))?.id).toBe('z2');
  });

  it.each(['inline', 'contents'])(
    'does not clip a visible target through a %s ancestor',
    (display) => {
      const store = buildStore();
      const controller = new DragController(store);
      const parent = Object.assign(makeFakeElement(0, 0, 0, 0), {
        namespaceURI: 'http://www.w3.org/1999/xhtml',
        matches: () => false,
        clientWidth: 0,
        clientHeight: 0,
        clientTop: 0,
        clientLeft: 0,
      });
      const target = Object.assign(makeFakeElement(0, 0, 100, 100), {
        parentElement: parent,
        ownerDocument: {
          defaultView: {
            getComputedStyle: (element: Element) =>
              element === parent ? { display, overflow: 'hidden' } : {},
          },
        },
      });
      controller.registerDropTarget(asNodeId('z2'), target);
      controller.tryBegin(asNodeId('p'));
      controller.drop({ x: 50, y: 50 });

      expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
    },
  );

  it.each(['root overflow', 'contained body', 'contained root'] as const)(
    'clips a bounded body scroller when viewport propagation is disabled by %s',
    (reason) => {
      const store = buildStore();
      const controller = new DragController(store);
      const documentElement = makeFakeElement(0, 0, 400, 400);
      const body = Object.assign(makeFakeElement(0, 0, 400, 300), {
        parentElement: documentElement,
        clientWidth: 400,
        clientHeight: 300,
        clientTop: 0,
        clientLeft: 0,
      });
      const document = {
        documentElement,
        body,
        defaultView: {
          HTMLElement: Object,
          getComputedStyle: (element: Element) => ({
            width: 'auto',
            height: 'auto',
            overflow:
              element === documentElement && reason === 'root overflow'
                ? 'hidden'
                : element === body
                  ? 'auto'
                  : 'visible',
            contain:
              (element === body && reason === 'contained body') ||
              (element === documentElement && reason === 'contained root')
                ? 'layout'
                : 'none',
          }),
        },
      };
      Object.assign(body, { ownerDocument: document });
      const target = Object.assign(makeFakeElement(100, 250, 100, 100), {
        parentElement: body,
        ownerDocument: document,
      });
      controller.registerDropTarget(asNodeId('z2'), target);
      controller.tryBegin(asNodeId('p'));
      controller.drop({ x: 125, y: 325 });

      expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
      controller.tryBegin(asNodeId('p'));
      controller.drop({ x: 125, y: 275 });
      expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
    },
  );

  it('clips captured releases to the browser viewport even when the root has scrolled', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (frame: () => void) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const store = buildStore();
    const controller = new DragController(store);
    const root = Object.assign(makeFakeElement(0, -380, 400, 1000), {
      clientWidth: 400,
      clientHeight: 300,
      scrollWidth: 400,
      scrollHeight: 1000,
      scrollLeft: 0,
      scrollTop: 380,
    });
    const document = {
      documentElement: root,
      scrollingElement: root,
      defaultView: {
        HTMLElement: Object,
        getComputedStyle: () => ({ width: 'auto', height: 'auto' }),
      },
    };
    Object.assign(root, { ownerDocument: document });
    const target = Object.assign(makeFakeElement(0, 200, 400, 200), {
      parentElement: root,
      ownerDocument: document,
    });
    const dest = asNodeId('z2');
    controller.registerDropTarget(dest, target, { scrollEl: root });
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 100, y: 340 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
    frames.length = 0;
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(100, 280);
    runFrame(frames);
    expect(root.scrollTop).toBeGreaterThan(380);
    expect(root.scrollTop).toBeLessThan(396);
    controller.drop({ x: 100, y: 275 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe(dest);
  });

  it('uses the older visible target when the later registration is display-none', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const dest = asNodeId('z2');
    const hidden = Object.assign(makeFakeElement(0, 0, 0, 0), {
      ownerDocument: { defaultView: { getComputedStyle: () => ({ display: 'none' }) } },
    });
    controller.registerDropTarget(dest, makeFakeElement(0, 0, 100, 100));
    controller.registerDropTarget(dest, hidden);
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 50, y: 50 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe(dest);
  });

  it('withholds boxes inside content-visibility hidden even for a fixed descendant', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const dest = asNodeId('z2');
    const subtree = makeFakeElement(0, 0, 100, 100);
    const target = Object.assign(makeFakeElement(0, 0, 100, 100), {
      parentElement: subtree,
      ownerDocument: {
        defaultView: {
          getComputedStyle: (element: Element) =>
            element === subtree ? { contentVisibility: 'hidden' } : { position: 'fixed' },
        },
      },
    });
    controller.registerDropTarget(dest, target);
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 50, y: 50 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
  });

  it('stops travelling when a snap point refuses the travel left on its axis', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (frame: () => void) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const controller = new DragController(buildStore());
    const scroller = Object.assign(makeFakeElement(0, 0, 150, 150), {
      clientWidth: 150,
      clientHeight: 150,
      clientLeft: 0,
      clientTop: 0,
      scrollWidth: 200,
      scrollHeight: 150,
      scrollLeft: 20,
      scrollTop: 0,
      scrollTo: vi.fn(),
    });
    controller.registerDropTarget(asNodeId('z2'), scroller, { scrollEl: scroller });
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(149, 75);
    runFrame(frames);
    // One is the drag's own frame; a second is travel still owed.
    expect(frames).toHaveLength(2);
    runFrame(frames);
    expect(frames).toHaveLength(1);
    expect(scroller.scrollLeft).toBe(20);
    controller.cancel();
  });

  it('does not bind a source shadow after a target callback cancels the drag', () => {
    const controller = new DragController(buildStore());
    const host = Object.assign(makeFakeElement(0, 0, 100, 100), { isConnected: true });
    const root = Object.assign(new EventTarget(), { host });
    const seen = vi.fn();
    controller.watchDragShadows(seen);
    const shadowElement = Object.assign(makeFakeElement(0, 0, 100, 100), {
      getRootNode: () => root,
    });
    controller.registerDropTarget(asNodeId('z2'), () => {
      if (controller.state()) controller.cancel();
      return null;
    });

    expect(controller.tryBegin(asNodeId('p'), { [pointerDragSource]: shadowElement })).toBe(false);
    expect(controller.state()).toBeNull();
    expect(seen).not.toHaveBeenCalled();
  });

  it('replays a shadow attachment once to an observer added during its announcement', () => {
    const controller = new DragController(buildStore());
    const root = Object.assign(new EventTarget(), { host: makeFakeElement(0, 0, 100, 100) });
    const source = Object.assign(makeFakeElement(0, 0, 100, 100), { getRootNode: () => root });
    const seen = vi.fn();
    controller.watchDragShadows((_root, present) => {
      if (present) controller.watchDragShadows(seen);
    });
    expect(controller.tryBegin(asNodeId('p'), { [pointerDragSource]: source })).toBe(true);
    expect(seen).toHaveBeenCalledExactlyOnceWith(root, true);
    controller.cancel();
    expect(seen.mock.calls).toEqual([
      [root, true],
      [root, false],
    ]);
  });

  it('replays each shadow attachment once when replay replaces the drag', () => {
    const controller = new DragController(buildStore());
    const root = Object.assign(new EventTarget(), { host: makeFakeElement(0, 0, 100, 100) });
    const source = Object.assign(makeFakeElement(0, 0, 100, 100), { getRootNode: () => root });
    const begin = () => controller.tryBegin(asNodeId('p'), { [pointerDragSource]: source });
    expect(begin()).toBe(true);
    let replaced = false;
    const seen = vi.fn((_root: ShadowRoot, present: boolean) => {
      if (!present || replaced) return;
      replaced = true;
      controller.cancel();
      expect(begin()).toBe(true);
    });
    controller.watchDragShadows(seen);
    expect(seen.mock.calls).toEqual([
      [root, true],
      [root, false],
      [root, true],
    ]);
    controller.cancel();
  });

  it('reports a shadow root only while a registered target or scroller uses the root', () => {
    const controller = new DragController(buildStore());
    const host = Object.assign(makeFakeElement(0, 0, 100, 100), { isConnected: true });
    const root = Object.assign(new EventTarget(), { host });
    const seen = vi.fn();
    const shadowElement = Object.assign(makeFakeElement(0, 0, 100, 100), {
      getRootNode: () => root,
    });
    const offTarget = controller.registerDropTarget(asNodeId('z2'), shadowElement);
    const offScroller = controller.registerDropTarget(
      asNodeId('z1'),
      makeFakeElement(0, 0, 100, 100),
      {
        scrollEl: shadowElement,
      },
    );
    controller.watchDragShadows(seen);
    controller.tryBegin(asNodeId('p'));
    expect(seen).toHaveBeenLastCalledWith(root, true);
    offTarget();
    expect(seen).toHaveBeenCalledTimes(1);
    offScroller();
    expect(seen).toHaveBeenLastCalledWith(root, false);
    expect(host.isConnected).toBe(true);
    controller.cancel();
  });

  it('does not rebind drag listeners after a hover attribute cancels the drag', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (frame: () => void) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const controller = new DragController(buildStore());
    const view = new EventTarget();
    const add = vi.spyOn(view, 'addEventListener');
    const target = Object.assign(makeFakeElement(0, 0, 100, 100), {
      setAttribute: (key: string) => {
        if (key === 'data-drop-target') controller.cancel();
      },
    });
    controller.registerDropTarget(asNodeId('z2'), target);
    controller.tryBegin(asNodeId('p'), { targetWindow: view as unknown as Window });
    const startedWith = add.mock.calls.length;
    expect(startedWith).toBeGreaterThan(0);

    controller.updateHoverByPoint(50, 50);
    runFrame(frames);

    expect(controller.state()).toBeNull();
    expect(add).toHaveBeenCalledTimes(startedWith);
  });

  it('withdraws every shadow root even when a shadow observer throws', () => {
    const controller = new DragController(buildStore());
    const makeRoot = () =>
      Object.assign(new EventTarget(), { host: makeFakeElement(0, 0, 100, 100) });
    const sourceRoot = makeRoot();
    const targetRoot = makeRoot();
    const inRoot = (root: ReturnType<typeof makeRoot>) =>
      Object.assign(makeFakeElement(0, 0, 100, 100), { getRootNode: () => root });
    const source = inRoot(sourceRoot);
    controller.registerDropTarget(asNodeId('z2'), inRoot(targetRoot));
    const seen: string[] = [];
    controller.watchDragShadows((root, present) => {
      seen.push(`${(root as unknown) === sourceRoot ? 'source' : 'target'} ${present}`);
      if (!present) throw new Error('consumer failed');
    });
    controller.tryBegin(asNodeId('p'), { [pointerDragSource]: source });
    controller.cancel();

    expect(seen).toEqual(['source true', 'target true', 'source false', 'target false']);
    seen.length = 0;
    expect(controller.tryBegin(asNodeId('p'), { [pointerDragSource]: source })).toBe(true);
    expect(seen).toEqual(['source true', 'target true']);
    controller.cancel();
  });

  it('does not tell a later shadow observer of a root the drag has already left', () => {
    const controller = new DragController(buildStore());
    const root = Object.assign(new EventTarget(), { host: makeFakeElement(0, 0, 100, 100) });
    const source = Object.assign(makeFakeElement(0, 0, 100, 100), { getRootNode: () => root });
    controller.watchDragShadows((_root, present) => {
      if (present) controller.cancel();
    });
    let bound = false;
    controller.watchDragShadows((_root, present) => {
      bound = present;
    });
    controller.tryBegin(asNodeId('p'), { [pointerDragSource]: source });

    expect(controller.state()).toBeNull();
    expect(bound).toBe(false);
  });

  it('runs one frame loop after a shadow observer replaces the drag that found the root', () => {
    const frames = new Map<number, () => void>();
    let handle = 0;
    vi.stubGlobal('requestAnimationFrame', (frame: () => void) => {
      frames.set(++handle, frame);
      return handle;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    const controller = new DragController(buildStore());
    const root = Object.assign(new EventTarget(), { host: makeFakeElement(0, 0, 100, 100) });
    const source = Object.assign(makeFakeElement(0, 0, 100, 100), { getRootNode: () => root });
    let step = 0;
    controller.watchDragShadows((_root, present) => {
      if (present && step === 0) {
        step = 1;
        controller.cancel();
      } else if (!present && step === 1) {
        step = 2;
        controller.tryBegin(asNodeId('p'), { [pointerDragSource]: source });
      }
    });
    controller.tryBegin(asNodeId('p'), { [pointerDragSource]: source });

    expect(controller.state()).not.toBeNull();
    expect(frames.size).toBe(1);
    controller.cancel();
    expect(frames.size).toBe(0);
  });

  it('keeps sampling a resting pointer after an element reader throws', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (frame: () => void) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const store = buildStore();
    const controller = new DragController(store);
    let left = 0;
    let failing = false;
    const element = Object.assign(makeFakeElement(0, 0, 100, 100), {
      getBoundingClientRect: () => makeFakeElement(left, 0, 100, 100).getBoundingClientRect(),
    });
    controller.registerDropTarget(asNodeId('z2'), element);
    // Never under the pointer, so only the search for shadow roots reads its scroller.
    controller.registerDropTarget(asNodeId('z1'), makeFakeElement(500, 0, 100, 100), {
      scrollEl: () => {
        if (failing) throw new Error('host is tearing down');
        return null;
      },
    });
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(50, 50);
    runFrame(frames);
    expect(controller.state()?.hover?.targetId).toBe(asNodeId('z2'));

    failing = true;
    expect(() => runFrame(frames)).not.toThrow();
    left = 200;
    runFrame(frames);
    expect(controller.state()?.hover).toBeNull();
    controller.cancel();
  });

  it.each([
    ['pulled into view', 100, 50, 125, null],
    ['pushed out of view', 50, 130, 75, 'inner'],
  ])(
    'clips a pane a preview has %s where the pane belongs',
    (_, rest, drawn, pointer, expected) => {
      const store = buildStore();
      const inner = asNodeId('inner');
      store.registerNode(
        createNode({
          id: inner,
          parentId: asNodeId('z2'),
          container: { strategyId: 'stack', config: {} },
        }),
      );
      for (const id of ['z2', 'inner']) store.showNode(asNodeId(id));
      const controller = new DragController(store);
      const outerEl = Object.assign(makeFakeElement(0, 0, 100, 100), {
        clientWidth: 100,
        clientHeight: 100,
      });
      const pane = Object.assign(makeFakeElement(0, drawn, 100, 50), {
        getAttribute: (name: string) => (name === 'data-placement-box' ? 'inner' : null),
        parentElement: outerEl,
      });
      // The target sits in the pane, which cuts off its lower half and moves with it.
      const innerEl = Object.assign(makeFakeElement(0, drawn, 100, 100), {
        parentElement: Object.assign(pane, { clientWidth: 100, clientHeight: 50 }),
        ownerDocument: {
          defaultView: { getComputedStyle: () => ({ overflow: 'hidden' }) },
        },
      });
      controller.registerDropTarget(asNodeId('z2'), outerEl, {
        childPoints:
          () =>
          (_id, { x, y }) =>
            onScreen({ x, y: y + drawn - rest }),
      });
      controller.registerDropTarget(inner, innerEl);
      const hoverAt = (y: number) => {
        controller.tryBegin(asNodeId('p'));
        controller.drop({ x: 50, y });
        const parent = store.truth.getParent(asNodeId('p'))?.id;
        store.moveNode(asNodeId('p'), asNodeId('z1'));
        return parent === 'z1' ? null : parent;
      };
      expect(hoverAt(pointer)).toBe(expected);
      // Past the bottom of the pane, and still over the uncut target.
      expect(hoverAt(rest + 60)).toBeNull();

      // A second rendering of the target has its own fixed geometry even
      // when it bears the same pane marker as the content in the strip.
      let portal: Element | null = Object.assign(makeFakeElement(0, 500, 100, 50), {
        parentElement: outerEl,
        getAttribute: (name: string) => (name === 'data-node' ? 'inner' : null),
        ownerDocument: {
          defaultView: {
            getComputedStyle: (el: Element) =>
              el === portal ? { position: 'fixed' } : { position: 'static', overflow: 'hidden' },
          },
        },
      });
      controller.registerDropTarget(inner, () => portal);
      expect(hoverAt(510)).toBe(inner);
      portal = null;
      expect(hoverAt(pointer)).toBe(expected);
    },
  );

  it.each([{ overflow: 'clip' }, { contain: 'paint' }, { contentVisibility: 'auto' }])(
    'keeps the painted overflow clip margin available for drops (%j)',
    (style) => {
      const store = buildStore();
      const controller = new DragController(store);
      const parent = Object.assign(makeFakeElement(0, 0, 100, 100), {
        clientWidth: 100,
        clientHeight: 100,
        clientTop: 0,
        clientLeft: 0,
      });
      const target = Object.assign(makeFakeElement(0, 0, 125, 100), {
        parentElement: parent,
        ownerDocument: {
          defaultView: {
            getComputedStyle: (element: Element) =>
              element === parent
                ? {
                    ...style,
                    getPropertyValue: (key: string) =>
                      key === 'overflow-clip-margin' ? '12px' : '',
                  }
                : {},
          },
        },
      });
      controller.registerDropTarget(asNodeId('z2'), target);
      controller.tryBegin(asNodeId('p'));
      controller.drop({ x: 114, y: 50 });
      expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
      controller.tryBegin(asNodeId('p'));
      controller.drop({ x: 108, y: 50 });
      expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
    },
  );

  it.each(['target', 'ancestor'])('leaves clipped-away areas out of a %s drop', (carrier) => {
    const store = buildStore();
    const controller = new DragController(store);
    const parent = makeFakeElement(0, 0, 100, 100);
    const target = Object.assign(makeFakeElement(0, 0, 100, 100), { parentElement: parent });
    const mask = carrier === 'target' ? target : parent;
    Object.assign(mask, { offsetWidth: 100, offsetHeight: 100 });
    const document = {
      defaultView: {
        getComputedStyle: (element: Element) => ({
          width: 'auto',
          height: 'auto',
          clipPath: element === mask ? 'inset(0 0 60% 0)' : 'none',
        }),
      },
    };
    Object.assign(parent, { ownerDocument: document });
    Object.assign(target, { ownerDocument: document });
    controller.registerDropTarget(asNodeId('z2'), target);
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 50, y: 70 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 50, y: 20 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
  });

  it('clips local horizontal overflow along screen Y after a quarter turn', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const defaultStyle = { width: 'auto', height: 'auto' };
    const style = { ...defaultStyle, overflowX: 'clip', overflowY: 'visible', rotate: '90deg' };
    const parent = Object.assign(makeFakeElement(0, 0, 80, 120), {
      offsetWidth: 120,
      offsetHeight: 80,
      clientWidth: 120,
      clientHeight: 80,
    });
    const target = Object.assign(makeFakeElement(0, 0, 150, 150), { parentElement: parent });
    const doc = {
      defaultView: {
        HTMLElement: Object,
        getComputedStyle: (el: Element) => (el === parent ? style : defaultStyle),
      },
    };
    Object.assign(parent, { ownerDocument: doc });
    Object.assign(target, { ownerDocument: doc });
    controller.registerDropTarget(asNodeId('z2'), target);
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 40, y: 130 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 100, y: 50 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
  });

  it.each([
    ['90deg', '1', 80, 120, { x: 40, y: 10 }, { x: 5, y: 16 }],
    ['180deg', '1', 120, 80, { x: 110, y: 40 }, { x: 104, y: 5 }],
    ['0deg', '-1 1', 120, 80, { x: 110, y: 40 }, { x: 104, y: 5 }],
  ] as const)(
    'clips content padding and margin in local coordinates under %s',
    (rotate, scale, w, h, clipped, painted) => {
      const store = buildStore();
      const controller = new DragController(store);
      const style = {
        overflow: 'clip',
        width: 'auto',
        height: 'auto',
        paddingLeft: '20px',
        rotate,
        scale,
        getPropertyValue: (key: string) =>
          key === 'overflow-clip-margin' ? 'content-box 5px' : '',
      };
      const parent = Object.assign(makeFakeElement(0, 0, w, h), {
        offsetWidth: 120,
        offsetHeight: 80,
        clientWidth: 120,
        clientHeight: 80,
        clientLeft: 0,
        clientTop: 0,
        ownerDocument: { defaultView: { HTMLElement: Object, getComputedStyle: () => style } },
      });
      const target = Object.assign(makeFakeElement(0, 0, w, h), {
        parentElement: parent,
        ownerDocument: {
          defaultView: {
            HTMLElement: Object,
            getComputedStyle: (el: Element) => (el === parent ? style : {}),
          },
        },
      });
      controller.registerDropTarget(asNodeId('z2'), target);
      controller.tryBegin(asNodeId('p'));
      controller.drop(clipped);
      expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
      controller.tryBegin(asNodeId('p'));
      controller.drop(painted);
      expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
    },
  );

  it('ignores a target with inherited hidden visibility', () => {
    const store = buildStore();
    const controller = new DragController(store);
    let visibility = 'hidden';
    const target = Object.assign(makeFakeElement(0, 0, 100, 100), {
      ownerDocument: { defaultView: { getComputedStyle: () => ({ visibility }) } },
    });
    controller.registerDropTarget(asNodeId('z2'), target);
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 50, y: 50 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');

    visibility = 'visible';
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 50, y: 50 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
  });

  it.each(['column', 'column-reverse', 'wrap-reverse'])(
    'accumulates a subpixel step only within the drag (%s)',
    (mode) => {
      const reverse = mode !== 'column';
      const frames: (() => void)[] = [];
      vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
      vi.stubGlobal('cancelAnimationFrame', () => {});
      const controller = new DragController(buildStore());
      const scroller = Object.assign(makeFakeElement(0, 0, 150, 150), {
        clientLeft: 0,
        clientTop: 0,
        clientWidth: 150,
        clientHeight: 150,
        scrollWidth: 150,
        scrollHeight: 500,
        scrollLeft: 0,
        ownerDocument: {
          defaultView: {
            HTMLElement: Object,
            getComputedStyle: () => ({
              width: 'auto',
              height: 'auto',
              display: 'flex',
              flexDirection: mode === 'wrap-reverse' ? 'row' : mode,
              flexWrap: mode === 'wrap-reverse' ? mode : 'nowrap',
            }),
          },
        },
      });
      let top = 0;
      Object.defineProperty(scroller, 'scrollTop', {
        get: () => top,
        set: (value: number) => {
          top = Math.round(value) || 0;
        },
      });
      const registration = controller.registerDropTarget(asNodeId('z2'), scroller, {
        scrollEl: scroller,
      });
      controller.tryBegin(asNodeId('p'));
      const pointerY = reverse ? 47 : 103;
      controller.updateHoverByPoint(75, pointerY);
      runFrame(frames);
      expect(top).toBe(0);
      controller.updateHoverByPoint(75, 75);
      runFrame(frames);
      controller.updateHoverByPoint(75, pointerY);
      runFrame(frames);
      expect(top).toBe(0);
      controller.cancel();
      frames.length = 0;

      controller.tryBegin(asNodeId('p'));
      controller.updateHoverByPoint(75, pointerY);
      runFrame(frames);
      expect(top).toBe(0);
      registration.update({ scrollEl: scroller, acceptPolicy: () => true });
      runFrame(frames);
      expect(top).toBe(reverse ? -1 : 1);
      controller.cancel();
    },
  );

  it.each([false, true])(
    'clips a fixed target only inside its containing block (established=%s)',
    (contained) => {
      const store = buildStore();
      const controller = new DragController(store);
      const clip = Object.assign(makeFakeElement(0, 0, 100, 100), {
        clientLeft: 0,
        clientTop: 0,
        clientWidth: 100,
        clientHeight: 100,
      });
      const target = Object.assign(makeFakeElement(125, 0, 100, 100), { parentElement: clip });
      Object.assign(target, {
        ownerDocument: {
          defaultView: {
            getComputedStyle: (el: Element) => ({
              position: el === target ? 'fixed' : 'static',
              overflow: el === clip ? 'hidden' : 'visible',
              getPropertyValue: (property: string) =>
                property === 'transform' && contained && el === clip
                  ? 'matrix(1,0,0,1,0,0)'
                  : 'none',
            }),
          },
        },
      });
      controller.registerDropTarget(asNodeId('z2'), target);
      controller.tryBegin(asNodeId('p'));
      controller.drop({ x: 150, y: 50 });

      expect(store.truth.getParent(asNodeId('p'))?.id).toBe(contained ? 'z1' : 'z2');
    },
  );

  it.each([
    { contained: false, explicit: false },
    { contained: true, explicit: false },
    { contained: false, explicit: true },
  ])(
    'clips an absolute target when the scroller holds it or is explicitly linked ($contained, $explicit)',
    ({ contained, explicit }) => {
      const store = buildStore();
      const controller = new DragController(store);
      const outer = makeFakeElement(0, 0, 250, 150);
      const clip = Object.assign(makeFakeElement(0, 0, 100, 100), {
        clientLeft: 0,
        clientTop: 0,
        clientWidth: 100,
        clientHeight: 100,
        parentElement: outer,
      });
      const target = Object.assign(makeFakeElement(125, 0, 100, 100), {
        parentElement: clip,
        ownerDocument: {
          defaultView: {
            getComputedStyle: (el: Element) => ({
              position:
                el === target ? 'absolute' : el === outer || contained ? 'relative' : 'static',
              overflow: el === clip ? 'hidden' : 'visible',
            }),
          },
        },
      });
      controller.registerDropTarget(
        asNodeId('z2'),
        target,
        explicit ? { scrollEl: clip } : undefined,
      );
      controller.tryBegin(asNodeId('p'));
      controller.drop({ x: 150, y: 50 });
      expect(store.truth.getParent(asNodeId('p'))?.id).toBe(contained || explicit ? 'z1' : 'z2');
    },
  );

  it.each(['outside', 'overlapping'] as const)(
    'keeps a modal target %s its linked scroller interactive',
    (position) => {
      const frames: (() => void)[] = [];
      vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
      vi.stubGlobal('cancelAnimationFrame', () => {});
      const left = position === 'outside' ? 125 : 0;
      const store = buildStore();
      const controller = new DragController(store);
      const scroller = Object.assign(makeFakeElement(0, 0, 100, 100), {
        clientWidth: 100,
        clientHeight: 100,
        scrollHeight: 500,
        scrollTop: 0,
      });
      const dialog = Object.assign(makeFakeElement(left, 0, 100, 100), {
        localName: 'dialog',
        isConnected: true,
        matches: (selector: string) => selector === 'dialog:modal',
        parentElement: scroller,
      });
      const target = Object.assign(makeFakeElement(left, 0, 100, 100), {
        parentElement: dialog,
        ownerDocument: {
          defaultView: {
            getComputedStyle: (el: Element) => ({
              overflow: el === scroller ? 'hidden' : 'visible',
            }),
          },
        },
      });
      controller.registerDropTarget(asNodeId('z2'), target, { scrollEl: scroller });
      expect(controller.tryBegin(asNodeId('p'))).toBe(true);
      const point = { x: left + 25, y: 95 };
      controller.updateHoverByPoint(point.x, point.y);
      runFrame(frames);
      expect(controller.state()?.hover?.targetId).toBe(asNodeId('z2'));
      expect(scroller.scrollTop).toBe(0);
      controller.drop(point);
      expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
    },
  );

  it.each(['ltr', 'rtl'])(
    'keeps fractional edge scrolling active in a row-reverse scroller (%s)',
    (direction) => {
      const frames: (() => void)[] = [];
      vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
      vi.stubGlobal('cancelAnimationFrame', () => {});
      const controller = new DragController(buildStore());
      const reversed = direction === 'ltr';
      let left = 0;
      const scroller = Object.assign(makeFakeElement(0, 0, 150, 150), {
        clientLeft: 0,
        clientTop: 0,
        clientWidth: 150,
        clientHeight: 150,
        scrollWidth: 500,
        scrollHeight: 150,
        scrollTop: 0,
        ownerDocument: {
          defaultView: {
            HTMLElement: Object,
            getComputedStyle: () => ({
              display: 'flex',
              direction,
              width: 'auto',
              height: 'auto',
              flexDirection: 'row-reverse',
            }),
          },
        },
      });
      Object.defineProperty(scroller, 'scrollLeft', {
        get: () => left,
        set: (value: number) => {
          const offset = Math.round(value) || 0;
          left = reversed ? Math.min(0, offset) : Math.max(0, offset);
        },
      });
      controller.registerDropTarget(asNodeId('z2'), scroller, { scrollEl: scroller });
      expect(controller.tryBegin(asNodeId('p'))).toBe(true);
      controller.updateHoverByPoint(reversed ? 47 : 103, 75);
      runFrame(frames);
      expect(controller.state()?.hover?.targetId).toBe('z2');
      expect(left).toBe(0);
      runFrame(frames);
      expect(left).toBe(reversed ? -1 : 1);
      controller.cancel();
    },
  );

  it.each([
    ['ltr', 349.9, 350.3, 103],
    ['ltr', 0.1, 0, 47],
    ['rtl', -349.9, -350.3, 47],
  ] as const)('probes a rounded %s scroll limit from %s', (direction, start, end, x) => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const controller = new DragController(buildStore());
    const scroller = Object.assign(makeFakeElement(0, 0, 150, 150), {
      clientWidth: 150,
      clientHeight: 150,
      clientLeft: 0,
      clientTop: 0,
      scrollWidth: 500,
      scrollHeight: 150,
      scrollLeft: start as number,
      scrollTop: 0,
      ownerDocument: {
        defaultView: {
          HTMLElement: Object,
          getComputedStyle: () => ({ direction, width: 'auto', height: 'auto' }),
        },
      },
      scrollTo: vi.fn(({ left }: ScrollToOptions) => {
        if (left !== undefined && Math.abs(left - scroller.scrollLeft) >= 0.5)
          scroller.scrollLeft = end;
      }),
    });
    controller.registerDropTarget(asNodeId('z2'), scroller, { scrollEl: scroller });
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(x, 75);
    runFrame(frames);
    expect(scroller.scrollTo.mock.calls).toHaveLength(2);
    expect(scroller.scrollLeft).toBe(end);
    runFrame(frames);
    expect(frames).toHaveLength(1);
    controller.cancel();
  });

  it('stops edge scrolling on the right of a vertical-rl scroller at zero', () => {
    const frames: Array<() => void> = [];
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const controller = new DragController(buildStore());
    const scroller = Object.assign(makeFakeElement(0, 0, 150, 150), {
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 150,
      clientHeight: 150,
      scrollWidth: 500,
      scrollHeight: 150,
      scrollLeft: 0,
      scrollTop: 0,
      scrollTo: vi.fn(),
      ownerDocument: {
        defaultView: {
          HTMLElement: Object,
          getComputedStyle: () => ({
            writingMode: 'vertical-rl',
            direction: 'ltr',
            width: 'auto',
            height: 'auto',
          }),
        },
      },
    });
    controller.registerDropTarget(asNodeId('z2'), scroller, { scrollEl: scroller });
    expect(controller.tryBegin(asNodeId('p'))).toBe(true);
    controller.updateHoverByPoint(145, 75);
    runFrame(frames);
    expect(scroller.scrollLeft).toBe(0);
    expect(scroller.scrollTo).toHaveBeenCalledTimes(2);
    expect(frames).toHaveLength(1);
    controller.cancel();
  });

  it('moves the edge-scroll offset immediately despite smooth scrolling', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const controller = new DragController(buildStore());
    let top = 0;
    const scrollTo = vi.fn(({ top: next, behavior }: ScrollToOptions) => {
      if (behavior === 'instant' && next !== undefined) top = next;
    });
    const scroller = Object.assign(makeFakeElement(0, 0, 150, 150), {
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 150,
      clientHeight: 150,
      scrollWidth: 150,
      scrollHeight: 500,
      scrollLeft: 0,
      scrollTo,
    });
    Object.defineProperty(scroller, 'scrollTop', {
      get: () => top,
      set: () => {},
    });
    controller.registerDropTarget(asNodeId('z2'), scroller, { scrollEl: scroller });
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(75, 140);
    runFrame(frames);

    expect(scrollTo).toHaveBeenCalledWith({ top: expect.any(Number), behavior: 'instant' });
    expect(top).toBeGreaterThan(0);
    controller.cancel();
  });

  it('uses the registration in the pointer document even when a portal registers later', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const document = {};
    const targetWindow = Object.assign(new EventTarget(), { document }) as unknown as Window;
    const dest = asNodeId('z2');
    const pane = asNodeId('p');
    controller.registerDropTarget(
      dest,
      Object.assign(makeFakeElement(0, 0, 100, 100), {
        ownerDocument: document,
      }),
    );
    controller.registerDropTarget(
      dest,
      Object.assign(makeFakeElement(0, 0, 100, 100), {
        ownerDocument: {},
      }),
    );

    expect(controller.tryBegin(pane, { targetWindow })).toBe(true);
    controller.drop({ x: 20, y: 20 });
    expect(store.truth.getParent(pane)?.id).toBe(dest);
  });

  it('clips hit bounds at an ancestor with paint containment', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const parent = Object.assign(makeFakeElement(10, 10, 40, 40), {
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 40,
      clientHeight: 40,
    });
    const ownerDocument = {
      defaultView: {
        HTMLElement: Object,
        getComputedStyle: (element: Element) => ({
          width: 'auto',
          height: 'auto',
          contain: element === parent ? 'paint' : 'none',
          overflow: 'visible',
        }),
      },
    };
    const target = Object.assign(makeFakeElement(10, 10, 140, 140), {
      parentElement: parent,
      ownerDocument,
    });
    controller.registerDropTarget(asNodeId('z2'), target);
    const pane = asNodeId('p');
    controller.tryBegin(pane);
    controller.drop({ x: 90, y: 90 });
    expect(store.truth.getParent(pane)?.id).toBe('z1');
    controller.tryBegin(pane);
    controller.drop({ x: 30, y: 30 });
    expect(store.truth.getParent(pane)?.id).toBe('z2');
  });

  it('cancels on window blur and releases the controller for the next drag', () => {
    const store = buildStore();
    const controller = new DragController(store);
    const document = {};
    const targetWindow = Object.assign(new EventTarget(), { document }) as unknown as Window;
    const pane = asNodeId('p');

    expect(controller.tryBegin(pane, { targetWindow })).toBe(true);
    targetWindow.dispatchEvent(new Event('blur'));
    expect(controller.state()).toBeNull();
    expect(store.truth.getParent(pane)?.id).toBe('z1');
    expect(controller.tryBegin(pane, { targetWindow })).toBe(true);
    controller.cancel();
  });

  it('does not edge-scroll an ancestor registered in a different document', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const store = buildStore();
    const parent = asNodeId('z2');
    const inner = asNodeId('inner');
    store.registerNode(
      createNode({ id: inner, parentId: parent, container: { strategyId: 'stack', config: {} } }),
    );
    const controller = new DragController(store);
    const activeDocument = { defaultView: { getComputedStyle: () => ({}) } };
    const targetWindow = Object.assign(new EventTarget(), {
      document: activeDocument,
    }) as unknown as Window;
    const target = Object.assign(makeFakeElement(0, 0, 150, 150), {
      ownerDocument: activeDocument,
    });
    const foreign = Object.assign(makeFakeElement(0, 0, 150, 150), {
      ownerDocument: {},
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 150,
      clientHeight: 150,
      scrollWidth: 150,
      scrollHeight: 500,
      scrollLeft: 0,
      scrollTop: 0,
    });
    controller.registerDropTarget(parent, foreign, { scrollEl: foreign });
    controller.registerDropTarget(inner, target);
    controller.tryBegin(asNodeId('p'), { targetWindow });
    controller.updateHoverByPoint(75, 140);
    runFrame(frames);
    expect(controller.state()?.hover?.targetId).toBe(inner);
    expect(foreign.scrollTop).toBe(0);
    controller.cancel();
  });

  it('drops pending scroll from an inherited layer when that layer unregisters', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const controller = new DragController(buildStore());
    const id = asNodeId('z2');
    const target = makeFakeElement(0, 0, 150, 150);
    const scroller = Object.assign(makeFakeElement(0, 0, 150, 150), {
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 150,
      clientHeight: 150,
      scrollWidth: 150,
      scrollHeight: 500,
      scrollLeft: 0,
      contains: (el: Element) => el === target,
    });
    let top = 0;
    Object.defineProperty(scroller, 'scrollTop', {
      get: () => top,
      set: (value: number) => {
        top = Math.round(value);
      },
    });
    let fallbackAvailable = false;
    controller.registerDropTarget(id, scroller, {
      scrollEl: () => (fallbackAvailable ? scroller : null),
    });
    const off = controller.registerDropTarget(id, scroller, { scrollEl: scroller });
    controller.registerDropTarget(id, target);
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(75, 103);
    runFrame(frames);
    expect(top).toBe(0);

    off();
    fallbackAvailable = true;
    controller.updateHoverByPoint(75, 103);
    runFrame(frames);
    expect(top).toBe(0);
    runFrame(frames);
    expect(top).toBe(1);
    controller.cancel();
  });

  it('tears into content coordinates when the target scrolls itself', () => {
    const s = new Store();
    const desktop = asNodeId('desktop');
    const stack = asNodeId('stack');
    const pane = asNodeId('pane');
    s.registerNode(
      createNode({ id: desktop, kind: 'zone', container: { strategyId: 'desktop', config: {} } }),
    );
    s.registerNode(
      createNode({
        id: stack,
        kind: 'group',
        parentId: desktop,
        container: { strategyId: 'stack', config: { tear: 'float', tearSize: { w: 50, h: 50 } } },
      }),
    );
    s.registerNode(createNode({ id: pane, parentId: stack, kind: 'panel' }));
    s.showNode(stack);
    s.showNode(pane);
    const strategies = { desktop: desktopStrategy(), stack: stackStrategy };
    const controller = new DragController(
      s,
      (id) => strategies[id as keyof typeof strategies] as never,
    );
    const el = makeFakeElement(0, 0, 320, 240);
    Object.assign(el, {
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 320,
      clientHeight: 240,
      scrollLeft: 0,
      scrollTop: 150,
      contains: (element: Element) => element === el,
    });
    controller.registerDropTarget(desktop, el, { scrollEl: el });
    controller.tryBegin(pane, { cursor: { x: 25, y: 40 } });
    controller.drop();
    expect(s.truth.getNode(pane)?.membership).toMatchObject({
      parentId: desktop,
      placement: { x: 25, y: 190 },
    });
  });

  it('cancel clears state without moving', () => {
    const s = buildStore();
    const c = new DragController(s);
    c.tryBegin(asNodeId('p'));
    c.cancel('outside');
    expect(c.state()).toBeNull();
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
  });

  it('tryBegin returns false when parent is dragOut-locked', () => {
    const s = buildStore();
    s.setLock(asNodeId('z1'), { dragOut: true });
    const c = new DragController(s);
    expect(c.tryBegin(asNodeId('p'))).toBe(false);
  });

  it('hover is rejected when target is accept-locked', async () => {
    const s = buildStore();
    s.setLock(asNodeId('z2'), { accept: true });
    const c = new DragController(s);
    c.tryBegin(asNodeId('p'));
    c.registerDropTarget(asNodeId('z2'), makeFakeElement(0, 0, 100, 100));
    c.updateHoverByPoint(50, 50);
    await new Promise((r) => setTimeout(r, 20));
    expect(c.state()?.hover?.targetId).toBe('z2');
    expect(c.state()?.hover?.accepted).toBe(false);
    c.drop();
    // p remains in z1 because hover wasn't accepted.
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
  });

  it("strategy canAccept rejects drops the strategy can't lay out", async () => {
    // z2's strategy enforces exactly 2 items; it already has 2, so a drop of
    // a third should be rejected.
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z1'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'exactly-two', config: {} },
        id: asNodeId('z2'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z2'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z2'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z1'),
      }),
    );
    s.showNode(asNodeId('a'));
    s.showNode(asNodeId('b'));
    s.showNode(asNodeId('p'));
    const getStrategy = (sid: string): LayoutStrategy<unknown, string, unknown> | undefined =>
      sid === 'exactly-two' ? exactlyTwoStrategy : undefined;
    const c = new DragController(s, getStrategy);
    c.tryBegin(asNodeId('p'));
    c.registerDropTarget(asNodeId('z2'), makeFakeElement(0, 0, 100, 100));
    c.updateHoverByPoint(50, 50);
    await new Promise((r) => setTimeout(r, 20));
    expect(c.state()?.hover?.targetId).toBe('z2');
    expect(c.state()?.hover?.accepted).toBe(false);
  });

  it('lets a replacement disable its inherited split claim', async () => {
    const s = buildStore();
    const outer = asNodeId('z2');
    const inner = asNodeId('inner');
    s.registerNode(
      createNode({
        id: inner,
        parentId: outer,
        container: { strategyId: 'stack', config: {} },
      }),
    );
    s.showNode(inner);
    const c = new DragController(s);
    const outerEl = makeFakeElement(0, 0, 100, 100);
    const innerEl = makeFakeElement(0, 0, 100, 100);
    Object.defineProperty(innerEl, 'parentElement', { value: outerEl });
    c.registerDropTarget(outer, outerEl, {
      splits: true,
      getDropIntent: () => ({ kind: 'split', ontoId: inner, axis: 'x', edge: 'start' }),
    });
    c.registerDropTarget(inner, innerEl, { splits: true, cedes: () => true });
    c.registerDropTarget(inner, innerEl, { splits: false });

    c.tryBegin(asNodeId('p'));
    c.updateHoverByPoint(50, 50);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(c.state()?.hover).toMatchObject({ targetId: outer, intent: { kind: 'split' } });
  });

  it('subscribers fire on state change', () => {
    const s = buildStore();
    const c = new DragController(s);
    const fn = vi.fn();
    c.subscribe(fn);
    c.tryBegin(asNodeId('p'));
    expect(fn).toHaveBeenCalled();
  });
});

describe('DragController — rAF throttle + cursor', () => {
  it('coalesces multiple updateHoverByPoint calls within one frame', async () => {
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
      }),
    );
    const controller = new DragController(store);

    const el = makeRectEl({ left: 0, top: 0, right: 100, bottom: 100 });
    controller.registerDropTarget(asNodeId('tgt'), el);
    controller.tryBegin(asNodeId('src'));

    const listener = vi.fn();
    controller.subscribe(listener);
    listener.mockClear();

    controller.updateHoverByPoint(10, 10);
    controller.updateHoverByPoint(20, 20);
    controller.updateHoverByPoint(30, 30);

    // Drain the rAF queue.
    await new Promise((r) => setTimeout(r, 20));

    // Only one hover update emitted (the latest), not three.
    expect(listener).toHaveBeenCalledTimes(1);
    expect(controller.state()?.cursor).toEqual({ x: 30, y: 30 });
  });

  it('cancels pending rAF on drop()', async () => {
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
      }),
    );
    const controller = new DragController(store);
    controller.registerDropTarget(
      asNodeId('tgt'),
      makeRectEl({ left: 0, top: 0, right: 100, bottom: 100 }),
    );
    controller.tryBegin(asNodeId('src'));

    controller.updateHoverByPoint(10, 10);
    controller.drop();
    await new Promise((r) => setTimeout(r, 20));
    // After drop, controller.active is null; no late hover update should
    // reintroduce state.
    expect(controller.state()).toBeNull();
  });

  it('drop() passes hover.insertIndex to moveNode', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('src-parent'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('tgt'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('src'),
        parentId: asNodeId('src-parent'),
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
    const moveSpy = vi.spyOn(store, 'moveNode');
    const controller = new DragController(store);
    controller.registerDropTarget(
      asNodeId('tgt'),
      makeRectEl({ left: 0, top: 0, right: 100, bottom: 100 }),
      { getInsertionIndex: () => 1 },
    );
    controller.tryBegin(asNodeId('src'));
    controller.updateHoverByPoint(50, 50);
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        controller.drop();
        expect(moveSpy).toHaveBeenCalledWith(
          'src',
          'tgt',
          1,
          expect.objectContaining({ clearCell: true }),
        );
        resolve();
      }, 20);
    });
  });
});

/** A window that only dispatches events, enough for the safety-net listeners. */
function stubWindow(): EventTarget {
  const win = new EventTarget();
  vi.stubGlobal('window', win);
  return win;
}

function pointer(type: string, pointerId: number, pointerType = ''): Event {
  return Object.assign(new Event(type), { pointerId, pointerType, clientX: 50, clientY: 50 });
}

/** p in z1, dragged over z2 and hovering it, accepted. */
async function hoveringZ2(
  pointerId?: number,
  pointerType?: string,
): Promise<{ s: Store; c: DragController }> {
  const s = buildStore();
  const c = new DragController(s);
  c.registerDropTarget(asNodeId('z2'), makeFakeElement(0, 0, 100, 100));
  c.tryBegin(asNodeId('p'), {
    ...(pointerId === undefined ? {} : { pointerId }),
    ...(pointerType === undefined ? {} : { pointerType }),
  });
  c.updateHoverByPoint(50, 50);
  await new Promise((r) => setTimeout(r, 20));
  expect(c.state()?.hover?.accepted).toBe(true);
  return { s, c };
}

describe('DragController — window safety net', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['mouseup', 'pointermove'])('drops an unbound chord on %s', async (type) => {
    const win = stubWindow();
    const { s, c } = await hoveringZ2();
    win.dispatchEvent(Object.assign(pointer(type, 7, 'mouse'), { button: 0, buttons: 2 }));
    expect(s.truth.getParent(asNodeId('p'))?.id).toBe('z2');
    expect(c.state()).toBeNull();
    win.dispatchEvent(Object.assign(pointer('pointerup', 7, 'mouse'), { button: 2, buttons: 0 }));
    expect(s.truth.getParent(asNodeId('p'))?.id).toBe('z2');
  });

  it('publishes a moved target to a still pointer when the offer is unchanged', async () => {
    stubWindow();
    const c = new DragController(buildStore());
    let left = 0;
    const element = makeFakeElement(0, 0, 100, 100);
    element.getBoundingClientRect = () =>
      makeFakeElement(left, 0, 100, 100).getBoundingClientRect();
    c.registerDropTarget(asNodeId('z2'), element);
    c.tryBegin(asNodeId('p'));
    c.updateHoverByPoint(50, 50);
    await vi.waitFor(() => expect(c.state()?.hover?.targetId).toBe('z2'));
    const before = c.state();
    left = 20;
    await vi.waitFor(() => expect(c.state()).not.toBe(before));
    expect(c.state()?.cursor).toEqual({ x: 50, y: 50 });
    expect(c.state()?.hover).toEqual(before?.hover);
    left = 70;
    await vi.waitFor(() => expect(c.state()?.hover).toBeNull());
    c.cancel();
  });

  it('asks for frames only while a drag is active', () => {
    stubWindow();
    const pending = new Map<number, () => void>();
    let handle = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => {
      pending.set(++handle, callback);
      return handle;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => pending.delete(id));
    const run = () => {
      const due = [...pending.values()];
      pending.clear();
      for (const callback of due) callback();
    };
    const c = new DragController(buildStore());
    c.registerDropTarget(asNodeId('z2'), makeFakeElement(0, 0, 100, 100));
    run();
    expect(pending.size).toBe(0);
    for (const end of [
      () => c.cancel(),
      () => c.drop({ x: 500, y: 500 }),
      () => window.dispatchEvent(new Event('blur')),
    ]) {
      expect(c.tryBegin(asNodeId('p'), { cursor: { x: 50, y: 50 } })).toBe(true);
      run();
      expect(c.state()?.hover?.targetId).toBe('z2');
      run();
      expect(pending.size).toBe(1);
      end();
      expect(c.state()).toBeNull();
      expect(pending.size).toBe(0);
    }
  });

  it('cancels on a window pointercancel instead of dropping', async () => {
    const win = stubWindow();
    const { s, c } = await hoveringZ2(1);
    win.dispatchEvent(pointer('pointercancel', 1));
    expect(c.state()).toBeNull();
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual([]);
  });

  it('drops on a window pointerup from the pointer that began the drag', async () => {
    const win = stubWindow();
    const { s, c } = await hoveringZ2(1);
    win.dispatchEvent(pointer('pointerup', 1));
    expect(c.state()).toBeNull();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['p']);
  });

  it("ignores another pointer's pointerup and pointercancel", async () => {
    const win = stubWindow();
    const { s, c } = await hoveringZ2(1);
    win.dispatchEvent(pointer('pointerup', 2));
    win.dispatchEvent(pointer('pointercancel', 2));
    expect(c.state()?.draggingId).toBe('p');
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
  });

  it('drops only on a release of the pointer type that began the drag', async () => {
    const win = stubWindow();
    const { s, c } = await hoveringZ2(undefined, 'mouse');
    win.dispatchEvent(pointer('pointerup', 2, 'touch'));
    expect(c.state()?.draggingId).toBe('p');
    win.dispatchEvent(pointer('pointerup', 1, 'mouse'));
    expect(c.state()).toBeNull();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['p']);
  });

  it('takes any pointer when the drag began without one', async () => {
    const win = stubWindow();
    const { s, c } = await hoveringZ2();
    win.dispatchEvent(pointer('pointerup', 7));
    expect(c.state()).toBeNull();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['p']);
  });
});

describe('DragController — a hovered target that unregisters', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('clears the highlight installed from a reentrant attribute callback', () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const controller = new DragController(buildStore());
    const target = (removed?: (key: string) => void) => {
      const attrs = new Map<string, string>();
      const el = Object.assign(makeFakeElement(0, 0, 100, 100), {
        setAttribute: (key: string, value: string) => attrs.set(key, value),
        removeAttribute: (key: string) => {
          attrs.delete(key);
          removed?.(key);
        },
      });
      return { el, attrs };
    };
    const b = target();
    const c = target();
    let replace = () => {};
    const a = target((key) => {
      if (key === 'data-drop-target') replace();
    });
    let active = a.el;
    const registration = controller.registerDropTarget(asNodeId('z2'), () => active);
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(50, 50);
    runFrame(frames);
    expect(a.attrs.get('data-drop-target')).toBe('true');
    replace = () => {
      replace = () => {};
      active = c.el;
      registration.update({});
    };
    active = b.el;
    registration.update({});
    expect(c.attrs.get('data-drop-target')).toBe('true');
    controller.cancel();
    expect([...a.attrs, ...b.attrs, ...c.attrs]).toEqual([]);
  });

  it('clears data-drop-target from its element', async () => {
    const s = buildStore();
    const c = new DragController(s);
    const attrs = new Map<string, string>();
    const el = {
      ...makeFakeElement(0, 0, 100, 100),
      getBoundingClientRect: makeFakeElement(0, 0, 100, 100).getBoundingClientRect,
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k),
      parentElement: null,
    } as unknown as Element;
    const off = c.registerDropTarget(asNodeId('z2'), el);
    c.tryBegin(asNodeId('p'));
    c.updateHoverByPoint(50, 50);
    await new Promise((r) => setTimeout(r, 20));
    expect(attrs.get('data-drop-target')).toBe('true');
    const broken = c.registerDropTarget(asNodeId('z2'), () => {
      throw new Error('view is reconfiguring');
    });
    expect(attrs.get('data-drop-target')).toBe('true');
    broken();
    off();
    expect(attrs.has('data-drop-target')).toBe(false);
    expect(attrs.has('data-drop-rejected')).toBe(false);
  });
});

function makeRectEl(rect: { left: number; top: number; right: number; bottom: number }): Element {
  return {
    getBoundingClientRect: () => ({
      ...rect,
      width: rect.right - rect.left,
      height: rect.bottom - rect.top,
      x: rect.left,
      y: rect.top,
      toJSON() {},
    }),
    setAttribute() {},
    removeAttribute() {},
    parentElement: null,
  } as unknown as Element;
}

function makeFakeElement(x: number, y: number, w: number, h: number): Element {
  return {
    getBoundingClientRect: () => ({
      left: x,
      top: y,
      right: x + w,
      bottom: y + h,
      width: w,
      height: h,
      x,
      y,
      toJSON: () => ({}),
    }),
    setAttribute() {},
    removeAttribute() {},
    parentElement: null,
  } as unknown as Element;
}

it('keeps nested drop targets with the moving view even when their parent has a portal', () => {
  const store = buildStore();
  const outer = asNodeId('z2');
  const middle = asNodeId('middle');
  const originalChild = asNodeId('original-child');
  const portalChild = asNodeId('portal-child');
  for (const [id, parentId] of [
    [middle, outer],
    [originalChild, middle],
    [portalChild, middle],
  ] as const) {
    store.registerNode(
      createNode({ id, parentId, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(id);
  }
  store.showNode(outer);
  const document = {
    defaultView: { getComputedStyle: () => ({ position: 'static', overflow: 'visible' }) },
  };
  const view = (y: number, parentElement: Element | null = null) =>
    Object.assign(makeFakeElement(0, y, 100, 50), { parentElement, ownerDocument: document });
  const outerView = view(0);
  const originalView = view(100, outerView);
  const portalView = view(300);
  const controller = new DragController(store);
  controller.registerDropTarget(outer, outerView, {
    childPoints:
      () =>
      (_, { x, y }) =>
        onScreen({ x, y: y + 100 }),
  });
  controller.registerDropTarget(middle, originalView, {
    childPoints:
      () =>
      (_, { x, y }) =>
        onScreen({ x, y: y + 30 }),
  });
  const removePortal = controller.registerDropTarget(middle, portalView);
  controller.registerDropTarget(originalChild, view(130, originalView));
  controller.registerDropTarget(portalChild, view(300, portalView));
  const dropAt = (y: number) => {
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 50, y });
    const parent = store.truth.getParent(asNodeId('p'))?.id;
    store.moveNode(asNodeId('p'), asNodeId('z1'));
    return parent;
  };
  expect(dropAt(20)).toBe(originalChild);
  expect(dropAt(320)).toBe(portalChild);
  removePortal();
  expect(dropAt(20)).toBe(originalChild);
});

it.each(['span', 'button', 'fieldset'])(
  'uses the overflow clip of an inline %s box',
  (localName) => {
    const store = buildStore();
    const controller = new DragController(store);
    const clip = Object.assign(makeFakeElement(0, 0, 100, 100), {
      localName,
      namespaceURI: 'http://www.w3.org/1999/xhtml',
      matches: (selector: string) => selector.split(', ').includes(localName),
      clientWidth: 100,
      clientHeight: 100,
    });
    const target = Object.assign(makeFakeElement(100, 0, 100, 100), {
      parentElement: clip,
      ownerDocument: {
        defaultView: {
          getComputedStyle: (el: Element) =>
            el === clip
              ? { display: 'inline', overflow: 'hidden' }
              : { display: 'block', overflow: 'visible' },
        },
      },
    });
    controller.registerDropTarget(asNodeId('z2'), target);
    controller.tryBegin(asNodeId('p'));
    controller.drop({ x: 150, y: 50 });
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe(localName === 'span' ? 'z2' : 'z1');
  },
);

it('keeps drop geometry with the published parent until the DOM catches up', () => {
  const store = buildStore(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
  const outer = asNodeId('z2');
  const inner = asNodeId('inner');
  store.registerNode(
    createNode({ id: inner, parentId: outer, container: { strategyId: 'stack', config: {} } }),
  );
  store.showNode(outer);
  store.showNode(inner);
  store.flushNow();
  const document = {
    defaultView: { getComputedStyle: () => ({ position: 'static', overflow: 'visible' }) },
  };
  const outerView = Object.assign(makeFakeElement(0, 0, 100, 50), { ownerDocument: document });
  const innerView = Object.assign(makeFakeElement(0, 100, 100, 50), {
    ownerDocument: document,
    parentElement: outerView,
  });
  const controller = new DragController(store);
  controller.registerDropTarget(outer, outerView, {
    childPoints:
      () =>
      (_, { x, y }) =>
        onScreen({ x, y: y + 100 }),
  });
  controller.registerDropTarget(inner, innerView);
  store.moveNode(inner, asNodeId('z1'));
  expect(store.published.getParent(inner)?.id).toBe(outer);
  // biome-ignore lint/complexity/useLiteralKeys: Bracket access exercises the registered target directly.
  const target = controller['elements'].get(inner)?.[0]?.target;
  expect(target?.geometryCarrier?.()).toBe(inner);
  store.flushNow();
  expect(target?.geometryCarrier?.()).toBeNull();
});

it('prefers an exact element for inherited drop geometry', () => {
  const controller = new DragController(buildStore());
  const id = asNodeId('z2');
  const outer = makeFakeElement(0, 0, 100, 100);
  const inner = Object.assign(makeFakeElement(0, 0, 100, 100), { parentElement: outer });
  const innerPoints = () => onScreen({ x: 10, y: 20 });
  const outerPoints = () => onScreen({ x: 30, y: 40 });
  const innerSizes = new Map([[asNodeId('p'), { w: 100, h: 50 }]]);
  const outerSizes = new Map([[asNodeId('p'), { w: 30, h: 40 }]]);
  controller.registerDropTarget(id, inner, {
    childPoints: () => innerPoints,
    drawnPlacements: () => innerSizes,
  });
  controller.registerDropTarget(id, outer, {
    childPoints: () => outerPoints,
    drawnPlacements: () => outerSizes,
  });
  controller.registerDropTarget(id, inner, { acceptPolicy: () => true });

  // biome-ignore lint/complexity/useLiteralKeys: Bracket access exercises the registered target directly.
  const target = controller['elements'].get(id)?.at(-1)?.target;
  expect(target?.drawnPlacements?.()).toBe(innerSizes);
  expect(target?.childPoints?.()).toBe(innerPoints);
});

it.each(['static', 'absolute', 'fixed'])(
  'attributes a %s scroller and clip to the pane only when the pane holds it',
  (position) => {
    const controller = new DragController(buildStore());
    const id = asNodeId('z2');
    const pane = Object.assign(makeFakeElement(0, 0, 100, 100), {
      getAttribute: (name: string) => (name === 'data-placement-box' ? 'pane' : null),
    });
    const scroller = Object.assign(makeFakeElement(0, 0, 100, 100), {
      parentElement: pane,
      clientWidth: 100,
      clientHeight: 100,
      ownerDocument: {
        defaultView: {
          getComputedStyle: (el: Element) => ({ position: el === pane ? 'static' : position }),
        },
      },
    });
    controller.registerDropTarget(id, scroller, { scrollEl: scroller });
    // biome-ignore lint/complexity/useLiteralKeys: Bracket access exercises the registered target directly.
    const target = controller['elements'].get(id)?.[0]?.target;
    const expected = position === 'static' ? 'pane' : undefined;
    expect(target?.scroll?.within?.()).toBe(expected);
    expect(target?.clips?.()?.map((clip) => clip.within)).toEqual([expected, expected]);
  },
);

it.each(['drop', 'cancel'] as const)(
  'keeps live target elements only during a sample before %s',
  (end) => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const controller = new DragController(buildStore());
    const id = asNodeId('z2');
    const first = makeFakeElement(0, 0, 100, 100);
    const next = makeFakeElement(100, 0, 100, 100);
    let element = first;
    const read = vi.fn(() => element);
    const samples: number[] = [];
    controller.registerDropTarget(id, read, {
      acceptPolicy: () => {
        // biome-ignore lint/complexity/useLiteralKeys: The sample cache has no public accessor.
        samples.push(controller['dropSampleElements']?.size ?? 0);
        return true;
      },
    });
    controller.tryBegin(asNodeId('p'));
    controller.updateHoverByPoint(50, 50);
    runFrame(frames);
    expect(samples).toContain(1);
    // biome-ignore lint/complexity/useLiteralKeys: The sample cache has no public accessor.
    expect(controller['dropSampleElements']).toBeUndefined();
    element = next;
    read.mockClear();
    controller.updateHoverByPoint(150, 50);
    runFrame(frames);
    expect(read).toHaveReturnedWith(next);
    controller[end]();
    // biome-ignore lint/complexity/useLiteralKeys: The sample cache has no public accessor.
    expect(controller['dropSampleElements']).toBeUndefined();
  },
);

it.each(['frame', 'release'])(
  'honors a modal in a new closed shadow root on the first %s',
  (mode) => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const store = buildStore();
    const controller = new DragController(store);
    const source = asNodeId('p');
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
    const host = Object.assign(makeFakeElement(0, 0, 100, 100), { isConnected: true });
    const dialog = Object.assign(makeFakeElement(200, 200, 100, 100), {
      localName: 'dialog',
      isConnected: true,
      matches: (selector: string) => selector === 'dialog:modal',
    });
    const root = Object.assign(new EventTarget(), { host, elementFromPoint: () => dialog });
    const view = Object.assign(new EventTarget(), {
      getComputedStyle: () => ({ display: 'block', position: 'static' }),
    });
    const doc = Object.assign(new EventTarget(), {
      elementFromPoint: () => host,
      defaultView: view,
    });
    Object.assign(view, { document: doc });
    const background = Object.assign(makeFakeElement(0, 0, 100, 100), {
      ownerDocument: doc,
      hasAttribute: () => false,
    });
    const replacement = Object.assign(makeFakeElement(200, 200, 100, 100), {
      ownerDocument: doc,
      getRootNode: () => root,
      parentElement: dialog,
      hasAttribute: () => false,
    });
    let mounted = false;
    controller.registerDropTarget(asNodeId('z2'), background);
    controller.registerDropTarget(other, () => (mounted ? replacement : null));
    expect(controller.tryBegin(source, { targetWindow: view as unknown as Window })).toBe(true);
    const point = { x: 50, y: 50 };
    mounted = true;
    if (mode === 'frame') {
      controller.updateHoverByPoint(point.x, point.y);
      runFrame(frames);
      expect(controller.state()?.hover).toBeNull();
      controller.cancel();
    } else {
      controller.drop(point);
      expect(store.truth.getParent(source)?.id).toBe('z1');
    }
  },
);
