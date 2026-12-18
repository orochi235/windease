import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import {
  asNodeId,
  deserialize,
  driveWithRaf,
  HistoryController,
  type SerializedStore,
  Store,
  serialize,
} from './index.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { recordEvents } from './test-utils/record-events.js';

const ID = asNodeId('card');

function storeWithCard(): Store {
  const s = new Store();
  s.registerNode(createNode({ kind: 'card', id: ID, hints: { preferredSize: { w: 86, h: 120 } } }));
  s.showNode(ID);
  return s;
}

const turnOf = (s: Store) => s.getNode(ID)?.hints?.turn;

describe('driveWithRaf', () => {
  it('removes its turn listener if the first frame cannot be requested', () => {
    const store = storeWithCard();
    store.turnTo(ID, 90, { ms: 100 });
    const request = vi.fn(() => {
      throw new Error('no RAF');
    });
    vi.stubGlobal('requestAnimationFrame', request);
    try {
      expect(() => driveWithRaf(store)).toThrow('no RAF');
      store.turnTo(ID, 180, { ms: 100 });
      expect(request).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it.each([false, true])(
    'wakes for a running turn (queued before attach: %s)',
    (alreadyTurning) => {
      const store = storeWithCard();
      const request = vi.fn(() => 42);
      const cancel = vi.fn();
      vi.stubGlobal('requestAnimationFrame', request);
      vi.stubGlobal('cancelAnimationFrame', cancel);
      try {
        if (alreadyTurning) store.turnTo(ID, 90, { ms: 100 });
        const stop = driveWithRaf(store);
        expect(request).toHaveBeenCalledTimes(alreadyTurning ? 1 : 0);
        store.turnTo(ID, 90, { ms: 100 });
        expect(request).toHaveBeenCalledTimes(1);
        stop();
        expect(cancel).toHaveBeenCalledExactlyOnceWith(42);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});

describe('turnTo', () => {
  let store: Store;
  beforeEach(() => {
    store = storeWithCard();
  });

  it('starts a timed turn from zero when an old client saved a string rotation', () => {
    store.setHints(ID, { turn: '45' as unknown as number });
    const started = vi.fn();
    store.events.on('turn.started', started);

    store.turnTo(ID, 90, { ms: 100 });
    expect(started).toHaveBeenCalledWith({ id: ID });
    store.tick(0);
    store.tick(50);
    expect(turnOf(store)).toBe(45);
    store.tick(100);
    expect(turnOf(store)).toBe(90);
  });

  it('replaces a non-finite rotation immediately', () => {
    store.setHints(ID, { turn: Number.NaN });
    store.turnTo(ID, 90);
    expect(turnOf(store)).toBe(90);
  });

  it('sets the angle outright when given no duration', () => {
    store.turnTo(ID, 90);
    expect(turnOf(store)).toBe(90);
  });

  it.each([false, true])(
    'ignores an instant turn after the original card is removed (replace: %s)',
    (replace) => {
      store.events.on('transaction.begin', ({ label }) => {
        if (label !== 'turn') return;
        store.unregisterNode(ID);
        if (replace)
          store.registerNode(createNode({ kind: 'replacement', id: ID, hints: { turn: 12 } }));
      });

      expect(() => store.turnTo(ID, 90)).not.toThrow();

      expect(turnOf(store)).toBe(replace ? 12 : undefined);
    },
  );

  it('animates from an instant turn’s angle when its begin observer starts another turn', () => {
    const stop = store.events.on('transaction.begin', ({ label }) => {
      if (label === 'turn') store.turnTo(ID, 45, { ms: 100, ease: (t) => t });
    });

    store.turnTo(ID, 90);

    expect(turnOf(store)).toBe(90);
    expect(store.tick(0)).toBe(true);
    expect(store.tick(50)).toBe(true);
    expect(turnOf(store)).toBe(67.5);
    stop();
    expect(store.tick(100)).toBe(false);
    expect(turnOf(store)).toBe(45);
  });

  it('ends a history transaction for an immediate turn', () => {
    const end = vi.fn();
    store.events.on('transaction.end', end);
    store.turnTo(ID, 90);

    expect(end).toHaveBeenCalledExactlyOnceWith({ label: 'turn' });
  });

  it('lets an explicit angle supersede a running turn', () => {
    store.setHints(ID, { turn: 10 });
    const changed = vi.fn();
    store.events.on('node.hintsChanged', changed);
    store.turnTo(ID, 100, { ms: 100 });
    store.tick(0);
    store.tick(50);

    store.setHints(ID, { turn: 30 });

    expect(store.tick(100)).toBe(false);
    expect(turnOf(store)).toBe(30);
    expect(changed).toHaveBeenCalledExactlyOnceWith({
      id: ID,
      changes: { turn: { from: 10, to: 30 } },
    });
  });

  it('moves nothing until something ticks', () => {
    store.turnTo(ID, 90, { ms: 180 });
    expect(turnOf(store)).toBeUndefined();
  });

  it('finishes a frame after a reentrant tick rolls back', () => {
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other }));
    store.turnTo(ID, 90, { ms: 100 });
    store.turnTo(other, 180, { ms: 100 });
    store.tick(0);
    const failures: unknown[] = [];
    store.events.on('turn.frame', ({ id }) => {
      if (id !== ID) return;
      try {
        store.transact(() => {
          store.tick(75);
          throw new Error('cancel nested tick');
        });
      } catch (error) {
        failures.push(error);
      }
    });
    store.tick(50);
    expect(failures).toEqual([new Error('cancel nested tick')]);
    expect(turnOf(store)).toBe(45);
    expect(store.truth.getNode(other)?.hints?.turn).toBe(90);
  });

  it('restores a cancelled turn to its original place in the frame order', () => {
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other }));
    store.turnTo(ID, 90, { ms: 100 });
    store.turnTo(other, 180, { ms: 100 });
    store.tick(0);
    expect(() =>
      store.transact(() => {
        store.setHints(ID, { turn: 0 });
        throw new Error('keep the first turn');
      }),
    ).toThrow('keep the first turn');
    const frames: string[] = [];
    store.events.on('turn.frame', ({ id }) => {
      frames.push(id);
      if (id === ID) store.turnTo(other, 30, { ms: 100 });
    });
    store.tick(50);
    expect(frames).toEqual([ID]);
    expect(store.truth.getNode(other)?.hints?.turn).toBeUndefined();
  });

  it('keeps publications deferred when an easing policy requests a reset', () => {
    const throttled = new Store({ throttle: { notifyMs: 50 }, clock: new FakeClock() });
    const other = asNodeId('other');
    throttled.registerNode(createNode({ id: ID }));
    throttled.registerNode(createNode({ id: other }));
    throttled.flushNow();
    throttled.setMeta(other, { title: 'pending' });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      throttled.turnTo(ID, 100, {
        ms: 100,
        ease: () => {
          try {
            throttled.resetPublished();
          } catch {}
          return 0.8;
        },
      });
      throttled.tick(0);
      throttled.tick(25);
      expect(throttled.truth.getNode(ID)?.hints?.turn).toBe(6.25);
      expect(throttled.getNode(other)?.meta?.title).toBeUndefined();
      expect(throttled.getPending(other)).not.toBeNull();
      expect(log).toHaveBeenCalledOnce();
    } finally {
      log.mockRestore();
    }
  });

  it('lets an angle commit listener flush the completed frame before returning', () => {
    const throttled = new Store({ throttle: { notifyMs: 20 }, clock: new FakeClock() });
    throttled.registerNode(createNode({ id: ID }));
    throttled.flushNow();
    throttled.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    throttled.tick(0);
    throttled.tick(50);
    throttled.flushNow();
    expect(turnOf(throttled)).toBe(45);
    const observed: Array<number | undefined> = [];
    throttled.events.on('node.hintsChanged', () => {
      throttled.flushNow();
      observed.push(turnOf(throttled));
    });

    throttled.tick(100);

    expect(observed).toEqual([90]);
  });

  it('resets an animated frame without claiming the committed hint changed', () => {
    store.setHints(ID, { turn: 10 });
    store.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    store.tick(0);
    store.tick(50);
    expect(turnOf(store)).toBe(50);
    const changed = vi.fn();
    store.events.on('node.hintsChanged', changed);
    const frames: (number | undefined)[] = [];
    store.events.on('turn.frame', () => frames.push(turnOf(store)));

    store.setHints(ID, { turn: 10 });

    expect(turnOf(store)).toBe(10);
    expect(changed).not.toHaveBeenCalled();
    expect(frames).toEqual([10]);
    expect(store.tick(100)).toBe(false);
  });

  it('reports the reset turn frame alongside an unrelated hint change', () => {
    store.setHints(ID, { turn: 10 });
    store.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    store.tick(0);
    store.tick(50);
    const changed = vi.fn();
    const frames: (number | undefined)[] = [];
    store.events.on('node.hintsChanged', ({ changes }) => changed(changes));
    store.events.on('turn.frame', () => frames.push(turnOf(store)));

    store.setHints(ID, { turn: 10, zoom: true });

    expect(changed).toHaveBeenCalledWith({ zoom: { from: undefined, to: true } });
    expect(frames).toEqual([10]);
  });

  it('reports ordered hint changes when a pending observer writes another turn', () => {
    const throttled = new Store({ throttle: { notifyMs: 20 }, clock: new FakeClock() });
    throttled.registerNode(createNode({ id: ID, hints: { turn: 10 } }));
    throttled.flushNow();
    const turns: unknown[] = [];
    throttled.events.on('node.hintsChanged', ({ changes }) => turns.push(changes.turn));
    throttled.events.on('throttle.pending', ({ id }) => {
      if (id === ID) throttled.setHints(ID, { turn: 45 });
    });

    throttled.setHints(ID, { turn: 30 });

    expect(turns).toEqual([
      { from: 10, to: 30 },
      { from: 30, to: 45 },
    ]);
    expect(throttled.truth.getNode(ID)?.hints?.turn).toBe(45);
  });

  it('reports a turn frame before a pending listener overrides it', () => {
    const store = new Store({ throttle: { notifyMs: 20 }, clock: new FakeClock() });
    store.registerNode(createNode({ id: ID, hints: { turn: 10 } }));
    store.flushNow();
    store.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    store.tick(0);
    const frames: (number | undefined)[] = [];
    store.events.on('turn.frame', () => frames.push(store.truth.getNode(ID)?.hints?.turn));
    store.events.on('throttle.pending', ({ id }) => {
      if (id === ID) store.setHints(ID, { turn: 25 });
    });

    store.tick(50);

    expect(frames).toEqual([50]);
    expect(store.truth.getNode(ID)?.hints?.turn).toBe(25);
    expect(store.tick(100)).toBe(false);
  });

  it('reports a turn frame before a pending listener reuses its node ID', () => {
    const store = new Store({ throttle: { notifyMs: 20 }, clock: new FakeClock() });
    const original = createNode({ id: ID });
    const replacement = createNode({ id: ID });
    store.registerNode(original);
    store.flushNow();
    store.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    store.tick(0);
    const frames = vi.fn();
    store.events.on('turn.frame', () => frames(store.truth.getNode(ID)?.lifecycle));
    const remove = store.events.on('throttle.pending', ({ id }) => {
      if (id !== ID) return;
      remove();
      store.unregisterNode(ID);
      store.registerNode(replacement);
    });

    store.tick(50);

    expect(frames).toHaveBeenCalledExactlyOnceWith(original.lifecycle);
    expect(store.truth.getNode(ID)?.lifecycle).toBe(replacement.lifecycle);
    expect(store.truth.getNode(ID)?.hints?.turn).toBeUndefined();
  });

  it('keeps a retargeted angle on the first frame of an unanchored easing curve', () => {
    store.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    store.tick(0);
    store.tick(50);

    store.turnTo(ID, 0, { ms: 100, ease: (t) => 2 ** (10 * (t - 1)) });
    store.tick(60);
    expect(turnOf(store)).toBe(45);
    store.tick(110);
    expect(turnOf(store)).toBeLessThan(45);
  });

  it('settles a throwing turn at its last angle and keeps the other turns running', () => {
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, kind: 'card' }));
    store.turnTo(ID, 90, {
      ms: 100,
      ease(t) {
        if (t > 0.4) throw new Error('easing unavailable');
        return t;
      },
    });
    store.turnTo(other, 100, { ms: 100, ease: (t) => t });
    store.tick(0);
    store.tick(25);

    expect(store.tick(50)).toBe(true);
    expect(turnOf(store)).toBe(22.5);
    expect(store.getNode(other)?.hints?.turn).toBe(50);
    expect(store.tick(100)).toBe(false);
    expect(turnOf(store)).toBe(22.5);
    expect(store.getNode(other)?.hints?.turn).toBe(100);
  });

  it('refuses a tick from an easing callback, and eases that frame with the default', () => {
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, kind: 'card' }));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    store.turnTo(ID, 90, {
      ms: 100,
      ease(progress) {
        if (progress === 0.25) store.tick(50);
        return progress;
      },
    });
    store.turnTo(other, 100, { ms: 100, ease: (t) => t });
    store.tick(0);

    expect(store.tick(25)).toBe(true);
    expect(logged).toHaveBeenCalledExactlyOnceWith(
      '[windease] policy tried to change the store',
      expect.objectContaining({ code: 'policy-mutation' }),
    );
    logged.mockRestore();
    expect(turnOf(store)).toBe(5.625);
    expect(store.getNode(other)?.hints?.turn).toBe(25);
    expect(store.tick(50)).toBe(true);
    expect(turnOf(store)).toBe(45);
    expect(store.tick(100)).toBe(false);
    expect(turnOf(store)).toBe(90);
  });

  it('keeps the latest tick baseline after a completion listener advances a turn', () => {
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, kind: 'card' }));
    store.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    store.turnTo(other, 400, { ms: 400, ease: (t) => t });
    store.events.on('node.hintsChanged', ({ id }) => {
      if (id === ID) store.tick(200);
    });
    store.tick(0);
    store.tick(100);
    expect(store.getNode(other)?.hints?.turn).toBe(200);

    store.tick(210);
    expect(store.getNode(other)?.hints?.turn).toBe(210);
  });

  it('leaves a turn its easing failed settled when a listener ticks a newer frame', () => {
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, kind: 'card' }));
    store.turnTo(ID, 90, {
      ms: 100,
      ease(t) {
        if (t === 0.5) throw new Error('easing unavailable');
        return t;
      },
    });
    store.turnTo(other, 100, { ms: 100, ease: (t) => t });
    store.tick(0);
    store.tick(25);
    const stop = store.events.on('transaction.begin', ({ label }) => {
      if (label === 'turn') store.tick(75);
    });
    expect(store.tick(50)).toBe(true);
    stop();
    expect(turnOf(store)).toBe(22.5);
    expect(store.getNode(other)?.hints?.turn).toBe(75);
    expect(store.tick(100)).toBe(false);
    expect(turnOf(store)).toBe(22.5);
    expect(store.getNode(other)?.hints?.turn).toBe(100);
  });

  it('commits the final angle before a pending observer overwrites it', () => {
    const throttled = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    throttled.registerNode(createNode({ id: ID, kind: 'card', hints: { turn: 0 } }));
    throttled.flushNow();
    throttled.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    throttled.tick(0);
    throttled.tick(50);
    throttled.flushNow();

    const changed = vi.fn();
    throttled.events.on('node.hintsChanged', changed);
    throttled.events.on('throttle.pending', ({ id }) => {
      if (id === ID) throttled.setHints(ID, { turn: 45 });
    });
    throttled.tick(100);

    expect(changed.mock.calls).toEqual([
      [{ id: ID, changes: { turn: { from: 0, to: 90 } } }],
      [{ id: ID, changes: { turn: { from: 90, to: 45 } } }],
    ]);
    expect(throttled.truth.getNode(ID)?.hints?.turn).toBe(45);
  });

  it('gives a turn its whole duration however late the first tick is', () => {
    store.turnTo(ID, 90, { ms: 180, ease: (t) => t });
    store.tick(10_000);
    expect(turnOf(store)).toBeUndefined();
    store.tick(10_090);
    expect(turnOf(store)).toBeCloseTo(45, 5);
  });

  it('eases with the function it was given', () => {
    store.turnTo(ID, 100, { ms: 100, ease: (t) => t * t });
    store.tick(0);
    store.tick(50);
    expect(turnOf(store)).toBeCloseTo(25, 5);
  });

  it('lands exactly on the target and stops', () => {
    store.turnTo(ID, 90, { ms: 100 });
    store.tick(0);
    expect(store.tick(100)).toBe(false);
    expect(turnOf(store)).toBe(90);
  });

  it('clamps a tick past the end rather than overshooting', () => {
    store.turnTo(ID, 90, { ms: 100 });
    store.tick(0);
    store.tick(10_000);
    expect(turnOf(store)).toBe(90);
  });

  it('reports whether anything is still running', () => {
    expect(store.tick(0)).toBe(false);
    store.turnTo(ID, 90, { ms: 100 });
    expect(store.tick(0)).toBe(true);
    expect(store.tick(50)).toBe(true);
    expect(store.tick(100)).toBe(false);
  });

  it('retimes from where it is when re-targeted mid-turn', () => {
    store.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    store.tick(0);
    store.tick(50);
    const midway = turnOf(store)!;
    expect(midway).toBeCloseTo(45, 5);

    store.turnTo(ID, 0, { ms: 100, ease: (t) => t });
    store.tick(50);
    store.tick(100);
    // Half of the way back from 45, not a jump to 90 or a restart from 0.
    expect(turnOf(store)).toBeCloseTo(midway / 2, 5);
  });

  it('opens a history transaction only for the final angle', () => {
    const begin = vi.fn();
    const end = vi.fn();
    const changed = vi.fn();
    store.events.on('transaction.begin', begin);
    store.events.on('transaction.end', end);
    store.events.on('node.hintsChanged', changed);

    store.turnTo(ID, 90, { ms: 100 });
    for (const t of [0, 25, 50, 75]) store.tick(t);
    expect(begin).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();

    store.tick(100);
    expect(begin).toHaveBeenCalledExactlyOnceWith({ label: 'turn' });
    expect(changed).toHaveBeenCalledExactlyOnceWith({
      id: ID,
      changes: { turn: { from: undefined, to: 90 } },
    });
    expect(end).toHaveBeenCalledTimes(1);
  });

  it('records overlapping cards as independent undo steps', () => {
    const other = asNodeId('other');
    store.registerNode(createNode({ kind: 'card', id: other, hints: { turn: 0 } }));
    const history = new HistoryController<SerializedStore>();
    const snapshot = () => serialize(store, { settledTurns: true });
    history.push(snapshot());
    store.events.on('transaction.begin', () => history.beginTransaction());
    store.events.on('transaction.end', () => history.endTransaction(snapshot()));

    store.turnTo(ID, 90, { ms: 100 });
    store.turnTo(other, 180, { ms: 200 });
    store.tick(0);
    store.tick(100);
    expect(store.getNode(other)?.hints?.turn).toBe(90);
    store.tick(200);

    const firstUndo = history.undo()?.nodes;
    expect(firstUndo?.find(({ id }) => id === ID)?.hints?.turn).toBe(90);
    expect(firstUndo?.find(({ id }) => id === other)?.hints?.turn).toBe(0);
    const secondUndo = history.undo()?.nodes;
    expect(secondUndo?.find(({ id }) => id === ID)?.hints?.turn).toBeUndefined();
    expect(history.canUndo()).toBe(false);
  });

  it('continues a return turn scheduled by the final-angle event', () => {
    store.events.on('node.hintsChanged', ({ changes }) => {
      if (changes.turn?.to === 90) store.turnTo(ID, 0, { ms: 100 });
    });
    store.turnTo(ID, 90, { ms: 100 });
    store.tick(0);

    expect(store.tick(100)).toBe(true);
    expect(turnOf(store)).toBe(90);
    store.tick(110);
    expect(store.tick(210)).toBe(false);
    expect(turnOf(store)).toBe(0);
  });

  it('commits one transaction when re-targeted mid-turn', () => {
    const begin = vi.fn();
    const end = vi.fn();
    store.events.on('transaction.begin', begin);
    store.events.on('transaction.end', end);

    store.turnTo(ID, 90, { ms: 100 });
    store.tick(0);
    store.turnTo(ID, 0, { ms: 100 });
    store.tick(50);
    store.tick(200);

    expect(begin).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it('commits the settled angle when a running turn is cut short', () => {
    const end = vi.fn();
    store.events.on('transaction.end', end);
    store.turnTo(ID, 90, { ms: 100 });
    store.tick(0);
    store.turnTo(ID, 45);
    expect(end).toHaveBeenCalledTimes(1);
    expect(turnOf(store)).toBe(45);
    expect(store.tick(50)).toBe(false);
  });

  it('keeps an instant retarget when transaction begin ticks the old turn to its end', () => {
    store.turnTo(ID, 90, { ms: 100 });
    store.tick(0);
    const changes = recordEvents(store, 'node.hintsChanged');
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'turn') store.tick(100);
    });

    store.turnTo(ID, 45);

    expect(turnOf(store)).toBe(45);
    expect(store.tick(101)).toBe(false);
    expect(changes.of('node.hintsChanged')).toEqual([
      { id: ID, changes: { turn: { from: undefined, to: 45 } } },
    ]);
  });

  it("publishes the final angle before closing the instant turn's transaction", () => {
    store.turnTo(ID, 90, { ms: 100, ease: (p) => p });
    store.tick(0);
    store.tick(50);
    const seen: (number | undefined)[] = [];
    store.events.on('transaction.end', () => seen.push(turnOf(store)));
    store.turnTo(ID, 180);
    expect(seen).toEqual([180]);
  });

  it('announces a pending turn so a driver knows to schedule frames', () => {
    const started = vi.fn();
    store.events.on('turn.started', started);
    store.turnTo(ID, 90, { ms: 100 });
    expect(started).toHaveBeenCalledWith({ id: ID });
  });

  it('ignores a non-finite target', () => {
    store.turnTo(ID, Number.NaN, { ms: 100 });
    expect(turnOf(store)).toBeUndefined();
    expect(store.tick(0)).toBe(false);
  });

  it('survives a non-finite tick without corrupting the angle', () => {
    store.turnTo(ID, 90, { ms: 100 });
    store.tick(0);
    expect(store.tick(Number.NaN)).toBe(true);
    store.tick(100);
    expect(turnOf(store)).toBe(90);
  });

  it('keeps turn progress across a backward clock adjustment', () => {
    store.turnTo(ID, 90, { ms: 1000, ease: (t) => t });
    store.tick(1000);
    store.tick(1600);
    expect(turnOf(store)).toBeCloseTo(54);
    expect(store.tick(1100)).toBe(true);
    expect(turnOf(store)).toBeCloseTo(54);
    expect(store.tick(1500)).toBe(false);
    expect(turnOf(store)).toBe(90);
  });

  it('round-trips a settled angle but not the turn that was running', () => {
    store.turnTo(ID, 90, { ms: 100 });
    store.tick(0);
    store.tick(100);

    const snap = JSON.parse(JSON.stringify(serialize(store)));
    const back = deserialize(snap);
    expect(back.getNode(ID)?.hints?.turn).toBe(90);
    // A half-finished turn is not state worth restoring, so nothing about the
    // tween survives the trip.
    expect(back.tick(0)).toBe(false);
  });

  it('restores a mid-turn angle as a settled one', () => {
    store.turnTo(ID, 90, { ms: 100, ease: (t) => t });
    store.tick(0);
    store.tick(50);

    const back = deserialize(JSON.parse(JSON.stringify(serialize(store))));
    expect(back.getNode(ID)?.hints?.turn).toBeCloseTo(45, 5);
    expect(back.tick(1000)).toBe(false);
    expect(back.getNode(ID)?.hints?.turn).toBeCloseTo(45, 5);
  });
});

describe('turnTo on a node that goes away', () => {
  it('drops the turn without a history entry when the node is unregistered', () => {
    const s = storeWithCard();
    const labels: (string | undefined)[] = [];
    s.events.on('transaction.end', (p) => labels.push(p.label));
    s.turnTo(ID, 90, { ms: 100 });
    s.tick(0);
    s.unregisterNode(ID);
    expect(labels).toEqual(['unregisterNode']);
    expect(() => s.tick(50)).not.toThrow();
    expect(s.tick(60)).toBe(false);
  });

  it('drops the turn of a descendant destroyed in a cascade', () => {
    const s = new Store();
    const table = asNodeId('table');
    s.registerNode(
      createNode({ kind: 'zone', id: table, container: { strategyId: 'stack', config: {} } }),
    );
    s.registerNode(createNode({ kind: 'card', id: ID, parentId: table }));
    let open = 0;
    s.events.on('transaction.begin', () => open++);
    s.events.on('transaction.end', () => open--);
    s.turnTo(ID, 90, { ms: 100 });
    s.unregisterNode(table);
    expect(open).toBe(0);
    expect(() => s.tick(0)).not.toThrow();
    expect(s.tick(10)).toBe(false);
  });
});
