import { describe, expect, it, type Mock, vi } from 'vitest';
import { asNodeId, createNode, type NodeId, type ScreenRectInput, Store } from '../index.js';
import { onScreen } from '../space.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import type { DropTarget } from './DragEngine/index.js';
import { DragEngine } from './DragEngine/index.js';
import type { TargetClip } from './DragEngine/types.js';

const [OUTER, MIDDLE, INNER, HOME, MOVING] = ['outer', 'middle', 'inner', 'home', 'moving'].map(
  asNodeId,
) as [NodeId, NodeId, NodeId, NodeId, NodeId];

const box = (x: number, y: number, w: number, h: number): ScreenRectInput => ({ x, y, w, h, z: 0 });

/** `middle` in `outer`, and `inner` in `middle`, with a pane to drag from elsewhere. */
function scene(options?: ConstructorParameters<typeof DragEngine>[1], store = new Store()) {
  const container = { strategyId: 'strip', config: {} };
  store.registerNode(createNode({ id: OUTER, container }));
  store.registerNode(createNode({ id: MIDDLE, parentId: OUTER, container }));
  store.registerNode(createNode({ id: INNER, parentId: MIDDLE, container }));
  store.registerNode(createNode({ id: HOME, container }));
  store.registerNode(createNode({ id: MOVING, parentId: HOME }));
  for (const id of [OUTER, MIDDLE, INNER, HOME, MOVING]) store.showNode(id);
  const engine = new DragEngine(store, options);
  const hoverAt = (x: number, y: number) => {
    engine.updateHoverByPoint(x, y);
    return engine.state()?.hover?.targetId;
  };
  return { store, engine, hoverAt };
}

/** A container drawing its children `dy` below where they belong. */
const pushing = (dy: number): Pick<DropTarget, 'childPoints'> => ({
  childPoints:
    () =>
    (_, { x, y }) =>
      onScreen({ x, y: y + dy }),
});

/** An edge pair on the vertical axis, on a box that moves with `within`. */
const clipY = (start: number, end: number, within?: NodeId): TargetClip => ({
  axis: 'y',
  start,
  end,
  within,
});

it('hits a nested target where it belongs, not where a preview has pushed it', () => {
  const { engine, hoverAt } = scene();
  const asked = vi.fn(() => ({ kind: 'insert', index: 0 }) as const);
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 300), ...pushing(100) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, 100, 100, 100),
    depth: () => 1,
    getDropIntent: asked,
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 150)).toBe(OUTER);
  expect(hoverAt(50, 40)).toBe(MIDDLE);
  // Its own resolver measures it as drawn, so it is asked about that point.
  expect(asked).toHaveBeenLastCalledWith({ x: 50, y: 140 });
  engine.cancel();
});

it('uses the live portal geometry and resumes slot mapping when the portal leaves', () => {
  const { engine, hoverAt, store } = scene();
  const carrierPane = asNodeId('carrier');
  store.registerNode(createNode({ id: carrierPane, parentId: OUTER }));
  store.showNode(carrierPane);
  engine.addDropTarget(OUTER, { bounds: () => null, ...pushing(100) });
  engine.addDropTarget(MIDDLE, { bounds: () => box(0, 100, 100, 50) });
  let carrier: NodeId | null = null;
  let present = false;
  let top = 500;
  engine.addDropTarget(MIDDLE, {
    present: () => present,
    bounds: () => box(0, top, 100, 50),
    mayContain: ({ y }) => top <= y && y <= top + 50,
    geometryCarrier: () => carrier,
  });
  engine.addDropTarget(INNER, {
    bounds: () => box(0, 520, 100, 20),
    geometryCarrier: () => INNER,
    depth: () => 1,
  });
  expect(engine.tryBegin(MOVING)).toBe(true);
  expect(hoverAt(50, 25)).toBe(MIDDLE);
  present = true;
  expect(hoverAt(50, 510)).toBe(MIDDLE);
  expect(hoverAt(50, 530)).toBe(INNER);
  top = 600;
  expect(hoverAt(50, 610)).toBe(MIDDLE);
  carrier = carrierPane;
  expect(hoverAt(50, 510)).toBe(MIDDLE);
  expect(hoverAt(50, 610)).toBeUndefined();
  present = false;
  expect(hoverAt(50, 25)).toBe(MIDDLE);
  engine.cancel();
});

