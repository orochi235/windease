import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { InvalidThrottlePolicyError } from './errors.js';
import { createLifecycleMachine } from './machines/lifecycle.js';
import type { Node, NodeId } from './node.js';
import { captureTrace } from './test-utils/capture-trace.js';
import { FakeClock } from './test-utils/fake-clock.js';
import {
  type Clock,
  Publisher,
  systemClock,
  type ThrottlePendingPayload,
  type ThrottlePolicy,
  type ThrottlePublishedPayload,
} from './throttle/index.js';

describe('systemClock', () => {
  it('keeps epoch time advancing when the wall clock moves backward', () => {
    const wallClock = vi.spyOn(Date, 'now');
    try {
      const before = systemClock.now();
      wallClock.mockReturnValue(before - 300_000);
      expect(systemClock.now()).toBeGreaterThanOrEqual(before);
    } finally {
      wallClock.mockRestore();
    }
  });

  it('schedules and cancels timers', async () => {
    let fired = false;
    const h = systemClock.setTimeout(() => {
      fired = true;
    }, 0);
    systemClock.clearTimeout(h);
    await new Promise((r) => setTimeout(r, 5));
    expect(fired).toBe(false);
  });
});

const nid = (s: string) => s as NodeId;
const tick = () => new Promise<void>((r) => queueMicrotask(() => r()));

let serial = 0;
/** Each record carries a serial, so two records for one id are told apart by value. */
function makeNode(id: string): Node {
  serial += 1;
  return { id: nid(id), lifecycle: createLifecycleMachine(), meta: { serial } };
}

/** A throttled publish is `truth`'s fields with its machine frozen at its state. */
function expectPublishedFrom(published: Node | undefined, truth: Node | undefined): void {
  expect(published).toBeDefined();
  expect(truth).toBeDefined();
  const { lifecycle, ...rest } = published as Node;
  const { lifecycle: live, ...truthRest } = truth as Node;
  expect(rest).toEqual(truthRest);
  expect(lifecycle.state).toBe(live.state);
}

type RecordedEvent =
  | { kind: 'pending'; payload: ThrottlePendingPayload }
  | { kind: 'published'; payload: ThrottlePublishedPayload };

function harness(policy?: undefined) {
  const truth = new Map<NodeId, Node>();
  let rootIds: NodeId[] = [];
  let focusedId: NodeId | null = null;
  let notifies = 0;
  const events: RecordedEvent[] = [];
  const pub = new Publisher({
    truth,
    policy,
    clock: new FakeClock(),
    readGlobals: () => ({ rootIds, focusedId }),
    notify: () => {
      notifies++;
    },
    onPending: (payload) => {
      events.push({ kind: 'pending', payload });
    },
  });
  return {
    pub,
    truth,
    notifies: () => notifies,
    events,
    pendingEvents: () =>
      events
        .filter((e): e is Extract<RecordedEvent, { kind: 'pending' }> => e.kind === 'pending')
        .map((e) => e.payload),
    setRootIds: (ids: NodeId[]) => {
      rootIds = ids;
    },
    setFocused: (id: NodeId | null) => {
      focusedId = id;
    },
  };
}

describe('Publisher — passthrough', () => {
  it('reports passthrough when no policy is given', () => {
    const { pub } = harness();
    expect(pub.passthrough).toBe(true);
  });

  it('exposes truth by identity', () => {
    const { pub, truth } = harness();
    expect(pub.nodes).toBe(truth);
  });

  it('coalesces many marks into one microtask notify', async () => {
    const h = harness();
    h.truth.set(nid('a'), makeNode('a'));
    h.truth.set(nid('b'), makeNode('b'));
    h.pub.markDirty(nid('a'));
    h.pub.markDirty(nid('b'));
    h.pub.markDirty(nid('a'));
    expect(h.notifies()).toBe(0);
    await tick();
    expect(h.notifies()).toBe(1);
  });

  it('reflects a mutation immediately, before any flush', () => {
    const h = harness();
    const n = makeNode('a');
    h.truth.set(nid('a'), n);
    expect(h.pub.nodes.get(nid('a'))).toBe(n);
  });

  it('does not consult a clock when scheduling passthrough notifications', async () => {
    const now = vi.fn(() => 0);
    const notify = vi.fn();
    const pub = new Publisher({
      truth: new Map(),
      policy: undefined,
      clock: { now, setTimeout: vi.fn(), clearTimeout: vi.fn() },
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify,
    });
    pub.schedule();
    pub.schedule();
    await tick();
    expect(now).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('reset() notifies subscribers', () => {
    const h = harness();
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));

    h.pub.reset();
    expect(h.notifies()).toBe(1);
  });

  it('reset() touches neither the clock nor the heap when there is no drain', () => {
    const base = new FakeClock();
    let nowCalls = 0;
    const clock: Clock = {
      now: () => {
        nowCalls++;
        return base.now();
      },
      setTimeout: (fn, ms) => base.setTimeout(fn, ms),
      clearTimeout: (h) => base.clearTimeout(h),
    };
    const truth = new Map<NodeId, Node>();
    const pub = new Publisher({
      truth,
      policy: undefined,
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {},
    });
    truth.set(nid('a'), makeNode('a'));
    pub.markDirty(nid('a'));

    const before = nowCalls;
    pub.reset();
    // Passthrough tracks nothing, so there is nothing to drain and no
    // reason to timestamp the drain.
    expect(nowCalls - before).toBe(0);
  });

  it('reset() cancels a pending microtask so total notifies is 1, not 2', async () => {
    const h = harness();
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));

    h.pub.reset();
    expect(h.notifies()).toBe(1);
    await tick();
    await tick();
    expect(h.notifies()).toBe(1);
  });
});

function throttledHarness(policy: ThrottlePolicy) {
  const truth = new Map<NodeId, Node>();
  let rootIds: NodeId[] = [];
  const focusedId: NodeId | null = null;
  let notifies = 0;
  const clock = new FakeClock();
  const events: RecordedEvent[] = [];
  const pub = new Publisher({
    truth,
    policy,
    clock,
    readGlobals: () => ({ rootIds, focusedId }),
    notify: () => {
      notifies++;
    },
    onPending: (payload) => {
      events.push({ kind: 'pending', payload });
    },
    onPublished: (payload) => {
      events.push({ kind: 'published', payload });
    },
  });
  return {
    pub,
    truth,
    clock,
    notifies: () => notifies,
    events,
    pendingEvents: () =>
      events
        .filter((e): e is Extract<RecordedEvent, { kind: 'pending' }> => e.kind === 'pending')
        .map((e) => e.payload),
    publishedEvents: () =>
      events
        .filter((e): e is Extract<RecordedEvent, { kind: 'published' }> => e.kind === 'published')
        .map((e) => e.payload),
    setRootIds: (ids: NodeId[]) => {
      rootIds = ids;
    },
  };
}

