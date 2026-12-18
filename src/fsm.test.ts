import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { Machine, observeTransitions } from './fsm.js';
import { Store } from './index.js';
import { asNodeId } from './node.js';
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
