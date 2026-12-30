import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { setTraceSink } from '../trace.js';
import { storeOrderCommit } from './controlledOrder.js';
import type { DropTarget } from './DragEngine/index.js';
import { DragEngine } from './DragEngine/index.js';

const from = asNodeId('from');
const outer = asNodeId('outer');
const inner = asNodeId('inner');
const moving = asNodeId('moving');

/** `inner` sits in `outer`; `moving` starts in `from`. */
function scene(options?: ConstructorParameters<typeof DragEngine>[1]) {
  const store = new Store();
  const container = { strategyId: 'strip', config: {} };
  store.registerNode(createNode({ id: from, container }));
  store.registerNode(createNode({ id: outer, container }));
  store.registerNode(createNode({ id: inner, parentId: outer, container }));
  store.registerNode(createNode({ id: moving, parentId: from }));
  store.showNode(outer);
  store.showNode(inner);
  store.showNode(moving);
  const engine = new DragEngine(store, options);
  const box = { x: 0, y: 0, w: 100, h: 100, z: 0 };
  const target = (extra: Partial<DropTarget> = {}): DropTarget => ({
    bounds: () => box,
    ...extra,
  });
  const hover = () => engine.state()?.hover?.targetId;
  return { store, engine, box, target, hover };
}

/** A drag resting at 50,50 over `outer`. */
function resting(extra?: Partial<DropTarget>) {
  const all = scene();
  all.engine.addDropTarget(outer, all.target(extra));
  all.engine.tryBegin(moving, { x: 50, y: 50 });
  all.engine.updateHoverByPoint(50, 50);
  // The frame the pointer sample was taken in.
  all.engine.sampleFrame();
  expect(all.hover()).toBe(outer);
  return all;
}