it('maps a reparented target through the parent still drawing it', () => {
  const store = new Store({
    throttle: { notifyMs: 32, dwell: { transit: 100 } },
    clock: new FakeClock(),
  });
  const { engine, hoverAt } = scene(undefined, store);
  store.flushNow();
  engine.addDropTarget(OUTER, { bounds: () => null, ...pushing(100) });
  engine.addDropTarget(HOME, { bounds: () => null, ...pushing(20) });
  engine.addDropTarget(MIDDLE, { bounds: () => box(0, 100, 100, 50) });
  engine.tryBegin(MOVING);
  store.moveNode(MIDDLE, HOME);
  store.truth.getNode(MIDDLE)!.membership!.transit.send('beginClaim');
  expect(store.getPending(MIDDLE)?.dwellMs).toBe(100);
  expect(store.published.getParent(MIDDLE)?.id).toBe(OUTER);
  expect(store.truth.getParent(MIDDLE)?.id).toBe(HOME);
  expect(hoverAt(50, 25)).toBe(MIDDLE);
  expect(hoverAt(50, 110)).toBeUndefined();
  store.flushNow();
  expect(hoverAt(50, 25)).toBeUndefined();
  expect(hoverAt(50, 110)).toBe(MIDDLE);
  engine.cancel();
});

it('adds up the displacement of every enclosing container', () => {
  const { engine, hoverAt } = scene();
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 400), ...pushing(100) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, 100, 100, 200),
    depth: () => 1,
    ...pushing(50),
  });
  engine.addDropTarget(INNER, { bounds: () => box(0, 150, 100, 50), depth: () => 2 });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 25)).toBe(INNER);
  expect(hoverAt(50, 75)).toBe(MIDDLE);
  expect(hoverAt(50, 225)).toBe(OUTER);
  engine.cancel();
});

it('skips a target only the preview draws', () => {
  const { engine, hoverAt } = scene();
  engine.addDropTarget(OUTER, {
    bounds: () => box(0, 0, 100, 100),
    childPoints: () => () => undefined,
  });
  engine.addDropTarget(MIDDLE, { bounds: () => box(0, 0, 100, 100), depth: () => 1 });
  engine.addDropTarget(INNER, { bounds: () => box(0, 0, 100, 100), depth: () => 2 });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 50)).toBe(OUTER);
  engine.cancel();
});

it('uses bounds as the frame of a displaced target that leaves frame out', () => {
  const { engine, hoverAt } = scene();
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 100), ...pushing(80) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, 80, 100, 50),
    clips: () => [clipY(0, 40, OUTER)],
    depth: () => 1,
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 30)).toBe(MIDDLE);
  expect(hoverAt(50, 45)).toBe(OUTER);
  engine.cancel();
});

it('still hits a target a preview pushed past the edge that clips it', () => {
  const { engine, hoverAt } = scene();
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 100), ...pushing(80) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, 80, 100, 20),
    frame: () => box(0, 80, 100, 50),
    clips: () => [clipY(0, 100, OUTER)],
    depth: () => 1,
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 40)).toBe(MIDDLE);
  expect(hoverAt(50, 60)).toBe(OUTER);
  engine.cancel();
});

it('leaves out the part of a displaced target something inside its container clips', () => {
  const { engine, hoverAt } = scene();
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 200), ...pushing(80) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, 80, 100, 20),
    frame: () => box(0, 80, 100, 50),
    clips: () => [clipY(80, 100, MIDDLE)],
    depth: () => 1,
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 10)).toBe(MIDDLE);
  expect(hoverAt(50, 40)).toBe(OUTER);
  engine.cancel();
});

it.each([false, true])('uses the latest bounds layer for a target (displaced: %s)', (displaced) => {
  const { engine, hoverAt } = scene();
  const y = displaced ? 80 : 0;
  engine.addDropTarget(OUTER, { bounds: () => null, ...(displaced ? pushing(y) : {}) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, y, 100, 50),
    frame: () => box(0, y, 100, 50),
    clips: () => [],
  });
  const remove = engine.addDropTarget(MIDDLE, { bounds: () => null });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 25)).toBeUndefined();
  remove();
  expect(hoverAt(50, 25)).toBe(MIDDLE);
  engine.cancel();
});

