import { describe, expect, it, vi } from 'vitest';
import { DragController, pointerDragSource } from '../dnd/DragController.js';
import { createDropWorld } from '../dnd/hand-preview.js';
import {
  applyMove,
  asNodeId,
  ContainerHost,
  createNode,
  desktopStrategy,
  type FloatingState,
  floatingStrategy,
  floatNode,
  type LayoutItem,
  type LayoutStrategy,
  type NodeId,
  pageStrategy,
  resolveMove,
  runStrategyForContainer,
  type ScreenRectInput,
  type Size,
  Store,
  stackStrategy,
  stripStrategy,
} from '../index.js';
import type { AnyLayoutStrategy } from '../layout-types.js';
import { onScreen } from '../space.js';
import { coreOf } from '../store/core.js';
import { checkAccept } from './accept/trial.js';
import { commitDrop, createIdMaker } from './commit/drop.js';
import { DragEngine } from './index.js';

const STRATEGIES: Record<string, unknown> = {
  'floating-strip': floatingStrategy(stripStrategy),
  desktop: desktopStrategy(),
  stack: stackStrategy,
  'editor-tabs': stackStrategy,
  'floating-stack': floatingStrategy(stackStrategy),
  strip: stripStrategy,
};

const id = asNodeId;
const ROOT = id('root');
const STACK = id('stack');

const ROOT_BOX: ScreenRectInput = { x: 100, y: 50, z: 0, w: 600, h: 400 };
const STACK_BOX: ScreenRectInput = { x: 100, y: 50, z: 0, w: 200, h: 300 };

interface Setup {
  store?: Store;
  root?: string;
  rootConfig?: Record<string, unknown>;
  stackConfig?: Record<string, unknown>;
  stackStrategyId?: string;
  newStackConfig?: Record<string, unknown>;
  stackAdmissionOnly?: boolean;
  stackLayout?: typeof stackStrategy.layout;
  floatStrategy?: AnyLayoutStrategy;
  stackBounds?: (() => ScreenRectInput) | false;
  naturalSizeOf?: (parentId: NodeId, childId: NodeId) => Size | undefined;
}

/** root → stack → a, b; the stack docked at the root's left edge. */
function setup({
  store: s = new Store(),
  root = 'floating-strip',
  rootConfig = {},
  stackConfig,
  stackStrategyId = 'stack',
  newStackConfig,
  stackAdmissionOnly,
  stackLayout,
  floatStrategy,
  stackBounds = () => STACK_BOX,
  naturalSizeOf,
}: Setup = {}) {
  s.registerNode(
    createNode({ id: ROOT, kind: 'zone', container: { strategyId: root, config: rootConfig } }),
  );
  s.registerNode(
    createNode({
      id: STACK,
      kind: 'group',
      parentId: ROOT,
      container: {
        strategyId: stackStrategyId,
        config: stackConfig ?? { tear: 'float', headerSize: 24, padding: 4 },
      },
    }),
  );
  s.showNode(STACK);
  for (const t of ['a', 'b']) {
    s.registerNode(createNode({ id: id(t), kind: 'panel', focus: true, parentId: STACK }));
    s.showNode(id(t));
  }
  const e = new DragEngine(s, {
    ...(naturalSizeOf ? { naturalSizeOf } : {}),
    ...(newStackConfig ? { stackConfig: newStackConfig } : {}),
    getStrategy: (sid) => {
      if (sid === root && floatStrategy) return floatStrategy;
      if (sid === 'stack' && stackAdmissionOnly) {
        return { name: 'admission', layout: () => ({ placements: new Map(), affordances: [] }) };
      }
      if (sid === 'stack' && stackLayout) return { ...stackStrategy, layout: stackLayout } as never;
      return STRATEGIES[sid] as never;
    },
  });
  // The stack is inside the root, so it claims its own box.
  e.addDropTarget(ROOT, { bounds: () => ROOT_BOX, depth: () => 1 });
  if (stackBounds) {
    e.addDropTarget(STACK, {
      bounds: stackBounds,
      depth: () => 2,
      getInsertionIndex: () => 0,
    });
  }
  return { s, e };
}

function transactions(s: Store): () => number {
  let n = 0;
  s.events.on('transaction.begin', () => {
    n += 1;
  });
  return () => n;
}

