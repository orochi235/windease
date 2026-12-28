import { expect, it, vi } from 'vitest';
import { asNodeId, createNode, type NodeId, type ScreenRectInput, Store } from '../index.js';
import { onScreen } from '../space.js';
import type { DropTarget } from './DragEngine/index.js';
import { DragEngine } from './DragEngine/index.js';

const [OUTER, MIDDLE, INNER, HOME, MOVING] = ['outer', 'middle', 'inner', 'home', 'moving'].map(
  asNodeId,
) as [NodeId, NodeId, NodeId, NodeId, NodeId];

const box = (x: number, y: number, w: number, h: number): ScreenRectInput => ({ x, y, w, h, z: 0 });

/** `middle` in `outer`, and `inner` in `middle`, with a pane to drag from elsewhere. */
function scene(options?: ConstructorParameters<typeof DragEngine>[1]) {
  const store = new Store();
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

it('still hits a target a preview pushed past the edge that clips it', () => {
  const { engine, hoverAt } = scene();
  engine.addDropTarget(OUTER, { bounds: () => box(0, 0, 100, 100), ...pushing(80) });
  engine.addDropTarget(MIDDLE, {
    bounds: () => box(0, 80, 100, 20),
    frame: () => box(0, 80, 100, 50),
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
    depth: () => 1,
  });
  engine.tryBegin(MOVING);
  expect(hoverAt(50, 10)).toBe(MIDDLE);
  expect(hoverAt(50, 40)).toBe(OUTER);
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
});
