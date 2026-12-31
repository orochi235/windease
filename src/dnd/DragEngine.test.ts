import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  type LayoutStrategy,
  type ScreenRectInput,
  Store,
} from '../index.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { DragEngine, type DropTarget, type FrameScheduler } from './DragEngine/index.js';

/** Refuses anything but exactly 2 items. */
const exactlyTwoStrategy: LayoutStrategy<unknown, string, unknown> = {
  name: 'exactly-two',
  canAccept: (items) => items.length <= 2,
  layout: () => ({ placements: new Map(), affordances: [] }),
};

function zone(store: Store, id: string, strategyId = 'stack'): void {
  store.registerNode(
    createNode({ kind: 'zone', container: { strategyId, config: {} }, id: asNodeId(id) }),
  );
}

function panel(store: Store, id: string, parent: string): void {
  store.registerNode(
    createNode({ kind: 'panel', focus: true, id: asNodeId(id), parentId: asNodeId(parent) }),
  );
}

/** Two zones, one panel in the first. */
function buildStore(s = new Store()): Store {
  zone(s, 'z1');
  zone(s, 'z2');
  panel(s, 'p', 'z1');
  return s;
}

function at(rect: ScreenRectInput, extra: Partial<DropTarget> = {}): DropTarget {
  return { bounds: () => rect, ...extra };
}

const SQUARE: ScreenRectInput = { x: 0, y: 0, z: 0, w: 100, h: 100 };