describe('DragEngine — tear: float', () => {
  it.each(['flow', 'floating child'] as const)('keeps a %s transfer ordinary', (mode) => {
    const { s, e } = setup({
      root: 'desktop',
      stackStrategyId: 'floating-stack',
      stackConfig: { inner: { tear: 'float', tearSize: { w: 240, h: 160 } } },
    });
    const a = id('a');
    // The desktop refuses a window with no size of its own.
    s.patchPlacement(a, { size: { w: 120, h: 90 } });
    if (mode === 'flow') s.setHints(STACK, { render: 'flow' });
    else s.patchPlacement(a, { floating: true });

    expect(e.tryBegin(a)).toBe(true);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ targetId: ROOT, accepted: true });
    expect(e.state()?.hover?.tear).toBeFalsy();
    e.drop();
    expect(s.truth.getParent(a)?.id).toBe(ROOT);
    expect(s.truth.getNode(a)?.hints?.preferredSize).toBeUndefined();
  });

  it('resolves docking against the floating registry of the mounted source parent', () => {
    const { s, e } = setup({ root: 'stack' });
    const a = id('a');
    const mounted = floatingStrategy(stackStrategy);
    const host = new ContainerHost(s, ROOT, new Map([['stack', mounted as never]]));
    host.setViewport({ w: 600, h: 400 });
    s.setHints(a, { preferredSize: { w: 80, h: 50 } });
    floatNode(s, mounted as never, a, ROOT, { at: { x: 360, y: 150 }, size: { w: 240, h: 160 } });
    expect(s.getPlacement(a).floating).toBe(true);

    expect(e.tryBegin(a)).toBe(true);
    e.updateHoverByPoint(150, 110);
    expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: true });
    e.drop();
    expect(s.truth.getParent(a)?.id).toBe(STACK);
    expect(s.getPlacement(a).floating).toBeUndefined();
    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual({ w: 80, h: 50 });
    host.destroy();
  });

  it('hands a desktop icon to a controlled stack as an ordinary insert', () => {
    const { s, e } = setup({ root: 'desktop' });
    const icon = id('icon');
    s.registerNode(
      createNode({ id: icon, parentId: ROOT, placement: { icon: true, x: 60, y: 70 } }),
    );
    s.showNode(icon);
    const accept = vi.fn();
    e.registerOrderControl(STACK, accept);

    expect(e.tryBegin(icon)).toBe(true);
    e.updateHoverByPoint(150, 110);
    expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: true });
    e.drop();
    expect(accept).toHaveBeenCalledWith(
      [icon, id('a'), id('b')],
      expect.objectContaining({ movedId: icon }),
    );
    expect(s.getPlacement(icon)).toEqual({ icon: true, x: 60, y: 70 });
  });

  it('tears to a headless desktop with an admission-only strategy lookup', () => {
    const { s } = setup({ root: 'desktop' });
    const e = new DragEngine(s, {
      getStrategy: (name) =>
        name === 'desktop'
          ? {
              name: 'admission',
              layout: () => ({ placements: new Map(), affordances: [] }),
              canAccept: () => true,
            }
          : undefined,
    });
    e.addDropTarget(ROOT, { bounds: () => ROOT_BOX });
    e.addDropTarget(STACK, { bounds: () => STACK_BOX, depth: () => 2 });
    const source = id('a');
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ accepted: true, tear: true });
    e.drop();
    expect(s.truth.getParent(source)?.id).toBe(ROOT);
    expect(s.getPlacement(source)).toMatchObject({ x: 400, y: 150 });
  });

  it('docks a split into a new built-in stack under a drawn headless strip', () => {
    const { s } = setup({ root: 'desktop' });
    const zone = id('headless-strip');
    const onto = id('onto');
    const source = id('a');
    s.registerNode(
      createNode({
        id: zone,
        container: {
          strategyId: 'strip',
          config: {
            drop: { wrap: { strategyId: 'stack', config: { tear: 'float' } } },
          },
        },
      }),
    );
    s.registerNode(createNode({ id: onto, parentId: zone }));
    s.showNode(zone);
    s.showNode(onto);
    s.setHints(source, { preferredSize: { w: 80, h: 50 } });
    floatNode(s, desktopStrategy() as never, source, ROOT, {
      at: { x: 360, y: 150 },
      size: { w: 240, h: 160 },
    });
    runStrategyForContainer(s, zone, { w: 600, h: 400 }, stripStrategy, undefined);
    const e = new DragEngine(s);
    e.addDropTarget(zone, {
      bounds: () => STACK_BOX,
      getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'x', edge: 'end' }),
    });
    e.tryBegin(source);
    e.drop({ x: 150, y: 110 });
    expect(s.truth.getParent(source)?.container?.strategyId).toBe('stack');
    expect(s.getPlacement(source)).not.toHaveProperty('x');
    expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 80, h: 50 });
  });

  it('clears retained placement when inserting a minimized torn tab', () => {
    const desktop = desktopStrategy(stripStrategy);
    const { s, e } = setup({
      root: 'desktop',
      rootConfig: { minimize: 'icon' },
      floatStrategy: desktop as never,
    });
    const source = id('a');
    s.setHints(source, { preferredSize: { w: 80, h: 50 } });
    floatNode(s, desktop as never, source, ROOT, {
      at: { x: 360, y: 150 },
      size: { w: 240, h: 160 },
    });
    s.patchPlacement(source, { minimized: true });
    e.tryBegin(source);
    e.drop({ x: 150, y: 110 });
    expect(s.truth.getParent(source)?.id).toBe(STACK);
    expect(s.getPlacement(source)).not.toHaveProperty('x');
    expect(s.getPlacement(source)).not.toHaveProperty('sizeRecord');
    expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 80, h: 50 });
  });

  it.each([false, true])(
    'docks a desktop arrival only if the inner stack receives it (icon %s)',
    (icon) => {
      const { s } = setup({ root: 'desktop' });
      const receiver = id('receiver');
      const source = id('moving');
      const wrapped = desktopStrategy(stackStrategy);
      s.registerNode(
        createNode({
          id: receiver,
          container: { strategyId: 'desktop-tabs', config: { inner: { tear: 'float' } } },
        }),
      );
      s.showNode(receiver);
      s.registerNode(
        createNode({
          id: source,
          parentId: ROOT,
          placement: { x: 80, y: 50, ...(icon ? { icon: true, minimized: true } : {}) },
          hints: { preferredSize: { w: 100, h: 80 } },
        }),
      );
      s.showNode(source);
      const e = new DragEngine(s, {
        getStrategy: (name) => (name === 'desktop-tabs' ? (wrapped as never) : undefined),
      });
      e.addDropTarget(receiver, { bounds: () => STACK_BOX, getInsertionIndex: () => 0 });
      e.tryBegin(source);
      e.drop({ x: 150, y: 110 });
      expect(s.truth.getParent(source)?.id).toBe(receiver);
      expect(s.getPlacement(source).x).toBe(icon ? undefined : 80);
    },
  );

  it.each([false, true])(
    'handles a headless wrapped stack with an onto-child floating=%s',
    (floating) => {
      const { s, e } = setup({
        stackStrategyId: 'floating-stack',
        stackConfig: { inner: { show: 'dropped' } },
      });
      const onto = id('a');
      const moving = id('moving');
      if (floating) {
        s.patchPlacement(onto, { floating: true });
        s.setHints(onto, { preferredSize: { w: 100, h: 80 } });
      }
      s.registerNode(createNode({ id: moving, parentId: ROOT }));
      s.showNode(moving);
      e.addDropTarget(STACK, {
        bounds: () => STACK_BOX,
        depth: () => 2,
        getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
      });

      expect(e.tryBegin(moving)).toBe(true);
      e.updateHoverByPoint(150, 110);
      expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: true });
      e.drop();
      const parent = s.truth.getParent(moving);
      if (floating) {
        expect(parent?.id).not.toBe(STACK);
        expect(parent?.container?.childOrder).toEqual([onto, moving]);
      } else {
        expect(parent?.id).toBe(STACK);
        expect(parent?.container?.childOrder).toEqual([onto, id('b'), moving]);
        expect(parent?.container?.config).toMatchObject({ inner: { activeId: moving } });
      }
    },
  );

  it('ignores registered descendants of the inactive tab in a headless stack', () => {
    const { s, e } = setup();
    const first = id('a');
    const second = id('b');
    const moving = id('moving');
    s.setActiveChild(STACK, first);
    const targets = [id('first-drop'), id('second-drop')];
    for (const [tab, target, depth] of [
      [first, targets[0], 3],
      [second, targets[1], 4],
    ] as const) {
      if (target === undefined) continue;
      s.ensureContainer(tab, 'strip', {});
      s.registerNode(
        createNode({ id: target, parentId: tab, container: { strategyId: 'strip', config: {} } }),
      );
      s.showNode(target);
      e.addDropTarget(target, { bounds: () => STACK_BOX, depth: () => depth });
    }
    s.registerNode(createNode({ id: moving, parentId: ROOT }));
    s.showNode(moving);

    expect(e.tryBegin(moving)).toBe(true);
    e.updateHoverByPoint(150, 110);
    expect(e.state()?.hover).toMatchObject({ targetId: targets[0], accepted: true });
    s.setActiveChild(STACK, second);
    e.updateHoverByPoint(151, 110);
    expect(e.state()?.hover).toMatchObject({ targetId: targets[1], accepted: true });
  });

  it('tears and docks with the wrapped stack config in the engine registry', () => {
    const size = { w: 240, h: 160 };
    const { s, e } = setup({
      root: 'desktop',
      stackStrategyId: 'floating-stack',
      stackConfig: { inner: { tear: 'float', tearSize: size } },
    });
    const a = id('a');
    expect(e.tryBegin(a)).toBe(true);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ targetId: ROOT, tear: true, accepted: true });
    e.drop();
    expect(s.truth.getParent(a)?.id).toBe(ROOT);
    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(size);

    expect(e.tryBegin(a)).toBe(true);
    e.updateHoverByPoint(150, 110);
    expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: true });
    e.drop();
    expect(s.truth.getParent(a)?.id).toBe(STACK);
    expect(s.getPlacement(a)).toEqual({});
    expect(s.truth.getNode(a)?.hints?.preferredSize).toBeUndefined();
  });

  it('docks a focused torn tab by keyboard with the same metadata as a pointer insert', () => {
    const arrivals = (keyboard: boolean) => {
      const { s, e } = setup({ root: 'desktop' });
      const a = id('a');
      s.showNode(ROOT);
      s.setHints(a, { preferredSize: { w: 80, h: 50 } });
      expect(e.tryBegin(a)).toBe(true);
      e.updateHoverByPoint(500, 200);
      expect(e.state()?.hover).toMatchObject({ targetId: ROOT, tear: true, accepted: true });
      e.drop();
      expect(s.truth.getParent(a)?.id).toBe(ROOT);
      s.focusNode(a);
      const count = transactions(s);
      if (keyboard) {
        const input = {
          store: s,
          from: a,
          direction: 'left' as const,
          geometry: {
            rectOf: (pane: NodeId) =>
              pane === a
                ? { x: 400, y: 50, z: 0, w: 100, h: 100 }
                : pane === id('b')
                  ? { x: 100, y: 50, z: 0, w: 100, h: 100 }
                  : null,
          },
        };
        expect(resolveMove({ ...input, orderControlFor: () => vi.fn() })).toBeNull();
        const plan = resolveMove(input)!;
        expect(plan).toMatchObject({ parentId: STACK });
        applyMove(s, plan);
        expect(s.truth.focusedId).toBe(a);
        expect(s.truth.getNode(STACK)?.container?.config).toMatchObject({ activeId: a });
        expect(count()).toBe(1);
      } else {
        expect(e.tryBegin(a)).toBe(true);
        e.updateHoverByPoint(150, 110);
        expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: true });
        e.drop();
      }
      expect(s.truth.getParent(a)?.id).toBe(STACK);
      return { placement: s.getPlacement(a), preferred: s.truth.getNode(a)?.hints?.preferredSize };
    };
    expect(arrivals(true)).toEqual(arrivals(false));
  });

  it('projects the active collapse extent for both tear admission and placement', () => {
    const resident = id('resident');
    const source = id('a');
    const store = new Store({
      collapsePolicy: ({ id, drag }) =>
        id === resident ? { extent: drag?.ids.includes(source) ? 150 : 20 } : null,
    });
    const base = desktopStrategy();
    const strategy: AnyLayoutStrategy = {
      ...base,
      canAccept: (items) => items.find((item) => item.id === source)?.placement?.x === 150,
      float: {
        keys: ['x'],
        place({ items }) {
          return {
            placement: { x: items?.find((item) => item.id === resident)?.collapse?.extent },
          };
        },
      },
    };
    const { s, e } = setup({ store, root: 'desktop', floatStrategy: strategy });
    s.registerNode(
      createNode({
        id: resident,
        kind: 'group',
        parentId: ROOT,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.showNode(resident);

    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ accepted: true, tear: true });
    e.drop();

    expect(s.truth.getParent(source)?.id).toBe(ROOT);
    expect(s.getPlacement(source).x).toBe(150);
  });

  it('keeps the admitted gesture active while move listeners run', () => {
    const { s, e } = setup();
    const source = id('a');
    const move = vi.fn(() => {
      e.cancel('escape');
      return e.state()?.draggingId;
    });
    s.events.on('node.moved', ({ id }) => {
      if (id === source) move();
    });
    e.tryBegin(source);
    e.drop({ x: 500, y: 200 });
    expect(move).toHaveBeenCalledOnce();
    expect(move).toHaveReturnedWith(source);
    expect(s.truth.getParent(source)?.id).toBe(ROOT);
    expect(e.state()).toBeNull();
  });

  it('excludes a torn pane’s measured docked size from admission', () => {
    const source = id('a');
    const base = desktopStrategy();
    const canAccept = vi.fn<NonNullable<typeof base.canAccept>>(
      (items) => items.find((item) => item.id === source)?.natural === undefined,
    );
    const { s, e } = setup({ root: 'desktop', floatStrategy: { ...base, canAccept } as never });
    s.setHints(source, { sizing: { w: 'content', h: 'content' } });
    const host = new ContainerHost(s, STACK, new Map([['stack', stackStrategy as never]]));
    host.setViewport({ w: 200, h: 300 });
    host.setNaturalSize(source, { w: 500, h: 400 });
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ accepted: true, tear: true });
    expect(canAccept).toHaveBeenCalled();
    expect(
      canAccept.mock.lastCall?.[0].find((item) => item.id === source)?.natural,
    ).toBeUndefined();
    host.destroy();
  });

  it.each(['floatNode', 'dockStack', 'dockNode'] as const)(
    'finishes the drop when a listener cancels the gesture on %s',
    (action) => {
      const { s, e } = setup();
      const source = id('a');
      if (action !== 'floatNode') {
        e.tryBegin(source);
        e.drop({ x: 500, y: 200 });
        expect(s.truth.getParent(source)?.id).toBe(ROOT);
      }
      if (action === 'dockStack') {
        e.addDropTarget(STACK, {
          bounds: () => STACK_BOX,
          depth: () => 2,
          getDropIntent: () => ({ kind: 'stack', ontoId: 'b' }),
        });
      }
      const cancel = vi.fn(() => e.cancel('escape'));
      s.events.on('transaction.begin', ({ label }) => {
        if (label === action) cancel();
      });

      e.tryBegin(source);
      e.drop(action === 'floatNode' ? { x: 500, y: 200 } : { x: 150, y: 100 });

      expect(cancel).toHaveBeenCalledOnce();
      expect(s.truth.getParent(source)?.id).toBe(action === 'floatNode' ? ROOT : STACK);
      expect(s.getPlacement(source).floating).toBe(action === 'floatNode' ? true : undefined);
      expect(e.state()).toBeNull();
    },
  );

  it('floats a tab before a transaction listener closes the destination to the next one', () => {
    const { e, s } = setup({ root: 'desktop' });
    const close = vi.fn(() => s.updateContainerConfig(ROOT, { accepts: false }));
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'floatNode') close();
    });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ accepted: true, tear: true });

    e.drop();

    expect(close).toHaveBeenCalledOnce();
    expect(s.truth.getParent(id('a'))?.id).toBe(ROOT);
    expect(e.state()).toBeNull();
    e.tryBegin(id('b'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ targetId: ROOT, accepted: false });
  });

  it('contains a content point failure after the tear has passed release acceptance', () => {
    const { e, s } = setup({ root: 'desktop' });
    let reads = 0;
    const contentPoint = vi.fn(() => {
      if (++reads === 3) throw new Error('view detached during tear commit');
      return { x: 400, y: 120 };
    });
    e.addDropTarget(ROOT, { bounds: () => ROOT_BOX, contentPoint });
    e.tryBegin(id('a'));

    expect(() => e.drop({ x: 500, y: 200 })).not.toThrow();

    expect(contentPoint).toHaveBeenCalledTimes(3);
    expect(s.truth.getParent(id('a'))?.id).toBe(STACK);
    expect(e.state()).toBeNull();
  });

  it('refuses a tear whose geometry reader hides the destination during the final plan', () => {
    const { e, s } = setup({ root: 'desktop' });
    s.showNode(ROOT);
    let reads = 0;
    e.addDropTarget(ROOT, {
      bounds: () => ROOT_BOX,
      contentPoint: () => {
        if (++reads === 3) s.hideNode(ROOT);
        return { x: 400, y: 120 };
      },
    });
    expect(e.tryBegin(id('a'))).toBe(true);
    e.drop({ x: 500, y: 200 });
    expect(reads).toBe(3);
    expect(s.truth.getParent(id('a'))?.id).toBe(STACK);
  });

  it('commits the tear coordinate the last acceptance policy inspected', () => {
    const { e, s } = setup({ root: 'desktop' });
    let offset = 0;
    let acceptedX: unknown;
    e.addDropTarget(ROOT, {
      bounds: () => ROOT_BOX,
      contentPoint: () => ({ x: 250 + offset, y: 120 }),
      acceptPolicy: ({ items }) => {
        acceptedX = items.find(({ id: pane }) => pane === id('a'))?.placement?.x;
        offset += 20;
        return true;
      },
    });
    e.tryBegin(id('a'));
    e.drop({ x: 500, y: 200 });
    expect(typeof acceptedX).toBe('number');
    expect(s.getPlacement(id('a')).x).toBe(acceptedX);
  });

  it('commits the cursor evaluated for the tear even when a subscriber snaps the ghost', () => {
    const { e, s } = setup({ root: 'desktop' });
    e.subscribe((state) => {
      if (state) (state.cursor as { x: number }).x = 320;
    });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.tear).toBe(true);

    e.drop();

    expect(s.getPlacement(id('a'))).toMatchObject({ x: 400, y: 150 });
  });

  it('measures the torn tab once per drag and reuses its size on release', () => {
    const stackLayout = vi.fn(stackStrategy.layout);
    const { e, s } = setup({ stackLayout });
    expect(e.tryBegin(id('a'))).toBe(true);
    e.updateHoverByPoint(500, 190);
    e.updateHoverByPoint(510, 195);
    e.updateHoverByPoint(520, 200);
    e.drop();
    expect(stackLayout).toHaveBeenCalledTimes(1);
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toBeDefined();

    expect(e.tryBegin(id('b'))).toBe(true);
    e.updateHoverByPoint(500, 190);
    expect(stackLayout).toHaveBeenCalledTimes(2);
  });

  it('uses the same measured destination children to seed and place a torn tab', () => {
    const existing = id('existing');
    const source = id('a');
    const { s, e } = setup({
      root: 'custom',
      naturalSizeOf: (parent, child) =>
        parent === ROOT && child === existing ? { w: 49, h: 23 } : undefined,
      floatStrategy: {
        name: 'custom',
        initialState: (items) => items.find((item) => item.id === existing)?.natural?.w,
        layout: () => ({ placements: new Map(), affordances: [] }),
        float: {
          keys: ['measured'],
          place: ({ state, items }) => ({
            placement: {
              measured: [state, items?.find((item) => item.id === existing)?.natural?.w],
            },
          }),
        },
      },
    });
    s.registerNode(
      createNode({
        id: existing,
        kind: 'panel',
        parentId: ROOT,
        hints: { sizing: { w: 'content' } },
      }),
    );
    s.showNode(existing);
    expect(e.tryBegin(source)).toBe(true);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.truth.getParent(source)?.id).toBe(ROOT);
    expect(s.getPlacement(source).measured).toEqual([49, 49]);
  });

  it('uses the current collapse extent to measure the body of an empty torn tab', () => {
    const source = id('a');
    let extent = 42;
    const stackLayout = vi.fn<typeof stackStrategy.layout>(({ items }) => ({
      placements: new Map([
        [
          source,
          {
            x: 0,
            y: 0,
            z: 0,
            w: items.find((item) => item.id === source)?.collapse?.extent ?? 100,
            h: 80,
          },
        ],
      ]),
      affordances: [],
    }));
    const { s, e } = setup({
      store: new Store({ collapsePolicy: () => ({ extent }) }),
      stackLayout,
    });
    s.ensureContainer(source, 'strip', {});
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(
      stackLayout.mock.calls[0]?.[0].items.find((item) => item.id === source)?.collapse,
    ).toEqual({ extent: 42 });

    extent = 68;
    e.drop();
    expect(stackLayout).toHaveBeenCalledTimes(2);
    expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 68, h: 80 });
  });

  it('replans a tear when a reused viewport object changes dimensions', () => {
    const { s, e } = setup();
    const extent = { w: 200, h: 300 };
    e.addDropTarget(STACK, { bounds: () => STACK_BOX, depth: () => 2, layoutExtent: () => extent });
    const source = id('a');
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    extent.w = 250;
    extent.h = 350;
    e.drop();

    expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 242, h: 318 });
  });

  it('uses the stack body for a withheld tab with a natural measurement', () => {
    const source = id('a');
    const { s, e } = setup({
      stackLayout: () => ({
        placements: new Map([
          ['collapsed', { x: 0, y: 0, z: 0, w: 200, h: 0 }],
          ['b', { x: 0, y: 0, z: 0, w: 200, h: 300 }],
        ]),
        affordances: [],
      }),
      naturalSizeOf: (parent, child) =>
        parent === STACK && child === source ? { w: 80, h: 90 } : undefined,
    });
    s.setHints(source, { sizing: { w: 'content', h: 'content' } });
    e.tryBegin(source);
    e.drop({ x: 500, y: 200 });

    expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 200, h: 300 });
  });

  it('sizes a headless tear with the stack layout when the lookup supplies only admission', () => {
    const { s, e } = setup({ stackAdmissionOnly: true });
    const source = id('a');
    e.tryBegin(source);
    e.drop({ x: 500, y: 200 });

    expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 192, h: 268 });
  });

  it('uses the mounted stack body when the drop target supplies only bounds', () => {
    const { s, e } = setup({ stackBounds: () => ({ ...STACK_BOX, h: 340 }) });
    const host = new ContainerHost(s, STACK, new Map([['stack', stackStrategy as never]]));
    try {
      host.setViewport({ w: 200, h: 300 });
      const source = id('a');
      e.tryBegin(source);
      e.drop({ x: 500, y: 200 });

      expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 192, h: 268 });
    } finally {
      host.destroy();
    }
  });

  it.each([
    'contained',
    'removed',
    'external strip',
    'policy layer',
    'nearby mirror',
    'retargeted',
    'measurement only',
    'measurement only without mirror reader',
    'unpressed',
  ] as const)('sizes a shared-stack tear from the pressed view (%s)', async (view) => {
    const { s } = setup();
    const controller = new DragController(s, (name) => STRATEGIES[name] as never);
    const element = (box: ScreenRectInput, parentElement: Element | null = null) =>
      ({
        parentElement,
        getBoundingClientRect: () => ({
          x: box.x,
          y: box.y,
          left: box.x,
          top: box.y,
          width: box.w,
          height: box.h,
          right: box.x + box.w,
          bottom: box.y + box.h,
        }),
        setAttribute() {},
        removeAttribute() {},
      }) as unknown as Element;
    const root = element(ROOT_BOX);
    const firstView = element(STACK_BOX, root);
    const pressed = element(STACK_BOX, firstView);
    const inner = element(STACK_BOX, pressed);
    const other = element(
      view === 'unpressed' ? { ...STACK_BOX, w: 350 } : STACK_BOX,
      view === 'nearby mirror' || view === 'policy layer' ? inner : element(STACK_BOX, root),
    );
    const grip = element(
      STACK_BOX,
      view === 'external strip' ? firstView : view === 'nearby mirror' ? inner : pressed,
    );
    const placements = (w: number) =>
      new Map([
        [id('collapsed'), { x: 0, y: 0, z: 0, w, h: 0 }],
        [id('b'), { x: 0, y: 0, z: 0, w, h: 200 }],
      ]);
    controller.registerDropTarget(ROOT, root);
    const off = controller.registerDropTarget(STACK, pressed, {
      drawnPlacements: () => placements(600),
    });
    controller.registerDropTarget(
      STACK,
      other,
      view === 'unpressed'
        ? undefined
        : {
            drawnPlacements: () => placements(300),
          },
    );
    if (view.startsWith('measurement only')) {
      off();
      s.setHints(id('a'), { sizing: { w: 'content' } });
      controller.registerNaturalSizeReader(
        STACK,
        () => ({ w: 600, h: 200 }),
        undefined,
        () => pressed,
      );
      if (view === 'measurement only')
        controller.registerNaturalSizeReader(
          STACK,
          () => ({ w: 300, h: 200 }),
          undefined,
          () => other,
        );
    }
    if (view === 'policy layer') {
      controller.registerDropTarget(STACK, pressed, { acceptPolicy: () => true });
    }
    let live = pressed;
    if (view === 'retargeted')
      controller.registerDropTarget(STACK, () => live, {
        drawnPlacements: () => placements(live === pressed ? 600 : 300),
      });
    expect(
      controller.tryBegin(
        id('a'),
        view === 'unpressed' ? undefined : { [pointerDragSource]: grip },
      ),
    ).toBe(true);
    if (view === 'retargeted') {
      controller.updateHoverByPoint(500, 200);
      await vi.waitFor(() => expect(controller.state()?.hover?.accepted).toBe(true));
      live = other;
    }
    if (view === 'removed') off();
    controller.drop({ x: 500, y: 200 });
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({
      w: view === 'unpressed' ? 342 : view === 'removed' ? 300 : 600,
      h: view === 'unpressed' ? 268 : 200,
    });
  });

  it('lays out a headless tear in the newest registered frame', () => {
    const { s, e } = setup();
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      drawnPlacements: () => new Map([[id('a'), { w: 600, h: 200 }]]),
    });
    e.addDropTarget(STACK, { bounds: () => ({ ...STACK_BOX, w: 350 }) });
    e.tryBegin(id('a'));
    e.drop({ x: 500, y: 200 });
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 342, h: 268 });
  });

  it('clears the pressed view if a measurement reader throws during begin', () => {
    const { s } = setup();
    const controller = new DragController(s, (name) => STRATEGIES[name] as never);
    const fakeElement = ({ x, y, w, h }: ScreenRectInput) =>
      ({
        getBoundingClientRect: () => ({
          x,
          y,
          width: w,
          height: h,
          left: x,
          top: y,
          right: x + w,
          bottom: y + h,
        }),
        setAttribute() {},
        removeAttribute() {},
      }) as unknown as Element;
    const root = fakeElement(ROOT_BOX);
    const first = fakeElement(STACK_BOX);
    const second = fakeElement(STACK_BOX);
    const placements = (w: number) => new Map([[id('a'), { x: 0, y: 0, z: 0, w, h: 200 }]]);
    controller.registerDropTarget(ROOT, root);
    controller.registerDropTarget(STACK, first, { drawnPlacements: () => placements(600) });
    controller.registerDropTarget(STACK, second, { drawnPlacements: () => placements(300) });
    controller.registerNaturalSizeReader(
      STACK,
      () => undefined,
      () => {
        throw new Error('measurement surface detached');
      },
    );
    expect(() => controller.tryBegin(id('a'), { [pointerDragSource]: first })).toThrow(
      'measurement surface detached',
    );
    expect(controller.tryBegin(id('a'))).toBe(true);
    controller.drop({ x: 500, y: 200 });
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 300, h: 200 });
  });

  it('refreshes the measured tear size when the stack resizes before release', () => {
    let width = STACK_BOX.w;
    const { s, e } = setup({ stackBounds: () => ({ ...STACK_BOX, w: width }) });
    expect(e.tryBegin(id('a'))).toBe(true);
    e.updateHoverByPoint(550, 200);
    width = 350;
    e.drop();
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 342, h: 268 });
  });

  it('does not tear against clipped bounds until its explicit frame is measured', () => {
    const { s, e } = setup({ root: 'desktop' });
    const source = id('a');
    let frame: ScreenRectInput | null = null;
    e.addDropTarget(ROOT, { bounds: () => ROOT_BOX, frame: () => frame });
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(s.getParent(source)?.id).toBe(STACK);

    frame = { ...ROOT_BOX, x: 20 };
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getPlacement(source)).toMatchObject({ x: 480, y: 150 });
  });

  it('lays out a torn tab with current measured content even when the measure object is reused', () => {
    const measure = { w: 160, h: 80 };
    const source = id('a');
    const layout = vi.fn<typeof stackStrategy.layout>(({ items }) => {
      const size = items.find((item) => item.id === source)?.natural ?? { w: 35, h: 25 };
      return { placements: new Map([[source, { x: 0, y: 0, z: 0, ...size }]]), affordances: [] };
    });
    const { s, e } = setup({
      stackLayout: layout,
      naturalSizeOf: (parent, child) =>
        parent === STACK && child === source ? measure : undefined,
    });
    s.setHints(source, { sizing: { w: 'content' } });
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(layout.mock.calls[0]?.[0].items.find((item) => item.id === source)?.natural).toEqual(
      measure,
    );
    measure.w = 210;
    e.drop();
    expect(layout).toHaveBeenCalledTimes(2);
    expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 210, h: 80 });
  });

  it('refreshes a collapse-dependent tear verdict when local coordinates scroll', () => {
    const destination = id('destination');
    const empty = id('empty');
    const source = id('a');
    let localX = 20;
    const store = new Store({
      collapsePolicy: ({ id, drag }) =>
        id === empty ? { extent: drag?.accepts(ROOT) ? 80 : 0 } : undefined,
    });
    const desktop = {
      ...desktopStrategy(),
      canAccept: (items: LayoutItem[]) =>
        Number(items.find(({ id }) => id === source)?.placement?.x) < 100,
    };
    const { e } = setup({ store, root: 'desktop', floatStrategy: desktop });
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(
      createNode({
        id: empty,
        parentId: destination,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(destination);
    store.showNode(empty);
    e.addDropTarget(ROOT, { bounds: () => ROOT_BOX, contentPoint: () => ({ x: localX, y: 0 }) });
    e.addDropTarget(destination, {
      bounds: () => ROOT_BOX,
      depth: () => 3,
      acceptPolicy: ({ items }) => items.find(({ id }) => id === empty)?.collapse?.extent === 80,
    });
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ targetId: destination, accepted: true });

    localX = 120;
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ targetId: destination, accepted: false });
  });

  it('recomputes the tear body when strategies share a method and differ by receiver', () => {
    class Tabs {
      readonly name = stackStrategy.name;
      readonly arranges = stackStrategy.arranges;

      constructor(private readonly header: number) {}

      layout(input: Parameters<typeof stackStrategy.layout>[0]) {
        return stackStrategy.layout({
          ...input,
          options: { ...input.options, headerSize: this.header },
        });
      }
    }

    const { s } = setup();
    const first = new Tabs(24);
    const second = new Tabs(64);
    const engine = new DragEngine(s, {
      getStrategy: (name) =>
        name === 'first'
          ? (first as never)
          : name === 'second'
            ? (second as never)
            : (STRATEGIES[name] as never),
    });
    s.setStrategy(STACK, 'first');
    engine.addDropTarget(ROOT, { bounds: () => ROOT_BOX });
    engine.addDropTarget(STACK, { bounds: () => STACK_BOX });
    expect(engine.tryBegin(id('a'))).toBe(true);
    engine.updateHoverByPoint(500, 200);

    s.setStrategy(STACK, 'second');
    engine.drop();
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 192, h: 228 });
  });

  it('uses the current configured size for cursorless admission and release', () => {
    const { s, e } = setup({ stackBounds: false, stackConfig: { tear: 'float' } });
    expect(e.tryBegin(id('a'))).toBe(true);
    expect(e.collapseDrag()?.accepts(ROOT)).toBe(false);
    s.updateContainerConfig(STACK, { tearSize: { w: 210, h: 110 } });
    expect(e.collapseDrag()?.accepts(ROOT)).toBe(true);
    e.updateHoverByPoint(550, 200);
    s.updateContainerConfig(STACK, { tearSize: { w: 310, h: 120 } });
    e.drop();
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 310, h: 120 });
  });

  it('falls back to measured content for a tab without registered stack bounds', () => {
    const size = { w: 180, h: 95 };
    const { s, e } = setup({
      stackBounds: false,
      naturalSizeOf: (parent, child) => (parent === STACK && child === 'a' ? size : undefined),
    });
    s.setHints(id('a'), { sizing: { w: 'content' } });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(550, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual(size);
  });

  it('gives the float hook the dragged pane as the engine measures and collapses it', () => {
    const source = id('a');
    const size = { w: 180, h: 95 };
    const seen: (LayoutItem | undefined)[] = [];
    const floatStrategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: [],
        place: ({ incoming }) => {
          seen.push(incoming);
          return { placement: {} };
        },
      },
    };
    const { s, e } = setup({
      store: new Store({ collapsePolicy: ({ drag }) => ({ extent: drag ? 60 : 10 }) }),
      floatStrategy,
      naturalSizeOf: (parent, child) => (parent === STACK && child === 'a' ? size : undefined),
    });
    s.ensureContainer(source, 'strip', {});
    s.setHints(source, { sizing: { w: 'content', h: 'content' } });
    e.tryBegin(source);
    e.drop({ x: 500, y: 200 });

    expect(s.truth.getParent(source)?.id).toBe(ROOT);
    expect(seen.at(-1)).toMatchObject({ natural: size, collapse: { extent: 60 } });
  });

  it('gives the strategy placement state projected by its float hook', () => {
    const floatStrategy: LayoutStrategy<unknown> = {
      name: 'reserved area',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: [],
        place: ({ at }) => ({ placement: {}, state: at.x }),
      },
      canAccept: (_items, _options, context) => Number(context?.state) >= 300,
    };
    const { s, e } = setup({ floatStrategy });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(350, 200);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.updateHoverByPoint(450, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getContainerState(ROOT)).toBe(350);
  });

  it('refuses an explicitly closed destination before laying out the source', () => {
    const stackLayout = vi.fn(stackStrategy.layout);
    const { e } = setup({ stackLayout, rootConfig: { accepts: false } });
    expect(e.tryBegin(id('a'))).toBe(true);
    e.updateHoverByPoint(500, 190);
    expect(e.state()?.hover).toMatchObject({ targetId: ROOT, accepted: false, tear: true });
    expect(stackLayout).not.toHaveBeenCalled();
  });

  it('hovering the floating ancestor outside the stack is an accepted tear', () => {
    const { e } = setup();
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toEqual({ targetId: ROOT, accepted: true, tear: true });
  });

  it('hovering the stack itself is an ordinary reorder, not a tear', () => {
    const { e } = setup();
    e.tryBegin(id('a'));
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover?.targetId).toBe(STACK);
    expect(e.state()?.hover?.tear).toBeUndefined();
  });

  it('a drop floats the tab at the cursor, at the size of the stack body', () => {
    const { s, e } = setup();
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    e.drop();

    expect(s.getParent(id('a'))?.id).toBe(ROOT);
    expect(s.getPlacement(id('a')).floating).toBe(true);
    const state = s.getContainerState(ROOT) as FloatingState;
    expect(state.at.a).toEqual({ x: 400, y: 150, anchor: null });
    // 200x300 less 4px padding each side and the 24px header.
    expect(s.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 192, h: 268 });
    expect(e.state()).toBeNull();
  });

  it('projects the same unclipped float position, viewport and siblings as release', () => {
    const floatStrategy: AnyLayoutStrategy = {
      name: 'on-right',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['x', 'y', 'open'],
        place: ({ at, container, items }) => ({
          placement: {
            ...at,
            open: at.x > 200 && container?.h === 500 && items?.some(({ id }) => id === STACK),
          },
        }),
      },
      canAccept: (items) =>
        items.find(({ id: itemId }) => itemId === 'a')?.placement?.open === true,
    };
    const { s, e } = setup({ floatStrategy });
    e.addDropTarget(ROOT, {
      bounds: () => ROOT_BOX,
      frame: () => ({ ...ROOT_BOX, y: -50, h: 500 }),
    });
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      depth: () => 2,
      frame: () => ({ ...STACK_BOX, y: -50, h: 400 }),
    });

    e.tryBegin(id('a'));
    e.updateHoverByPoint(305, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getPlacement(id('a'))).toMatchObject({ x: 205, y: 250, open: true });
    expect(s.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 192, h: 368 });
  });

  it('asks the float hook for a place once per admission, after the stack is gone', () => {
    const seen: string[][] = [];
    const base = desktopStrategy();
    let admissions = 0;
    const floatStrategy: AnyLayoutStrategy = {
      ...base,
      canAccept: () => {
        admissions += 1;
        return true;
      },
      float: {
        keys: ['x'],
        place: ({ items }) => {
          seen.push((items ?? []).map((item) => item.id));
          return { placement: { x: 5 } };
        },
      },
    };
    const { s, e } = setup({ root: 'desktop', floatStrategy });
    s.unregisterNode(id('b'));
    s.setAutoPrune(STACK, true);
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ accepted: true, tear: true });
    e.drop();

    expect(seen.length).toBeGreaterThan(1);
    expect(seen.length).toBe(admissions);
    expect(seen).toEqual(seen.map(() => []));
    expect(s.truth.getNode(STACK)).toBeUndefined();
  });

  it('refuses a locked floating size before changing source sizing hints', () => {
    const floatStrategy: AnyLayoutStrategy = {
      name: 'float-size',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['size'],
        place: () => ({ placement: { size: { w: 150 } } }),
      },
    };
    const { s, e } = setup({
      floatStrategy,
      stackConfig: { tear: 'float', tearSize: { w: 240, h: 160 } },
    });
    s.setHints(id('a'), { preferredSize: { w: 50, h: 80 } });
    s.setLock(id('a'), { resize: true });

    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();

    expect(s.getParent(id('a'))?.id).toBe(STACK);
    expect(s.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 50, h: 80 });
  });

  it('a configured tearSize wins over the body size', () => {
    const { s, e } = setup({ stackConfig: { tear: 'float', tearSize: { w: 240, h: 160 } } });
    e.tryBegin(id('b'));
    e.updateHoverByPoint(500, 200);
    e.drop();
    expect(s.getNode(id('b'))?.hints?.preferredSize).toEqual({ w: 240, h: 160 });
  });

  it('uses the configured tear size instead of a carried desktop placement size', () => {
    const size = { w: 300, h: 200 };
    const { s, e } = setup({ root: 'desktop', stackConfig: { tear: 'float', tearSize: size } });
    s.patchPlacement(id('a'), { size: { w: 120, h: 90 } });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(400, 200);
    e.drop();

    expect(s.getPlacement(id('a'))).not.toHaveProperty('size');
    expect(s.getNode(id('a'))?.hints?.preferredSize).toEqual(size);
  });

  it('a desktop ancestor takes the tab at placement x / y', () => {
    const { s, e } = setup({ root: 'desktop' });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(400, 300);
    e.drop();
    expect(s.getParent(id('a'))?.id).toBe(ROOT);
    expect(s.getPlacement(id('a'))).toMatchObject({ x: 300, y: 250 });
    expect(s.getContainerState(ROOT)).toBeUndefined();
  });

  it('is one undoable step', () => {
    const { s, e } = setup();
    const txns = transactions(s);
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    e.drop();
    expect(txns()).toBe(1);
  });

  it('without tear, the same drop is an ordinary move that tiles the tab', () => {
    const { s, e } = setup({ stackConfig: { headerSize: 24 } });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.tear).toBeUndefined();
    e.drop();
    expect(s.getParent(id('a'))?.id).toBe(ROOT);
    expect(s.getPlacement(id('a')).floating).toBeUndefined();
  });

  it('only the nearest floating ancestor tears', () => {
    const { s, e } = setup();
    const inner = id('inner');
    s.registerNode(
      createNode({
        id: inner,
        kind: 'group',
        parentId: ROOT,
        container: { strategyId: 'floating-strip', config: {} },
      }),
    );
    s.showNode(inner);
    s.moveNode(STACK, inner);
    e.addDropTarget(inner, { bounds: () => ({ ...ROOT_BOX, w: 300 }), depth: () => 1.5 });

    e.tryBegin(id('a'));
    e.updateHoverByPoint(650, 200);
    expect(e.state()?.hover).toMatchObject({ targetId: ROOT });
    expect(e.state()?.hover?.tear).toBeUndefined();
    e.updateHoverByPoint(350, 200);
    expect(e.state()?.hover).toEqual({ targetId: inner, accepted: true, tear: true });
  });

  it("accepts: 'tear' takes a tear and refuses any other drop", () => {
    const { s, e } = setup({ rootConfig: { accepts: 'tear' } });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();

    // Now floating in the root: a drag within it is not a tear.
    e.tryBegin(id('a'));
    e.updateHoverByPoint(600, 300);
    expect(e.state()?.hover).toEqual({ targetId: ROOT, accepted: false, insertIndex: undefined });
    e.cancel();
    expect(s.getParent(id('a'))?.id).toBe(ROOT);
  });

  it('refuses a tear into a container locked against arrange', () => {
    const { s, e } = setup();
    s.setLock(ROOT, { arrange: true });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toEqual({ targetId: ROOT, accepted: false, tear: true });
  });

  it('finishes a tear before a transaction listener changes the destination strategy', () => {
    const { s, e } = setup({ root: 'desktop' });
    const source = id('a');
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'floatNode') s.setStrategy(ROOT, 'strip');
    });
    e.drop();
    expect(s.getParent(source)?.id).toBe(ROOT);
    expect(s.getPlacement(source)).toMatchObject({ x: 400, y: 150 });
    expect(s.truth.getNode(ROOT)?.container?.strategyId).toBe('strip');
  });

  it('counts the torn tab as floating, so a tiling cap does not refuse it', () => {
    // The strip under the floats holds one pane already, at its cap of 2.
    const { s, e } = setup({ rootConfig: { maxItems: 2 } });
    s.registerNode(createNode({ id: id('canvas'), kind: 'panel', parentId: ROOT }));
    s.showNode(id('canvas'));
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
  });
});