describe('Publisher — notifyMs window', () => {
  it('is not passthrough and allocates its own map', () => {
    const h = throttledHarness({ notifyMs: 32 });
    expect(h.pub.passthrough).toBe(false);
    expect(h.pub.nodes).not.toBe(h.truth);
  });

  it('markDirty opts do not change publish timing under a notifyMs-only policy', () => {
    const h = throttledHarness({ notifyMs: 32 });
    const n = makeNode('a');
    h.truth.set(nid('a'), n);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle', bypass: true });

    expect(h.pub.nodes.get(nid('a'))).toBeUndefined();
    expect(h.notifies()).toBe(0);

    h.clock.advance(32);
    expectPublishedFrom(h.pub.nodes.get(nid('a')), n);
    expect(h.notifies()).toBe(1);
  });

  it('withholds a mutation until the window elapses', () => {
    const h = throttledHarness({ notifyMs: 32 });
    const n = makeNode('a');
    h.truth.set(nid('a'), n);
    h.pub.markDirty(nid('a'));

    expect(h.pub.nodes.get(nid('a'))).toBeUndefined();
    expect(h.notifies()).toBe(0);

    h.clock.advance(31);
    expect(h.pub.nodes.get(nid('a'))).toBeUndefined();

    h.clock.advance(1);
    expectPublishedFrom(h.pub.nodes.get(nid('a')), n);
    expect(h.notifies()).toBe(1);
  });

  it('coalesces a burst across the window into one notify', () => {
    const h = throttledHarness({ notifyMs: 32 });
    for (const id of ['a', 'b', 'c']) {
      h.truth.set(nid(id), makeNode(id));
      h.pub.markDirty(nid(id));
      h.clock.advance(5);
    }
    expect(h.notifies()).toBe(0);
    h.clock.advance(32);
    expect(h.notifies()).toBe(1);
    expect(h.pub.nodes.size).toBe(3);
  });

  it('publishes the latest truth, not the value at mark time', () => {
    const h = throttledHarness({ notifyMs: 32 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));
    const latest = makeNode('a');
    h.truth.set(nid('a'), latest);
    h.clock.advance(32);
    expectPublishedFrom(h.pub.nodes.get(nid('a')), latest);
  });

  it('drops a node deleted from truth before the flush', () => {
    const h = throttledHarness({ notifyMs: 32 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));
    h.clock.advance(32);
    expect(h.pub.nodes.has(nid('a'))).toBe(true);

    h.truth.delete(nid('a'));
    h.pub.markDirty(nid('a'));
    h.clock.advance(32);
    expect(h.pub.nodes.has(nid('a'))).toBe(false);
  });

  it('flushNow() publishes immediately and cancels the pending timer', () => {
    const h = throttledHarness({ notifyMs: 32 });
    const n = makeNode('a');
    h.truth.set(nid('a'), n);
    h.pub.markDirty(nid('a'));

    h.pub.flushNow();
    expectPublishedFrom(h.pub.nodes.get(nid('a')), n);
    expect(h.notifies()).toBe(1);
    expect(h.clock.pending).toBe(0);

    h.clock.advance(100);
    expect(h.notifies()).toBe(1);
  });

  it('projects rootIds only on flush', () => {
    const h = throttledHarness({ notifyMs: 32 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));
    h.setRootIds([nid('a')]);
    h.pub.markGlobalsDirty();
    expect(h.pub.rootIds).toEqual([]);
    h.clock.advance(32);
    expect(h.pub.rootIds).toEqual([nid('a')]);
  });

  it('reset() snaps published to truth and cancels timers', () => {
    const h = throttledHarness({ notifyMs: 32 });
    const n = makeNode('a');
    h.truth.set(nid('a'), n);
    h.pub.markDirty(nid('a'));

    h.pub.reset();
    expectPublishedFrom(h.pub.nodes.get(nid('a')), n);
    expect(h.clock.pending).toBe(0);
  });

  it('reset() notifies subscribers, cancelling the pending timer', () => {
    const h = throttledHarness({ notifyMs: 32 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));

    h.pub.reset();
    expect(h.notifies()).toBe(1);
    expect(h.clock.pending).toBe(0);

    h.clock.advance(100);
    expect(h.notifies()).toBe(1);
  });
});

describe('Publisher — policy present, notifyMs omitted', () => {
  // `notifyMs` is optional on ThrottlePolicy, so a dwell-only policy like
  // `{ dwell: { lifecycle: 150 } }` is a valid non-passthrough policy that
  // still schedules via queueMicrotask (schedule() branches on
  // `windowMs === undefined`, not on `this.passthrough`). Nothing exercises
  // this combination elsewhere: the passthrough suite always passes
  // `policy: undefined`, and the notifyMs suite always sets `notifyMs`.
  const policy: ThrottlePolicy = { dwell: { lifecycle: 150 } };

  it('is not passthrough and allocates its own map', () => {
    const h = throttledHarness(policy);
    expect(h.pub.passthrough).toBe(false);
    expect(h.pub.nodes).not.toBe(h.truth);
  });

  it('publishes a markDirty after a microtask drain, not synchronously', async () => {
    const h = throttledHarness(policy);
    const n = makeNode('a');
    h.truth.set(nid('a'), n);
    h.pub.markDirty(nid('a'));

    expect(h.pub.nodes.get(nid('a'))).toBeUndefined();
    expect(h.notifies()).toBe(0);

    await tick();
    expectPublishedFrom(h.pub.nodes.get(nid('a')), n);
    expect(h.notifies()).toBe(1);
  });

  it('flushNow() while a microtask is pending yields exactly one notify total', async () => {
    const h = throttledHarness(policy);
    const n = makeNode('a');
    h.truth.set(nid('a'), n);
    h.pub.markDirty(nid('a'));

    h.pub.flushNow();
    expectPublishedFrom(h.pub.nodes.get(nid('a')), n);
    expect(h.notifies()).toBe(1);

    await tick();
    await tick();
    expect(h.notifies()).toBe(1);
  });
});