describe('DragEngine', () => {
  it('hovers the target whose bounds contain the point', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover).toEqual({ targetId: 'z2', accepted: true });
  });

  it('leaves hover null outside every target, and still tracks the cursor', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(500, 500);
    expect(e.state()?.hover).toBeNull();
    expect(e.state()?.cursor).toEqual({ x: 500, y: 500 });
  });

  it('gives an overlap to the deepest target', () => {
    const s = buildStore();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('inner'),
        parentId: asNodeId('z2'),
      }),
    );
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE, { depth: () => 2 }));
    e.addDropTarget(asNodeId('inner'), at(SQUARE, { depth: () => 5 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.targetId).toBe('inner');
  });

  it('drops on the visible outer target when the registered inner target hides', () => {
    const s = buildStore();
    const outer = asNodeId('z2');
    const inner = asNodeId('inner');
    const source = asNodeId('p');
    s.registerNode(
      createNode({ id: inner, parentId: outer, container: { strategyId: 'stack', config: {} } }),
    );
    s.showNode(outer);
    s.showNode(inner);
    const e = new DragEngine(s);
    const innerBounds = vi.fn(() => SQUARE);
    e.addDropTarget(outer, at(SQUARE));
    e.addDropTarget(inner, { bounds: innerBounds, depth: () => 2 });
    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.targetId).toBe(inner);
    innerBounds.mockClear();

    s.hideNode(inner);
    e.drop();

    expect(innerBounds).not.toHaveBeenCalled();
    expect(s.truth.getParent(source)?.id).toBe(outer);
  });

  it('re-hits a stationary cursor when a deeper target appears', () => {
    const s = buildStore();
    s.registerNode(
      createNode({
        id: asNodeId('inner'),
        parentId: asNodeId('z2'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.targetId).toBe('z2');
    e.addDropTarget(asNodeId('inner'), at(SQUARE, { depth: () => 2 }));
    expect(e.state()?.hover?.targetId).toBe('inner');
    e.cancel();
  });

  it('releases at the explicit start cursor before any move sample', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'), { x: 50, y: 50 });
    e.drop();
    expect(s.truth.getNode(asNodeId('p'))?.membership?.parentId).toBe('z2');
  });

  it('keeps the initial drag sample when its caller reuses the point', () => {
    const store = buildStore();
    const engine = new DragEngine(store);
    engine.addDropTarget(asNodeId('z2'), at(SQUARE));
    const cursor = { x: 50, y: 50 };
    engine.tryBegin(asNodeId('p'), cursor);
    cursor.x = 500;

    engine.drop();

    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z2');
  });

  it('refuses a registered drop target hidden before release', () => {
    const store = buildStore();
    const engine = new DragEngine(store);
    const destination = asNodeId('z2');
    store.showNode(destination);
    engine.addDropTarget(destination, at(SQUARE));
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);

    store.hideNode(destination);
    engine.drop();

    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
  });

  it('checks the truth parent when publication still exposes the old drag-out lock', () => {
    const s = buildStore();
    const node = asNodeId('p');
    const previous = s.getNode(node)!;
    const original = s.published.getNode.bind(s.published);
    s.setLock(asNodeId('z1'), { dragOut: true });
    s.moveNode(node, asNodeId('z2'), undefined, { force: true });
    const read = vi
      .spyOn(s.published, 'getNode')
      .mockImplementation((id) => (id === node ? previous : original(id)));
    const e = new DragEngine(s);
    expect(e.tryBegin(node)).toBe(true);
    read.mockRestore();
    e.cancel();
  });

  it('disposes subscriptions to the same callback independently', () => {
    const engine = new DragEngine(buildStore());
    const listener = vi.fn();
    const first = engine.subscribe(listener);
    const second = engine.subscribe(listener);
    engine.tryBegin(asNodeId('p'));
    expect(listener).toHaveBeenCalledTimes(2);

    first();
    engine.cancel();
    expect(listener).toHaveBeenCalledTimes(3);
    expect(listener).toHaveBeenLastCalledWith(null);
    second();
  });

  it('keeps the released hover while an enclosing transaction settles', () => {
    const store = buildStore();
    const engine = new DragEngine(store);
    engine.addDropTarget(asNodeId('z2'), at(SQUARE));
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);

    store.transact(() => {
      engine.drop();
      const released = engine.state();
      expect(released?.hover?.accepted).toBe(true);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()).toBe(released);
      engine.updateHoverByPoint(150, 150);
      expect(engine.state()).toBe(released);
    });
    expect(engine.state()).toBeNull();
  });

  it('delivers teardown to later subscribers even if one fails', () => {
    const e = new DragEngine(buildStore());
    e.subscribe((state) => {
      if (state === null) throw new Error('preview cleanup failed');
    });
    const notified = vi.fn();
    e.subscribe(notified);
    e.tryBegin(asNodeId('p'));
    e.cancel();
    expect(notified).toHaveBeenLastCalledWith(null);
  });

  it('discards the preview when its offering layer hides before the next sample', () => {
    const engine = new DragEngine(buildStore());
    const destination = asNodeId('z2');
    let present = true;
    engine.addDropTarget(destination, at(SQUARE));
    engine.addDropTarget(destination, at(SQUARE, { present: () => present }));
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);
    const preview = engine.previewOutcome;
    expect(preview).toBeDefined();

    present = false;
    expect(engine.previewOutcome).toBeUndefined();
    expect(preview?.refresh?.()).toBeUndefined();
  });

  it('skips a target that has no geometry yet', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), { bounds: () => null });
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover).toBeNull();
  });

  it('rejects a hover the target lock refuses', () => {
    const s = buildStore();
    s.setLock(asNodeId('z2'), { accept: true });
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it("rejects a hover the strategy can't lay out", () => {
    const s = new Store();
    zone(s, 'z1');
    zone(s, 'z2', 'exactly-two');
    panel(s, 'a', 'z2');
    panel(s, 'b', 'z2');
    s.showNode(asNodeId('a'));
    s.showNode(asNodeId('b'));
    panel(s, 'p', 'z1');
    s.showNode(asNodeId('p'));
    const e = new DragEngine(s, {
      getStrategy: (id) => (id === 'exactly-two' ? exactlyTwoStrategy : undefined),
    });
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('rejects a hover the consumer refuses', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE, { acceptPolicy: () => false }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('drops into the hovered target at the offered index', () => {
    const s = buildStore();
    panel(s, 'a', 'z2');
    panel(s, 'b', 'z2');
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE, { getInsertionIndex: () => 1 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['a', 'p', 'b']);
    expect(e.state()).toBeNull();
  });

  it('a drop over nothing cancels instead of moving', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.tryBegin(asNodeId('p'));
    e.drop();
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
    expect(e.state()).toBeNull();
  });

  it('re-hits the last outside cursor when a target moved under it', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    let bounds = SQUARE;
    e.addDropTarget(asNodeId('z2'), { bounds: () => bounds });
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(150, 50);
    expect(e.state()?.hover).toBeNull();
    bounds = { ...SQUARE, x: 100 };

    e.drop();
    expect(s.getParent(asNodeId('p'))?.id).toBe('z2');
  });

  it.each(['move', 'release'])(
    'clears a drag when a strategy throws during %s sampling',
    (sample) => {
      const s = buildStore();
      let invalid = false;
      const e = new DragEngine(s, {
        getStrategy: () => ({
          ...exactlyTwoStrategy,
          canAccept: () => {
            if (invalid) throw new Error('invalid target configuration');
            return true;
          },
        }),
      });
      e.addDropTarget(asNodeId('z2'), at(SQUARE));
      e.tryBegin(asNodeId('p'));
      e.updateHoverByPoint(50, 50);
      expect(e.state()?.hover?.accepted).toBe(true);
      invalid = true;
      // A write moves the store's version, so the next sample runs a fresh trial.
      s.patchPlacement(asNodeId('p'), { tag: 1 });

      if (sample === 'release') expect(() => e.drop()).not.toThrow();
      else e.updateHoverByPoint(51, 50);
      expect(s.truth.getParent(asNodeId('p'))?.id).toBe('z1');
      expect(e.state()).toBeNull();
      expect(e.tryBegin(asNodeId('p'))).toBe(true);
    },
  );

  it('cancels a drag when its source is unregistered and the id is reused', () => {
    const store = buildStore();
    const source = asNodeId('p');
    const parentId = asNodeId('z1');
    const engine = new DragEngine(store);
    engine.addDropTarget(asNodeId('z2'), at(SQUARE));
    expect(engine.tryBegin(source)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    store.unregisterNode(source);
    store.registerNode(createNode({ id: source, parentId }));
    engine.drop();
    expect(engine.state()).toBeNull();
    expect(store.truth.getNode(source)?.membership?.parentId).toBe(parentId);
  });

  it('does not offer a stale intent to a replacement gesture', () => {
    const store = buildStore();
    const replacement = asNodeId('replacement');
    panel(store, replacement, 'z1');
    const engine = new DragEngine(store);
    const acceptPolicy = vi.fn(() => true);
    engine.addDropTarget(
      asNodeId('z2'),
      at(SQUARE, {
        getDropIntent: () => {
          engine.cancel();
          engine.tryBegin(replacement);
          return { kind: 'insert', index: 0 };
        },
        acceptPolicy,
      }),
    );
    expect(engine.tryBegin(asNodeId('p'))).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(acceptPolicy).not.toHaveBeenCalled();
    expect(engine.state()).toMatchObject({ draggingId: replacement, hover: null });
  });

  it('traces a rejected async subscriber instead of leaking its rejection', async () => {
    const engine = new DragEngine(buildStore());
    const listener = vi.fn(async () => {
      throw new Error('async preview failed');
    });
    engine.subscribe(listener);
    expect(engine.tryBegin(asNodeId('p'))).toBe(true);
    await vi.waitFor(() => expect(listener).toHaveBeenCalledOnce());
  });

  it('does not let a stale cleanup remove another registration of the same target', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const target = at(SQUARE, { acceptPolicy: () => true });
    const id = asNodeId('z2');
    const disposeFirst = e.addDropTarget(id, target);
    e.addDropTarget(id, at(SQUARE, { acceptPolicy: () => false }));
    const disposeLatest = e.addDropTarget(id, target);
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);

    disposeLatest();
    expect(e.state()?.hover?.accepted).toBe(false);
    disposeFirst();
    disposeFirst();
    expect(e.state()?.hover).toMatchObject({ targetId: id, accepted: false });
  });

  it('does not let old control cleanup drop a replacement using the same callback', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const id = asNodeId('z2');
    const commit = vi.fn();
    const disposeOld = e.registerOrderControl(id, commit);
    e.registerOrderControl(id, commit);
    disposeOld();
    e.addDropTarget(id, at(SQUARE));

    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(commit).toHaveBeenCalledTimes(1);
    expect(s.getParent(asNodeId('p'))?.id).toBe('z1');
  });

  it('refuses a second drag while one is active', () => {
    const s = buildStore();
    panel(s, 'q', 'z1');
    const e = new DragEngine(s);
    expect(e.tryBegin(asNodeId('p'))).toBe(true);
    expect(e.tryBegin(asNodeId('q'))).toBe(false);
  });

  it('coalesces samples through the injected scheduler', () => {
    const s = buildStore();
    const queue: Array<() => void> = [];
    const schedule: FrameScheduler = {
      request(cb) {
        queue.push(cb);
        return queue.length;
      },
      cancel(handle) {
        queue[handle - 1] = () => {};
      },
    };
    const e = new DragEngine(s, { schedule });
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    const listener = vi.fn();
    e.subscribe(listener);

    e.updateHoverByPoint(10, 10);
    e.updateHoverByPoint(20, 20);
    e.updateHoverByPoint(30, 30);
    expect(queue.length).toBe(1);
    expect(listener).not.toHaveBeenCalled();

    for (const cb of queue.splice(0)) cb();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(e.state()?.cursor).toEqual({ x: 30, y: 30 });
  });

  it('drops a pending sample when the drag ends', () => {
    const s = buildStore();
    const queue: Array<() => void> = [];
    const schedule: FrameScheduler = {
      request(cb) {
        queue.push(cb);
        return queue.length;
      },
      cancel(handle) {
        queue[handle - 1] = () => {};
      },
    };
    const e = new DragEngine(s, { schedule });
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.cancel('escape');
    for (const cb of queue.splice(0)) cb();
    expect(e.state()).toBeNull();
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
  });

  /** The last pointermove before the release usually lands in the same frame
   *  as the pointerup, so its sample is still pending when `drop` runs.
   *  Discarding it resolves the drop against wherever the cursor was one
   *  frame earlier — a different zone entirely on a fast drag. */
  describe('a pending sample at release', () => {
    function deferred() {
      const queue: Array<() => void> = [];
      const schedule: FrameScheduler = {
        request(cb) {
          queue.push(cb);
          return queue.length;
        },
        cancel(handle) {
          queue[handle - 1] = () => {};
        },
      };
      return { queue, schedule };
    }

    it('drops where the cursor was released, not where the last frame sampled', () => {
      const s = buildStore();
      const { queue, schedule } = deferred();
      const e = new DragEngine(s, { schedule });
      e.addDropTarget(asNodeId('z1'), at({ x: 0, y: 0, z: 0, w: 100, h: 100 }));
      e.addDropTarget(asNodeId('z2'), at({ x: 200, y: 0, z: 0, w: 100, h: 100 }));
      e.tryBegin(asNodeId('p'));

      e.updateHoverByPoint(50, 50);
      for (const cb of queue.splice(0)) cb();
      expect(e.state()?.hover?.targetId).toBe('z1');

      // Released over z2, with the sample for it still queued.
      e.updateHoverByPoint(250, 50);
      e.drop();

      expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['p']);
      expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual([]);
    });

    it('refuses a release outside every target even though hover was over one', () => {
      const s = buildStore();
      const { queue, schedule } = deferred();
      const e = new DragEngine(s, { schedule });
      e.addDropTarget(asNodeId('z2'), at({ x: 200, y: 0, z: 0, w: 100, h: 100 }));
      e.tryBegin(asNodeId('p'));

      e.updateHoverByPoint(250, 50);
      for (const cb of queue.splice(0)) cb();
      expect(e.state()?.hover?.targetId).toBe('z2');

      e.updateHoverByPoint(900, 900);
      e.drop();

      expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
      expect(e.state()).toBeNull();
    });

    it('runs the flushed sample once, not again on the next frame', () => {
      const s = buildStore();
      const { queue, schedule } = deferred();
      const e = new DragEngine(s, { schedule });
      e.addDropTarget(asNodeId('z2'), at({ x: 200, y: 0, z: 0, w: 100, h: 100 }));
      e.tryBegin(asNodeId('p'));

      e.updateHoverByPoint(250, 50);
      e.drop();
      for (const cb of queue.splice(0)) cb();

      expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['p']);
      expect(e.state()).toBeNull();
    });
  });

  it('ignores a retained target when its deeper store node has been removed', () => {
    const s = buildStore();
    const outer = asNodeId('z2');
    const inner = asNodeId('inner');
    s.registerNode(
      createNode({ id: inner, parentId: outer, container: { strategyId: 'strip', config: {} } }),
    );
    const e = new DragEngine(s);
    e.addDropTarget(outer, at(SQUARE));
    e.addDropTarget(inner, at(SQUARE, { depth: () => 1 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.targetId).toBe(inner);
    s.unregisterNode(inner);
    e.updateHoverByPoint(51, 51);
    expect(e.state()?.hover).toMatchObject({ targetId: outer, accepted: true });
  });

  it('unregistering a target takes it out of the hit test', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const off = e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.targetId).toBe('z2');
    off();
    e.updateHoverByPoint(51, 51);
    expect(e.state()?.hover).toBeNull();
  });
});