describe('DragEngine — docking back', () => {
  function torn() {
    const env = setup();
    env.e.tryBegin(id('a'));
    env.e.updateHoverByPoint(500, 200);
    env.e.drop();
    return env;
  }

  it('clears the fixed cell when an insert docks a float at its existing index', () => {
    const { s, e } = setup({
      stackStrategyId: 'floating-stack',
      stackConfig: { inner: { tear: 'float' } },
    });
    const source = id('b');
    s.patchPlacement(source, { floating: true, cell: { col: 3, row: 2 } });
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      depth: () => 2,
      getInsertionIndex: () => 2,
    });
    expect(e.tryBegin(source)).toBe(true);
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();

    expect(s.getNode(STACK)?.container?.childOrder).toEqual(['a', 'b']);
    expect(s.getPlacement(source)).not.toHaveProperty('floating');
    expect(s.getPlacement(source)).not.toHaveProperty('cell');
  });

  it('a floating child dropped on a tear stack docks as a tab and stops floating', () => {
    const { s, e } = torn();
    e.tryBegin(id('a'));
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: true, insertIndex: 0 });
    e.drop();
    expect(s.getNode(STACK)?.container?.childOrder).toEqual(['a', 'b']);
    expect('floating' in s.getPlacement(id('a'))).toBe(false);
  });

  it.each([
    ['strategy', (s: Store) => s.setStrategy(STACK, 'strip'), { strategyId: 'strip' }],
    [
      'accepts',
      (s: Store) => s.updateContainerConfig(STACK, { accepts: false }),
      { config: { accepts: false } },
    ],
  ] as const)(
    'docks into a tear stack before a transaction listener changes its %s',
    (_change, apply, changed) => {
      const { s, e } = torn();
      const source = id('a');
      e.addDropTarget(STACK, {
        bounds: () => STACK_BOX,
        depth: () => 2,
        getDropIntent: () => ({ kind: 'stack', ontoId: 'b' }),
      });
      s.events.on('transaction.begin', ({ label }) => {
        if (label === 'dockStack') apply(s);
      });
      e.tryBegin(source);
      e.updateHoverByPoint(150, 100);
      expect(e.state()?.hover?.accepted).toBe(true);
      e.drop();
      expect(s.getParent(source)?.id).toBe(STACK);
      expect(s.getPlacement(source)).not.toHaveProperty('floating');
      expect(s.truth.getNode(STACK)?.container).toMatchObject(changed);
    },
  );

  // The store knows the root floats (the tear noted it), so a plain stack arrival leaves the
  // root's float placement behind, as it does under a mounted host. The listener changes nothing.
  it.each([false, true])(
    'finishes a plain stack drop before a transaction listener enables tear (listener: %s)',
    (listen) => {
      const { s, e } = torn();
      const source = id('a');
      s.updateContainerConfig(STACK, { tear: undefined });
      e.addDropTarget(STACK, {
        bounds: () => STACK_BOX,
        depth: () => 2,
        getDropIntent: () => ({ kind: 'stack', ontoId: 'b' }),
      });
      s.events.on('transaction.begin', ({ label }) => {
        if (listen && label === 'stackDrop') s.updateContainerConfig(STACK, { tear: 'float' });
      });
      e.tryBegin(source);
      e.drop({ x: 150, y: 100 });
      expect(s.truth.getParent(source)?.id).toBe(STACK);
      expect(s.getPlacement(source)).toEqual({});
      const config = s.getContainerView(STACK)?.config as { tear?: unknown } | undefined;
      expect(config?.tear).toBe(listen ? 'float' : undefined);
    },
  );

  it('clears the desktop position of a docked tab before an observer changes the strategy', () => {
    const { s, e } = setup({ root: 'desktop' });
    const source = id('a');
    e.tryBegin(source);
    e.updateHoverByPoint(500, 200);
    e.drop();
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      depth: () => 2,
      getDropIntent: () => ({ kind: 'stack', ontoId: 'b' }),
    });
    e.tryBegin(source);
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover?.accepted).toBe(true);
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'dockStack') s.setStrategy(ROOT, 'floating-strip');
    });
    e.drop();
    expect(s.truth.getParent(source)?.id).toBe(STACK);
    expect(s.getPlacement(source)).toEqual({});
    expect(s.truth.getNode(ROOT)?.container?.strategyId).toBe('floating-strip');
  });

  it('refuses docking into a controlled tear stack without emitting an order change', () => {
    const { s, e } = torn();
    const commit = vi.fn();
    e.registerOrderControl(STACK, commit);
    expect(e.tryBegin(id('a'))).toBe(true);
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: false });
    e.drop();
    expect(commit).not.toHaveBeenCalled();
    expect(s.getParent(id('a'))?.id).toBe(ROOT);
    expect(s.getPlacement(id('a')).floating).toBe(true);
  });

  it('offers an ordinary tiled arrival to a controlled stack from a mixed floating layout', () => {
    const { s, e } = setup();
    const source = id('tile');
    s.registerNode(createNode({ id: source, parentId: ROOT }));
    s.showNode(source);
    const commit = vi.fn();
    e.registerOrderControl(STACK, commit);
    expect(e.tryBegin(source)).toBe(true);
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: true });
    e.drop();
    expect(commit.mock.calls[0]?.[0]).toContain(source);
    expect(s.truth.getParent(source)?.id).toBe(ROOT);
  });

  it('refuses docking from a controlled floating source without emitting an order change', () => {
    const { s, e } = torn();
    const source = id('a');
    const commit = vi.fn();
    e.registerOrderControl(ROOT, commit);
    expect(e.tryBegin(source)).toBe(true);
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: false });
    e.drop();
    expect(commit).not.toHaveBeenCalled();
    expect(s.getParent(source)?.id).toBe(ROOT);
    expect(s.getPlacement(source).floating).toBe(true);
  });

  function ontoWindow() {
    const { s, e } = setup({ root: 'desktop', newStackConfig: { tear: 'float' } });
    const onto = id('window');
    s.registerNode(createNode({ id: onto, kind: 'panel', parentId: ROOT }));
    s.showNode(onto);
    s.setHints(id('a'), { preferredSize: { w: 80, h: 50 } });
    s.patchPlacement(id('a'), { size: { w: 90 } });
    expect(e.tryBegin(id('a'))).toBe(true);
    e.updateHoverByPoint(500, 200);
    e.drop();
    expect(s.getPlacement(id('a'))).toHaveProperty('sizeRecord');

    e.addDropTarget(ROOT, {
      bounds: () => ROOT_BOX,
      getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
    });
    return { s, e, onto };
  }

  it('docks a tab into a new tear stack and restores its size in one transaction', () => {
    const { s, e, onto } = ontoWindow();
    const txns = transactions(s);
    expect(e.tryBegin(id('a'))).toBe(true);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ targetId: ROOT, accepted: true });
    e.drop();

    const stack = s.getParent(id('a'));
    expect(stack?.container).toMatchObject({
      strategyId: 'stack',
      config: { tear: 'float', activeId: 'a' },
      childOrder: [onto, 'a'],
    });
    expect(s.getPlacement(id('a'))).toEqual({ size: { w: 90 } });
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 80, h: 50 });
    expect(txns()).toBe(1);
  });

  it('finishes a stack dock when registration locks the tab’s resize', () => {
    const { s, e, onto } = ontoWindow();
    const source = id('a');
    s.events.on('node.registered', ({ id: group }) => {
      if (s.truth.getNode(group)?.container?.strategyId === 'stack')
        s.setLock(source, { resize: true });
    });
    expect(e.tryBegin(source)).toBe(true);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();

    expect(s.getParent(source)?.container?.childOrder).toEqual([onto, source]);
    expect(s.getPlacement(source)).toEqual({ size: { w: 90 } });
    expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 80, h: 50 });
    expect(s.isLocked(source, 'resize')).toBe(true);
  });

  it.each(['stack', 'editor-tabs'])(
    'clears a floating pane when splitting it into a tear-enabled %s',
    (strategyId) => {
      const { s, e, onto } = ontoWindow();
      const source = id('a');
      s.setHints(source, { sizing: { w: 'content' } });
      s.updateContainerConfig(ROOT, {
        drop: { wrap: { strategyId, config: { tear: 'float' } } },
      });
      e.addDropTarget(ROOT, {
        bounds: () => ROOT_BOX,
        getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'y', edge: 'end' }),
      });
      s.setLock(source, { resize: true });
      expect(e.tryBegin(source)).toBe(true);
      e.updateHoverByPoint(500, 200);
      expect(e.state()?.hover?.accepted).toBe(false);
      e.drop();
      expect(s.getParent(source)?.id).toBe(ROOT);

      s.setLock(source, { resize: false });
      expect(e.tryBegin(source)).toBe(true);
      e.updateHoverByPoint(500, 200);
      expect(e.state()?.hover?.accepted).toBe(true);
      e.drop();

      const tabStack = s.getParent(source);
      expect(tabStack?.container).toMatchObject({
        strategyId,
        childOrder: [source],
        config: { tear: 'float' },
      });
      if (strategyId === 'stack')
        expect(tabStack?.container?.config).toMatchObject({ activeId: source });
      expect(s.getParent(onto)?.container?.childOrder).toEqual([onto, tabStack?.id]);
      expect(tabStack?.hints?.preferredSize).toEqual({ w: 80, h: 50 });
      expect(tabStack?.hints?.sizing).toEqual({ w: 'content' });
      expect(s.getPlacement(source)).toEqual({ size: { w: 90 } });
      expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 80, h: 50 });
    },
  );

  it('refuses creating the tear stack when docking cannot restore the saved size', () => {
    const { s, e, onto } = ontoWindow();
    s.setLock(id('a'), { resize: true });
    const txns = transactions(s);
    expect(e.tryBegin(id('a'))).toBe(true);
    e.updateHoverByPoint(500, 200);
    expect(e.state()?.hover).toMatchObject({ targetId: ROOT, accepted: false });
    e.drop();

    expect(s.getParent(id('a'))?.id).toBe(ROOT);
    expect(s.getParent(onto)?.id).toBe(ROOT);
    expect(s.getPlacement(id('a'))).toHaveProperty('sizeRecord');
    expect(txns()).toBe(0);
  });

  it('gives the receiving stack the cleaned placement and restored preferred size', () => {
    const { s, e } = setup();
    s.setHints(id('a'), { preferredSize: { w: 80, h: 50 } });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    e.drop();
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      depth: () => 2,
      getDropIntent: () => ({ kind: 'stack', ontoId: 'b' }),
      acceptPolicy: ({ items }) => {
        const incoming = items.find((item) => item.id === 'a');
        return (
          incoming?.hints?.preferredSize?.w === 80 &&
          incoming?.placement?.floating === undefined &&
          incoming?.placement?.sizeRecord === undefined
        );
      },
    });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(155, 100);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getParent(id('a'))?.id).toBe(STACK);
  });

  it('refuses docking onto a tab when pruning the source would dissolve its stack', () => {
    const { s, e } = setup();
    s.unregisterNode(id('a'));
    s.unregisterNode(id('b'));
    s.setAutoUnsplit(STACK, true);
    const tab = id('desktop-tab');
    const source = id('window');
    s.registerNode(
      createNode({
        id: tab,
        parentId: STACK,
        container: { strategyId: 'desktop', config: {}, autoPrune: true },
      }),
    );
    s.registerNode(createNode({ id: source, parentId: tab, kind: 'window' }));
    s.showNode(tab);
    s.showNode(source);
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      depth: () => 2,
      getDropIntent: () => ({ kind: 'stack', ontoId: tab }),
    });
    e.tryBegin(source);
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover).toMatchObject({ targetId: STACK, accepted: false });
    e.drop();
    expect(s.truth.getNode(source)?.membership?.parentId).toBe(tab);
    expect(s.truth.getNode(tab)?.membership?.parentId).toBe(STACK);
    expect(s.truth.getNode(STACK)?.container?.childOrder).toEqual([tab]);
  });

  it('refuses docking a panel whose saved size cannot be restored', () => {
    const { s, e } = setup();
    s.patchPlacement(id('a'), { size: { w: 90 } });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(500, 200);
    e.drop();
    s.setLock(id('a'), { resize: true });
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      depth: () => 2,
      getDropIntent: () => ({ kind: 'stack', ontoId: 'b' }),
    });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(150, 100);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(s.getParent(id('a'))?.id).toBe(ROOT);
    expect(s.getPlacement(id('a'))).toHaveProperty('floating', true);
  });

  it('docking is one undoable step', () => {
    const { s, e } = torn();
    const txns = transactions(s);
    e.tryBegin(id('a'));
    e.updateHoverByPoint(150, 100);
    e.drop();
    expect(txns()).toBe(1);
  });

  it('a stack without tear takes the drop as a plain move', () => {
    const { s, e } = torn();
    s.updateContainerConfig(STACK, { tear: undefined });
    e.tryBegin(id('a'));
    e.updateHoverByPoint(150, 100);
    e.drop();
    expect(s.getParent(id('a'))?.id).toBe(STACK);
    expect(s.getPlacement(id('a')).floating).toBe(true);
  });
});

