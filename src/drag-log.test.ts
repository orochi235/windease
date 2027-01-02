import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import {
  createDragLog,
  dragPanes,
  handOff,
  logConfig,
  logDragContainer,
  logPlacement,
  logState,
  releaseDragHandoffs,
  undoDrag,
  watchDragAnswers,
  watchResizeAnswers,
} from './drag-log.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';

describe('controlled drag history', () => {
  it.each([false, true])(
    'coalesces repeated clamped offers with delayed answers: %s',
    (delayed) => {
      const { store, parent, a, log, placement } = resizeHistory();
      const node = store.truth.getNode(a)!;
      const before = placement(a);
      const patch = { size: { w: 108, h: 80 } };
      for (let step = 0; step < 100; step++) {
        const offer = handOff(store, node, patch, log);
        if (!delayed) offer.acknowledge?.(before);
        logPlacement(log, a, node.lifecycle, before, patch, { handoff: offer, hold: false });
        if (delayed) offer.acknowledge?.(before);
      }
      expect(log[dragPanes].get(a)?.placement.get('size')?.handoffs?.length).toBeLessThanOrEqual(2);
      expect(undoDrag(store, parent, log)).toBe(true);
      expect(placement(a)).toEqual(before);
    },
  );

  it.each([false, true])(
    'bounds declined handoffs and restores a late answer (alternating: %s)',
    (alternating) => {
      const store = new Store();
      const parentId = asNodeId('parent');
      const id = asNodeId('controlled');
      store.registerNode(
        createNode({
          kind: 'zone',
          id: parentId,
          container: { strategyId: 'strip', config: {} },
        }),
      );
      store.registerNode(
        createNode({ kind: 'panel', id, parentId, placement: { size: { w: 100 } } }),
      );
      const node = store.truth.getNode(id)!;
      const before = node.membership!.placement;
      const log = createDragLog();
      for (let i = 0; i < 100; i++) {
        const patch = { size: { w: alternating && i % 2 === 0 ? 92 : 108 } };
        logPlacement(log, id, node.lifecycle, before, patch, {
          handoff: handOff(store, node, patch, log),
          hold: false,
        });
      }
      expect(log[dragPanes].get(id)?.placement.get('size')?.handoffs).toHaveLength(
        alternating ? 2 : 1,
      );
      const answer = { size: { w: 110 } };
      log[dragPanes].get(id)?.placement.get('size')?.latest?.handoff.acknowledge?.(answer);
      store.patchPlacement(id, answer);
      expect(undoDrag(store, parentId, log)).toBe(true);
      expect(store.truth.getNode(id)?.membership?.placement).toEqual(before);
    },
  );
});

function resizeHistory() {
  const store = new Store();
  const parent = asNodeId('parent');
  const ids = ['a', 'b'].map(asNodeId);
  store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
  for (const id of ids) {
    store.registerNode(
      createNode({ id, parentId: parent, placement: { size: { w: 100, h: 80 } } }),
    );
  }
  const log = createDragLog();
  const placement = (id: (typeof ids)[number]) => store.truth.getNode(id)!.membership!.placement;
  function step(id: (typeof ids)[number], size: { w: number; h: number }, control = false) {
    const node = store.truth.getNode(id)!;
    const patch = { size };
    logPlacement(log, id, node.lifecycle, placement(id), patch, {
      hold: false,
      ...(control ? { handoff: handOff(store, node, patch, log) } : {}),
    });
    if (!control) store.patchPlacement(id, patch);
  }
  return { store, parent, a: ids[0]!, b: ids[1]!, log, placement, step };
}

it.each([false, true])(
  'restores a drag across a change of placement owner (controlled first: %s)',
  (first) => {
    const { store, parent, a, log, placement, step } = resizeHistory();
    step(a, { w: 120, h: 80 }, first);
    if (first) store.patchPlacement(a, { size: { w: 120, h: 80 } });
    step(a, { w: 140, h: 80 }, !first);
    expect(undoDrag(store, parent, log)).toBe(true);
    expect(placement(a).size).toEqual({ w: 100, h: 80 });
  },
);