/** Holds hover samples until `run()`, as an animation frame would. */
function heldFrames(): FrameScheduler & { run(): void } {
  const frames: (() => void)[] = [];
  return {
    request(cb) {
      frames.push(cb);
      return frames.length;
    },
    cancel() {
      frames.length = 0;
    },
    run() {
      for (const cb of frames.splice(0)) cb();
    },
  };
}

describe('DragEngine — a hovered target that goes away', () => {
  it('re-samples at the cursor, so the hover leaves it', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const off = e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    off();
    expect(e.state()?.hover).toBeNull();
    e.drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual([]);
  });

  it('cancels as unregistered on a drop before the re-sample runs', () => {
    const log = captureTrace('dnd');
    const s = buildStore();
    const frames = heldFrames();
    const e = new DragEngine(s, { schedule: frames });
    const off = e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    frames.run();
    expect(e.state()?.hover?.accepted).toBe(true);
    off();
    e.drop();
    expect(e.state()).toBeNull();
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
    expect(log.matching(/cancel \(unregistered\)/)).toHaveLength(1);
  });

  it('still drops on a target that re-registered in the same frame', () => {
    const s = buildStore();
    const frames = heldFrames();
    const e = new DragEngine(s, { schedule: frames });
    const off = e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    frames.run();
    off();
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['p']);
  });

  it('keeps a newer queued pointer sample over the cursor it re-samples at', () => {
    const s = buildStore();
    const frames = heldFrames();
    const e = new DragEngine(s, { schedule: frames });
    const off = e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    frames.run();
    e.updateHoverByPoint(70, 70);
    off();
    frames.run();
    expect(e.state()?.cursor).toEqual({ x: 70, y: 70 });
  });
});