describe('Publisher — dwell', () => {
  const policy = { notifyMs: 10, dwell: { lifecycle: 150 }, maxWaitMs: 600 };

  it('publishes an isolated transition after dwellMs of quiet', () => {
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    h.clock.advance(149);
    expect(h.pub.nodes.has(nid('a'))).toBe(false);

    h.clock.advance(10);
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('never publishes the intermediate state of a bounce', () => {
    const h = throttledHarness(policy);
    const first = makeNode('a');
    h.truth.set(nid('a'), first);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    h.clock.advance(80);
    const second = makeNode('a');
    h.truth.set(nid('a'), second);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    // The debounce restarted at t=80, so nothing is published at t=150.
    h.clock.advance(70);
    expect(h.pub.nodes.has(nid('a'))).toBe(false);

    h.clock.advance(80);
    expectPublishedFrom(h.pub.nodes.get(nid('a')), second);
  });

  it('forces a publish at maxWaitMs under continuous churn', () => {
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    for (let t = 0; t < 600; t += 50) {
      h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
      h.clock.advance(50);
    }
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('does not dwell a node whose machines are stable', () => {
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));
    h.clock.advance(10);
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('does not dwell a machine with no configured dwell', () => {
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'focus' });
    h.clock.advance(10);
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('bypasses dwell for structural changes', () => {
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle', bypass: true });
    h.clock.advance(10);
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('holds a dwelling node while publishing its stable neighbor', () => {
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    h.truth.set(nid('b'), makeNode('b'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('b'));

    h.clock.advance(10);
    expect(h.pub.nodes.has(nid('b'))).toBe(true);
    expect(h.pub.nodes.has(nid('a'))).toBe(false);
  });

  it('holds with exactly one pending timer, never busy-spinning', () => {
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    h.clock.advance(20);
    // Still held. Exactly one timer should be armed for the wake-up — not a
    // re-armed notify window firing repeatedly for the whole dwell.
    expect(h.pub.nodes.has(nid('a'))).toBe(false);
    expect(h.clock.pending).toBe(1);
  });

  it('does not spin when notifyMs is 0 and a node is dwelling', () => {
    // A zero-length window plus a dwell-held node is the exact shape that
    // makes a naive `schedule()` re-arm at the same timestamp forever.
    const h = throttledHarness({ notifyMs: 0, dwell: { lifecycle: 150 }, maxWaitMs: 600 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    expect(() => h.clock.advance(200)).not.toThrow();
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('defaults maxWaitMs to 4x the largest dwell', () => {
    const h = throttledHarness({ notifyMs: 10, dwell: { lifecycle: 100 } });
    h.truth.set(nid('a'), makeNode('a'));
    for (let t = 0; t < 400; t += 50) {
      h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
      h.clock.advance(50);
    }
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('keeps the validated dwell and cap if the caller reuses its policy object', () => {
    const policy = { notifyMs: 10, dwell: { lifecycle: 50 } };
    const h = throttledHarness(policy);
    policy.notifyMs = 500;
    policy.dwell.lifecycle = 500;
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    h.clock.advance(49);
    expect(h.pub.nodes.has(nid('a'))).toBe(false);
    h.clock.advance(1);
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('schedules the dwell wake from the time subscribers finish', () => {
    const a = nid('a');
    const b = nid('b');
    const truth = new Map([
      [a, makeNode(a)],
      [b, makeNode(b)],
    ]);
    const clock = new FakeClock();
    let notified = false;
    const pub = new Publisher({
      truth,
      policy: { notifyMs: 20, dwell: { lifecycle: 100 } },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {
        if (notified) return;
        notified = true;
        clock.advance(50);
      },
    });
    pub.markDirty(a, { machine: 'lifecycle' });
    pub.markDirty(b);

    clock.advance(99);
    expect(pub.nodes.has(b)).toBe(true);
    expect(pub.nodes.has(a)).toBe(false);
    clock.advance(1);
    expect(pub.nodes.has(a)).toBe(true);
  });
});

describe('Publisher — stagger', () => {
  const policy = { notifyMs: 10, stagger: { batch: 2, ms: 40 } };

  function seedMany(h: ReturnType<typeof throttledHarness>, ids: string[]) {
    for (const id of ids) {
      h.truth.set(nid(id), makeNode(id));
      h.pub.markDirty(nid(id));
    }
  }

  it('publishes at most `batch` nodes per wave', () => {
    const h = throttledHarness(policy);
    seedMany(h, ['a', 'b', 'c', 'd', 'e']);

    h.clock.advance(10);
    expect(h.pub.nodes.size).toBe(2);

    h.clock.advance(40);
    expect(h.pub.nodes.size).toBe(4);

    h.clock.advance(40);
    expect(h.pub.nodes.size).toBe(5);
  });

  it('publishes in oldest-dirty-first order', () => {
    const h = throttledHarness(policy);
    h.truth.set(nid('old'), makeNode('old'));
    h.pub.markDirty(nid('old'));
    h.clock.advance(1);
    h.truth.set(nid('mid'), makeNode('mid'));
    h.pub.markDirty(nid('mid'));
    h.clock.advance(1);
    h.truth.set(nid('new'), makeNode('new'));
    h.pub.markDirty(nid('new'));

    h.clock.advance(10);
    expect([...h.pub.nodes.keys()]).toEqual([nid('old'), nid('mid')]);
  });

  it('is deterministic across identical runs', () => {
    const run = () => {
      const h = throttledHarness(policy);
      seedMany(h, ['e', 'd', 'c', 'b', 'a']);
      h.clock.advance(10);
      return [...h.pub.nodes.keys()];
    };
    expect(run()).toEqual(run());
  });

  it('does not batch when no stagger policy is configured', () => {
    const h = throttledHarness({ notifyMs: 10 });
    seedMany(h, ['a', 'b', 'c', 'd', 'e']);
    h.clock.advance(10);
    expect(h.pub.nodes.size).toBe(5);
  });

  it('flushNow() ignores the stagger budget', () => {
    const h = throttledHarness(policy);
    seedMany(h, ['a', 'b', 'c', 'd', 'e']);
    h.pub.flushNow();
    expect(h.pub.nodes.size).toBe(5);
  });

  it('a dwell-held node is filtered out before the stagger slice, so it never occupies wave budget', () => {
    // dwell holds 'held' ineligible for 100ms; batch is only 2, so if
    // eligibility were checked *after* slicing instead of before, 'held'
    // would consume one of the two wave slots and only one real node
    // ('a') would publish this wave instead of two.
    const dwellPolicy = { notifyMs: 10, dwell: { lifecycle: 100 }, stagger: { batch: 2, ms: 40 } };
    const h = throttledHarness(dwellPolicy);

    h.truth.set(nid('held'), makeNode('held'));
    h.pub.markDirty(nid('held'), { machine: 'lifecycle' });

    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));
    h.truth.set(nid('b'), makeNode('b'));
    h.pub.markDirty(nid('b'));
    h.truth.set(nid('c'), makeNode('c'));
    h.pub.markDirty(nid('c'));

    h.clock.advance(10);
    expect(h.pub.nodes.has(nid('held'))).toBe(false);
    expect(h.pub.nodes.size).toBe(2);
    expect([...h.pub.nodes.keys()]).toEqual([nid('a'), nid('b')]);
  });
});

function buildPublisher(policy: ThrottlePolicy): Publisher {
  return new Publisher({
    truth: new Map(),
    policy,
    clock: new FakeClock(),
    readGlobals: () => ({ rootIds: [], focusedId: null }),
    notify: () => {},
  });
}

describe('Publisher — policy validation', () => {
  // Fix 1 regression coverage: `stagger.batch: 0` (or any value below 1)
  // makes the batch computed in src/throttle/publisher/flush.ts —
  // `full ? eligible.length : (s.policy?.stagger?.batch ?? eligible.length)`
  // — evaluate to 0 on every flush, forever, because `??` only catches
  // `undefined`. A dirty node then never becomes eligible for a wave and a
  // recheck timer keeps re-arming indefinitely. Construction must reject
  // this instead of silently starving.
  it('rejects stagger.batch: 0', () => {
    expect(() => buildPublisher({ stagger: { batch: 0, ms: 40 } })).toThrow(
      InvalidThrottlePolicyError,
    );
  });

  it('rejects a negative stagger.batch', () => {
    expect(() => buildPublisher({ stagger: { batch: -1, ms: 40 } })).toThrow(
      InvalidThrottlePolicyError,
    );
  });

  it('rejects a non-integer stagger.batch', () => {
    expect(() => buildPublisher({ stagger: { batch: 1.5, ms: 40 } })).toThrow(
      InvalidThrottlePolicyError,
    );
  });

  it('rejects a NaN stagger.batch', () => {
    expect(() => buildPublisher({ stagger: { batch: Number.NaN, ms: 40 } })).toThrow(
      InvalidThrottlePolicyError,
    );
  });

  it('rejects a negative stagger.ms', () => {
    expect(() => buildPublisher({ stagger: { batch: 4, ms: -1 } })).toThrow(
      InvalidThrottlePolicyError,
    );
  });

  it('rejects a NaN stagger.ms', () => {
    expect(() => buildPublisher({ stagger: { batch: 4, ms: Number.NaN } })).toThrow(
      InvalidThrottlePolicyError,
    );
  });

  it('rejects a negative notifyMs', () => {
    expect(() => buildPublisher({ notifyMs: -1 })).toThrow(InvalidThrottlePolicyError);
  });

  it('rejects a NaN notifyMs', () => {
    expect(() => buildPublisher({ notifyMs: Number.NaN })).toThrow(InvalidThrottlePolicyError);
  });

  it('rejects an infinite notifyMs', () => {
    expect(() => buildPublisher({ notifyMs: Number.POSITIVE_INFINITY })).toThrow(
      InvalidThrottlePolicyError,
    );
  });

  it('rejects a negative dwell value', () => {
    expect(() => buildPublisher({ dwell: { lifecycle: -1 } })).toThrow(InvalidThrottlePolicyError);
  });

  it('rejects a NaN dwell value', () => {
    expect(() => buildPublisher({ dwell: { lifecycle: Number.NaN } })).toThrow(
      InvalidThrottlePolicyError,
    );
  });

  it('rejects a negative maxWaitMs', () => {
    expect(() => buildPublisher({ maxWaitMs: -1 })).toThrow(InvalidThrottlePolicyError);
  });

  it('rejects a NaN maxWaitMs', () => {
    expect(() => buildPublisher({ maxWaitMs: Number.NaN })).toThrow(InvalidThrottlePolicyError);
  });

  it('accepts and honors notifyMs: 0 — a real zero-delay window, not "omitted"', () => {
    const h = throttledHarness({ notifyMs: 0 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));
    // Nothing published synchronously — a timer is armed even for a 0ms
    // window, distinct from the omitted-notifyMs microtask path.
    expect(h.pub.nodes.has(nid('a'))).toBe(false);
    h.clock.advance(0);
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('accepts an omitted throttle policy fields (defaults intact)', () => {
    expect(() => buildPublisher({})).not.toThrow();
    const h = throttledHarness({});
    expect(h.pub.passthrough).toBe(false);
  });

  it('accepts maxWaitMs: 0 (disables the starvation cap rather than forcing immediate publish)', () => {
    expect(() =>
      buildPublisher({ notifyMs: 10, dwell: { lifecycle: 100 }, maxWaitMs: 0 }),
    ).not.toThrow();
  });

  it('accepts a valid stagger policy at the boundary (batch: 1)', () => {
    expect(() => buildPublisher({ stagger: { batch: 1, ms: 0 } })).not.toThrow();
  });
});

describe('Publisher — dwell debounce restart (Fix 2 regression)', () => {
  const policy = { notifyMs: 10, dwell: { lifecycle: 150 }, maxWaitMs: 600 };

  it('an untagged markDirty on a dwelling node does not restart the debounce clock', () => {
    // Reproduction: seed a dwell via a lifecycle transition, then send
    // ordinary (untagged) markDirty calls the way setActivity/patchPlacement
    // /setMeta do via replaceNode/replaceMembership. Per the design doc
    // (dwell.lifecycle=150, maxWaitMs=600) the node must publish after
    // dwellMs of FSM quiet, not linger until maxWaitMs.
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    for (let t = 0; t < 100; t += 50) {
      h.clock.advance(50);
      h.pub.markDirty(nid('a')); // no machine tag — an ordinary field write
    }
    // t=100: still within dwell (touched should still be t=0).
    expect(h.pub.nodes.has(nid('a'))).toBe(false);

    h.clock.advance(49); // t=149
    expect(h.pub.nodes.has(nid('a'))).toBe(false);

    h.clock.advance(1); // t=150 — dwellMs of quiet since the FSM touch at t=0
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });

  it('a genuine second FSM transition still restarts the debounce (bounce suppression)', () => {
    // This is the behavior the whole feature exists for; the Fix 2 change
    // must not regress it.
    const h = throttledHarness(policy);
    const first = makeNode('a');
    h.truth.set(nid('a'), first);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    h.clock.advance(80);
    const second = makeNode('a');
    h.truth.set(nid('a'), second);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    h.clock.advance(70); // t=150 from the first touch — but debounce restarted at t=80
    expect(h.pub.nodes.has(nid('a'))).toBe(false);

    h.clock.advance(80); // t=230 — 150ms after the restart at t=80
    expectPublishedFrom(h.pub.nodes.get(nid('a')), second);
  });

  it('an untagged markDirty does not reset "since", so maxWaitMs still eventually forces a publish', () => {
    // If untagged calls reset `since` instead of leaving it alone, a
    // permanently-noisy non-FSM node held by an earlier dwell could starve
    // past maxWaitMs. Confirm `since` keeps counting from the original
    // dirty time even across untagged touches.
    const h = throttledHarness(policy);
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    // Untagged touches every 10ms — far more frequent than dwellMs, so if
    // `touched` were restarted the node would never publish. It must still
    // publish exactly at dwellMs (150) since the untagged calls must not
    // extend `touched` either.
    for (let t = 0; t < 150; t += 10) {
      h.clock.advance(10);
      h.pub.markDirty(nid('a'));
    }
    expect(h.pub.nodes.has(nid('a'))).toBe(true);
  });
});

describe('Publisher — getPending', () => {
  it('returns null in passthrough even with a dirty node', () => {
    const h = harness();
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    expect(h.pub.getPending(nid('a'))).toBeNull();
  });

  it('returns null for a node that was never marked dirty', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    expect(h.pub.getPending(nid('nope'))).toBeNull();
  });

  it('describes a dwell-gated node', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    expect(h.pub.getPending(nid('a'))).toEqual({
      since: 0,
      touched: 0,
      dwellMs: 150,
      machine: 'lifecycle',
      bypass: false,
      coalesced: 0,
      eligibleAt: 150,
    });
  });

  it('holds a new child while its parent is linked to another entry with dwell', () => {
    const h = throttledHarness({ notifyMs: 10, dwell: { lifecycle: 100 } });
    const root = nid('root');
    const dwelling = nid('dwelling');
    const added = nid('added');
    const parent = createNode({ id: root, container: { strategyId: 'strip', config: {} } });
    const initial = { ...parent, container: { ...parent.container!, childOrder: [dwelling] } };
    h.truth.set(root, initial);
    h.truth.set(dwelling, createNode({ id: dwelling, parentId: root }));
    h.pub.reset();

    h.truth.set(root, {
      ...initial,
      container: { ...initial.container, childOrder: [dwelling, added] },
    });
    h.truth.set(added, createNode({ id: added, parentId: root }));
    h.pub.commitChanges(
      [
        { id: root, machines: [], bypass: false },
        { id: dwelling, machines: ['lifecycle'], bypass: false },
        { id: added, machines: [], bypass: false },
      ],
      [{ ids: [root, dwelling] }],
      false,
    );
    h.clock.advance(10);
    expect(h.pub.nodes.has(added)).toBe(false);
    expect(h.pub.getPending(added)?.eligibleAt).toBe(100);
    h.clock.advance(90);
    expect(h.pub.nodes.get(root)?.container?.childOrder).toEqual([dwelling, added]);
  });

  it('reports eligibleAt as since for a bypassing node', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.clock.advance(40);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle', bypass: true });

    const pending = h.pub.getPending(nid('a'));
    expect(pending?.bypass).toBe(true);
    expect(pending?.eligibleAt).toBe(40);
    expect(pending?.since).toBe(40);
  });

  it('reports eligibleAt as since for a node with no dwell gate', () => {
    const h = throttledHarness({ notifyMs: 32 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));

    const pending = h.pub.getPending(nid('a'));
    expect(pending?.dwellMs).toBe(0);
    expect(pending?.eligibleAt).toBe(0);
  });

  it('clamps eligibleAt to the maxWaitMs starvation cap', () => {
    // dwell 150 restarts on every touch; maxWait 200 from `since` wins
    // once the node has been noisy for long enough.
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 }, maxWaitMs: 200 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.clock.advance(100);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    const pending = h.pub.getPending(nid('a'));
    // touched=100 → byDwell=250; since=0 → byMaxWait=200. Min wins.
    expect(pending?.touched).toBe(100);
    expect(pending?.eligibleAt).toBe(200);
  });

  it('counts coalesced changes, not the first one', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    expect(h.pub.getPending(nid('a'))?.coalesced).toBe(0);

    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    expect(h.pub.getPending(nid('a'))?.coalesced).toBe(2);
  });

  it('returns null once the node publishes, and starts a fresh episode after', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 50 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    h.clock.advance(500);
    expect(h.pub.getPending(nid('a'))).toBeNull();

    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    const fresh = h.pub.getPending(nid('a'));
    expect(fresh?.coalesced).toBe(0);
    expect(fresh?.since).toBe(500);
    expect(fresh?.touched).toBe(500);
  });

  it('returns an independent snapshot, not a live view', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    const held = h.pub.getPending(nid('a'));

    h.clock.advance(10);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    expect(held?.coalesced).toBe(0);
    expect(held?.touched).toBe(0);
    expect(h.pub.getPending(nid('a'))).not.toBe(held);
    expect(h.pub.getPending(nid('a'))?.coalesced).toBe(1);
  });

  it('keeps reporting a node whose gate is open but is stagger-deferred', () => {
    const h = throttledHarness({ notifyMs: 16, stagger: { batch: 1, ms: 1000 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.truth.set(nid('b'), makeNode('b'));
    h.pub.markDirty(nid('a'));
    h.pub.markDirty(nid('b'));

    h.clock.advance(16);
    // One published, one held back by the wave budget — its gate opened
    // long ago, which is exactly why eligibleAt is not a publish time.
    const deferred = h.pub.getPending(nid('b'));
    expect(h.pub.nodes.size).toBe(1);
    expect(deferred).not.toBeNull();
    expect(deferred?.eligibleAt).toBe(0);
  });

  it('merges a sticky bypass with the largest dwell', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { transit: 80, lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'transit' });
    h.clock.advance(50);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle', bypass: true });

    const pending = h.pub.getPending(nid('a'));
    expect(pending?.dwellMs).toBe(150);
    expect(pending?.machine).toBe('lifecycle');
    expect(pending?.bypass).toBe(true);
    expect(pending?.since).toBe(0);
    expect(pending?.touched).toBe(50);
    // Literal, not `pending?.since` — comparing two fields of one object
    // can never fail. bypass short-circuits to `since`, so a shortcut
    // that returned `touched` would read 50 here and this would catch it.
    expect(pending?.eligibleAt).toBe(0);
  });

  it('keeps the machine that set the winning dwell when a smaller one marks later', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { transit: 80, lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('a'), { machine: 'transit' });

    const pending = h.pub.getPending(nid('a'));
    // transit marked last, but lifecycle's 150 still governs the
    // deadline — the reported machine must be the one that set dwellMs,
    // not the most recent marker.
    expect(pending?.dwellMs).toBe(150);
    expect(pending?.machine).toBe('lifecycle');
  });

  it('keeps eligibleAt finite when the starvation cap is disabled', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 }, maxWaitMs: 0 });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    const pending = h.pub.getPending(nid('a'));
    expect(pending?.eligibleAt).toBe(150);
    expect(Number.isFinite(pending?.eligibleAt ?? Number.POSITIVE_INFINITY)).toBe(true);
  });
});

describe('Publisher — throttle.pending event', () => {
  it('does not fire in passthrough', () => {
    const h = harness();
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('a'));
    expect(h.pendingEvents()).toEqual([]);
  });

  it('tolerates a throttled Publisher constructed without the callback', () => {
    const pub = buildPublisher({ notifyMs: 32, dwell: { lifecycle: 150 } });
    expect(() => pub.markDirty(nid('a'), { machine: 'lifecycle' })).not.toThrow();
  });

  it('fires once when a node first goes dirty', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    expect(h.pendingEvents()).toEqual([{ id: nid('a'), since: 0 }]);
  });

  it('fires once for a mutation that marks the node twice', () => {
    // This is the real `showNode` shape: an untagged mark from
    // `replaceNode` creates the entry, then a machine-tagged mark raises
    // the dwell. Only the first fires the event — which is exactly why
    // the payload carries no `dwellMs`: it isn't settled yet.
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    expect(h.pendingEvents()).toEqual([{ id: nid('a'), since: 0 }]);
    expect(h.pub.getPending(nid('a'))?.dwellMs).toBe(150);
  });

  it('does not re-fire on subsequent touches of the same entry', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('a'));

    expect(h.pendingEvents()).toHaveLength(1);
  });

  it('fires again for a new pending episode after the node publishes', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 50 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.clock.advance(500);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });

    expect(h.pendingEvents()).toHaveLength(2);
    expect(h.pendingEvents()[1]?.since).toBe(500);
  });

  it('reports one event per node', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.truth.set(nid('b'), makeNode('b'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('b'), { machine: 'lifecycle' });

    expect(h.pendingEvents().map((e) => e.id)).toEqual([nid('a'), nid('b')]);
  });
});