it('asks which displaced target is on top where it is drawn', () => {
  const topmost = vi.fn((_ids: readonly NodeId[], { y }: { y: number }) =>
    y === 140 ? MIDDLE : undefined,
  );
  const { engine, hoverAt } = scene({ topmost });
  engine.addDropTarget(HOME, { bounds: () => box(0, 0, 100, 100), depth: () => 1 });
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 300), ...pushing(100) });
  engine.addDropTarget(MIDDLE, { bounds: () => box(0, 100, 100, 100), depth: () => 1 });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 40)).toBe(MIDDLE);
  engine.cancel();
});

it('commits a tear its own resolver accepts only where the target belongs', () => {
  const store = new Store();
  store.registerNode(createNode({ id: OUTER, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(
    createNode({ id: MIDDLE, parentId: OUTER, container: { strategyId: 'desktop', config: {} } }),
  );
  store.registerNode(
    createNode({
      id: HOME,
      parentId: MIDDLE,
      container: { strategyId: 'stack', config: { tear: 'float' } },
    }),
  );
  for (const id of [MOVING, INNER]) store.registerNode(createNode({ id, parentId: HOME }));
  for (const id of [OUTER, MIDDLE, HOME, MOVING, INNER]) store.showNode(id);
  // The desktop refuses a window with no size of its own.
  store.setHints(MOVING, { preferredSize: { w: 100, h: 50 } });
  const engine = new DragEngine(store);
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 400), ...pushing(100) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, 100, 100, 200),
    depth: () => 1,
    // Its header, drawn at the pointer's own point, takes no drop.
    getDropIntent: ({ y }) => (y < 130 ? { kind: 'reject' } : undefined),
  });
  engine.tryBegin(MOVING);
  engine.updateHoverByPoint(50, 110);
  expect(engine.state()?.hover).toMatchObject({ targetId: MIDDLE, tear: true, accepted: true });
  engine.drop();
  expect(store.truth.getParent(MOVING)?.id).toBe(MIDDLE);
  expect(store.getPlacement(MOVING)).toMatchObject({ x: 50, y: 110 });
});

it('commits a tear using the displacement sampled again after release publication', () => {
  const store = new Store();
  store.registerNode(createNode({ id: OUTER, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(
    createNode({ id: MIDDLE, parentId: OUTER, container: { strategyId: 'desktop', config: {} } }),
  );
  store.registerNode(
    createNode({
      id: HOME,
      parentId: MIDDLE,
      container: { strategyId: 'stack', config: { tear: 'float' } },
    }),
  );
  for (const id of [MOVING, INNER]) store.registerNode(createNode({ id, parentId: HOME }));
  for (const id of [OUTER, MIDDLE, HOME, MOVING, INNER]) store.showNode(id);
  // The desktop refuses a window with no size of its own.
  store.setHints(MOVING, { preferredSize: { w: 100, h: 50 } });
  const engine = new DragEngine(store);
  let displacement = 100;
  engine.addDropTarget(OUTER, {
    bounds: () => box(0, 0, 100, 400),
    childPoints: () => {
      const dy = displacement;
      return (_, { x, y }) => onScreen({ x, y: y + dy });
    },
  });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, displacement, 100, 200),
    depth: () => 1,
    // Its header, drawn at the pointer's own point, takes no drop.
    getDropIntent: ({ y }) => (y < 130 ? { kind: 'reject' } : undefined),
  });
  engine.tryBegin(MOVING);
  engine.updateHoverByPoint(50, 110);
  expect(engine.state()?.hover).toMatchObject({ targetId: MIDDLE, tear: true, accepted: true });
  engine.subscribe((state) => {
    if (state?.cursor.y === 120) displacement = 140;
  });
  engine.drop({ x: 50, y: 120 });
  expect(store.truth.getParent(MOVING)?.id).toBe(MIDDLE);
  expect(store.getPlacement(MOVING)).toMatchObject({ x: 50, y: 120 });
});

it('leaves a target drawn at another point out of the paint order there', () => {
  // `home` covers `middle` where `middle` is drawn, but the pointer is not over it there.
  const topmost = vi.fn((ids: readonly NodeId[], { y }: { y: number }) =>
    y === 140 ? [HOME, MIDDLE, INNER].find((id) => ids.includes(id)) : INNER,
  );
  const { engine, hoverAt } = scene({ topmost });
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 300), ...pushing(100) });
  engine.addDropTarget(INNER, { bounds: () => box(0, 100, 100, 100), depth: () => 1 });
  engine.addDropTarget(MIDDLE, { bounds: () => box(0, 100, 100, 100), depth: () => 1 });
  engine.addDropTarget(HOME, { bounds: () => box(0, 0, 100, 200), depth: () => 1 });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 40)).toBe(MIDDLE);
  engine.cancel();
});