describe('DragEngine — drop re-checks the verdict', () => {
  it('refuses a hidden source even while its old lifecycle is published', () => {
    const store = buildStore(
      new Store({
        clock: new FakeClock(),
        throttle: { notifyMs: 100, dwell: { lifecycle: 100 } },
      }),
    );
    const source = asNodeId('p');
    const replacement = asNodeId('replacement');
    store.showNode(source);
    panel(store, replacement, 'z1');
    store.flushNow();
    store.hideNode(source);
    const engine = new DragEngine(store);

    expect(store.getNode(source)?.lifecycle.state).toBe('visible');
    expect(engine.tryBegin(source)).toBe(false);
    expect(engine.state()).toBeNull();
    expect(engine.tryBegin(replacement)).toBe(true);
  });

  it('does not commit a removed overlay when its base registration is still live', () => {
    const store = buildStore();
    const frames = heldFrames();
    const source = asNodeId('p');
    const destination = asNodeId('z2');
    const engine = new DragEngine(store, { schedule: frames });
    const base = vi.fn(() => ({ ...SQUARE, x: 200 }));
    engine.addDropTarget(destination, { bounds: base });
    const removeOverlay = engine.addDropTarget(destination, at(SQUARE));
    engine.tryBegin(source);
    engine.subscribe((state) => {
      if (state?.hover?.accepted) removeOverlay();
    });

    engine.drop({ x: 50, y: 50 });
    frames.run();

    expect(engine.state()).toBeNull();
    expect(store.truth.getParent(source)?.id).toBe('z1');
  });

  it('handles a strategy that throws after the release sample published its hover', () => {
    const store = buildStore();
    const source = asNodeId('p');
    let invalid = false;
    const canAccept = vi.fn(() => {
      if (invalid) throw new Error('invalid during commit acceptance');
      return true;
    });
    const engine = new DragEngine(store, {
      getStrategy: () => ({ ...exactlyTwoStrategy, canAccept }),
    });
    engine.addDropTarget(asNodeId('z2'), at(SQUARE));
    engine.tryBegin(source);
    engine.subscribe((state) => {
      if (state?.hover?.accepted) invalid = true;
    });

    expect(() => engine.drop({ x: 50, y: 50 })).not.toThrow();

    // Publishing the first accepted hover reuses its trial. The commit asks again.
    expect(canAccept).toHaveBeenCalledTimes(2);
    expect(store.truth.getParent(source)?.id).toBe('z1');
    expect(engine.state()).toBeNull();
  });

  it('delivers a self-replacing listener at most once per emission', () => {
    const store = buildStore();
    const engine = new DragEngine(store);
    let notified = 0;
    const listen = () => {
      notified++;
      off();
      if (notified < 10) off = engine.subscribe(listen);
    };
    let off = engine.subscribe(listen);

    engine.tryBegin(asNodeId('p'));
    expect(notified).toBe(1);
    engine.cancel();
    expect(notified).toBe(2);
    off();
  });

  it('leaves the item in place when a subscriber cancels during the release sample', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.subscribe((state) => {
      if (state?.hover) e.cancel();
    });
    e.drop({ x: 50, y: 50 });
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
  });

  it('delivers reentrant cancellation and replacement only once', () => {
    const s = buildStore();
    panel(s, 'replacement', 'z1');
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.subscribe((state) => {
      if (state?.hover) e.cancel();
      else if (state === null) e.tryBegin(asNodeId('replacement'));
    });
    const notified = vi.fn();
    e.subscribe(notified);
    e.updateHoverByPoint(50, 50);
    expect(notified).toHaveBeenCalledTimes(1);
    expect(notified).toHaveBeenLastCalledWith(
      expect.objectContaining({ draggingId: 'replacement', hover: null }),
    );
  });

  it('refuses a drop the target stopped accepting since the last sample', () => {
    const log = captureTrace('dnd');
    const s = buildStore();
    s.updateContainerConfig(asNodeId('z2'), { accepts: { max: 1 } });
    s.showNode(asNodeId('p'));
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    panel(s, 'q', 'z2');
    s.showNode(asNodeId('q'));
    e.drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['q']);
    expect(log.matching(/cancel \(rejected\)/)).toHaveLength(1);
  });

  it('refuses a drop onto a target lock.accept now refuses', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    s.setLock(asNodeId('z2'), { accept: true });
    e.drop();
    expect(s.getContainerView(asNodeId('z1'))?.childOrder).toEqual(['p']);
  });
});