it('tears using the effective inner stack mode and its explicit dimensions', () => {
  const { s, e } = setup({
    stackConfig: { inner: { tear: 'float', tearSize: { w: 240, h: 160 } } },
  });
  const wrapper = floatingStrategy(stackStrategy);
  const host = new ContainerHost(s, STACK, new Map([['stack', wrapper as never]]));
  try {
    host.setViewport({ w: 400, h: 300 });
    e.tryBegin(id('a'));
    e.drop({ x: 500, y: 200 });
    expect(s.truth.getParent(id('a'))?.id).toBe(ROOT);
    expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 240, h: 160 });
  } finally {
    host.destroy();
  }
});

it('measures tear body collapse with the active drag', () => {
  const pane = id('a');
  const store = new Store({
    collapsePolicy: ({ id, drag }) =>
      id === pane ? { extent: drag?.ids.includes(id) ? 68 : 20 } : null,
  });
  const { s, e } = setup({
    store,
    stackLayout: ({ items }) => ({
      placements: new Map(
        items.map((item) => [
          item.id,
          { x: 0, y: 0, z: 0, w: item.collapse?.extent ?? 80, h: 100 },
        ]),
      ),
      affordances: [],
    }),
  });
  s.ensureContainer(pane, 'strip', {});
  e.tryBegin(pane);
  e.drop({ x: 500, y: 200 });
  expect(s.truth.getParent(pane)?.id).toBe(ROOT);
  expect(s.truth.getNode(pane)?.hints?.preferredSize).toEqual({ w: 68, h: 100 });
});