describe.each(['a child', 'a grandchild'])('%s of a clipping container', (level) => {
  /** The target belongs at `rest`, 50 tall, and is drawn `dy` below it. `outer`, 100 tall, clips it. */
  function clipped(rest: number, dy: number, clips = [clipY(0, 100, OUTER)]) {
    const s = scene();
    const target: DropTarget = {
      bounds: () => {
        const start = Math.max(0, rest + dy);
        const end = Math.min(100, rest + dy + 50);
        return end > start ? box(0, start, 100, end - start) : null;
      },
      frame: () => box(0, rest + dy, 100, 50),
      clips: () => clips,
      depth: () => 2,
    };
    s.engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 100), ...pushing(dy) });
    if (level === 'a grandchild') {
      // `middle` holds nothing but the target, and is moved with it.
      s.engine.addDropTarget(MIDDLE, { ...target, depth: () => 1 });
      s.engine.addDropTarget(INNER, target);
    } else s.engine.addDropTarget(MIDDLE, target);
    s.engine.tryBegin(MOVING);
    return { ...s, id: level === 'a grandchild' ? INNER : MIDDLE };
  }

  it('takes no pointer outside that container when a preview pulls it into view', () => {
    const { hoverAt } = clipped(100, -50);
    expect(hoverAt(50, 125)).toBeUndefined();
  });

  it('is still hit where it belongs when a preview pushes it wholly out of view', () => {
    const { hoverAt, id } = clipped(50, 80);
    expect(hoverAt(50, 75)).toBe(id);
    expect(hoverAt(50, 25)).toBe(OUTER);
  });

  it('takes the pointer where it spills out of a container that does not clip', () => {
    const { hoverAt, id } = clipped(100, -50, []);
    expect(hoverAt(50, 125)).toBe(id);
  });

  it('is cut off by the page where the pointer is, wherever a preview draws it', () => {
    const { hoverAt } = clipped(50, -50, [clipY(0, 70)]);
    expect(hoverAt(50, 75)).toBe(OUTER);
  });
});

describe('auto-scroll of a scroller a preview has moved', () => {
  /** `middle` belongs at the top of `outer`, 200 tall, and is drawn 200 lower. */
  function scrollers(options: { moves?: boolean; within?: NodeId; hit?: boolean } = {}) {
    const { moves = true, within = MIDDLE, hit = true } = options;
    const s = scene();
    const inner = vi.fn((_dx: number, _dy: number) => moves);
    const outer = vi.fn((_dx: number, _dy: number) => true);
    s.engine.addDropTarget(OUTER, {
      bounds: () => (hit ? box(0, 0, 100, 400) : null),
      scroll: { bounds: () => box(0, 0, 100, 200), by: outer },
      ...pushing(200),
    });
    s.engine.addDropTarget(MIDDLE, {
      bounds: () => box(0, 200, 100, 200),
      depth: () => 1,
      scroll: {
        bounds: () => (within === MIDDLE ? box(0, 200, 100, 200) : box(0, 0, 100, 200)),
        within: () => within,
        by: inner,
      },
    });
    s.engine.tryBegin(MOVING);
    return { ...s, inner, outer };
  }
  const dyOf = (by: Mock<(dx: number, dy: number) => boolean>) => Math.sign(by.mock.lastCall![1]);

  it.each(['fixed target', 'target withheld after a hit'])(
    'maps the scrolling box through its owner with a %s',
    (kind) => {
      const { engine, hoverAt } = scene();
      const by = vi.fn((_dx: number, _dy: number) => true);
      const fixed = kind === 'fixed target';
      let withheld = false;
      let raw: ReturnType<typeof onScreen>;
      engine.addDropTarget(OUTER, {
        bounds: () => null,
        childPoints: () => (_, point) => {
          raw = point;
          return onScreen({ x: point.x, y: point.y + 80 });
        },
      });
      engine.addDropTarget(MIDDLE, {
        bounds: () => null,
        childPoints: () => (_, point) => (withheld ? undefined : fixed ? raw : point),
      });
      engine.addDropTarget(INNER, {
        bounds: () => box(0, fixed ? 0 : 80, 100, 240),
        scroll: { bounds: () => box(0, 80, 100, 200), within: () => MIDDLE, by },
      });
      engine.tryBegin(MOVING);
      expect(hoverAt(50, 195)).toBe(INNER);
      if (fixed) {
        expect(by).toHaveBeenCalled();
        expect(dyOf(by)).toBe(1);
      } else {
        by.mockClear();
        withheld = true;
        expect(hoverAt(50, 205)).toBeUndefined();
        expect(by).toHaveBeenCalled();
        expect(dyOf(by)).toBe(1);
      }
      engine.cancel();
    },
  );

  it('follows the edge the pointer is near where the scroller belongs', () => {
    const { hoverAt, inner } = scrollers();
    expect(hoverAt(50, 190)).toBe(MIDDLE);
    expect(dyOf(inner)).toBe(1);
    hoverAt(50, 10);
    expect(dyOf(inner)).toBe(-1);
    inner.mockClear();
    hoverAt(50, 100);
    expect(inner).not.toHaveBeenCalled();
  });

  it('goes on past the edge once the pointer has left it', () => {
    const { hoverAt, inner } = scrollers({ hit: false });
    hoverAt(50, 190);
    inner.mockClear();
    expect(hoverAt(50, 210)).toBeUndefined();
    expect(dyOf(inner)).toBe(1);
  });

  it('reads the pointer as it is against an enclosing scroller that has not moved', () => {
    const { hoverAt, outer } = scrollers({ moves: false });
    hoverAt(50, 10);
    expect(dyOf(outer)).toBe(-1);
  });

  it('reads the pointer in the pane that holds the scrolling box', () => {
    const { hoverAt, inner } = scrollers({ within: OUTER });
    hoverAt(50, 10);
    expect(dyOf(inner)).toBe(-1);
  });
});