describe('DragEngine — a seam among hidden children', () => {
  /** z2 holds `h` (hidden), `a`, `b`, and `m` (never shown) between them. */
  function withHidden(): Store {
    const s = buildStore();
    for (const id of ['h', 'a', 'm', 'b']) panel(s, id, 'z2');
    for (const id of ['h', 'a', 'b', 'p']) s.showNode(asNodeId(id));
    s.hideNode(asNodeId('h'));
    return s;
  }

  function dropAt(s: Store, source: string, seam: number, onto = 'z2'): DragEngine {
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId(onto), at(SQUARE, { getInsertionIndex: () => seam }));
    e.tryBegin(asNodeId(source));
    e.updateHoverByPoint(50, 50);
    return e;
  }

  it('reports the seam on hover as the rendered children count it', () => {
    expect(dropAt(withHidden(), 'p', 2).state()?.hover?.insertIndex).toBe(2);
  });

  it('lands a drop after the last rendered child there', () => {
    const s = withHidden();
    dropAt(s, 'p', 2).drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['h', 'a', 'm', 'b', 'p']);
  });

  it('lands a drop before a rendered child just before it', () => {
    const s = withHidden();
    dropAt(s, 'p', 1).drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['h', 'a', 'm', 'p', 'b']);
  });

  it('counts a reorder without the source', () => {
    const s = withHidden();
    dropAt(s, 'a', 1).drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['h', 'm', 'b', 'a']);
  });

  it('hands a controlled parent the same order', () => {
    const s = withHidden();
    const e = dropAt(s, 'p', 2);
    const commit = vi.fn();
    e.registerOrderControl(asNodeId('z2'), commit);
    e.drop();
    expect(commit.mock.calls[0]?.[0]).toEqual(['h', 'a', 'm', 'b', 'p']);
  });

  it('reports a pinned slot in rendered children too', () => {
    const s = withHidden();
    s.setPinned(asNodeId('a'), 1);
    // Rendered: a, b. Seam 0 asks for before a, which holds its slot.
    const e = dropAt(s, 'p', 0);
    expect(e.state()?.hover?.insertIndex).toBe(1);
    e.drop();
    const order = s.getContainerView(asNodeId('z2'))?.childOrder;
    expect(order?.indexOf(asNodeId('a'))).toBe(1);
    expect(order?.filter((id) => id !== 'h' && id !== 'm')).toEqual(['a', 'p', 'b']);
  });
});