describe('DragEngine — the torn size of a mounted stack', () => {
  const stacked = { tear: 'float', tabs: 'stacked', headerSize: 30, padding: 0 };

  it('leaves out the tabs the mounted stack filters out', () => {
    const { s, e } = setup({ stackConfig: stacked });
    const omitted = id('omitted');
    s.registerNode(createNode({ id: omitted, kind: 'panel', parentId: STACK }));
    s.showNode(omitted);
    const host = new ContainerHost(s, STACK, new Map([['stack', stackStrategy as never]]), {
      includeChild: (child) => child.id !== omitted,
    });
    try {
      host.setViewport({ w: 200, h: 300 });
      e.addDropTarget(STACK, {
        bounds: () => STACK_BOX,
        depth: () => 2,
        drawnPlacements: () => host.layout().placements,
      });
      e.tryBegin(id('a'));
      e.drop({ x: 500, y: 200 });
      expect(s.truth.getParent(id('a'))?.id).toBe(ROOT);
      expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 200, h: 240 });
    } finally {
      host.destroy();
    }
  });

  it('keeps the tab’s fallback size when only a floating sibling has a drawn body', () => {
    const { s, e } = setup({
      root: 'desktop',
      stackStrategyId: 'floating-stack',
      stackConfig: { inner: stacked },
    });
    const tab = id('a');
    const floating = id('floating');
    s.registerNode(createNode({ id: floating, parentId: STACK, placement: { floating: true } }));
    s.showNode(floating);
    s.setHints(tab, { preferredSize: { w: 140, h: 90 } });
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      depth: () => 2,
      layoutExtent: () => ({ w: 200, h: 50 }),
      drawnPlacements: () =>
        new Map([
          [tab, { x: 0, y: 0, z: 0, w: 200, h: 0 }],
          [floating, { x: 0, y: 0, z: 1, w: 320, h: 180 }],
        ]),
    });
    expect(e.tryBegin(tab)).toBe(true);
    e.drop({ x: 500, y: 200 });
    expect(s.truth.getParent(tab)?.id).toBe(ROOT);
    expect(s.truth.getNode(tab)?.hints?.preferredSize).toEqual({ w: 140, h: 90 });
  });

  it('runs the stack strategy only when the host itself would', () => {
    const layout = vi.fn(stackStrategy.layout);
    const { s, e } = setup({ stackConfig: stacked, stackLayout: layout });
    const strategy = { ...stackStrategy, layout } as never;
    const host = new ContainerHost(s, STACK, new Map([['stack', strategy]]));
    try {
      host.setViewport({ w: 200, h: 300 });
      e.addDropTarget(STACK, {
        bounds: () => STACK_BOX,
        depth: () => 2,
        drawnPlacements: () => host.layout().placements,
      });
      host.layout();
      expect(layout).toHaveBeenCalledTimes(1);
      e.tryBegin(id('a'));
      e.updateHoverByPoint(500, 190);
      expect(e.state()?.hover).toMatchObject({ accepted: true, tear: true });
      expect(layout).toHaveBeenCalledTimes(1);

      s.flushNow();
      s.setMeta(id('a'), { title: 'renamed' });
      s.flushNow();
      e.updateHoverByPoint(510, 195);
      host.layout();
      e.updateHoverByPoint(520, 200);
      expect(layout).toHaveBeenCalledTimes(2);
    } finally {
      host.destroy();
    }
  });

  it.each([
    ['unmeasured', undefined],
    ['zero-size', { w: 0, h: 0 }],
  ])('computes the size itself when the target draws from a host that is %s', (_, viewport) => {
    const { s, e } = setup({ stackConfig: stacked });
    const host = new ContainerHost(s, STACK, new Map([['stack', stackStrategy as never]]));
    try {
      if (viewport) host.setViewport(viewport);
      e.addDropTarget(STACK, {
        bounds: () => STACK_BOX,
        depth: () => 2,
        drawnPlacements: () => host.layout().placements,
      });
      e.tryBegin(id('a'));
      e.drop({ x: 500, y: 200 });
      expect(s.truth.getParent(id('a'))?.id).toBe(ROOT);
      expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 200, h: 240 });
    } finally {
      host.destroy();
    }
  });

  it.each(['unmeasured', 'flow'] as const)('computes the size itself under an %s host', (mode) => {
    const { s, e } = setup({ stackConfig: stacked });
    const host = new ContainerHost(s, STACK, new Map([['stack', stackStrategy as never]]));
    try {
      if (mode === 'flow') {
        s.setHints(STACK, { render: 'flow' });
        host.setViewport({ w: 999, h: 999 });
      }
      const without = setup({ stackConfig: stacked });
      if (mode === 'flow') without.s.setHints(STACK, { render: 'flow' });
      for (const each of [{ s, e }, without]) {
        each.e.tryBegin(id('a'));
        each.e.drop({ x: 500, y: 200 });
      }
      expect(s.truth.getParent(id('a'))?.id).toBe(ROOT);
      expect(s.truth.getNode(id('a'))?.hints?.preferredSize).toEqual(
        without.s.truth.getNode(id('a'))?.hints?.preferredSize,
      );
    } finally {
      host.destroy();
    }
  });
});