it.each([0, 80])('places a torn tab at the drawn point with displacement %i', (dy) => {
  const place = vi.fn(({ at }: { at: { x: number; y: number } }) => ({ placement: { at } }));
  const float = {
    name: 'test-float',
    layout: () => ({ placements: new Map(), affordances: [] }),
    float: { keys: ['at'], place },
  };
  const { store, engine, hoverAt } = scene({
    getStrategy: (id) => (id === float.name ? float : undefined),
  });
  store.setStrategy(MIDDLE, float.name);
  store.setStrategy(INNER, 'stack');
  store.updateContainerConfig(INNER, { tear: 'float' });
  store.moveNode(MOVING, INNER);
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 300), ...pushing(dy) });
  engine.addDropTarget(MIDDLE, { bounds: () => box(0, dy, 100, 100), depth: () => 1 });
  expect(engine.tryBegin(MOVING)).toBe(true);
  expect(hoverAt(50, 40)).toBe(MIDDLE);
  expect(place).toHaveBeenLastCalledWith(expect.objectContaining({ at: { x: 50, y: 40 } }));
  engine.drop();
  expect(store.getPlacement(MOVING).at).toEqual({ x: 50, y: 40 });
});

it.each([false, true])('maps a nested clip in the rendered parent (portal: %s)', (portal) => {
  const { engine, hoverAt } = scene();
  const shift = portal ? 0 : 100;
  engine.addDropTarget(OUTER, { bounds: () => null, ...pushing(100) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, shift, 100, 200),
    ...(portal ? { geometryCarrier: () => null } : {}),
    ...pushing(30),
  });
  engine.addDropTarget(INNER, {
    bounds: () => box(0, shift + 30, 100, 60),
    clips: () => [clipY(shift + 30, shift + 60, INNER)],
    geometryCarrier: () => INNER,
    depth: () => 1,
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 20)).toBe(INNER);
  expect(hoverAt(50, 40)).not.toBe(INNER);
});

it.each([false, true])('scrolls against the target box (portal: %s)', (portal) => {
  const { engine, hoverAt } = scene();
  const by = vi.fn(() => true);
  const bounds = () => box(0, portal ? 0 : 80, 100, 200);
  engine.addDropTarget(OUTER, { bounds: () => null, ...pushing(80) });
  engine.addDropTarget(MIDDLE, {
    bounds,
    ...(portal ? { geometryCarrier: () => null } : {}),
    scroll: { bounds, by },
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 100)).toBe(MIDDLE);
  expect(by).not.toHaveBeenCalled();
  expect(hoverAt(50, 180)).toBe(MIDDLE);
  expect(by).toHaveBeenCalledWith(0, expect.any(Number));
});