describe('Publisher — throttle.published event', () => {
  it('reports heldMs and coalesced for a node that settled', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 100 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.clock.advance(20);
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.clock.advance(500);

    // FakeClock runs a timer with now() at its DUE time, not the end of
    // the advance window. Dirty at 0, touched at 20, 100ms dwell opens
    // the gate at 120 — so heldMs is 120, not 520.
    expect(h.publishedEvents()).toEqual([
      { id: nid('a'), heldMs: 120, coalesced: 1, forced: false },
    ]);
  });

  it('marks forced when flushNow bypasses an unsatisfied dwell', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.flushNow();

    const [event] = h.publishedEvents();
    expect(event?.forced).toBe(true);
    expect(event?.heldMs).toBe(0);
  });

  it('marks forced when the maxWaitMs cap wins over a restarting dwell', () => {
    const h = throttledHarness({ notifyMs: 10, dwell: { lifecycle: 100 }, maxWaitMs: 150 });
    h.truth.set(nid('a'), makeNode('a'));
    // Keep touching it so the dwell debounce never settles; maxWait must
    // eventually force the publish.
    for (let i = 0; i < 5; i++) {
      h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
      h.clock.advance(40);
    }
    h.clock.advance(200);

    const events = h.publishedEvents();
    expect(events.length).toBeGreaterThan(0);
    expect(events[0]?.forced).toBe(true);
    expect(events[0]?.id).toBe(nid('a'));
  });

  it('does not mark forced for a bypassing node that was never gated', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle', bypass: true });
    h.clock.advance(500);

    expect(h.publishedEvents()[0]?.forced).toBe(false);
  });

  it('does not mark forced when flushNow drains a node that already settled', () => {
    const h = throttledHarness({ notifyMs: 1000, dwell: { lifecycle: 50 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.clock.advance(200);
    // The gate opened at 50; it's the long notifyMs window still holding
    // this node. flushNow publishes it — but it did go quiet, so the
    // publish is not forced.
    h.pub.flushNow();

    expect(h.publishedEvents()[0]?.forced).toBe(false);
    expect(h.publishedEvents()[0]?.heldMs).toBe(200);
  });

  it('fires for a node that was unregistered while pending', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 100 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.truth.delete(nid('a'));
    h.clock.advance(500);

    // Publishing a deletion is publishing — otherwise this node's
    // `pending` event would be permanently unpaired.
    expect(h.publishedEvents().map((e) => e.id)).toEqual([nid('a')]);
    expect(h.pub.nodes.get(nid('a'))).toBeUndefined();
  });

  // `removed` reaches no payload and no return value, so the trace is the
  // only place it is observable at all.
  it('marks the trace (removed) only when the node is gone from truth', () => {
    const cap = captureTrace('throttle');
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 100 } });
    h.truth.set(nid('gone'), makeNode('gone'));
    h.truth.set(nid('stays'), makeNode('stays'));
    h.pub.markDirty(nid('gone'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('stays'), { machine: 'lifecycle' });
    h.truth.delete(nid('gone'));
    h.clock.advance(500);

    expect(cap.matching(/^\[windease:throttle\] published:/)).toEqual([
      '[windease:throttle] published: gone held 100ms, 0 coalesced (removed)',
      '[windease:throttle] published: stays held 100ms, 0 coalesced',
    ]);
  });

  it('emits before notify, with the published view already updated', () => {
    // The shared harness records events for later inspection, which can't
    // observe ordering. This one samples state *inside* the callback.
    // Referencing `pub` from the callback is safe: it only ever runs
    // during a flush, long after the const is initialized.
    const truth = new Map<NodeId, Node>();
    const clock = new FakeClock();
    let notifies = 0;
    let notifiesAtEmit = -1;
    let publishedAtEmit = false;
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 32, dwell: { lifecycle: 50 } },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {
        notifies++;
      },
      onPublished: () => {
        notifiesAtEmit = notifies;
        publishedAtEmit = pub.nodes.has(nid('a'));
      },
    });

    truth.set(nid('a'), makeNode('a'));
    pub.markDirty(nid('a'), { machine: 'lifecycle' });
    clock.advance(500);

    expect(publishedAtEmit).toBe(true);
    expect(notifiesAtEmit).toBe(0);
    expect(notifies).toBe(1);
  });

  it('pairs one published event with each pending event under churn', () => {
    const h = throttledHarness({ notifyMs: 10, dwell: { lifecycle: 40 }, maxWaitMs: 120 });
    for (let i = 0; i < 6; i++) h.truth.set(nid(`n${i}`), makeNode(`n${i}`));

    for (let round = 0; round < 10; round++) {
      for (let i = 0; i < 6; i++) h.pub.markDirty(nid(`n${i}`), { machine: 'lifecycle' });
      h.clock.advance(25);
    }
    h.clock.advance(2000);

    const open = new Set<NodeId>();
    let unbalanced = 0;
    for (const e of h.events) {
      if (e.kind === 'pending') {
        if (open.has(e.payload.id)) unbalanced++;
        open.add(e.payload.id);
      } else {
        if (!open.delete(e.payload.id)) unbalanced++;
      }
    }
    expect(unbalanced).toBe(0);
    expect([...open]).toEqual([]);
  });

  it('survives a listener that re-enters flush during the same wave', () => {
    const truth = new Map<NodeId, Node>();
    const clock = new FakeClock();
    const published: NodeId[] = [];
    let reentered = false;
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 32 },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {},
      onPublished: (p) => {
        published.push(p.id);
        // "When a lands, flush the rest" — a plausible consumer
        // coordination pattern, and one that drains entries the outer
        // wave loop is still iterating over.
        if (!reentered) {
          reentered = true;
          pub.flushNow();
        }
      },
    });

    truth.set(nid('a'), makeNode('a'));
    truth.set(nid('b'), makeNode('b'));
    pub.markDirty(nid('a'));
    pub.markDirty(nid('b'));
    clock.advance(100);

    expect(published.filter((id) => id === nid('a'))).toHaveLength(1);
    expect(published.filter((id) => id === nid('b'))).toHaveLength(1);
  });
});