it('uses the content coordinates updated by final tear hit testing', () => {
  const { e, s } = setup({ root: 'desktop' });
  let x = 250;
  e.addDropTarget(ROOT, {
    bounds: () => {
      if (coreOf(s).transaction && !coreOf(s).trial) x = 350;
      return ROOT_BOX;
    },
    contentPoint: () => ({ x, y: 120 }),
  });
  e.tryBegin(id('a'));
  e.drop({ x: 500, y: 200 });

  expect(s.getPlacement(id('a')).x).toBe(350);
});

it.each(['tear', undefined])(
  'checks redirected tears as ordinary arrivals (accepts %s)',
  (accepts) => {
    const destination = id('destination');
    const source = id('a');
    const float = {
      name: 'router',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: { keys: [], place: () => ({ placement: {} }) },
      land: () => {
        s.moveNode(source, destination);
        return undefined;
      },
    };
    const { s, e } = setup({ root: float.name, floatStrategy: float });
    const host = new ContainerHost(s, ROOT, new Map([[float.name, float as never]]));
    try {
      s.registerNode(
        createNode({ id: destination, container: { strategyId: 'strip', config: { accepts } } }),
      );
      s.showNode(destination);
      expect(e.tryBegin(source)).toBe(true);
      e.updateHoverByPoint(500, 200);
      expect(e.state()?.hover?.accepted).toBe(accepts === undefined);
      e.drop();
      expect(s.truth.getParent(source)?.id).toBe(accepts === undefined ? destination : STACK);
    } finally {
      host.destroy();
    }
  },
);

