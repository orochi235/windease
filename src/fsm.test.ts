import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { Machine, observeTransitions, ownMachine } from './fsm.js';
import { Store } from './index.js';
import type { LifecycleEvent, LifecycleState } from './machines/lifecycle.js';
import { asNodeId, type Node } from './node.js';
import { captureTrace } from './test-utils/capture-trace.js';

describe('Machine', () => {
  type S = 'a' | 'b' | 'c';
  type E = 'go' | 'back' | 'noop';
  const def = {
    initial: 'a' as S,
    transitions: {
      a: { go: 'b' as S },
      b: { go: 'c' as S, back: 'a' as S },
      c: { back: 'b' as S },
    },
  };

  it('releases the last subscriber snapshot after delivery', () => {
    const machine = new Machine<S, E>(def);
    const listener = vi.fn();
    const unsubscribe = machine.subscribe(listener);
    machine.send('go');
    unsubscribe();
    for (const value of Object.values(machine)) {
      expect(value?.subscribers).toBeUndefined();
    }
  });

  it.each([false, true])(
    'bounds standalone entry-hook loops started by a subscriber=%s',
    (fromSubscriber) => {
      const trace = captureTrace('store');
      let looping = !fromSubscriber;
      const machine = new Machine<S, E>({
        ...def,
        onEnter: {
          a: (m) => {
            if (looping) m.send('go');
          },
          b: (m) => {
            if (looping) m.send('back');
          },
        },
      });
      if (fromSubscriber) {
        const unsubscribe = machine.subscribe(() => {
          unsubscribe();
          looping = true;
          machine.send('back');
        });
      }
      expect(() => machine.send('go')).toThrow(expect.objectContaining({ code: 'event-loop' }));
      expect(trace.matching(/machine loop:/)).toHaveLength(1);
      expect(trace.matching(/callback threw|subscriber threw/)).toEqual([]);
      looping = false;
      expect(machine.send(machine.state === 'a' ? 'go' : 'back')).toBe(true);
    },
  );

  it('delivers nested entry-hook and subscriber transitions in order', () => {
    const m = new Machine<S, E>({
      ...def,
      onEnter: {
        b: (machine) => {
          machine.send('go');
        },
      },
    });
    let returned = false;
    m.subscribe((next) => {
      if (next === 'c' && !returned) {
        returned = true;
        m.send('back');
      }
    });
    const states: S[] = [];
    m.subscribe((next) => states.push(next));
    m.send('go');
    expect(states).toEqual(['b', 'c', 'b', 'c']);
  });

  it.each([false, true])(
    'skips stale entry hooks after a nested observer transition, reopen=%s',
    (reopen) => {
      const visible = vi.fn();
      const hidden = vi.fn();
      const machine = new Machine<'hidden' | 'visible', 'show' | 'hide'>({
        initial: 'hidden',
        transitions: { hidden: { show: 'visible' }, visible: { hide: 'hidden' } },
        onEnter: { hidden, visible },
      });
      let first = true;
      observeTransitions(machine, (next) => {
        if (next !== 'visible' || !first) return;
        first = false;
        machine.send('hide');
        if (reopen) machine.send('show');
      });
      const states: string[] = [];
      machine.subscribe((next) => states.push(next));

      expect(machine.send('show')).toBe(true);

      expect(hidden).toHaveBeenCalledOnce();
      expect(visible).toHaveBeenCalledTimes(Number(reopen));
      expect(states).toEqual(reopen ? ['visible', 'hidden', 'visible'] : ['visible', 'hidden']);
    },
  );

  it('keeps a replacement subscription after its predecessor unsubscribes again', () => {
    const machine = new Machine<S, E>(def);
    const subscriber = vi.fn();
    const old = machine.subscribe(subscriber);
    old();
    machine.subscribe(subscriber);
    old();

    machine.send('go');

    expect(subscriber).toHaveBeenCalledOnce();
  });

  it('delivers only transitions accepted after a subscription in an entry hook', () => {
    const subscriber = vi.fn();
    const machine = new Machine<S, E>({
      ...def,
      onEnter: {
        b: (m) => {
          m.send('go');
        },
        c: (m) => {
          m.subscribe(subscriber);
        },
      },
    });
    machine.send('go');
    expect(subscriber).not.toHaveBeenCalled();
    machine.send('back');
    expect(subscriber).toHaveBeenCalledWith('b', 'c', 'back');
  });

  it('starts in initial state', () => {
    const m = new Machine<S, E>(def);
    expect(m.state).toBe('a');
  });

  it('transitions on legal event and returns true', () => {
    const m = new Machine<S, E>(def);
    expect(m.send('go')).toBe(true);
    expect(m.state).toBe('b');
  });

  it('keeps an accepted transition when its synchronous entry hook throws', () => {
    const traces = captureTrace('store');
    const subscriber = vi.fn();
    const m = new Machine<S, E>({
      ...def,
      onEnter: {
        b: () => {
          throw new Error('entry unavailable');
        },
      },
    });
    m.subscribe(subscriber);

    expect(m.send('go')).toBe(true);
    expect(m.state).toBe('b');
    expect(subscriber).toHaveBeenCalledExactlyOnceWith('b', 'a', 'go');
    expect(traces.matching(/machine entry callback threw/)).toHaveLength(1);
  });

  it('returns false on illegal event and does not change state', () => {
    const m = new Machine<S, E>(def);
    expect(m.send('back')).toBe(false);
    expect(m.state).toBe('a');
  });

  it('can() reports without mutating', () => {
    const m = new Machine<S, E>(def);
    expect(m.can('go')).toBe(true);
    expect(m.can('back')).toBe(false);
    expect(m.state).toBe('a');
  });

  it('does not accept an inherited event name as a configured transition', () => {
    const machine = new Machine<S>(def);
    expect(machine.can('constructor')).toBe(false);
    expect(machine.send('constructor')).toBe(false);
    expect(machine.state).toBe('a');
  });

  it('finishes moving a pane despite a throwing transit subscriber', () => {
    const s = new Store();
    const source = asNodeId('source');
    const target = asNodeId('target');
    const pane = asNodeId('pane');
    for (const id of [source, target]) {
      s.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
    }
    const node = createNode({ id: pane, parentId: source });
    s.registerNode(node);
    node.membership!.transit.subscribe((state) => {
      if (state === 'claiming') throw new Error('listener failed');
    });
    const next = vi.fn();
    node.membership!.transit.subscribe(next);
    s.moveNode(pane, target);
    expect(s.getContainerView(source)?.childOrder).toEqual([]);
    expect(s.getContainerView(target)?.childOrder).toEqual([pane]);
    expect(s.truth.getNode(pane)?.membership?.parentId).toBe(target);
    expect(next.mock.calls).toEqual([
      ['releasing', 'idle', 'beginRelease'],
      ['claiming', 'releasing', 'beginClaim'],
      ['idle', 'claiming', 'settle'],
    ]);
  });

  it('notifies subscribers with (next, prev, event)', () => {
    const m = new Machine<S, E>(def);
    const fn = vi.fn();
    m.subscribe(fn);
    m.send('go');
    expect(fn).toHaveBeenCalledWith('b', 'a', 'go');
  });

  it('subscriber unsubscribe stops notifications', () => {
    const m = new Machine<S, E>(def);
    const fn = vi.fn();
    const off = m.subscribe(fn);
    off();
    m.send('go');
    expect(fn).not.toHaveBeenCalled();
  });

  it('skips a subscriber removed before its turn in a transition', () => {
    const machine = new Machine<S, E>(def);
    const subscriber = vi.fn();
    machine.subscribe(() => off());
    const off = machine.subscribe(subscriber);
    machine.send('go');
    expect(subscriber).not.toHaveBeenCalled();
  });

  it('calls onEnter when entering a state', () => {
    const onB = vi.fn();
    const m = new Machine<S, E>({ ...def, onEnter: { b: onB } });
    m.send('go');
    expect(onB).toHaveBeenCalledTimes(1);
  });

  it('does not call onEnter on illegal transition', () => {
    const onB = vi.fn();
    const m = new Machine<S, E>({ ...def, onEnter: { b: onB } });
    m.send('back');
    expect(onB).not.toHaveBeenCalled();
  });
});

