import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { changeStands } from './errors.js';
import { Gesture, type GestureOptions } from './gesture.js';
import { HistoryController } from './history.js';
import { asNodeId } from './node.js';
import { Store, whenTransactionSettles } from './store/index.js';
import { captureTrace } from './test-utils/capture-trace.js';

function make<T = string>(over: Partial<GestureOptions<T>> = {}) {
  const commit = vi.fn<(target: T) => void>();
  const g = new Gesture<T>({ name: 'test', commit: (target) => commit(target), ...over });
  return { g, commit };
}

it.each([
  { interruptibleCommit: false, undo: false },
  { interruptibleCommit: true, undo: false },
  { interruptibleCommit: false, undo: true },
  { interruptibleCommit: true, undo: true },
])(
  'refuses offers during commit delivery ($interruptibleCommit, undo=$undo)',
  ({ interruptibleCommit, undo }) => {
    const store = new Store();
    const pane = asNodeId('pane');
    const source = asNodeId('source');
    const destination = asNodeId('destination');
    for (const id of [source, destination])
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id: pane, parentId: source }));
    const onArm = vi.fn();
    const offers: boolean[] = [];
    const gesture = new Gesture<string>({
      name: 'sealed offer',
      interruptibleCommit,
      onArm,
      ...(undo && {
        undo: {
          transact: (run, label) => {
            store.transact(run, label);
            return undefined;
          },
          label: () => 'move',
        },
      }),
      commit: (_, admit) => {
        if (interruptibleCommit && !admit()) return false;
        store.moveNode(pane, destination);
        return true;
      },
    });
    store.events.on('node.moved', () => {
      offers.push(gesture.offer('B'), gesture.offer(null));
    });
    const afterTransaction: boolean[] = [];
    store.events.on('transaction.end', () => {
      if (gesture.state().active) afterTransaction.push(gesture.offer('B'), gesture.offer(null));
    });
    gesture.begin();
    gesture.offer('A');
    expect(gesture.release()).toBe(true);
    expect(offers).toEqual([false, false]);
    expect(afterTransaction).toEqual([false, false]);
    expect(onArm.mock.calls).toEqual([['A'], [null]]);
  },
);

it.each(['begin', 'cancel', 'release', 'settled release'] as const)(
  'bounds subscriber restart loops from %s',
  (start) => {
    const onEnd = vi.fn();
    const { g } = make({
      onEnd,
      ...(start === 'settled release' && {
        settle: (done) => {
          done(true);
          return true;
        },
      }),
    });
    if (start !== 'begin') {
      g.begin();
      g.offer('A');
    }
    const count = vi.fn();
    const stop = g.subscribe((state) => {
      count();
      if (state.active) g.cancel('source gone');
      else g.begin();
    });
    const run =
      start === 'begin'
        ? () => g.begin()
        : start === 'cancel'
          ? () => g.cancel('start loop')
          : () => g.release();
    let thrown: unknown;
    try {
      run();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ code: 'event-loop' });
    expect(changeStands(thrown)).toBe(start === 'release' || start === 'settled release');
    expect(count.mock.calls.length).toBeLessThanOrEqual(32);
    expect(g.state().active).toBe(false);
    if (start === 'release' || start === 'settled release')
      expect(onEnd.mock.calls.filter(([how]) => how === 'commit')).toEqual([['commit']]);
    stop();
    expect(g.begin()).toBe(true);
  },
);

describe('Gesture — begin', () => {
  it('starts inactive and becomes active on begin', () => {
    const { g } = make();
    expect(g.state()).toEqual({ active: false, armed: null, message: '' });
    expect(g.begin()).toBe(true);
    expect(g.state().active).toBe(true);
  });

  it('exposes immutable state before, during, and after a gesture', () => {
    const { g, commit } = make<string>();
    expect(Object.isFrozen(g.state())).toBe(true);
    g.begin();
    g.offer('original');
    expect(Reflect.set(g.state(), 'armed', 'forged')).toBe(false);
    expect(g.release()).toBe(true);
    expect(commit).toHaveBeenCalledWith('original');
    expect(Object.isFrozen(g.state())).toBe(true);
  });

  it('refuses to begin when the lock check names a reason', () => {
    const { g } = make({ refuse: () => 'lock.move' });
    expect(g.begin()).toBe(false);
    expect(g.state().active).toBe(false);
  });

  it('refuses a second begin while one is in flight', () => {
    const refuse = vi.fn(() => null);
    const { g } = make({ refuse });
    g.begin();
    expect(g.begin()).toBe(false);
    expect(refuse).toHaveBeenCalledTimes(1);
  });
});