describe('Publisher — reset drains pending', () => {
  it('defers a whole move made during reset when its destination has just registered', () => {
    const first = nid('first');
    const from = nid('from');
    const to = nid('to');
    const child = nid('child');
    const region = (id: NodeId) =>
      createNode({ id, container: { strategyId: 'strip', config: {} } });
    const source = region(from);
    const item = createNode({ id: child, parentId: from });
    const truth = new Map([
      [first, makeNode(first)],
      [from, { ...source, container: { ...source.container!, childOrder: [child] } }],
      [child, item],
    ]);
    const clock = new FakeClock();
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 10 },
      clock,
      readGlobals: () => ({
        rootIds: truth.has(to) ? [first, from, to] : [first, from],
        focusedId: null,
      }),
      notify: () => {},
      onPublished: ({ id }) => {
        if (id !== first) return;
        const target = region(to);
        truth.set(from, source);
        truth.set(to, { ...target, container: { ...target.container!, childOrder: [child] } });
        truth.set(child, { ...item, membership: { ...item.membership!, parentId: to } });
        pub.commitChanges(
          [from, to, child].map((id) => ({ id, bypass: true, machines: [] })),
          [{ ids: [from, to, child] }],
          true,
        );
      },
    });
    pub.markDirty(first);
    pub.markDirty(child);
    pub.reset();

    expect(pub.nodes.get(child)?.membership?.parentId).toBe(from);
    expect(pub.nodes.get(from)?.container?.childOrder).toEqual([child]);
    expect(pub.nodes.has(to)).toBe(false);
    clock.advance(10);
    expect(pub.nodes.get(child)?.membership?.parentId).toBe(to);
    expect(pub.nodes.get(to)?.container?.childOrder).toEqual([child]);
  });

  it('keeps the prior published focus until a newly registered focus owner can publish', () => {
    const first = nid('first');
    const a = nid('a');
    const b = nid('b');
    const former = createNode({ id: a, focus: true });
    former.focus?.send('focus');
    const truth = new Map([
      [first, makeNode(first)],
      [a, former],
    ]);
    let focusedId = a;
    const clock = new FakeClock();
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 10 },
      clock,
      readGlobals: () => ({ rootIds: [...truth.keys()], focusedId }),
      notify: () => {},
      onPublished: ({ id }) => {
        if (id !== first) return;
        former.focus?.send('blur');
        const incoming = createNode({ id: b, focus: true });
        incoming.focus?.send('focus');
        truth.set(b, incoming);
        focusedId = b;
        pub.commitChanges(
          [a, b].map((id) => ({ id, bypass: true, machines: [] })),
          [],
          true,
        );
      },
    });
    pub.markDirty(first);
    pub.markDirty(a);
    pub.reset();

    expect(pub.focusedId).toBe(a);
    expect(pub.nodes.get(a)?.focus?.state).toBe('focused');
    expect(pub.nodes.has(b)).toBe(false);
    clock.advance(10);
    expect(pub.focusedId).toBe(b);
    expect(pub.nodes.get(a)?.focus?.state).toBe('blurred');
    expect(pub.nodes.get(b)?.focus?.state).toBe('focused');
  });

  it('starts a new notify window for an edit a listener makes during the drain', () => {
    const a = nid('a');
    const b = nid('b');
    const truth = new Map([
      [a, makeNode(a)],
      [b, makeNode(b)],
    ]);
    const clock = new FakeClock();
    const notify = vi.fn();
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 10 },
      clock,
      readGlobals: () => ({ rootIds: [a, b], focusedId: null }),
      notify,
      onPublished: ({ id }) => {
        if (id === a) pub.markDirty(b);
      },
    });
    pub.markDirty(a);
    pub.markDirty(b);
    pub.reset();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(clock.pending).toBe(1);
    clock.advance(10);
    expect(notify).toHaveBeenCalledTimes(2);
    expect(clock.pending).toBe(0);
  });

  it('delivers an episode before subscribers see its reentrant flush', () => {
    const a = nid('a');
    const b = nid('b');
    const events: string[] = [];
    const pub: Publisher = new Publisher({
      truth: new Map([
        [a, makeNode(a)],
        [b, makeNode(b)],
      ]),
      policy: { notifyMs: 10 },
      clock: new FakeClock(),
      readGlobals: () => ({ rootIds: [a, b], focusedId: null }),
      notify: () => events.push('subscriber'),
      onPublished: ({ id }) => {
        events.push(id);
        if (id === a) pub.flushNow();
      },
    });
    pub.markDirty(a);
    pub.markDirty(b);
    pub.flushNow();
    expect(events.slice(0, 3)).toEqual(['a', 'b', 'subscriber']);
  });

  it('derives the default wait cap from configured machines only', () => {
    const dwell = { lifecycle: 100, tooltip: 1500 };
    const h = throttledHarness({ notifyMs: 10, dwell });
    const id = nid('a');
    h.truth.set(id, makeNode(id));
    h.pub.markDirty(id, { machine: 'lifecycle' });
    for (let n = 0; n < 4; n++) {
      h.clock.advance(90);
      h.pub.markDirty(id, { machine: 'lifecycle' });
    }
    expect(h.pub.getPending(id)?.eligibleAt).toBe(400);
  });

  it('publishes a root removal a listener makes during the drain after what the drain published', () => {
    const a = nid('a');
    const b = nid('b');
    const truth = new Map([
      [a, makeNode(a)],
      [b, makeNode(b)],
    ]);
    let roots = [a, b];
    const notifiedRoots: (readonly NodeId[])[] = [];
    const clock = new FakeClock();
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 20 },
      clock,
      readGlobals: () => ({ rootIds: roots, focusedId: null }),
      notify: () => {
        notifiedRoots.push(pub.rootIds);
      },
      onPublished: ({ id }) => {
        if (id !== a) return;
        truth.delete(b);
        roots = [a];
        pub.markDirty(b, { bypass: true });
        pub.markGlobalsDirty();
      },
    });
    pub.markDirty(a);
    pub.markDirty(b);

    pub.reset();

    expect(pub.nodes.has(b)).toBe(true);
    clock.advance(20);
    expect(pub.nodes.has(b)).toBe(false);
    expect(notifiedRoots).toEqual([[a, b], [a]]);
  });

  it('emits a published event for every dropped entry', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.truth.set(nid('b'), makeNode('b'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.markDirty(nid('b'), { machine: 'lifecycle' });
    h.clock.advance(30);

    h.pub.reset();

    const published = h.publishedEvents();
    expect(published.map((e) => e.id)).toEqual([nid('a'), nid('b')]);
    expect(published.every((e) => e.heldMs === 30)).toBe(true);
    // Both were still dwelling at 30ms into a 150ms gate.
    expect(published.every((e) => e.forced)).toBe(true);
    expect(h.pub.getPending(nid('a'))).toBeNull();
  });

  it('does not mark forced when the drained node had already settled', () => {
    const h = throttledHarness({ notifyMs: 1000, dwell: { lifecycle: 50 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.clock.advance(200);
    // Gate opened at 50; the long notifyMs window is what still holds it.
    h.pub.reset();

    expect(h.publishedEvents()[0]?.forced).toBe(false);
  });

  it('emits nothing when there was nothing pending', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.pub.reset();
    expect(h.publishedEvents()).toEqual([]);
  });

  it('leaves the pending set balanced across a reset', () => {
    const h = throttledHarness({ notifyMs: 32, dwell: { lifecycle: 150 } });
    h.truth.set(nid('a'), makeNode('a'));
    h.pub.markDirty(nid('a'), { machine: 'lifecycle' });
    h.pub.reset();

    const open = new Set<NodeId>();
    for (const e of h.events) {
      if (e.kind === 'pending') open.add(e.payload.id);
      else open.delete(e.payload.id);
    }
    expect([...open]).toEqual([]);
  });

  it('keeps an entry created by a listener during the drain', () => {
    const truth = new Map<NodeId, Node>();
    const clock = new FakeClock();
    const pending: NodeId[] = [];
    const published: NodeId[] = [];
    let reentered = false;
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 32, dwell: { lifecycle: 150 } },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {},
      onPending: (p) => {
        pending.push(p.id);
      },
      onPublished: (p) => {
        published.push(p.id);
        if (!reentered) {
          reentered = true;
          pub.markDirty(nid('b'), { machine: 'lifecycle' });
        }
      },
    });

    truth.set(nid('a'), makeNode('a'));
    truth.set(nid('b'), makeNode('b'));
    pub.markDirty(nid('a'), { machine: 'lifecycle' });
    pub.reset();

    expect(pending).toEqual([nid('a'), nid('b')]);
    expect(published).toEqual([nid('a')]);
    // `b`'s entry must have survived the drain — it is still withheld,
    // and will get its own `published` later.
    expect(pub.getPending(nid('b'))).not.toBeNull();
  });

  it('starts a new episode when a listener re-dirties an id the drain is still announcing', () => {
    const truth = new Map<NodeId, Node>();
    const clock = new FakeClock();
    const log: string[] = [];
    let reentered = false;
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 32, dwell: { lifecycle: 150 } },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {},
      onPending: (p) => log.push(`p:${p.id}`),
      onPublished: (p) => {
        log.push(`P:${p.id}`);
        if (!reentered) {
          reentered = true;
          pub.markDirty(nid('b'), { machine: 'lifecycle' });
        }
      },
    });

    truth.set(nid('a'), makeNode('a'));
    truth.set(nid('b'), makeNode('b'));
    pub.markDirty(nid('a'), { machine: 'lifecycle' });
    pub.markDirty(nid('b'), { machine: 'lifecycle' });
    pub.reset();

    // `b`'s old edge was already queued, so its new `pending` follows it and a
    // withheld-set built from this log ends holding `b`.
    expect(log).toEqual(['p:a', 'p:b', 'P:a', 'P:b', 'p:b']);
    expect(pub.getPending(nid('b'))).not.toBeNull();
  });

  it('has already resynced the published view when the drain emits', () => {
    const truth = new Map<NodeId, Node>();
    const clock = new FakeClock();
    let seenInPublished = false;
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 32, dwell: { lifecycle: 150 } },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {},
      onPublished: (p) => {
        seenInPublished = pub.nodes.get(p.id) !== undefined;
      },
    });

    truth.set(nid('a'), makeNode('a'));
    pub.markDirty(nid('a'), { machine: 'lifecycle' });
    expect(pub.nodes.get(nid('a'))).toBeUndefined();
    pub.reset();

    // Emitting before the resync would show this listener an absent node.
    expect(seenInPublished).toBe(true);
  });

  it('stamps every drained record with the moment of the reset', () => {
    const truth = new Map<NodeId, Node>();
    const clock = new FakeClock();
    const published: Array<{ held: number; forced: boolean }> = [];
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 1000, dwell: { lifecycle: 100 } },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {},
      onPublished: (p) => {
        published.push({ held: p.heldMs, forced: p.forced });
        clock.advance(100);
      },
    });

    truth.set(nid('a'), makeNode('a'));
    truth.set(nid('b'), makeNode('b'));
    pub.markDirty(nid('a'), { machine: 'lifecycle' });
    pub.markDirty(nid('b'), { machine: 'lifecycle' });
    clock.advance(30);
    pub.reset();

    expect(published).toEqual([
      { held: 30, forced: true },
      { held: 30, forced: true },
    ]);
  });

  it('publishes a truth change a listener makes during the drain as a new episode', () => {
    const truth = new Map<NodeId, Node>();
    const clock = new FakeClock();
    let reentered = false;
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 32, dwell: { lifecycle: 150 } },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {},
      onPublished: (p) => {
        if (reentered || p.id !== nid('a')) return;
        reentered = true;
        // A fresh record under the same id is the truth mutation being tested.
        truth.set(nid('b'), makeNode('b'));
        pub.markDirty(nid('b'), { machine: 'lifecycle' });
      },
    });

    truth.set(nid('a'), makeNode('a'));
    truth.set(nid('b'), makeNode('b'));
    pub.markDirty(nid('a'), { machine: 'lifecycle' });
    pub.markDirty(nid('b'), { machine: 'lifecycle' });
    pub.reset();

    expect(pub.getPending(nid('b'))).not.toBeNull();
    clock.advance(150);
    expect(pub.getPending(nid('b'))).toBeNull();
    expectPublishedFrom(pub.nodes.get(nid('b')), truth.get(nid('b')));
  });

  it('lets a listener re-dirty the id whose published it is handling', () => {
    const truth = new Map<NodeId, Node>();
    const clock = new FakeClock();
    const log: string[] = [];
    let reentered = false;
    const pub: Publisher = new Publisher({
      truth,
      policy: { notifyMs: 32, dwell: { lifecycle: 150 } },
      clock,
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify: () => {},
      onPending: (p) => log.push(`p:${p.id}`),
      onPublished: (p) => {
        log.push(`P:${p.id}`);
        if (reentered) return;
        reentered = true;
        truth.set(nid('a'), makeNode('a'));
        pub.markDirty(nid('a'), { machine: 'lifecycle' });
      },
    });

    const first = makeNode('a');
    truth.set(nid('a'), first);
    pub.markDirty(nid('a'), { machine: 'lifecycle' });
    pub.reset();

    // The entry is already gone when the listener runs, so the re-dirty
    // opens a genuinely new episode with its own `pending` rather than
    // coalescing into an entry about to be destroyed.
    expect(log).toEqual(['p:a', 'P:a', 'p:a']);
    expect(pub.getPending(nid('a'))).not.toBeNull();
    expectPublishedFrom(pub.nodes.get(nid('a')), first);
  });
});