it('restores child displacement when the separate bounds layer leaves', () => {
  const { engine, hoverAt } = scene();
  let portal = true;
  engine.addDropTarget(MIDDLE, { bounds: () => null, ...pushing(30) });
  engine.addDropTarget(MIDDLE, { bounds: () => null, present: () => portal });
  engine.addDropTarget(INNER, { bounds: () => box(0, 30, 100, 20) });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 40)).toBe(INNER);
  expect(hoverAt(50, 10)).toBeUndefined();
  portal = false;
  expect(hoverAt(50, 10)).toBe(INNER);
  expect(hoverAt(50, 40)).toBeUndefined();
});

it('uses the logical point when a portal is carried by its own child', () => {
  const { engine, hoverAt } = scene();
  engine.addDropTarget(OUTER, { bounds: () => null, ...pushing(100) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, 140, 100, 20),
    geometryCarrier: () => INNER,
    ...pushing(30),
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 50)).toBe(MIDDLE);
});

it('uses the replacement bounds layer’s own depth and scroller', () => {
  const { engine, hoverAt } = scene();
  const bounds = () => box(0, 0, 100, 200);
  const by = vi.fn(() => false);
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 70, 200), depth: () => 1 });
  engine.addDropTarget(MIDDLE, { bounds, depth: () => 2, scroll: { bounds, by } });
  let present = true;
  const remove = engine.addDropTarget(MIDDLE, { bounds, present: () => present });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 190)).toBe(OUTER);
  expect(hoverAt(90, 190)).toBe(MIDDLE);
  expect(by).not.toHaveBeenCalled();
  present = false;
  expect(hoverAt(50, 190)).toBe(MIDDLE);
  expect(by).toHaveBeenCalled();
  remove();
  expect(hoverAt(50, 190)).toBe(MIDDLE);
  engine.cancel();
});

it('maps each nested container through the parent view holding it', () => {
  const { engine, hoverAt, store } = scene();
  const portalChild = asNodeId('portal-child');
  const clipPane = asNodeId('clip-pane');
  store.registerNode(createNode({ id: clipPane, parentId: MIDDLE }));
  store.showNode(clipPane);
  const scrollOriginal = vi.fn(() => false);
  const scrollPortal = vi.fn(() => false);
  store.registerNode(
    createNode({
      id: portalChild,
      parentId: MIDDLE,
      container: { strategyId: 'strip', config: {} },
    }),
  );
  store.showNode(portalChild);
  engine.addDropTarget(OUTER, { bounds: () => null, ...pushing(100) });
  const original: DropTarget = { bounds: () => null, ...pushing(30) };
  const portal: DropTarget = { bounds: () => null, geometryCarrier: () => null, ...pushing(10) };
  engine.addDropTarget(MIDDLE, original);
  const remove = engine.addDropTarget(MIDDLE, portal);
  engine.addDropTarget(INNER, {
    bounds: () => box(0, 130, 100, 60),
    clips: () => [{ ...clipY(130, 160, clipPane), withinView: original }],
    scroll: {
      bounds: () => box(0, 130, 100, 60),
      within: () => clipPane,
      withinView: () => original,
      by: scrollOriginal,
    },
    depth: () => 1,
    containingView: () => original,
  });
  engine.addDropTarget(portalChild, {
    bounds: () => box(0, 310, 100, 60),
    clips: () => [{ ...clipY(310, 340, clipPane), withinView: portal }],
    scroll: {
      bounds: () => box(0, 310, 100, 60),
      within: () => clipPane,
      withinView: () => portal,
      by: scrollPortal,
    },
    depth: () => 1,
    containingView: () => portal,
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 20)).toBe(INNER);
  expect(scrollOriginal).toHaveBeenLastCalledWith(0, -16 * (1 - 20 / 48));
  expect(hoverAt(50, 40)).toBeUndefined();
  expect(hoverAt(50, 320)).toBe(portalChild);
  expect(scrollPortal).toHaveBeenLastCalledWith(0, -16 * (1 - 20 / 48));
  expect(hoverAt(50, 340)).toBeUndefined();
  remove();
  expect(hoverAt(50, 20)).toBe(INNER);
});