it.each([false, true])('docks a floating pane moved by keyboard (controlled: %s)', (controlled) => {
  const { s, e } = setup({ stackStrategyId: 'floating-stack' });
  const source = id('a');
  e.tryBegin(source);
  e.drop({ x: 500, y: 200 });
  expect(s.getPlacement(source).floating).toBe(true);
  s.focusNode(source);
  const owner = vi.fn();
  applyMove(
    s,
    { kind: 'reparent', id: source, fromParentId: ROOT, parentId: STACK, at: 0 },
    {
      strategies: new Map(Object.entries(STRATEGIES)) as never,
      orderControlFor: (parent) => (controlled && parent === STACK ? owner : undefined),
    },
  );
  expect(s.truth.getParent(source)?.id).toBe(controlled ? ROOT : STACK);
  expect(s.getPlacement(source).floating).toBe(controlled ? true : undefined);
  expect(s.truth.focusedId).toBe(source);
  expect(owner).not.toHaveBeenCalled();
});

it('refuses a saved keyboard dock when restoring size is newly locked', () => {
  const { s, e } = setup({ stackStrategyId: 'floating-stack' });
  const source = id('a');
  s.setHints(source, { preferredSize: { w: 80, h: 50 } });
  e.tryBegin(source);
  e.drop({ x: 500, y: 200 });
  const plan = {
    kind: 'reparent',
    id: source,
    fromParentId: ROOT,
    parentId: STACK,
    at: 0,
  } as const;
  const world = { strategies: new Map(Object.entries(STRATEGIES)) as never };
  s.setLock(source, { resize: true });
  expect(() => applyMove(s, plan, world)).not.toThrow();
  expect(s.truth.getParent(source)?.id).toBe(ROOT);
  s.setLock(source, {});
  applyMove(s, plan, world);
  expect(s.truth.getParent(source)?.id).toBe(STACK);
  expect(s.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 80, h: 50 });
});