it('keeps a committed standalone episode scheduled after its pending callback throws', () => {
  const clock = new FakeClock();
  const id = nid('pending');
  const truth = new Map([[id, makeNode(id)]]);
  const problem = new Error('pending observer');
  const published = vi.fn();
  const pub = new Publisher({
    truth,
    policy: { notifyMs: 32 },
    clock,
    readGlobals: () => ({ rootIds: [], focusedId: null }),
    notify: () => {},
    onPending: () => {
      throw problem;
    },
    onPublished: published,
  });
  expect(() => pub.markDirty(id)).toThrow(problem);
  clock.advance(32);
  expect(pub.nodes.has(id)).toBe(true);
  expect(published).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id }));
});

it('finishes standalone linked episode delivery before rethrowing an observer error', () => {
  const clock = new FakeClock();
  const a = nid('a');
  const b = nid('b');
  const truth = new Map([
    [a, makeNode(a)],
    [b, makeNode(b)],
  ]);
  const problem = new Error('published observer');
  const observed: NodeId[] = [];
  const notify = vi.fn();
  const pub = new Publisher({
    truth,
    policy: { notifyMs: 32 },
    clock,
    readGlobals: () => ({ rootIds: [], focusedId: null }),
    notify,
    onPublished: ({ id }) => {
      observed.push(id);
      if (id === a) throw problem;
    },
  });
  pub.commitChanges(
    [a, b].map((id) => ({ id, machines: [], bypass: false })),
    [{ ids: [a, b] }],
    false,
  );
  expect(() => pub.flushNow()).toThrow(problem);
  expect(observed).toEqual([a, b]);
  expect(notify).toHaveBeenCalledOnce();
  expect(pub.getPending(a)).toBeNull();
  expect(pub.getPending(b)).toBeNull();
});