describe('DragEngine — auto-scroll', () => {
  function scrolling(box: ScreenRectInput, extra?: Partial<DropTarget>) {
    const by = vi.fn();
    const target = at(SQUARE, {
      scroll: { bounds: () => box, by, options: { margin: 20, maxRate: 8 } },
      ...extra,
    });
    return { target, by };
  }

  it.each(['cancel', 'drop'] as const)('resets a headless scroller on %s', (end) => {
    const store = buildStore();
    const engine = new DragEngine(store);
    const reset = vi.fn();
    engine.addDropTarget(asNodeId('z2'), {
      bounds: () => SQUARE,
      scroll: { bounds: () => SQUARE, by: () => true, reset },
    });
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(SQUARE.x + SQUARE.w - 1, SQUARE.y + SQUARE.h / 2);
    expect(reset).not.toHaveBeenCalled();

    engine[end]();

    expect(reset).toHaveBeenCalledOnce();
  });

  it('scrolls the box when the cursor nears its edge', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const { target, by } = scrolling(SQUARE);
    e.addDropTarget(asNodeId('z1'), target);
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(2, 50);
    expect(by).toHaveBeenCalled();
    expect(by.mock.calls[0]?.[0]).toBeLessThan(0);
  });

  it('keeps overshoot on the same registration through updates and stops when it hides', () => {
    const engine = new DragEngine(buildStore());
    const destination = asNodeId('z2');
    const lower = scrolling({ ...SQUARE, y: 200 });
    const upper = scrolling(SQUARE);
    let present = true;
    const target = { ...upper.target, present: () => present };
    const update = scrolling(SQUARE);
    engine.addDropTarget(destination, { ...lower.target, bounds: () => ({ ...SQUARE, y: 200 }) });
    const top = engine.addDropTarget(destination, target);
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 99);
    engine.updateHoverByPoint(50, 105);

    top.update({ ...update.target, present: () => present });
    expect(update.by).toHaveBeenCalledWith(0, 8);

    present = false;
    engine.updateHoverByPoint(50, 106);
    expect(lower.by).not.toHaveBeenCalled();
  });

  it('leaves the box alone in the middle', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const { target, by } = scrolling(SQUARE);
    e.addDropTarget(asNodeId('z1'), target);
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(by).not.toHaveBeenCalled();
  });

  it('continues along the scroll axis past an edge until another target is hit', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const { target, by } = scrolling(SQUARE);
    e.addDropTarget(asNodeId('z1'), target);
    e.addDropTarget(asNodeId('z2'), at({ ...SQUARE, y: 130 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 99);
    by.mockClear();

    e.updateHoverByPoint(50, 105);
    expect(e.state()?.hover).toBeNull();
    expect(by).toHaveBeenCalledWith(0, 8);
    by.mockClear();
    e.updateHoverByPoint(105, 105);
    expect(by).toHaveBeenCalledWith(8, 8);
    by.mockClear();
    e.updateHoverByPoint(50, 150);
    e.updateHoverByPoint(50, 105);
    expect(by).not.toHaveBeenCalled();
  });

  it('does nothing for a target with no scrolling box', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z1'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    expect(() => e.updateHoverByPoint(2, 50)).not.toThrow();
  });

  it('scrolls an ancestor without replacing the inner drop target', () => {
    const store = buildStore();
    const outer = asNodeId('z2');
    const inner = asNodeId('inner');
    store.registerNode(
      createNode({ id: inner, parentId: outer, container: { strategyId: 'strip', config: {} } }),
    );
    const engine = new DragEngine(store);
    const { target, by } = scrolling(SQUARE);
    engine.addDropTarget(outer, target);
    engine.addDropTarget(inner, at(SQUARE, { depth: () => 2 }));
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 100);
    expect(by).toHaveBeenCalledWith(0, 8);
    expect(engine.state()?.hover?.targetId).toBe(inner);
  });

  it('keeps going while the cursor is held still at the edge', () => {
    const s = buildStore();
    const frames: (() => void)[] = [];
    const deferred: FrameScheduler = {
      request(cb) {
        frames.push(cb);
        return frames.length;
      },
      cancel() {
        frames.length = 0;
      },
    };
    const e = new DragEngine(s, { schedule: deferred });
    const { target, by } = scrolling(SQUARE);
    e.addDropTarget(asNodeId('z1'), target);
    e.tryBegin(asNodeId('p'));

    e.updateHoverByPoint(2, 50);
    for (let i = 0; i < 3; i++) frames.shift()?.();
    // One per frame, with no further pointer input.
    expect(by.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it.each([false, true])(
    'uses the post-scroll hit within the same sample (deferred=%s)',
    (deferred) => {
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
      const frames: (() => void)[] = [];
      const e = new DragEngine(
        s,
        deferred
          ? {
              schedule: {
                request(cb) {
                  frames.push(cb);
                  return frames.length;
                },
                cancel() {},
              },
            }
          : {},
      );
      const by = vi.fn();
      e.addDropTarget(outer, at(SQUARE));
      e.addDropTarget(inner, {
        bounds: () => ({ ...SQUARE, h: by.mock.calls.length ? 90 : 100 }),
        depth: () => 2,
        scroll: { bounds: () => SQUARE, by, options: { margin: 15 } },
      });

      e.tryBegin(asNodeId('p'));
      e.updateHoverByPoint(50, 96);
      if (deferred) frames.shift()?.();
      expect(by).toHaveBeenCalledTimes(1);
      expect(e.state()?.hover?.targetId).toBe(outer);
    },
  );

  it('does not recurse under an inline scheduler', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const { target, by } = scrolling(SQUARE);
    e.addDropTarget(asNodeId('z1'), target);
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(2, 50);
    // One real sample plus the single re-entrant step the guard allows.
    expect(by.mock.calls.length).toBeLessThanOrEqual(2);
  });
});