it.each(
  (['outer', 'nested', 'graphics'] as const).flatMap((mode) =>
    [0, 45, 90].flatMap((angle) => [1, 2].map((scale) => ({ mode, angle, scale }))),
  ),
)(
  'keeps the right edge of an SVG tear viewport ($mode, $angle° at scale $scale)',
  ({ mode, angle, scale }) => {
    const float: LayoutStrategy = {
      name: 'svg-float',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['corner'],
        place: ({ container }) => ({ placement: { corner: { x: container?.w, y: container?.h } } }),
      },
    };
    const { s } = setup({ root: float.name, floatStrategy: float });
    const controller = new DragController(s, (name) => (name === float.name ? float : undefined));
    const radians = (angle * Math.PI) / 180;
    const a = Math.cos(radians) * scale;
    const b = Math.sin(radians) * scale;
    const width = 300 * a + 100 * b;
    const height = 300 * b + 100 * a;
    const left = -100 * b;
    const namespaceURI = 'http://www.w3.org/2000/svg';
    const outer = {
      localName: 'svg',
      namespaceURI,
      getScreenCTM: () => ({ a: a / scale, b: b / scale, c: -b / scale, d: a / scale, e: 0, f: 0 }),
    };
    const target = {
      localName: mode === 'graphics' ? 'g' : 'svg',
      namespaceURI,
      ...(mode === 'nested'
        ? {
            ownerSVGElement: outer,
            parentElement: outer,
            ownerDocument: {
              defaultView: {
                getComputedStyle: () => ({
                  getPropertyValue: (key: string) =>
                    ({ width: `${300 * scale}px`, height: `${100 * scale}px` })[key] ?? '',
                }),
              },
            },
          }
        : {}),
      clientWidth: mode === 'outer' ? 300 * scale : 0,
      clientHeight: mode === 'outer' ? 100 * scale : 0,
      getBBox: () => ({ x: 0, y: 0, width: 300, height: 100 }),
      viewBox: { baseVal: { width: 300, height: 100 } },
      getAttribute: () => null,
      getScreenCTM: () => ({ a, b, c: -b, d: a, e: 0, f: 0 }),
      getBoundingClientRect: () => ({
        left,
        top: 0,
        right: left + width,
        bottom: height,
        width,
        height,
      }),
      setAttribute() {},
      removeAttribute() {},
    } as unknown as SVGSVGElement;
    controller.registerDropTarget(ROOT, target);
    expect(controller.tryBegin(id('a'))).toBe(true);
    controller.drop({ x: 150 * a - 50 * b, y: 150 * b + 50 * a });
    expect(s.getPlacement(id('a')).corner).toEqual({ x: 300, y: 100 });
  },
);

it.each(['hover', 'release'] as const)(
  'discards a tear if geometry changes the float strategy at %s',
  (phase) => {
    const { s } = setup({ root: 'desktop' });
    const source = id('a');
    const world = {
      ...createDropWorld(s),
      readTearSize: () => ({ w: 160, h: 100 }),
      dropTargets: new Map([
        [
          ROOT,
          {
            bounds: () => ROOT_BOX,
            contentPoint: () => {
              s.setStrategy(ROOT, 'grid');
              return { x: 200, y: 100 };
            },
          },
        ],
      ]),
    };
    const offer = () => ({
      targetId: ROOT,
      tear: true as const,
      cursor: onScreen({ x: 300, y: 150 }),
    });
    const accepted =
      phase === 'hover'
        ? checkAccept(world, source, offer())
        : commitDrop(
            world,
            {
              makeStackId: createIdMaker(s, 'stack'),
              makeSplitId: createIdMaker(s, 'split'),
              splitConfig: undefined,
            },
            source,
            offer,
            () => true,
            () => true,
          );
    expect(accepted).toBe(false);
    expect(s.truth.getParent(source)?.id).toBe(STACK);
  },
);

it.each(['active', 'absent', 'removed'])(
  'owns tear dimensions with a replacement view %s',
  (view) => {
    const { s, e } = setup({ stackBounds: false });
    const pane = id('a');
    e.addDropTarget(STACK, {
      bounds: () => STACK_BOX,
      drawnPlacements: () => new Map([[pane, { w: 600, h: 200 }]]),
    });
    let present = true;
    const remove = e.addDropTarget(STACK, {
      present: () => present,
      bounds: () => ({ ...STACK_BOX, w: 300 }),
    });
    if (view === 'absent') present = false;
    if (view === 'removed') remove();
    expect(e.tryBegin(pane)).toBe(true);
    e.drop({ x: 500, y: 200 });
    expect(s.truth.getNode(pane)?.hints?.preferredSize?.w).toBe(view === 'active' ? 292 : 600);
  },
);

it('previews the settled order when a pane docks in place from another page', () => {
  const pane = id('a');
  const sibling = id('b');
  const last = id('c');
  const strategy = {
    ...pageStrategy(floatingStrategy(stackStrategy)),
    land: ({ state, store }: Parameters<NonNullable<AnyLayoutStrategy['land']>>[0]) => {
      store.reorderInParent(last, 0);
      store.reorderInParent(pane, 2);
      return state;
    },
  } as AnyLayoutStrategy;
  const { s } = setup({
    stackStrategyId: 'paged-stack',
    stackConfig: { mode: 'assigned', inner: { inner: { tear: 'float' } } },
  });
  s.patchPlacement(pane, { floating: true, page: 2 });
  s.patchPlacement(sibling, { page: 1 });
  s.registerNode(createNode({ id: last, parentId: STACK, placement: { page: 1 } }));
  s.showNode(last);
  const host = new ContainerHost(s, STACK, new Map([['paged-stack', strategy]]));
  try {
    host.setViewport({ w: 200, h: 300 });
    s.setContainerState(STACK, { page: 1 });
    const engine = new DragEngine(s, {
      getStrategy: (name) => (name === 'paged-stack' ? strategy : undefined),
    });
    engine.addDropTarget(STACK, { bounds: () => STACK_BOX, getInsertionIndex: () => 0 });
    expect(engine.tryBegin(pane)).toBe(true);
    engine.updateHoverByPoint(150, 100);
    expect(engine.state()?.hover).toMatchObject({
      accepted: true,
      insertIndex: 2,
      insertOrder: [last, sibling, pane],
    });
    engine.drop();
    expect(s.truth.getNode(STACK)?.container?.childOrder).toEqual([last, sibling, pane]);
  } finally {
    host.destroy();
  }
});