it('opens an expired focus gate when a new episode joins the handoff', () => {
  const [a, b, c] = ['a', 'b', 'c'].map(nid) as [NodeId, NodeId, NodeId];
  const truth = new Map([a, b, c].map((id) => [id, makeNode(id)]));
  const clock = new FakeClock();
  let focusedId = a;
  const published = vi.fn();
  const pub = new Publisher({
    truth,
    clock,
    policy: { notifyMs: 1000, dwell: { focus: 100 }, maxWaitMs: 400 },
    readGlobals: () => ({ rootIds: [], focusedId }),
    notify: () => {},
    onPublished: published,
  });
  pub.reset();
  focusedId = b;
  pub.commitChanges(
    [a, b].map((id) => ({ id, bypass: false, machines: ['focus'] })),
    [],
    true,
  );
  clock.advance(500);
  focusedId = c;
  pub.commitChanges(
    [b, c].map((id) => ({ id, bypass: false, machines: ['focus'] })),
    [],
    true,
  );
  expect(pub.getPending(c)).toMatchObject({ since: 500, eligibleAt: 500 });
  clock.advance(499);
  expect(published).not.toHaveBeenCalled();
  clock.advance(1);
  expect(pub.getPending(c)).toBeNull();
});

it('waits through host timer limits and cancels after the first chunk', () => {
  vi.useFakeTimers();
  try {
    const limit = 2 ** 31 - 1;
    const fired = vi.fn();
    systemClock.setTimeout(fired, limit + 100);
    const cancelled = systemClock.setTimeout(fired, limit + 100);
    vi.advanceTimersByTime(limit);
    expect(fired).not.toHaveBeenCalled();
    systemClock.clearTimeout(cancelled);
    vi.advanceTimersByTime(99);
    expect(fired).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fired).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it('fires a long timer at once when the host wakes past its deadline', () => {
  vi.useFakeTimers();
  const now = vi.spyOn(systemClock, 'now').mockReturnValue(0);
  try {
    const day = 24 * 60 * 60 * 1000;
    const fired = vi.fn();
    systemClock.setTimeout(fired, 30 * day);
    now.mockReturnValue(31 * day);
    vi.advanceTimersByTime(2 ** 31 - 1);
    vi.advanceTimersByTime(1);
    expect(fired).toHaveBeenCalledTimes(1);
  } finally {
    now.mockRestore();
    vi.useRealTimers();
  }
});

it.each(['flushNow', 'reset'] as const)(
  'reports a structurally bypassed focus handoff during %s',
  (drain) => {
    const a = nid('a');
    const b = nid('b');
    const truth = new Map([
      [a, makeNode(a)],
      [b, makeNode(b)],
    ]);
    let focusedId = a;
    const published = vi.fn();
    const pub = new Publisher({
      truth,
      clock: new FakeClock(),
      policy: { notifyMs: 10, dwell: { focus: 100 } },
      readGlobals: () => ({ rootIds: [], focusedId }),
      notify: () => {},
      onPublished: published,
    });
    pub.reset();
    truth.delete(a);
    focusedId = b;
    pub.commitChanges(
      [
        { id: a, bypass: true, machines: [] },
        { id: b, bypass: false, machines: ['focus'] },
      ],
      [],
      true,
    );
    pub[drain]();
    expect(published).toHaveBeenCalledWith(expect.objectContaining({ id: b, forced: false }));
  },
);

it.each(['flushNow', 'reset'] as const)(
  'judges every record %s drains by the gate it was held behind',
  (drain) => {
    const [x, a, b, c] = ['x', 'a', 'b', 'c'].map(nid) as [NodeId, NodeId, NodeId, NodeId];
    const truth = new Map([x, a, b, c].map((id) => [id, makeNode(id)]));
    const clock = new FakeClock();
    let focusedId = a;
    const published: { id: NodeId; forced: boolean }[] = [];
    const pub: Publisher = new Publisher({
      truth,
      clock,
      policy: { notifyMs: 10, dwell: { focus: 100, lifecycle: 300 } },
      readGlobals: () => ({ rootIds: [], focusedId }),
      notify: () => {},
      onPublished: ({ id, forced }) => {
        published.push({ id, forced });
        if (id !== x || published.length > 1) return;
        expect(pub.getPending(b)).toBeNull();
        focusedId = c;
        pub.commitChanges(
          [
            { id: b, bypass: false, machines: ['focus', 'lifecycle'] },
            { id: c, bypass: false, machines: ['focus'] },
          ],
          [],
          true,
        );
      },
    });
    pub.reset();
    pub.markDirty(x);
    truth.delete(a);
    focusedId = b;
    pub.commitChanges(
      [
        { id: a, bypass: true, machines: [] },
        { id: b, bypass: false, machines: ['focus'] },
      ],
      [],
      true,
    );
    pub[drain]();
    expect(published).toEqual([x, a, b].map((id) => ({ id, forced: false })));
    // The listener's handoff has no removal behind it, so its own dwell gates it.
    pub[drain]();
    expect(published.slice(3)).toEqual([b, c].map((id) => ({ id, forced: true })));
  },
);

it('installs every record of a forced drain before an observer error is rethrown', () => {
  const [a, b] = ['a', 'b'].map(nid) as [NodeId, NodeId];
  const truth = new Map([a, b].map((id) => [id, makeNode(id)]));
  const clock = new FakeClock();
  const problem = new Error('published observer');
  const pub = new Publisher({
    truth,
    policy: { notifyMs: 100 },
    clock,
    readGlobals: () => ({ rootIds: [], focusedId: null }),
    notify: () => {},
    onPublished: ({ id }) => {
      if (id === a) throw problem;
    },
  });
  pub.reset();
  for (const id of [a, b]) {
    truth.set(id, makeNode(id));
    pub.markDirty(id);
  }
  expect(() => pub.flushNow()).toThrow(problem);
  expectPublishedFrom(pub.nodes.get(b), truth.get(b));
  expect(pub.getPending(b)).toBeNull();
  expect(clock.pending).toBe(0);
});

it.each(['published', 'staged pending'])(
  'finishes resetting after a %s observer throws',
  (edge) => {
    const a = nid('a');
    const b = nid('b');
    const truth = new Map([
      [a, makeNode(a)],
      [b, makeNode(b)],
    ]);
    const error = new Error(edge);
    const notify = vi.fn();
    const published: NodeId[] = [];
    const pub = new Publisher({
      truth,
      clock: new FakeClock(),
      policy: { notifyMs: 10 },
      readGlobals: () => ({ rootIds: [], focusedId: null }),
      notify,
      onPending: ({ id }) => {
        if (id === a && edge === 'staged pending') throw error;
      },
      onPublished: ({ id }) => {
        published.push(id);
        if (id === a && edge === 'published') throw error;
      },
    });
    if (edge === 'staged pending') pub.stageDirty(a);
    else pub.markDirty(a);
    pub.markDirty(b);

    expect(() => pub.reset()).toThrow(error);
    expect(published).toEqual([a, b]);
    expect(pub.getPending(b)).toBeNull();
    expect(notify).toHaveBeenCalledTimes(1);
  },
);