describe('sampleFrame', () => {
  const lines: string[] = [];
  beforeEach(() => {
    lines.length = 0;
    setTraceSink((_tag, message) => lines.push(message), ['dnd']);
  });
  afterEach(() => setTraceSink());

  it('finds a target that moved with nothing to report it', () => {
    const { engine, box, hover } = resting();
    box.x = 200;
    expect(hover()).toBe(outer);
    engine.sampleFrame();
    expect(hover()).toBeUndefined();
    box.x = 0;
    engine.sampleFrame();
    expect(hover()).toBe(outer);
  });

  it('answers from the cursor a drag began at, before any move', () => {
    const { engine, target, hover } = scene();
    engine.addDropTarget(outer, target());
    engine.tryBegin(moving, { x: 50, y: 50 });
    engine.sampleFrame();
    expect(hover()).toBe(outer);
  });

  it('publishes and traces nothing while the answer holds', () => {
    let index = 0;
    const { engine } = resting({ getInsertionIndex: () => index });
    const seen = vi.fn();
    engine.subscribe(seen);
    const state = engine.state();
    lines.length = 0;
    for (let i = 0; i < 5; i++) engine.sampleFrame();
    expect(seen).not.toHaveBeenCalled();
    expect(engine.state()).toBe(state);
    expect(lines).toEqual([]);

    index = 1;
    engine.sampleFrame();
    expect(seen).toHaveBeenCalledOnce();
    expect(engine.state()?.hover?.insertIndex).toBe(1);
    expect(lines).not.toEqual([]);
  });

  it('names the target drawn on top once, and again when another takes over', () => {
    let top = inner;
    const { engine, target, hover } = scene({ topmost: () => top });
    engine.addDropTarget(outer, target());
    engine.addDropTarget(inner, target());
    engine.tryBegin(moving, { x: 50, y: 50 });
    const painted = () => lines.filter((line) => line.includes('painted over')).length;
    engine.sampleFrame();
    engine.sampleFrame();
    expect(hover()).toBe(inner);
    expect(painted()).toBe(1);
    top = outer;
    engine.sampleFrame();
    top = inner;
    engine.sampleFrame();
    expect(painted()).toBe(2);
  });

  it('publishes the same offer again when its target moved under the pointer', () => {
    const { engine, box } = resting();
    const seen = vi.fn();
    engine.subscribe(seen);
    const { hover } = engine.state() ?? {};
    box.x = 20;
    engine.sampleFrame();
    engine.sampleFrame();
    expect(seen).toHaveBeenCalledOnce();
    expect(engine.state()?.hover).toEqual(hover);
  });

  it('samples a frame once, whether the pointer or the frame asked', () => {
    const getInsertionIndex = vi.fn(() => 0);
    const { engine } = resting({ getInsertionIndex });
    getInsertionIndex.mockClear();
    engine.updateHoverByPoint(51, 50);
    engine.sampleFrame();
    expect(getInsertionIndex).toHaveBeenCalledOnce();
    engine.sampleFrame();
    expect(getInsertionIndex).toHaveBeenCalledTimes(2);
  });

  it('leaves a queued pointer sample to its own frame', () => {
    const frames: (() => void)[] = [];
    const { engine, target } = scene({
      schedule: { request: (run) => frames.push(run), cancel: () => {} },
    });
    const getInsertionIndex = vi.fn(() => 0);
    engine.addDropTarget(outer, target({ getInsertionIndex }));
    engine.tryBegin(moving, { x: 50, y: 50 });
    engine.updateHoverByPoint(60, 50);
    engine.sampleFrame();
    expect(getInsertionIndex).not.toHaveBeenCalled();
    frames.shift()?.();
    expect(getInsertionIndex).toHaveBeenCalledOnce();
    expect(engine.state()?.cursor).toEqual({ x: 60, y: 50 });
  });

  it('reuses a policy answer until the store changes', () => {
    const acceptPolicy = vi.fn(() => true);
    const { engine, store } = resting({ acceptPolicy });
    acceptPolicy.mockClear();
    for (let i = 0; i < 5; i++) engine.sampleFrame();
    expect(acceptPolicy).not.toHaveBeenCalled();
    store.updateContainerConfig(outer, { gap: 4 });
    engine.sampleFrame();
    expect(acceptPolicy).toHaveBeenCalled();
  });

  it('sees a target lock, hide, and come back', () => {
    const { engine, store, hover } = resting();
    store.setLock(outer, { accept: true });
    engine.sampleFrame();
    expect(engine.state()?.hover?.accepted).toBe(false);
    store.setLock(outer, false);
    engine.sampleFrame();
    expect(engine.state()?.hover?.accepted).toBe(true);
    store.hideNode(outer);
    engine.sampleFrame();
    expect(hover()).toBeUndefined();
    store.showNode(outer);
    engine.sampleFrame();
    expect(hover()).toBe(outer);
  });

  it('waits out an open transaction, and reads the tree a rollback restored', () => {
    const { engine, store } = resting();
    const state = engine.state();
    expect(() =>
      store.transact(() => {
        store.setLock(outer, { accept: true });
        engine.sampleFrame();
        expect(engine.state()).toBe(state);
        throw new Error('undo');
      }),
    ).toThrow('undo');
    engine.sampleFrame();
    expect(engine.state()?.hover?.accepted).toBe(true);
  });

  it('gives way to a listener that ends the drag', () => {
    const { engine, box } = resting();
    engine.subscribe(() => engine.cancel());
    box.x = 200;
    engine.sampleFrame();
    expect(engine.state()).toBeNull();
    engine.sampleFrame();
    expect(engine.state()).toBeNull();
  });

  it('hands the hover to an inner target that slides under the pointer', () => {
    const { engine, target, hover } = resting();
    const box = { x: 200, y: 0, w: 50, h: 100, z: 0 };
    engine.addDropTarget(inner, target({ bounds: () => box, depth: () => 1 }));
    engine.sampleFrame();
    expect(hover()).toBe(outer);
    box.x = 25;
    engine.sampleFrame();
    expect(hover()).toBe(inner);
  });

  it('starts scrolling when an edge arrives under a resting pointer, a step a frame', () => {
    const view = { x: 0, y: 0, w: 100, h: 200, z: 0 };
    const by = vi.fn(() => true);
    const { engine } = resting({ scroll: { bounds: () => view, by } });
    engine.sampleFrame();
    expect(by).not.toHaveBeenCalled();
    view.h = 55;
    engine.sampleFrame();
    engine.sampleFrame();
    expect(by).toHaveBeenCalledTimes(2);
  });

  it('skips containment predicates for unavailable views', () => {
    const { engine, target, hover } = scene();
    const absent = vi.fn(() => {
      throw new Error('view is unavailable');
    });
    engine.addDropTarget(outer, target({ mayContain: ({ x }) => x < 20 }));
    engine.addDropTarget(outer, target({ present: () => false, mayContain: absent }));
    engine.tryBegin(moving, { x: 50, y: 50 });
    engine.sampleFrame();
    expect(absent).not.toHaveBeenCalled();
    expect(hover()).toBeUndefined();
  });

  it('invalidates a saved preview immediately when its registration is removed', () => {
    const { engine, target } = scene({ schedule: { request: () => 1, cancel: () => {} } });
    const off = engine.addDropTarget(outer, target());
    engine.tryBegin(moving, { x: 50, y: 50 });
    engine.sampleFrame();
    const preview = engine.previewOutcome;
    expect(preview).toBeDefined();
    off();
    expect(preview?.refresh?.()).toBeUndefined();
  });

  it.each(['resolver', 'admission'] as const)(
    'refuses a release when its %s closes the hit view',
    (close) => {
      const { engine, store, target } = scene({ schedule: { request: () => 1, cancel: () => {} } });
      engine.addDropTarget(
        outer,
        target({ bounds: () => ({ x: 200, y: 0, w: 100, h: 100, z: 0 }) }),
      );
      let present = true;
      let releasing = false;
      let releaseReads = 0;
      engine.addDropTarget(
        outer,
        target({
          present: () => present,
          getInsertionIndex: () => {
            if (releasing && ++releaseReads === 2 && close === 'resolver') present = false;
            return 0;
          },
          acceptPolicy: () => {
            if (releaseReads >= 2 && close === 'admission') present = false;
            return true;
          },
        }),
      );
      engine.tryBegin(moving, { x: 50, y: 50 });
      engine.sampleFrame();
      expect(engine.state()?.hover?.accepted).toBe(true);
      releasing = true;
      engine.drop();
      expect(releaseReads).toBeGreaterThanOrEqual(2);
      expect(store.truth.getParent(moving)?.id).toBe(from);
    },
  );

  it('checks writes from a store order owner installed by the release resolver', () => {
    const { engine, store, target } = scene({ schedule: { request: () => 1, cancel: () => {} } });
    let releasing = false;
    let reads = 0;
    const write = vi.fn(() => {
      store.moveNode(moving, outer, 1);
    });
    engine.addDropTarget(
      outer,
      target({
        getInsertionIndex: () => {
          if (releasing && ++reads === 2)
            engine.registerOrderControl(outer, storeOrderCommit(write));
          return 0;
        },
        acceptPolicy: ({ items }) => items[0]?.id === moving,
      }),
    );
    engine.tryBegin(moving, { x: 50, y: 50 });
    engine.sampleFrame();
    expect(engine.state()?.hover?.accepted).toBe(true);
    releasing = true;
    engine.drop();
    expect(write).toHaveBeenCalled();
    expect(store.truth.getParent(moving)?.id).toBe(from);
  });

  it('measures only the targets that could hold the pointer', () => {
    const { engine, target } = scene();
    const far = vi.fn(() => ({ x: 0, y: 0, w: 100, h: 100, z: 0 }));
    engine.addDropTarget(outer, target({ bounds: far, mayContain: ({ x }) => x > 90 }));
    engine.tryBegin(moving, { x: 50, y: 50 });
    engine.sampleFrame();
    expect(far).not.toHaveBeenCalled();
    // A layer that brings no box of its own neither widens the reach nor ends it.
    engine.addDropTarget(outer, { acceptPolicy: () => true } as unknown as DropTarget);
    engine.sampleFrame();
    expect(far).not.toHaveBeenCalled();
    engine.updateHoverByPoint(95, 50);
    expect(far).toHaveBeenCalled();
  });
});