it('keeps the application’s size across a change of placement owner', () => {
  const { store, parent, a, log, placement, step } = resizeHistory();
  step(a, { w: 120, h: 80 }, true);
  store.patchPlacement(a, { size: { w: 120, h: 80 } });
  store.patchPlacement(a, { size: { w: 130, h: 80 } });
  step(a, { w: 140, h: 80 });
  expect(undoDrag(store, parent, log)).toBe(true);
  expect(placement(a).size).toEqual({ w: 130, h: 80 });
});
it.each([false, true])(
  'refuses a resize lock only when the pane would change (changed by app: %s)',
  (external) => {
    const { store, parent, a, b, log, placement, step } = resizeHistory();
    step(a, { w: 120, h: 80 });
    step(b, { w: 110, h: 80 });
    if (external) store.patchPlacement(a, { size: { w: 150, h: 80 } });
    store.setLock(a, { resize: true });
    expect(undoDrag(store, parent, log)).toBe(external);
    expect(placement(a).size).toEqual({ w: external ? 150 : 120, h: 80 });
    expect(placement(b).size).toEqual({ w: external ? 100 : 110, h: 80 });
  },
);

it('stops tracking unanswered offers when their gesture ends', () => {
  const { store, a, log, step } = resizeHistory();
  step(a, { w: 120, h: 80 }, true);
  const offer = log[dragPanes].get(a)?.placement.get('size')?.latest?.handoff;
  expect(offer).toBeDefined();
  releaseDragHandoffs(store, log);
  offer?.acknowledge?.({ size: { w: 115, h: 80 } });
  expect(offer?.answer).toBeUndefined();

  step(a, { w: 130, h: 80 }, true);
  const active = log[dragPanes].get(a)?.placement.get('size')?.latest?.handoff;
  active?.acknowledge?.({ size: { w: 125, h: 80 } });
  expect(active?.answer?.size?.value).toEqual({ w: 125, h: 80 });
});

it('reports a late stored size without taking it as the owner’s answer', () => {
  const { store, a, log, step } = resizeHistory();
  step(a, { w: 120, h: 80 }, true);
  const offer = log[dragPanes].get(a)?.placement.get('size')?.latest?.handoff;
  const reports: unknown[] = [];
  expect(watchDragAnswers(store, log, (...report) => reports.push(report))).toBe(true);
  store.patchPlacement(a, { size: { w: 115, h: 80 } });
  store.patchPlacement(a, { size: { w: 130, h: 80 } });
  expect(reports).toEqual([[a, true, true]]);
  expect(offer?.answer).toBeUndefined();
  expect(watchDragAnswers(store, log, () => {})).toBe(false);
});

it('keeps the state owned by a replacement strategy when canceling a drag', () => {
  const { store, parent, log } = resizeHistory();
  store.setContainerState(parent, 1);
  logDragContainer(log, store, store.truth.getNode(parent)!);
  logState(log, 1, 2);
  store.setContainerState(parent, 2);
  store.setStrategy(parent, 'stack');
  store.setContainerState(parent, 2);

  undoDrag(store, parent, log);

  expect(store.truth.getContainerState(parent)).toBe(2);
});

it('cancels a position-only drag after the pane becomes resize locked', () => {
  const { store, parent, a, log, placement } = resizeHistory();
  const patch = { x: 25, y: 40 };
  logPlacement(log, a, store.truth.getNode(a)!.lifecycle, placement(a), patch, { hold: false });
  store.patchPlacement(a, patch);
  store.setLock(a, { resize: true });
  expect(undoDrag(store, parent, log)).toBe(true);
  expect(placement(a)).not.toHaveProperty('x');
  expect(placement(a)).not.toHaveProperty('y');
});

it('undoes a drag that writes an own prototype-named placement field', () => {
  const { store, parent, a, log, placement } = resizeHistory();
  const patch = { ['__proto__']: { metadata: true } };
  logPlacement(log, a, store.truth.getNode(a)!.lifecycle, placement(a), patch, { hold: false });
  store.patchPlacement(a, patch);
  expect(Object.hasOwn(placement(a), '__proto__')).toBe(true);
  expect(undoDrag(store, parent, log)).toBe(true);
  expect(Object.hasOwn(placement(a), '__proto__')).toBe(false);
});