describe('Gesture — arming', () => {
  it('observes rejected arm, disarm, and end notifications without disrupting release', async () => {
    const traces = captureTrace('dnd');
    const onArm = vi.fn(async () => {
      throw new Error('announcement unavailable');
    });
    const onEnd = vi.fn(async () => {
      throw new Error('preference unavailable');
    });
    const { g, commit } = make({ onArm, onEnd });

    g.begin();
    expect(g.offer('target')).toBe(true);
    expect(g.release()).toBe(true);
    await Promise.resolve();

    expect(commit).toHaveBeenCalledExactlyOnceWith('target');
    expect(onArm.mock.calls).toEqual([['target'], [null]]);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('commit');
    expect(traces.matching(/onArm rejected/)).toHaveLength(2);
    expect(traces.matching(/onEnd rejected/)).toHaveLength(1);
  });
  it('leaves a canceled permission check idle', () => {
    const { g, commit } = make({
      permits: () => {
        g.cancel('source removed');
        return true;
      },
    });
    g.begin();
    expect(g.offer('a')).toBe(false);
    expect(g.release()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
  });

  it('leaves a canceled arm unmarked after notifying subscribers', () => {
    const onArm = vi.fn();
    const { g } = make({ onArm });
    g.subscribe((state) => {
      if (state.armed) g.cancel('source removed');
    });
    g.begin();

    expect(g.offer('a')).toBe(false);
    expect(onArm).not.toHaveBeenCalled();
  });

  it('preserves an interruptible commit when undo listeners cancel after the callback', () => {
    const onEnd = vi.fn();
    const { g, commit } = make({
      onEnd,
      interruptibleCommit: true,
      undo: {
        label: () => 'edit',
        transact: (apply) => {
          apply();
          g.cancel('editor closed');
        },
      },
    });
    g.begin();
    g.offer('target');
    expect(g.release()).toBe(true);
    expect(commit).toHaveBeenCalledOnce();
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('commit');
  });

  it('keeps an admitted commit when a listener cancels while hearing of the write', () => {
    const store = new Store();
    const id = asNodeId('pane');
    store.registerNode(createNode({ id }));
    const onEnd = vi.fn();
    const g = new Gesture<string>({
      name: 'rename',
      interruptibleCommit: true,
      commit: (title, admit) => {
        if (!admit()) return false;
        store.setMeta(id, { title });
      },
      onEnd,
    });
    store.events.on('node.metaChanged', () => g.cancel('surface closed'));
    g.begin();
    g.offer('new');
    expect(g.release()).toBe(true);
    expect(onEnd.mock.calls).toEqual([['commit']]);
  });

  it('writes nothing when canceled before an interruptible commit is admitted', () => {
    const write = vi.fn();
    const onEnd = vi.fn();
    const g = new Gesture<string>({
      name: 'rename',
      interruptibleCommit: true,
      commit: (title, admit) => {
        g.cancel('check failed');
        if (!admit()) return false;
        write(title);
      },
      onEnd,
    });
    g.begin();
    g.offer('new');
    expect(g.release()).toBe(false);
    expect(write).not.toHaveBeenCalled();
    expect(onEnd.mock.calls).toEqual([['cancel']]);
  });

  it('rejects an in-flight offer if its permission callback commits the existing arm', () => {
    const store = new Store();
    const onArm = vi.fn();
    const commit = vi.fn();
    const gesture = new Gesture<string>({
      name: 'settling offer',
      permits: (target) => {
        if (target === 'B') gesture.release();
        return true;
      },
      commit,
      onArm,
      settle: (done) => whenTransactionSettles(store, done),
    });
    store.transact(() => {
      gesture.begin();
      gesture.offer('A');
      expect(gesture.offer('B')).toBe(false);
      expect(gesture.state().armed).toBe('A');
    });
    expect(commit).toHaveBeenCalledExactlyOnceWith('A', expect.any(Function));
    expect(onArm.mock.calls).toEqual([['A'], [null]]);
  });

  it('releases and admits the same anonymous arm without asking the comparator', () => {
    const commit = vi.fn((_: object, admit: () => boolean) => admit());
    const gesture = new Gesture<object>({
      name: 'anonymous offer',
      same: () => false,
      commit,
      interruptibleCommit: true,
    });
    gesture.begin();
    const target = {};
    expect(gesture.offer(target)).toBe(true);
    expect(gesture.release()).toBe(true);
    expect(commit).toHaveBeenCalledExactlyOnceWith(target, expect.any(Function));
  });

  it.each(['subscriber', 'onArm'] as const)('bounds offers refreshed by %s', (source) => {
    const gesture = new Gesture({
      name: 'feedback',
      same: (a: { id: number }, b) => a.id === b.id,
      commit: () => true,
      onArm: (target) => {
        if (target && source === 'onArm') gesture.offer({ id: 1 - target.id });
      },
    });
    const stop = gesture.subscribe(({ armed }) => {
      if (armed && source === 'subscriber') gesture.offer({ ...armed });
    });
    gesture.begin();
    expect(() => gesture.offer({ id: 0 })).toThrow(/past .* responses/);
    expect(gesture.state().armed).not.toBeNull();
    stop();
    expect(gesture.release()).toBe(true);
  });

  it('publishes nested offer refreshes until callbacks leave the arm stable', () => {
    const armed = vi.fn();
    const gesture = new Gesture<number>({ name: 'refresh', onArm: armed, commit: () => true });
    gesture.subscribe((state) => {
      if (state.armed !== null && state.armed < 3) gesture.offer(state.armed + 1);
    });
    gesture.begin();
    expect(gesture.offer(1)).toBe(false);
    expect(gesture.state().armed).toBe(3);
    expect(armed.mock.calls).toEqual([[3]]);
  });

  describe('inside an outer transaction', () => {
    const setup = (label?: string) => {
      const store = new Store();
      const id = asNodeId('pane');
      store.registerNode(createNode({ id, meta: { title: 'old' } }));
      const onEnd = vi.fn();
      const g = new Gesture<string>({
        name: 'rename',
        commit: (title) => store.setMeta(id, { title }),
        undo: {
          transact: (fn, l) => {
            store.transact(fn, l);
          },
          label: () => label,
        },
        settle: (done) => whenTransactionSettles(store, done),
        onEnd,
      });
      const release = () => {
        g.begin();
        g.offer('new');
        expect(g.release()).toBe(true);
        expect(onEnd).not.toHaveBeenCalled();
      };
      return { store, id, g, onEnd, release };
    };

    it.each([undefined, 'rename pane'])('ends as a commit once it commits (%s)', (label) => {
      const { store, g, onEnd, release } = setup(label);
      store.transact(() => {
        release();
        g.cancel('escape');
        expect([g.begin(), g.offer('other'), g.release()]).toEqual([false, false, false]);
      });
      expect(onEnd.mock.calls).toEqual([['commit']]);
      expect(g.begin()).toBe(true);
    });

    it.each([undefined, 'rename pane'])('ends as a cancel if it rolls back (%s)', (label) => {
      const { store, id, g, onEnd, release } = setup(label);
      expect(() =>
        store.transact(() => {
          release();
          throw new Error('refused');
        }),
      ).toThrow('refused');
      expect(store.truth.getNode(id)?.meta?.title).toBe('old');
      expect(onEnd.mock.calls).toEqual([['cancel']]);
      expect(g.state().active).toBe(false);
    });

    it('ends as a cancel if a nested call around it rolled back', () => {
      const { store, onEnd, release } = setup();
      store.transact(() => {
        try {
          store.transact(() => {
            release();
            throw new Error('refused');
          });
        } catch {}
        expect(onEnd).not.toHaveBeenCalled();
      });
      expect(onEnd.mock.calls).toEqual([['cancel']]);
    });

    it('ends as a commit when delivering the outer commit loops', () => {
      const { store, id, onEnd, release } = setup();
      let step = 0;
      store.events.on('node.metaChanged', () => store.setMeta(id, { step: step++ }));
      expect(() => store.transact(() => release())).toThrow(
        expect.objectContaining({ code: 'event-loop' }),
      );
      expect(onEnd.mock.calls).toEqual([['commit']]);
    });
  });

  it('honors cancellation by the undo wrapper before committing', () => {
    const { g, commit } = make({
      undo: {
        label: () => 'test',
        transact: (apply) => {
          g.cancel('mode changed');
          apply();
        },
      },
    });
    g.begin();
    g.offer('a');

    expect(g.release()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
  });

  it('continues to notify after a subscriber throws during begin', () => {
    const { g } = make();
    const next = vi.fn();
    g.subscribe(() => {
      throw new Error('drawing failed');
    });
    g.subscribe(next);
    expect(g.begin()).toBe(true);
    expect(next).toHaveBeenCalledWith({ active: true, armed: null, message: '' });
  });

  it('arms on an offered target and reports it', () => {
    const { g } = make();
    g.begin();
    expect(g.offer('a')).toBe(true);
    expect(g.state().armed).toBe('a');
  });

  it('does not arm a target the lock check refuses', () => {
    const { g } = make({ permits: (t) => t !== 'locked' });
    g.begin();
    expect(g.offer('locked')).toBe(false);
    expect(g.state().armed).toBeNull();
  });

  it('disarms when offered nothing, without asking the lock check', () => {
    const permits = vi.fn(() => true);
    const { g } = make({ permits });
    g.begin();
    g.offer('a');
    permits.mockClear();
    expect(g.offer(null)).toBe(false);
    expect(g.state().armed).toBeNull();
    expect(permits).not.toHaveBeenCalled();
  });

  it('ignores an offer while inactive', () => {
    const { g } = make();
    expect(g.offer('a')).toBe(false);
    expect(g.state().armed).toBeNull();
  });

  it('accepts an equivalent arm refreshed by a subscriber in the same gesture', () => {
    const initial = { id: 'editor', offset: 1 };
    const refreshed = { id: 'editor', offset: 2 };
    const { g, commit } = make<typeof initial>({ same: (a, b) => a.id === b.id });
    g.subscribe(({ armed }) => {
      if (armed === initial) g.offer(refreshed);
    });

    g.begin();
    expect(g.offer(initial)).toBe(true);
    expect(g.state().armed).toBe(refreshed);
    expect(g.release()).toBe(true);
    expect(commit).toHaveBeenCalledWith(refreshed);
  });

  it('rejects an equivalent target armed in a newer gesture', () => {
    const initial = { id: 'editor', offset: 1 };
    const refreshed = { id: 'editor', offset: 2 };
    const { g } = make<typeof initial>({ same: (a, b) => a.id === b.id });
    g.subscribe(({ armed }) => {
      if (armed !== initial) return;
      g.cancel('replaced');
      g.begin();
      g.offer(refreshed);
    });

    g.begin();
    expect(g.offer(initial)).toBe(false);
    expect(g.state().armed).toBe(refreshed);
  });

  it('reports an arm change once, however often the same target is offered', () => {
    const onArm = vi.fn();
    const { g } = make({ onArm });
    g.begin();
    g.offer('a');
    g.offer('a');
    g.offer('b');
    expect(onArm.mock.calls).toEqual([['a'], ['b']]);
  });

  it('treats targets as the same by `same` when given one', () => {
    const onArm = vi.fn();
    const { g } = make<{ id: string; at: number }>({ onArm, same: (a, b) => a.id === b.id });
    const updated = vi.fn();
    g.begin();
    g.subscribe(updated);
    g.offer({ id: 'a', at: 1 });
    g.offer({ id: 'a', at: 2 });
    expect(onArm).toHaveBeenCalledTimes(1);
    expect(updated).toHaveBeenCalledTimes(2);
    expect(updated).toHaveBeenLastCalledWith(g.state());
    expect(g.state().armed).toEqual({ id: 'a', at: 2 });
  });
});

describe('Gesture — announcing', () => {
  it('describes the armed target and falls silent when disarmed', () => {
    const { g } = make({ describe: (t) => `${t} will close` });
    g.begin();
    g.offer('a');
    expect(g.state().message).toBe('a will close');
    g.offer(null);
    expect(g.state().message).toBe('');
  });

  it('publishes a changed message for an equivalent target', () => {
    const onArm = vi.fn();
    const seen = vi.fn();
    const { g } = make<{ id: string; at: number }>({
      onArm,
      same: (a, b) => a.id === b.id,
      describe: (target) => `${target.id}, position ${target.at}`,
    });
    g.begin();
    g.subscribe(seen);
    g.offer({ id: 'a', at: 1 });
    g.offer({ id: 'a', at: 2 });
    expect(seen.mock.calls.map(([state]) => state.message)).toEqual([
      'a, position 1',
      'a, position 2',
    ]);
    expect(onArm).toHaveBeenCalledTimes(1);
  });

  it('skips a subscriber removed by an earlier subscriber during delivery', () => {
    const { g } = make<string>();
    const notify = vi.fn();
    g.subscribe(({ armed }) => {
      if (armed !== null) off();
    });
    const off = g.subscribe(notify);

    g.begin();
    g.offer('editor');
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('gives each subscription to the same function a separate lifecycle', () => {
    const { g } = make();
    const subscriber = vi.fn();
    const off = g.subscribe(subscriber);
    g.subscribe(subscriber);
    g.begin();
    expect(subscriber).toHaveBeenCalledTimes(2);
    off();
    off();
    g.offer('a');
    expect(subscriber).toHaveBeenCalledTimes(3);
  });

  it('notifies subscribers on begin, arm and end, not on a repeat offer', () => {
    const { g } = make();
    const seen: unknown[] = [];
    g.subscribe((s) => seen.push(s));
    g.begin();
    g.offer('a');
    g.offer('a');
    g.release();
    expect(seen).toEqual([
      { active: true, armed: null, message: '' },
      { active: true, armed: 'a', message: '' },
      { active: false, armed: null, message: '' },
    ]);
  });
});

describe('Gesture — release', () => {
  it('commits an undefined payload that explicitly armed a void gesture', () => {
    const commit = vi.fn();
    const gesture = new Gesture<void>({ name: 'apply', commit });
    expect(gesture.begin()).toBe(true);
    expect(gesture.offer(undefined)).toBe(true);
    expect(gesture.release()).toBe(true);
    expect(commit).toHaveBeenCalledExactlyOnceWith(undefined, expect.any(Function));
  });

  it('commits the armed target and ends', () => {
    const { g, commit } = make();
    g.begin();
    g.offer('a');
    expect(g.release()).toBe(true);
    expect(commit).toHaveBeenCalledWith('a');
    expect(g.state().active).toBe(false);
  });

  it('ends without committing when nothing is armed', () => {
    const onEnd = vi.fn();
    const { g, commit } = make({ onEnd });
    g.begin();
    expect(g.release()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledWith('cancel');
  });

  it('commits while still active, then ends', () => {
    const { g, commit } = make();
    commit.mockImplementation(() => expect(g.state().active).toBe(true));
    g.begin();
    g.offer('a');
    g.release();
    expect(g.state().active).toBe(false);
  });

  it('ends as canceled when the commit throws, and lets the original throw through', () => {
    const onEnd = vi.fn();
    const { g, commit } = make({ onEnd });
    commit.mockImplementation(() => {
      throw new Error('boom');
    });
    g.begin();
    g.offer('a');
    expect(() => g.release()).toThrow('boom');
    expect(onEnd).toHaveBeenCalledWith('cancel');
    expect(g.state()).toEqual({ active: false, armed: null, message: '' });
  });

  it.each([true, false])(
    'ends as a commit when only the delivery of its change fails (undo step: %s)',
    (undoable) => {
      const store = new Store();
      const id = asNodeId('pane');
      store.registerNode(createNode({ id }));
      const count = () => (store.truth.getNode(id)?.meta?.n as number | undefined) ?? 0;
      store.events.on('node.metaChanged', () => store.setMeta(id, { n: count() + 1 }));
      const onEnd = vi.fn();
      const { g, commit } = make({
        onEnd,
        ...(undoable
          ? {
              undo: {
                label: () => 'edit',
                transact: (fn, label) => {
                  store.transact(fn, label);
                },
              },
            }
          : {}),
      });
      commit.mockImplementation(() => store.setMeta(id, { n: 1 }));
      g.begin();
      g.offer('a');
      expect(() => g.release()).toThrow(expect.objectContaining({ code: 'event-loop' }));
      expect(count()).toBeGreaterThan(1);
      expect(onEnd).toHaveBeenCalledExactlyOnceWith('commit');
    },
  );

  it('refuses release after the armed target loses permission', () => {
    let allowed = true;
    const onEnd = vi.fn();
    const { g, commit } = make({ permits: () => allowed, onEnd });
    g.begin();
    g.offer('a');
    allowed = false;
    expect(g.release()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
    expect(onEnd.mock.calls).toEqual([['cancel']]);
  });

  it('finishes the commit if its owner cancels during the write', () => {
    const onEnd = vi.fn();
    const { g, commit } = make({ onEnd });
    commit.mockImplementation(() => {
      g.cancel('target removed');
      g.begin();
      g.offer('b');
    });
    g.begin();
    g.offer('a');
    expect(g.release()).toBe(true);
    expect(commit).toHaveBeenCalledExactlyOnceWith('a');
    expect(onEnd.mock.calls).toEqual([['commit']]);
    expect(g.state()).toMatchObject({ active: false, armed: null });
  });

  it('finishes the commit if the undo transaction cancels after the write', () => {
    const onEnd = vi.fn();
    const { g, commit } = make({
      onEnd,
      undo: {
        label: () => 'move pane',
        transact: (apply) => {
          apply();
          g.cancel('transaction listener closed the editing surface');
        },
      },
    });
    g.begin();
    g.offer('pane');

    expect(g.release()).toBe(true);
    expect(commit).toHaveBeenCalledExactlyOnceWith('pane');
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('commit');
  });

  it('runs onEnd when the disarm callback fails', () => {
    const onEnd = vi.fn();
    const { g } = make({
      onEnd,
      onArm: (target) => {
        if (target === null) throw new Error('disarm failed');
      },
    });
    g.begin();
    g.offer('a');
    const traces = captureTrace('dnd');
    expect(g.release()).toBe(true);
    traces.stop();
    expect(traces.matching(/onArm threw/)).toHaveLength(1);
    expect(g.state().active).toBe(false);
    expect(onEnd.mock.calls).toEqual([['commit']]);
  });

  it.each([false, true])('carries out a target it cannot print (traced: %s)', (traced) => {
    const traces = traced ? captureTrace('dnd') : undefined;
    const target = Object.create(null) as object;
    const { g, commit } = make<object>();
    g.begin();
    expect(g.offer(target)).toBe(true);
    expect(g.release()).toBe(true);
    expect(commit.mock.calls[0]?.[0]).toBe(target);
    if (traces) expect(traces.matching(/unprintable/)).toHaveLength(2);
  });

  it('arms a target whose announcement throws', () => {
    const { g, commit } = make({
      onArm: () => {
        throw new Error('live region detached');
      },
      onEnd: () => {
        throw new Error('owner gone');
      },
    });
    g.begin();
    expect(g.offer('a')).toBe(true);
    expect(g.release()).toBe(true);
    expect(commit).toHaveBeenCalledExactlyOnceWith('a');
    expect(g.begin()).toBe(true);
  });

  it('reports the end as a commit to onEnd', () => {
    const onEnd = vi.fn();
    const { g } = make({ onEnd });
    g.begin();
    g.offer('a');
    g.release();
    expect(onEnd).toHaveBeenCalledWith('commit');
  });

  it('clears the arm when it ends', () => {
    const onArm = vi.fn();
    const { g } = make({ onArm });
    g.begin();
    g.offer('a');
    g.release();
    expect(onArm.mock.calls).toEqual([['a'], [null]]);
  });
});

describe('Gesture — undo', () => {
  it('reports the armed target before committing from a state subscriber', () => {
    const calls: string[] = [];
    const permits = vi.fn(() => true);
    const { g } = make({
      permits,
      onArm: (target) => calls.push(target === null ? 'disarm' : `arm ${target}`),
      commit: (target) => calls.push(`commit ${target}`),
    });
    g.subscribe((state) => {
      if (state.armed !== null) {
        permits.mockClear();
        g.release();
      }
    });
    g.begin();
    g.offer('pane');
    expect(calls).toEqual(['arm pane', 'commit pane', 'disarm']);
    expect(permits).toHaveBeenCalledExactlyOnceWith('pane');
  });

  it('stops an idle notification after a newer gesture emits its own idle', () => {
    const { g } = make();
    let queued = true;
    const active: boolean[] = [];
    g.subscribe((state) => {
      if (!state.active && queued) {
        queued = false;
        g.begin();
        g.cancel('new source removed');
      }
    });
    g.subscribe((state) => active.push(state.active));
    g.begin();
    g.cancel('original source removed');
    expect(active).toEqual([true, true, false]);
  });

  it.each(['label', 'permission'] as const)(
    'uses the final offer’s undo label after %s refreshes it',
    (refresh) => {
      const first = { id: 'pane', destination: 'first' };
      const latest = { ...first, destination: 'latest' };
      let release = false;
      let offerNew = true;
      const replace = (target: typeof first) => {
        if (release && offerNew && target === first) {
          offerNew = false;
          g.offer(latest);
        }
      };
      const transact = vi.fn((apply: () => undefined, _label?: string) => apply());
      const { g, commit } = make<typeof first>({
        same: (a, b) => a.id === b.id,
        permits: (target) => {
          if (refresh === 'permission') replace(target);
          return true;
        },
        undo: {
          label: (target) => {
            if (refresh === 'label') replace(target);
            return target === first ? undefined : target.destination;
          },
          transact,
        },
      });
      g.begin();
      g.offer(first);
      release = true;

      expect(g.release()).toBe(true);
      expect(transact).toHaveBeenCalledExactlyOnceWith(expect.any(Function), 'latest');
      expect(commit).toHaveBeenCalledExactlyOnceWith(latest);
    },
  );

  it('finishes cleanup before a disarm hook can start another gesture', () => {
    const calls: string[] = [];
    const { g } = make({
      onArm: (target) => {
        if (target === null) calls.push(g.begin() ? 'started while ending' : 'waited');
      },
      onEnd: () => calls.push('cleaned up'),
    });
    g.subscribe((state) => {
      if (!state.active && g.begin()) {
        calls.push('started');
        g.offer('second');
      }
    });
    g.begin();
    g.offer('first');
    g.cancel('ended');

    expect(calls).toEqual(['waited', 'cleaned up', 'started']);
    expect(g.state()).toMatchObject({ active: true, armed: 'second' });
  });

  it('checks the refreshed target after the undo transaction opens', () => {
    const first = { id: 'pane', accepted: true };
    const refreshed = { ...first };
    const { g, commit } = make<typeof first>({
      same: (a, b) => a.id === b.id,
      permits: (target) => target.accepted,
      undo: {
        label: () => 'move pane',
        transact: (apply) => {
          g.offer(refreshed);
          apply();
        },
      },
    });
    g.begin();
    g.offer(first);
    expect(g.release()).toBe(true);
    expect(commit).toHaveBeenCalledExactlyOnceWith(refreshed);
  });

  it('preserves redo when permission was revoked before the undo step', () => {
    const store = new Store();
    const history = new HistoryController<number>();
    let version = 0;
    store.events.on('transaction.begin', () => history.beginTransaction());
    store.events.on('transaction.end', () => history.endTransaction(version));
    history.push(version);
    store.transact(() => {
      version = 1;
    });
    store.transact(() => {
      version = 2;
    });
    history.undo((snapshot) => {
      version = snapshot;
    });

    let allowed = true;
    const transact = vi.fn((apply: () => void, label?: string): undefined => {
      store.transact(apply, label);
    });
    const { g, commit } = make({
      permits: () => allowed,
      undo: { label: () => 'move pane', transact },
    });
    g.begin();
    g.offer('pane');
    allowed = false;

    expect(g.release()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
    expect(transact).not.toHaveBeenCalled();
    expect(history.redo()).toBe(2);
  });

  it('cancels when opening the undo step revokes permission', () => {
    let permitted = true;
    const { g, commit } = make({
      permits: () => permitted,
      undo: {
        label: () => 'move pane',
        transact: (apply) => {
          permitted = false;
          apply();
        },
      },
    });
    g.begin();
    g.offer('pane');
    expect(g.release()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
  });
  it('cancels if opening the undo step changes the same target’s label', () => {
    let label = 'move pane';
    const { g, commit } = make({
      undo: {
        label: () => label,
        transact: (apply) => {
          label = 'move pane somewhere else';
          apply();
        },
      },
    });
    g.begin();
    g.offer('pane');
    expect(g.release()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
  });

  it('announces a cancellation when the final commit declines the action', () => {
    const onEnd = vi.fn();
    const commit = vi.fn(() => false);
    const { g } = make({ commit, onEnd });
    g.begin();
    g.offer('pane');
    expect(g.release()).toBe(false);
    expect(commit).toHaveBeenCalledExactlyOnceWith('pane', expect.any(Function));
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('cancel');
  });

  it('runs the commit inside one labeled transaction', () => {
    const events: string[] = [];
    const transact = (fn: () => void, label?: string): undefined => {
      events.push(`begin ${label}`);
      fn();
      events.push('end');
    };
    const { g, commit } = make({ undo: { transact, label: (t) => `drop ${t}` } });
    commit.mockImplementation(() => events.push('commit'));
    g.begin();
    g.offer('a');
    g.release();
    expect(events).toEqual(['begin drop a', 'commit', 'end']);
  });

  it('leaves the commit unbracketed when the label is undefined for that target', () => {
    const transact = vi.fn((fn: () => undefined) => fn());
    const { g, commit } = make({ undo: { transact, label: () => undefined } });
    g.begin();
    g.offer('a');
    g.release();
    expect(commit).toHaveBeenCalled();
    expect(transact).not.toHaveBeenCalled();
  });
});

describe('Gesture — cancel', () => {
  it('ends without committing, even when armed', () => {
    const onEnd = vi.fn();
    const { g, commit } = make({ onEnd });
    g.begin();
    g.offer('a');
    g.cancel('escape');
    expect(commit).not.toHaveBeenCalled();
    expect(g.state().active).toBe(false);
    expect(onEnd).toHaveBeenCalledWith('cancel');
  });

  it('does nothing while inactive', () => {
    const onEnd = vi.fn();
    const { g } = make({ onEnd });
    g.cancel('escape');
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('a release after a cancel commits nothing', () => {
    const { g, commit } = make();
    g.begin();
    g.offer('a');
    g.cancel('escape');
    g.release();
    expect(commit).not.toHaveBeenCalled();
  });
});

it.each(['edit', undefined])('checks permission after computing undo label %s', (label) => {
  let locked = false;
  let labels = 0;
  const { g, commit } = make({
    permits: () => !locked,
    undo: {
      label: () => {
        if (++labels === (label === undefined ? 1 : 2)) locked = true;
        return label;
      },
      transact: (fn) => {
        fn();
      },
    },
  });
  g.begin();
  g.offer('a');
  expect(g.release()).toBe(false);
  expect(commit).not.toHaveBeenCalled();
});

it.each([null, 'b', 'a'])('checks the offer %s again at interruptible admission', (offer) => {
  const g = new Gesture<{ id: string }>({
    name: 'edit',
    same: (a, b) => a.id === b.id,
    interruptibleCommit: true,
    commit: (_, admit) => {
      g.offer(offer === null ? null : { id: offer });
      return admit();
    },
  });
  g.begin();
  g.offer({ id: 'a' });
  expect(g.release()).toBe(offer === 'a');
});

it.each([null, 'other'])(
  'cancels when admission rejects a void commit after offering %s',
  (target) => {
    const onEnd = vi.fn();
    const { g } = make({
      interruptibleCommit: true,
      onEnd,
      commit: (_target, admit) => {
        g.offer(target);
        expect(admit()).toBe(false);
      },
    });
    g.begin();
    g.offer('start');
    expect(g.release()).toBe(false);
    expect(onEnd).toHaveBeenCalledWith('cancel');
  },
);

it.each([
  { waits: true, stood: true },
  { waits: false, stood: true },
  { waits: true, stood: false },
  { waits: false, stood: false },
])('reports synchronous settlement (waits=$waits, stood=$stood)', ({ waits, stood }) => {
  const onEnd = vi.fn();
  const { g } = make({
    onEnd,
    settle: (done) => {
      done(stood);
      return waits;
    },
  });
  g.begin();
  g.offer('start');
  expect(g.release()).toBe(stood);
  expect(onEnd).toHaveBeenCalledExactlyOnceWith(stood ? 'commit' : 'cancel');
});

it('keeps the published payload stable while an interruptible commit checks admission', () => {
  const g = new Gesture<{ id: string; offset: number }>({
    name: 'edit',
    same: (a, b) => a.id === b.id,
    interruptibleCommit: true,
    commit: (target, admit) => {
      expect(g.offer({ id: 'a', offset: 2 })).toBe(true);
      expect(g.state().armed).toEqual(target);
      expect(admit()).toBe(true);
    },
  });
  g.begin();
  g.offer({ id: 'a', offset: 1 });
  expect(g.release()).toBe(true);
});

it('refuses a nested begin while asking whether to start', () => {
  const refuse = vi.fn(() => {
    expect(g.begin()).toBe(false);
    return null;
  });
  const { g } = make({ refuse });
  expect(g.begin()).toBe(true);
  expect(refuse).toHaveBeenCalledOnce();
});

it('bounds reentrant permission checks and still arms a finite fallback chain', () => {
  let looping = true;
  const { g } = make({
    permits: (target) => {
      if (target === 'a') g.offer('b');
      else if (target === 'b') g.offer(looping ? 'a' : 'c');
      return target === 'c';
    },
  });
  g.begin();
  expect(() => g.offer('a')).toThrow(expect.objectContaining({ code: 'event-loop' }));
  looping = false;
  g.offer('a');
  expect(g.state().armed).toBe('c');
});

it('bounds reentrant descriptions and can offer again afterward', () => {
  let looping = true;
  const { g } = make({
    describe: (target) => {
      if (looping) g.offer(target === 'a' ? 'b' : 'a');
      return target;
    },
  });
  g.begin();
  expect(() => g.offer('a')).toThrow(expect.objectContaining({ code: 'event-loop' }));
  looping = false;
  expect(g.offer('a')).toBe(true);
});

it('retries publication when the host reoffers an abandoned arm unchanged', () => {
  const onArm = vi.fn();
  const gesture = new Gesture({
    name: 'feedback',
    same: (a: { id: number }, b: { id: number }) => a.id === b.id,
    commit: () => true,
    onArm,
  });
  const stop = gesture.subscribe(({ armed }) => {
    if (armed) gesture.offer({ ...armed });
  });
  const heard = vi.fn();
  gesture.subscribe(({ armed }) => {
    if (armed) heard(armed);
  });
  gesture.begin();
  expect(() => gesture.offer({ id: 0 })).toThrow(/past .* responses/);
  expect(() => gesture.offer(gesture.state().armed)).toThrow(/past .* responses/);
  stop();
  const { armed } = gesture.state();
  expect(gesture.offer(armed)).toBe(true);
  expect(heard).toHaveBeenCalledExactlyOnceWith(armed);
  expect(onArm).toHaveBeenCalledExactlyOnceWith(armed);
});