describe('machine deliveries', () => {
  type Shown = 'hidden' | 'visible';
  const shownDef = {
    initial: 'hidden' as Shown,
    transitions: {
      hidden: { show: 'visible' as const, toggle: 'visible' as const },
      visible: { hide: 'hidden' as const, toggle: 'hidden' as const },
    },
  };

  const focusPair = () => {
    const store = new Store();
    const heard: string[] = [];
    const [a, b] = ['a', 'b'].map((name) => {
      const node = createNode({ id: asNodeId(name), focus: true });
      store.registerNode(node);
      store.showNode(node.id);
      return node;
    }) as [Node, Node];
    store.focusNode(a.id);
    for (const { id, focus } of [a, b]) focus!.subscribe((next) => heard.push(`${id} ${next}`));
    store.events.on('node.transitioned', ({ id, to }) => heard.push(`event ${id} ${to}`));
    return { store, heard, a, b };
  };
  const inOrder = ['event b focused', 'b focused', 'event a blurred', 'a blurred'];

  it('tells the pane that took focus before the one that lost it', () => {
    const { store, heard, b } = focusPair();
    b.focus!.send('focus');
    expect(heard).toEqual(inOrder);
    store.focusNode(asNodeId('a'));
    heard.length = 0;
    store.transact(() => b.focus!.send('focus'));
    expect(heard).toEqual(inOrder);
  });

  it('tells nobody of a focus change that is rolled back, and the next in order', () => {
    const { store, heard, a, b } = focusPair();
    expect(() =>
      store.transact(() => {
        b.focus!.send('focus');
        throw new Error('undo');
      }),
    ).toThrow('undo');
    expect([heard, a.focus!.state, b.focus!.state]).toEqual([[], 'focused', 'blurred']);
    store.transact(() => {
      expect(() =>
        store.transact(() => {
          b.focus!.send('focus');
          throw new Error('undo');
        }),
      ).toThrow('undo');
      b.focus!.send('focus');
    });
    expect(heard).toEqual(inOrder);
  });

  const paneWith = (lifecycle: Machine<LifecycleState, LifecycleEvent>) =>
    ({ ...createNode({ id: asNodeId('pane') }), lifecycle }) as Node;
  const lifecycleDef = {
    initial: 'mounted' as LifecycleState,
    transitions: {
      mounted: { show: 'visible' as const },
      visible: { hide: 'hidden' as const, destroy: 'destroyed' as const },
      hidden: { show: 'visible' as const, destroy: 'destroyed' as const },
    },
  };

  it.each(['entry callback', 'subscriber'])(
    'keeps the order when a store takes the machine over in its %s',
    (where) => {
      const store = new Store();
      const states: string[] = [];
      const takeOver = () => {
        store.registerNode(paneWith(lifecycle));
        store.hideNode(asNodeId('pane'));
        states.push('returned');
      };
      const lifecycle = new Machine<LifecycleState, LifecycleEvent>({
        ...lifecycleDef,
        ...(where === 'entry callback' ? { onEnter: { visible: takeOver } } : {}),
      });
      if (where === 'subscriber')
        lifecycle.subscribe((next) => {
          if (next === 'visible') takeOver();
        });
      lifecycle.subscribe((next) => states.push(next));
      lifecycle.send('show');
      expect(states).toEqual(['returned', 'visible', 'hidden']);
      expect(lifecycle.state).toBe('hidden');
    },
  );

  it.each(['entry callback', 'subscriber'])(
    'keeps the order when a store lets the machine go in its %s',
    (where) => {
      const store = new Store();
      const pane = createNode({ id: asNodeId('pane') });
      const letGo = () => {
        store.unregisterNode(pane.id);
        focus.send('blur');
      };
      const focus = new Machine<'blurred' | 'focused', 'focus' | 'blur'>({
        initial: 'blurred',
        transitions: { blurred: { focus: 'focused' }, focused: { blur: 'blurred' } },
        ...(where === 'entry callback' ? { onEnter: { focused: letGo } } : {}),
      });
      if (where === 'subscriber')
        focus.subscribe((next) => {
          if (next === 'focused') letGo();
        });
      const states: string[] = [];
      focus.subscribe((next) => states.push(next));
      store.registerNode({ ...pane, focus } as Node);
      store.showNode(pane.id);
      focus.send('focus');
      expect(states).toEqual(['focused', 'blurred']);
      focus.send('focus');
      expect(states).toEqual(['focused', 'blurred', 'focused']);
    },
  );

  it('stops subscribers that keep answering each other, and still works after', () => {
    const machine = new Machine<Shown, 'show' | 'hide' | 'toggle'>(shownDef);
    let echo = true;
    let heard = 0;
    machine.subscribe((next) => {
      heard += 1;
      if (echo) machine.send(next === 'visible' ? 'hide' : 'show');
    });
    expect(() => machine.send('show')).toThrow(expect.objectContaining({ code: 'event-loop' }));
    expect(heard).toBe(1001);
    const stopped = machine.state;
    echo = false;
    machine.send('toggle');
    expect(machine.state).not.toBe(stopped);
    expect(heard).toBe(1002);
  });

  it('closes the open transaction when a machine the store let go keeps answering itself', () => {
    const store = new Store();
    const pane = createNode({ id: asNodeId('pane'), focus: true });
    store.registerNode(pane);
    store.showNode(pane.id);
    const ended = vi.fn();
    store.events.on('transaction.end', ended);
    const focus = pane.focus!;
    focus.subscribe((next) => {
      if (store.truth.getNode(pane.id)) store.unregisterNode(pane.id);
      focus.send(next === 'focused' ? 'blur' : 'focus');
    });
    expect(() => store.transact(() => focus.send('focus'), 'focus')).toThrow(
      expect.objectContaining({ code: 'event-loop' }),
    );
    expect(ended).toHaveBeenCalledOnce();
  });

  it('observes a reused machine once when its node is replaced inside a transaction', () => {
    const store = new Store();
    const id = asNodeId('pane');
    const pane = createNode({ id, focus: true });
    store.registerNode(pane);
    store.showNode(id);
    store.focusNode(id);
    const heard: string[] = [];
    store.events.on('node.transitioned', (event) => {
      if (event.id === id && event.machine === 'focus') heard.push(`store:${event.to}`);
    });
    pane.focus!.subscribe((next) => heard.push(`machine:${next}`));
    store.transact(() => {
      store.unregisterNode(id);
      store.registerNode({ ...createNode({ id }), focus: pane.focus! });
      store.showNode(id);
      store.focusNode(id);
    });
    expect(heard).toEqual(['store:blurred', 'machine:blurred', 'store:focused', 'machine:focused']);
  });

  it.each(['blur event', 'other machine'])(
    'delivers an owed blur before a standalone focus from a %s',
    (source) => {
      const store = new Store();
      const pane = createNode({ id: asNodeId('pane'), focus: true });
      const other = createNode({ id: asNodeId('other') });
      store.registerNode(pane);
      store.registerNode(other);
      store.showNode(pane.id);
      store.focusNode(pane.id);
      const focus = pane.focus!;
      const heard: string[] = [];
      focus.subscribe((next) => heard.push(next));
      if (source === 'blur event') {
        store.events.on('node.transitioned', ({ id, machine, to }) => {
          if (id === pane.id && machine === 'focus' && to === 'blurred') focus.send('focus');
        });
        store.unregisterNode(pane.id);
      } else {
        other.lifecycle.subscribe(() => {
          store.unregisterNode(pane.id);
          focus.send('focus');
        });
        store.showNode(other.id);
      }
      expect(heard).toEqual(['blurred', 'focused']);
      expect(focus.state).toBe('focused');
    },
  );

  it('does not replay detached sends through a later registration', () => {
    const store = new Store();
    const pane = createNode({ id: asNodeId('pane'), focus: true });
    const other = createNode({ id: asNodeId('other'), focus: true });
    store.registerNode(pane);
    store.registerNode(other);
    store.showNode(pane.id);
    store.showNode(other.id);
    store.focusNode(pane.id);
    const focus = pane.focus!;
    const replacement = { ...createNode({ id: asNodeId('replacement') }), focus };
    const heard: string[] = [];
    const replay: string[] = [];
    focus.subscribe((next) => heard.push(next));
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (machine !== 'focus') return;
      if (id === replacement.id) replay.push(to);
      if (id !== pane.id || to !== 'blurred') return;
      store.focusNode(other.id);
      focus.send('focus');
      focus.send('blur');
      store.registerNode(replacement);
      store.showNode(replacement.id);
    });
    store.unregisterNode(pane.id);
    expect(store.truth.focusedId).toBe(other.id);
    expect(replay).toEqual([]);
    expect(heard).toEqual(['blurred', 'focused', 'blurred']);
  });

  it('refuses a cross-store registration until the old store delivers the owed transition', () => {
    const first = new Store();
    const second = new Store();
    const pane = createNode({ id: asNodeId('pane'), focus: true });
    first.registerNode(pane);
    first.showNode(pane.id);
    first.focusNode(pane.id);
    const focus = pane.focus!;
    const heard: string[] = [];
    const next = { ...createNode({ id: asNodeId('next') }), focus };
    const refused: unknown[] = [];
    const registerElsewhere = () => {
      try {
        second.registerNode(next);
      } catch (error) {
        refused.push(error);
      }
    };
    focus.subscribe((state) => {
      heard.push(state);
      registerElsewhere();
    });
    first.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id !== pane.id || machine !== 'focus' || to !== 'blurred') return;
      registerElsewhere();
    });
    first.unregisterNode(pane.id);
    expect(refused).toMatchObject([
      { code: 'machine-already-owned' },
      { code: 'machine-already-owned' },
    ]);
    expect(heard).toEqual(['blurred']);
    second.registerNode(next);
    expect(second.truth.getNode(next.id)?.focus).toBe(focus);
  });

  it.each(['focused', 'blurred'] as const)(
    'reserves delivery only for the %s hook when owed',
    (hook) => {
      const first = new Store();
      const second = new Store();
      const focus = new Machine<'focused' | 'blurred', 'focus' | 'blur'>({
        initial: 'blurred',
        transitions: { blurred: { focus: 'focused' }, focused: { blur: 'blurred' } },
        onEnter: { [hook]: vi.fn() },
      });
      const pane = { ...createNode({ id: asNodeId('pane') }), focus };
      const next = { ...createNode({ id: asNodeId('next') }), focus };
      first.registerNode(pane);
      first.showNode(pane.id);
      first.focusNode(pane.id);
      const failures: unknown[] = [];
      first.events.on('node.transitioned', ({ machine, to }) => {
        if (machine !== 'focus' || to !== 'blurred') return;
        try {
          second.registerNode(next);
        } catch (error) {
          failures.push(error);
        }
      });
      first.unregisterNode(pane.id);
      expect(failures).toMatchObject(hook === 'focused' ? [] : [{ code: 'machine-already-owned' }]);
      if (hook === 'blurred') second.registerNode(next);
      expect(second.truth.getNode(next.id)?.focus).toBe(focus);
    },
  );

  it('keeps store ownership on a notification queued during a standalone send', () => {
    const first = new Store();
    const second = new Store();
    const pane = createNode({ id: asNodeId('pane'), focus: true });
    pane.lifecycle.send('show');
    const focus = pane.focus!;
    const next = { ...createNode({ id: asNodeId('next') }), focus };
    const failures: unknown[] = [];
    const heard: string[] = [];
    focus.subscribe((state) => {
      heard.push(state);
      if (state === 'focused') {
        first.registerNode(pane);
        first.unregisterNode(pane.id);
      } else {
        try {
          second.registerNode(next);
        } catch (error) {
          failures.push(error);
        }
      }
    });
    focus.send('focus');
    expect(heard).toEqual(['focused', 'blurred']);
    expect(failures).toMatchObject([{ code: 'machine-already-owned' }]);
    second.registerNode(next);
    expect(second.truth.getNode(next.id)?.focus).toBe(focus);
  });

  it('clears a rolled-back delivery reservation before sending to a detached machine', () => {
    const store = new Store();
    const pane = createNode({ id: asNodeId('pane'), focus: true });
    store.registerNode(pane);
    store.showNode(pane.id);
    const focus = pane.focus!;
    const heard = vi.fn();
    focus.subscribe(heard);
    expect(() =>
      store.transact(() => {
        focus.send('focus');
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    store.unregisterNode(pane.id);
    expect(focus.send('focus')).toBe(true);
    expect(heard).toHaveBeenCalledExactlyOnceWith('focused', 'blurred', 'focus');
  });

  it.each([2, 3])('counts one response chain across %s standalone machines', (count) => {
    const machines = Array.from({ length: count }, () => new Machine(shownDef));
    let heard = 0;
    const stops = machines.map((machine, i) =>
      machine.subscribe(() => {
        heard++;
        machines[(i + 1) % count]!.send('toggle');
      }),
    );
    expect(() => machines[0]!.send('toggle')).toThrow(
      expect.objectContaining({ code: 'event-loop' }),
    );
    expect(heard).toBe(1001);
    for (const stop of stops) stop();
    for (const machine of machines) expect(machine.send('toggle')).toBe(true);
  });

  it('counts responses across standalone entry hooks', () => {
    let heard = 0;
    let loop = true;
    const answer = (next: () => Machine<Shown, 'show' | 'hide' | 'toggle'>) => () => {
      heard++;
      if (loop) next().send('toggle');
    };
    const a: Machine<Shown, 'show' | 'hide' | 'toggle'> = new Machine({
      ...shownDef,
      onEnter: { hidden: answer(() => b), visible: answer(() => b) },
    });
    const b: Machine<Shown, 'show' | 'hide' | 'toggle'> = new Machine({
      ...shownDef,
      onEnter: { hidden: answer(() => a), visible: answer(() => a) },
    });
    expect(() => a.send('toggle')).toThrow(expect.objectContaining({ code: 'event-loop' }));
    expect(heard).toBe(1001);
    loop = false;
    expect(a.send('toggle')).toBe(true);
    expect(b.send('toggle')).toBe(true);
  });

  it('counts responses across a store-owned machine and a standalone subscriber', () => {
    const store = new Store();
    const pane = createNode({ id: asNodeId('pane'), focus: true });
    store.registerNode(pane);
    store.showNode(pane.id);
    const focus = pane.focus!;
    const outside = new Machine(shownDef);
    let heard = 0;
    const detachOwned = focus.subscribe(() => {
      heard++;
      outside.send('toggle');
    });
    const detachOutside = outside.subscribe(() => {
      heard++;
      focus.send(focus.state === 'focused' ? 'blur' : 'focus');
    });
    expect(() => focus.send('focus')).toThrow(expect.objectContaining({ code: 'event-loop' }));
    expect(heard).toBe(1001);
    detachOutside();
    detachOwned();
    expect(focus.send(focus.state === 'focused' ? 'blur' : 'focus')).toBe(true);
    expect(outside.send('toggle')).toBe(true);
  });

  it('clears an abandoned store delivery and the standalone transition behind it', () => {
    const machine = new Machine(shownDef);
    const heard = vi.fn();
    machine.subscribe(heard);
    let abandon: (() => void) | undefined;
    const release = ownMachine(
      machine,
      {
        around: (_, advance) => advance(),
        defer: (_, dropped) => {
          abandon = dropped;
        },
      },
      asNodeId('pane'),
    );
    machine.send('toggle');
    release();
    machine.send('toggle');
    expect(heard).not.toHaveBeenCalled();
    abandon?.();
    expect(machine.send('toggle')).toBe(true);
    expect(heard).toHaveBeenCalledExactlyOnceWith('visible', 'hidden', 'toggle');
  });

  it('bounds branching machine feedback before it can exhaust the queue', () => {
    const machine = new Machine<Shown, 'show' | 'hide' | 'toggle'>(shownDef);
    let heard = 0;
    const stops = [0, 1].map(() =>
      machine.subscribe(() => {
        if (++heard <= 200_005) machine.send('toggle');
      }),
    );
    expect(() => machine.send('show')).toThrow(expect.objectContaining({ code: 'event-loop' }));
    expect(heard).toBeLessThanOrEqual(200_002);
    for (const stop of stops) stop();
    expect(machine.send('toggle')).toBe(true);
  });

  it('counts responses along a chain, not every change a subscriber makes', () => {
    const machine = new Machine<Shown, 'show' | 'hide' | 'toggle'>(shownDef);
    let first = true;
    let heard = 0;
    machine.subscribe(() => {
      heard += 1;
      if (first) {
        first = false;
        for (let i = 0; i < 1500; i++) machine.send('toggle');
      }
    });
    machine.send('show');
    expect(heard).toBe(1501);
  });
});