it('restores the entire opaque config when canceling a track resize', () => {
  class Tracks {
    constructor(
      readonly width: number,
      readonly height = 80,
    ) {}
  }
  const { store, parent, log } = resizeHistory();
  const from = new Tracks(100);
  const to = new Tracks(120);
  store.updateContainerConfig(parent, from);
  logConfig(log, from, to);
  store.updateContainerConfig(parent, to);
  expect(undoDrag(store, parent, log)).toBe(true);
  expect(store.truth.getNode(parent)?.container?.config).toBe(from);
});

it('restores track widths while keeping an app edit in a cyclic config', () => {
  const { store, parent, log } = resizeHistory();
  function options(label: string, width: number) {
    const inner: Record<string, unknown> = {};
    inner.self = inner;
    inner.label = label;
    return { inner, widths: [width] };
  }
  store.updateContainerConfig(parent, options('before', 100));
  const from = store.truth.getNode(parent)?.container?.config;
  store.updateContainerConfig(parent, options('before', 120));
  logConfig(log, from, store.truth.getNode(parent)?.container?.config);
  store.updateContainerConfig(parent, options('app', 120));
  expect(undoDrag(store, parent, log)).toBe(true);
  const config = store.truth.getNode(parent)?.container?.config;
  expect(config).toMatchObject({ widths: [100], inner: { label: 'app' } });
  const { inner } = config as ReturnType<typeof options>;
  expect(inner.self).toBe(inner);
});

it.each([false, true])(
  'rolls back pending placement offers at a savepoint (previous: %s)',
  (previous) => {
    const { store, a, placement, log, step } = resizeHistory();
    if (previous) step(a, { w: 120, h: 80 }, true);
    const failed = createDragLog();
    const report = vi.fn();
    if (previous) expect(watchDragAnswers(store, log, report)).toBe(true);
    store.transact(() => {
      expect(() =>
        store.transact(() => {
          handOff(store, store.truth.getNode(a)!, { size: { w: 140, h: 80 } }, failed);
          throw new Error('placement owner failed');
        }),
      ).toThrow('placement owner failed');
      expect(watchDragAnswers(store, failed, vi.fn())).toBe(false);
    });
    expect(report).not.toHaveBeenCalled();
    if (previous) {
      store.patchPlacement(a, { size: { w: 120, h: 80 } });
      expect(report).toHaveBeenCalledWith(a, true, true);
      expect(placement(a).size).toEqual({ w: 120, h: 80 });
    }
  },
);

it('restores an earlier offered width while keeping a separate height edit', () => {
  const { store, parent, a, log, placement, step } = resizeHistory();
  step(a, { w: 120, h: 80 }, true);
  step(a, { w: 140, h: 80 }, true);
  store.patchPlacement(a, { size: { w: 120, h: 80 } });
  store.patchPlacement(a, { size: { w: 120, h: 90 } });
  expect(undoDrag(store, parent, log)).toBe(true);
  expect(placement(a).size).toEqual({ w: 100, h: 90 });
});

it.each([false, true])(
  'keeps watching the latest width (earlier answer after release: %s)',
  async (late) => {
    const { store, a, log, step } = resizeHistory();
    step(a, { w: 120, h: 80 }, true);
    step(a, { w: 140, h: 80 }, true);
    const report = vi.fn();
    const finish = () => {
      watchResizeAnswers(store, log, () => report);
      releaseDragHandoffs(store, log);
    };
    if (late) finish();
    store.patchPlacement(a, { size: { w: 100, h: 90 } });
    await Promise.resolve();
    expect(report).not.toHaveBeenCalled();
    store.patchPlacement(a, { size: { w: 120, h: 90 } });
    await Promise.resolve();
    expect(report).toHaveBeenCalledTimes(late ? 1 : 0);
    if (!late) finish();
    store.patchPlacement(a, { size: { w: 140, h: 90 } });
    await Promise.resolve();
    expect(report).toHaveBeenCalledTimes(late ? 2 : 1);
  },
);
