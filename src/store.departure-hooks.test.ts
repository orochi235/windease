import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { CycleError, LockedError } from './errors.js';
import { accessibleName } from './focus/name.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId, type ContainerCap, type NodeId } from './node.js';
import { RESPONSE_LIMIT } from './response-limit.js';
import { serialize } from './snapshot/index.js';
import { departedNameOf, parentBeforeRemoval } from './store/events.js';
import { Store } from './store/index.js';
import {
  type BindingRehomeOptions,
  DEFER_PARENT_COALESCENCE,
  DESTROY_BEFORE_REHOME,
} from './store/options.js';
import { SPLIT_SOURCE_WRAPPER } from './store/wrap.js';
import { floatNode } from './tear.js';
import { recordEvents } from './test-utils/record-events.js';

const id = asNodeId;
type AnyStrategy = LayoutStrategy<unknown, string, unknown>;

/** A container of `parent`, or a root. */
function box(
  store: Store,
  name: string,
  parent?: string,
  { strategyId = 'strip', config = {}, ...flags }: Partial<ContainerCap> = {},
): void {
  store.registerNode(
    createNode({
      id: id(name),
      ...(parent === undefined ? {} : { parentId: id(parent) }),
      container: { strategyId, config, ...flags },
    }),
  );
  store.showNode(id(name));
}

function pane(store: Store, name: string, parent: string): void {
  store.registerNode(createNode({ id: id(name), parentId: id(parent), focus: true }));
  store.showNode(id(name));
}

const childrenOf = (store: Store, name: string) =>
  store.truth.getContainerView(id(name))?.childOrder;
const parentOf = (store: Store, name: string) => store.truth.getParent(id(name))?.id;
const activeOf = (store: Store, name: string) =>
  (store.truth.getContainerView(id(name))?.config as { activeId?: string } | undefined)?.activeId;

/** Run `hook` once, inside the strategy departure of `child` from `parent`. */
function onDepart(
  store: Store,
  parent: string,
  child: string,
  hook: () => void,
  strategy: unknown = stripStrategy,
): void {
  store.setContainerState(id(parent), {});
  let ran = false;
  const hooked = {
    ...(strategy as AnyStrategy),
    depart: (departing: NodeId, state: unknown) => {
      if (departing === child && !ran) {
        ran = true;
        hook();
      }
      return state;
    },
  } as AnyStrategy;
  const strategyId = store.truth.getNode(id(parent))!.container!.strategyId;
  new ContainerHost(store, id(parent), new Map([[strategyId, hooked]]));
}

const moves = [
  ['moveNode', (s: Store, child: string, to: string) => s.moveNode(id(child), id(to))],
  ['moveNodes', (s: Store, child: string, to: string) => s.moveNodes([id(child)], id(to))],
] as const;

describe('moves whose hooks change the tree', () => {
  it.each(['moveNode', 'moveNodes', 'unregister'] as const)(
    'applies nested %s departures after their enclosing hook state',
    (operation) => {
      const store = new Store();
      for (const name of ['src', 'dst']) box(store, name);
      for (const name of ['a', 'b']) pane(store, name, 'src');
      const state = { held: [id('a'), id('b')] };
      store.setContainerState(id('src'), state);
      const host = new ContainerHost(
        store,
        id('src'),
        new Map([
          [
            'strip',
            {
              ...stripStrategy,
              depart(child: NodeId, before: typeof state) {
                if (child === id('a')) {
                  if (operation === 'unregister') store.unregisterNode(id('b'));
                  else if (operation === 'moveNodes') store.moveNodes([id('b')], id('dst'));
                  else store.moveNode(id('b'), id('dst'));
                }
                return { held: before.held.filter((member) => member !== child) };
              },
            } as unknown as AnyStrategy,
          ],
        ]),
      );
      store.moveNode(id('a'), id('dst'));

      expect(store.truth.getContainerState(id('src'))).toEqual({ held: [] });
      host.destroy();
    },
  );

  it('tells the source of a nested departure before its pane ID is reused there', () => {
    const store = new Store();
    for (const name of ['src', 'dst']) box(store, name);
    for (const name of ['a', 'b']) pane(store, name, 'src');
    type Held = { held: NodeId[] };
    store.setContainerState(id('src'), { held: [id('a'), id('b')] });
    const host = new ContainerHost(
      store,
      id('src'),
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            depart(child: NodeId, state: Held) {
              if (child === id('a')) {
                store.moveNode(id('b'), id('dst'));
                store.unregisterNode(id('b'));
                pane(store, 'b', 'src');
                store.setContainerState(id('src'), { held: [id('b')] });
                return state;
              }
              return { held: state.held.filter((member) => member !== child) };
            },
          } as unknown as AnyStrategy,
        ],
      ]),
    );
    store.moveNode(id('a'), id('dst'));

    expect(store.truth.getContainerState(id('src'))).toEqual({ held: [id('b')] });
    host.destroy();
  });

  it('rolls back a repeated landing redirect and accepts another move', () => {
    const store = new Store();
    for (const name of ['src', 'dst', 'staging']) box(store, name);
    pane(store, 'a', 'src');
    let redirects = 0;
    const host = new ContainerHost(
      store,
      id('dst'),
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            land({ state }: { state: unknown }) {
              if (++redirects <= RESPONSE_LIMIT + 2) {
                store.moveNode(id('a'), id('staging'));
                store.moveNode(id('a'), id('dst'));
              }
              return state;
            },
          } as AnyStrategy,
        ],
      ]),
    );
    const events = recordEvents(store, 'node.moved');
    const before = serialize(store);

    expect(() => store.moveNode(id('a'), id('dst'))).toThrow(/container hooks.*kept responding/);
    expect(serialize(store)).toEqual(before);
    expect(events.log).toEqual([]);
    host.destroy();
    store.moveNode(id('a'), id('dst'));
    expect(parentOf(store, 'a')).toBe('dst');
  });

  it.each(moves)(
    'keeps an emptied auto-prune group in an arrange-locked parent after %s',
    (_name, move) => {
      const store = new Store();
      box(store, 'root');
      box(store, 'src', 'root', { autoPrune: true });
      box(store, 'dst');
      pane(store, 'a', 'src');
      store.setLock(id('root'), { arrange: true });

      move(store, 'a', 'dst');

      expect(childrenOf(store, 'root')).toEqual([id('src')]);
      expect(childrenOf(store, 'src')).toEqual([]);
      expect(parentOf(store, 'a')).toBe('dst');
    },
  );

  it.each(moves)('lands only the current visit after a round trip through %s', (_name, move) => {
    const store = new Store();
    for (const name of ['src', 'dst', 'other']) box(store, name);
    pane(store, 'a', 'src');
    const land = vi.fn(({ state }: { state: unknown }) => state);
    new ContainerHost(
      store,
      id('dst'),
      new Map([['strip', { ...stripStrategy, land } as AnyStrategy]]),
    );
    onDepart(store, 'src', 'a', () => {
      store.moveNode(id('a'), id('other'));
      store.moveNode(id('a'), id('dst'));
    });

    move(store, 'a', 'dst');

    expect(parentOf(store, 'a')).toBe('dst');
    expect(land).toHaveBeenCalledTimes(1);
  });
  it.each(moves)('keeps a group when %s returns its only child', (_name, move) => {
    const store = new Store();
    box(store, 'root');
    box(store, 'src', 'root', { autoUnsplit: true });
    box(store, 'dst');
    pane(store, 'a', 'src');
    onDepart(store, 'src', 'a', () => store.moveNode(id('a'), id('src')));

    move(store, 'a', 'dst');

    expect(parentOf(store, 'a')).toBe('src');
  });
  it.each(moves)('keeps a tab selected by a departure hook during %s', (_name, move) => {
    const store = new Store();
    box(store, 'src', undefined, { strategyId: 'stack', config: { fallback: 'next' } });
    box(store, 'dst');
    pane(store, 'a', 'src');
    pane(store, 'b', 'src');
    store.setActiveChild(id('src'), id('a'));
    onDepart(
      store,
      'src',
      'a',
      () => {
        pane(store, 'c', 'src');
        store.setActiveChild(id('src'), id('c'));
      },
      stackStrategy,
    );

    move(store, 'a', 'dst');

    expect(activeOf(store, 'src')).toBe('c');
  });
  it.each(moves)('shows the arrival when %s also promotes a stack slot', (_name, move) => {
    const store = new Store();
    box(store, 'stack', undefined, { strategyId: 'stack', config: { show: 'dropped' } });
    box(store, 'group', 'stack', { autoUnsplit: true });
    pane(store, 'a', 'group');
    pane(store, 'b', 'group');
    new ContainerHost(store, id('stack'), new Map([['stack', stackStrategy as AnyStrategy]]));
    store.setActiveChild(id('stack'), id('group'));

    move(store, 'a', 'stack');

    expect(activeOf(store, 'stack')).toBe('a');
  });
});

describe('a removal whose departure hook changes the tree', () => {
  it.each(['move', 'remove', 'replace'] as const)(
    'rehomes only the panes still in the container after a hook takes one: %s',
    (how) => {
      const store = new Store();
      for (const name of ['main', 'home', 'elsewhere']) box(store, name);
      box(store, 'group', 'main');
      for (const name of ['owned', 'taken', 'kept']) pane(store, name, 'group');
      const replacement = createNode({ id: id('taken'), parentId: id('elsewhere') });
      onDepart(store, 'group', 'owned', () => {
        if (how === 'move') store.moveNode(id('taken'), id('elsewhere'));
        else store.unregisterNode(id('taken'));
        if (how === 'replace') store.registerNode(replacement);
      });

      store.unregisterNode(id('group'), {
        rehome: id('home'),
        [DESTROY_BEFORE_REHOME]: [id('owned')],
      } as BindingRehomeOptions);

      expect(childrenOf(store, 'home')).toEqual(['kept']);
      expect(childrenOf(store, 'elsewhere')).toEqual(how === 'remove' ? [] : ['taken']);
      expect(store.truth.getNode(id('group'))).toBeUndefined();
    },
  );

  it.each([undefined, 'home'])(
    'reports and settles the parent the root was in when it went (rehome: %s)',
    (rehome) => {
      const store = new Store();
      for (const name of ['main', 'home']) box(store, name);
      box(store, 'from', 'main', { autoPrune: true });
      box(store, 'to', 'main', { autoPrune: true });
      box(store, 'group', 'from');
      pane(store, 'a', 'group');
      onDepart(store, 'group', 'a', () => store.moveNode(id('group'), id('to')));
      const parents: unknown[] = [];
      store.events.on('node.unregistered', (payload) => {
        if (payload.id === 'group') parents.push(parentBeforeRemoval(payload));
      });

      store.unregisterNode(id('group'), rehome === undefined ? {} : { rehome: id(rehome) });

      expect(parents).toEqual(['to']);
      expect(childrenOf(store, 'main')).toEqual([]);
    },
  );

  it('settles the new parent later when its coalescence is deferred', () => {
    const store = new Store();
    box(store, 'main');
    box(store, 'from', 'main');
    box(store, 'to', 'main', { autoPrune: true });
    box(store, 'group', 'from');
    pane(store, 'a', 'group');
    onDepart(store, 'group', 'a', () => store.moveNode(id('group'), id('to')));
    let later: (() => void) | undefined;

    store.unregisterNode(id('group'), {
      [DEFER_PARENT_COALESCENCE]: (coalesce) => {
        later = coalesce;
      },
    } as BindingRehomeOptions);
    expect(childrenOf(store, 'main')).toEqual(['from', 'to']);
    later?.();

    expect(childrenOf(store, 'main')).toEqual(['from']);
  });

  it('has the stack its hook moved the root into choose another tab', () => {
    const store = new Store();
    box(store, 'main');
    box(store, 'stack', 'main', { strategyId: 'stack', config: { fallback: 'prev' } });
    for (const name of ['x', 'y', 'z']) pane(store, name, 'stack');
    box(store, 'group', 'main');
    pane(store, 'a', 'group');
    onDepart(store, 'group', 'a', () => {
      store.moveNode(id('group'), id('stack'), 2);
      store.setActiveChild(id('stack'), id('group'));
    });

    store.unregisterNode(id('group'));

    expect(activeOf(store, 'stack')).toBe('y');
  });
});

describe('a cascade whose departure hook changes what is left in the branch', () => {
  /** `group`, in `main`, holds `a`, `b` and `inner`, which holds `c`. */
  function cascade(focused: string, hook: (store: Store) => void) {
    const store = new Store();
    for (const name of ['main', 'away']) box(store, name);
    box(store, 'group', 'main');
    pane(store, 'beside', 'main');
    for (const name of ['a', 'b']) pane(store, name, 'group');
    box(store, 'inner', 'group');
    pane(store, 'c', 'inner');
    store.focusNode(id(focused));
    onDepart(store, 'group', 'a', () => hook(store));
    return { store, successors: recordEvents(store, 'focus.successor') };
  }

  it.each([
    ['itself', 'b', 'b'],
    ['in its group', 'c', 'inner'],
  ])('keeps focus on a pane moved out %s', (_how, focused, moved) => {
    const { store, successors } = cascade(focused, (s) => s.moveNode(id(moved), id('away')));

    store.unregisterNode(id('group'));

    expect(store.focusedId).toBe(focused);
    expect(store.truth.getNode(id(focused))?.focus?.state).toBe('focused');
    expect(successors.log).toEqual([]);
  });

  it.each([
    ['a', 'b'],
    ['b', 'c'],
    ['c', 'b'],
  ])('hands focus on once from %s when another pane is moved out', (focused, moved) => {
    const { store, successors } = cascade(focused, (s) => s.moveNode(id(moved), id('away')));

    store.unregisterNode(id('group'));

    expect(store.focusedId).toBe('beside');
    expect(successors.of('focus.successor')).toEqual([
      { from: focused, to: 'beside', reason: 'destroyed' },
    ]);
  });

  it('focuses the tab that takes the place of the stack’s active one', () => {
    const { store } = cascade('b', (s) => s.moveNode(id('c'), id('away')));
    const config = { activeId: 'group', fallback: 'next' };
    box(store, 'stack', 'main', { strategyId: 'stack', config });
    store.moveNode(id('group'), id('stack'));
    for (const name of ['x', 'y']) pane(store, name, 'stack');
    store.setActiveChild(id('stack'), id('group'));
    store.focusNode(id('b'));

    store.unregisterNode(id('group'));

    expect(activeOf(store, 'stack')).toBe('x');
    expect(store.focusedId).toBe('x');
  });

  it.each(['b', 'c', 'inner', 'group'])(
    'refuses once a hook has locked %s, and undoes it',
    (locked) => {
      const lock = (s: Store) => s.setLock(id(locked), { destroy: true });
      const { store } = cascade('beside', lock);

      expect(() => store.unregisterNode(id('group'))).toThrow(LockedError);
      expect(childrenOf(store, 'group')).toEqual(['a', 'b', 'inner']);
      expect(store.truth.getNode(id('a'))?.lifecycle.state).toBe('visible');

      store.withLocksSuspended(() => store.unregisterNode(id('group')));
      expect(store.truth.getNode(id('group'))).toBeUndefined();
    },
  );

  it('takes a branch whose locked pane a hook moved out, and any branch by force', () => {
    const { store } = cascade('beside', (s) => {
      s.setLock(id('b'), { destroy: true });
      s.moveNode(id('b'), id('away'));
    });
    store.unregisterNode(id('group'));
    expect(childrenOf(store, 'away')).toEqual(['b']);

    const forced = cascade('beside', (s) => s.setLock(id('b'), { destroy: true })).store;
    forced.unregisterNode(id('group'), { force: true });
    expect(childrenOf(forced, 'main')).toEqual(['beside']);
  });
});

describe.each(moves)('a %s whose departure hook changes the tree', (_name, move) => {
  it('falls back from the tab drawn before a hook hides a sibling', () => {
    const store = new Store();
    box(store, 'stack', undefined, {
      strategyId: 'stack',
      config: { activeId: 'a', fallback: 'next' },
    });
    box(store, 'away');
    for (const name of ['b', 'c', 'a', 'd']) pane(store, name, 'stack');
    onDepart(store, 'stack', 'a', () => store.hideNode(id('b')), stackStrategy);

    move(store, 'a', 'away');

    expect(activeOf(store, 'stack')).toBe('d');
  });

  it.each([false, true])(
    'selects deferred landings in order (explicit selection: %s)',
    (explicit) => {
      const store = new Store();
      box(store, 'stack', undefined, {
        strategyId: 'stack',
        config: { activeId: 'a', show: 'dropped' },
      });
      box(store, 'away');
      for (const name of ['a', 'out']) pane(store, name, 'stack');
      for (const name of ['b', 'c']) pane(store, name, 'away');
      store.setMeta(id('a'), { ready: true });
      store.setMeta(id('out'), { ready: true });
      store.setContainerState(id('stack'), {});
      const strategy = {
        ...stackStrategy,
        depart(_child: NodeId, state: unknown) {
          move(store, 'b', 'stack');
          move(store, 'c', 'stack');
          if (explicit) store.setActiveChild(id('stack'), id('a'));
          return state;
        },
        land({ ids, state }: { ids: NodeId[]; state: unknown }) {
          for (const child of ids) store.setMeta(child, { ready: true });
          return state;
        },
      } as AnyStrategy;
      const host = new ContainerHost(store, id('stack'), new Map([['stack', strategy]]), {
        includeChild: (child) => child.meta?.ready === true,
      });
      host.setViewport({ w: 500, h: 400 });

      move(store, 'out', 'away');

      expect(activeOf(store, 'stack')).toBe(explicit ? 'a' : 'c');
      host.destroy();
    },
  );

  it('keeps the tab selected when the hook puts it back', () => {
    const store = new Store();
    for (const name of ['main', 'away']) box(store, name);
    const config = { activeId: 'a', fallback: 'next' };
    box(store, 'stack', 'main', { strategyId: 'stack', config });
    for (const name of ['a', 'b']) pane(store, name, 'stack');
    onDepart(store, 'stack', 'a', () => store.moveNode(id('a'), id('stack')), stackStrategy);
    const changed = recordEvents(store, 'container.configChanged');

    move(store, 'a', 'away');

    expect(childrenOf(store, 'stack')).toEqual(['b', 'a']);
    expect(activeOf(store, 'stack')).toBe('a');
    expect(changed.log).toEqual([]);
  });

  it.each([
    ['empty autoPrune', { autoPrune: true }, []],
    ['one-pane autoUnsplit', { autoUnsplit: true }, ['fresh']],
  ] as const)(
    'leaves alone an %s container its hook registers in place of the source',
    (_kind, flags, children) => {
      const store = new Store();
      for (const name of ['main', 'away']) box(store, name);
      box(store, 'group', 'main', flags);
      pane(store, 'a', 'group');
      onDepart(store, 'group', 'a', () => {
        store.unregisterNode(id('group'));
        box(store, 'group', 'main', flags);
        for (const child of children) pane(store, child, 'group');
      });

      move(store, 'a', 'away');

      expect(childrenOf(store, 'main')).toEqual(['group']);
      expect(childrenOf(store, 'group')).toEqual(children);
    },
  );
});

describe('a coalescence whose hook changes the tree', () => {
  it.each(moves)(
    'prunes a container emptied after a hook moved its child in, by %s',
    (_n, move) => {
      const store = new Store();
      for (const name of ['main', 'away']) box(store, name);
      for (const name of ['q', 'g']) box(store, name, 'main', { autoPrune: true });
      box(store, 'p', 'g', { autoPrune: true });
      pane(store, 'a', 'p');
      onDepart(store, 'g', 'p', () => store.moveNode(id('g'), id('q')));

      move(store, 'a', 'away');

      expect(childrenOf(store, 'main')).toEqual([]);
    },
  );

  /** `p` holds the pane `y` and the group `g`, which holds `a` and `b`. */
  function nested(onLand: (store: Store) => void) {
    const store = new Store();
    for (const name of ['main', 'away']) box(store, name);
    box(store, 'p', 'main', { autoUnsplit: true });
    box(store, 'g', 'p', { autoUnsplit: true });
    pane(store, 'y', 'p');
    for (const name of ['a', 'b']) pane(store, name, 'g');
    const strategy = {
      ...(stripStrategy as AnyStrategy),
      land: ({ ids, state }: { ids: NodeId[]; state: unknown }) => {
        if (ids.includes(id('b'))) onLand(store);
        return state;
      },
    } as AnyStrategy;
    new ContainerHost(store, id('p'), new Map([['strip', strategy]]));
    return store;
  }

  const removals = [['unregisterNode', (s: Store) => s.unregisterNode(id('a'))]] as const;
  const leaves = [
    ...removals,
    ...moves.map(([name, move]) => [name, (s: Store) => move(s, 'a', 'away')] as const),
  ];

  it.each(leaves)(
    'unsplits the outer group too when a hook removes its other pane, by %s',
    (_n, leave) => {
      const store = nested((s) => s.unregisterNode(id('y')));
      leave(store);
      expect(childrenOf(store, 'main')).toEqual(['b']);
    },
  );

  it('unsplits the outer group too when a hook moves its other pane out', () => {
    const store = nested((s) => s.moveNode(id('y'), id('away')));
    store.unregisterNode(id('a'));
    expect(childrenOf(store, 'main')).toEqual(['b']);
  });

  it('leaves the outer group alone when the hook that removed its other pane threw', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = nested((s) => {
      s.unregisterNode(id('y'));
      throw new Error('land');
    });
    store.unregisterNode(id('a'));
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
    expect(childrenOf(store, 'main')).toEqual(['p']);
    expect(childrenOf(store, 'p')).toEqual(['b', 'y']);
  });
});

describe('a batch whose departure hook puts a later pane back', () => {
  type Held = { held: readonly NodeId[] };

  /** `from` holds `a` and `b` in its state, and `hook` runs as `a` leaves. */
  function batch(hook: (store: Store) => void) {
    const store = new Store();
    for (const name of ['from', 'to', 'onward']) box(store, name);
    for (const name of ['a', 'b']) pane(store, name, 'from');
    store.setContainerState(id('from'), { held: [id('a'), id('b')] });
    const departed: NodeId[] = [];
    const strategy = {
      ...(stripStrategy as AnyStrategy),
      depart: (child: NodeId, state: Held) => {
        departed.push(child);
        if (child !== 'a') return { held: state.held.filter((held) => held !== child) };
        store.setContainerState(id('from'), { held: state.held.filter((held) => held !== child) });
        hook(store);
        return state;
      },
      land: ({ ids, state }: { ids: NodeId[]; state: Held }) => ({ held: [...state.held, ...ids] }),
    } as unknown as AnyStrategy;
    new ContainerHost(store, id('from'), new Map([['strip', strategy]]));
    store.moveNodes([id('a'), id('b')], id('to'));
    const { held } = store.truth.getContainerState(id('from')) as Held;
    return { store, departed, held };
  }

  it('tells the source it left before it lands there again', () => {
    const { store, departed, held } = batch((s) => s.moveNode(id('b'), id('from')));
    expect(departed).toEqual(['a', 'b']);
    expect(held).toEqual(['b']);
    expect(childrenOf(store, 'from')).toEqual(['b']);
  });

  it('tells the source each time it leaves', () => {
    const { store, departed, held } = batch((s) => {
      s.moveNodes([id('b')], id('from'));
      s.moveNodes([id('b')], id('onward'));
    });
    expect(departed).toEqual(['a', 'b', 'b']);
    expect(held).toEqual([]);
    expect(childrenOf(store, 'onward')).toEqual(['b']);
  });

  it('tells the source before another pane is registered there under its id', () => {
    const { departed, held } = batch((s) => {
      s.unregisterNode(id('b'));
      pane(s, 'b', 'from');
      s.setContainerState(id('from'), { held: [id('b')] });
    });
    expect(departed).toEqual(['a', 'b']);
    expect(held).toEqual(['b']);
  });

  it('still tells the source in its turn when the hook that put it back threw', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { store, departed, held } = batch((s) => {
      s.moveNode(id('b'), id('from'));
      throw new Error('depart');
    });
    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
    expect(departed).toEqual(['a', 'b']);
    expect(held).toEqual(['a']);
    expect(childrenOf(store, 'to')).toEqual(['a', 'b']);
  });
});

describe('a wrap invalidated by a departure hook', () => {
  const newCases = (['start', 'end', 'stack', 'wrapped'] as const).flatMap((kind) =>
    (['move-wrapper', 'destroy-source', 'destroy-target', 'destroy-wrapper'] as const).map(
      (change) => [kind, change] as const,
    ),
  );
  it.each([
    ['start', 'move-target'],
    ['end', 'move-target'],
    ['end', 'replace-target'],
    ['stack', 'move-target'],
    ['end', 'move-source'],
    ['wrapped', 'destroy-source-group'],
    ['wrapped', 'move-source-group'],
    ...newCases,
  ] as const)('rolls back %s when a hook can %s', (kind, change) => {
    const store = new Store();
    for (const row of ['from', 'onto', 'elsewhere']) box(store, row);
    pane(store, 'source', 'from');
    pane(store, 'target', 'onto');
    onDepart(store, 'from', 'source', () => {
      if (change === 'replace-target') {
        store.unregisterNode(id('target'));
        pane(store, 'target', 'elsewhere');
      } else if (change.startsWith('destroy-')) {
        store.truth.getNode(id(change.slice(8)))?.lifecycle.send('destroy');
      } else if (change === 'move-wrapper' || change === 'move-source-group') {
        store.moveNode(id(change.slice(5)), id('elsewhere'));
      } else {
        store.moveNode(id(change === 'move-source' ? 'source' : 'target'), id('elsewhere'));
        store.setLock(id('elsewhere'), { dragOut: true });
      }
    });
    const before = serialize(store);
    const wrap = () =>
      kind === 'stack'
        ? store.stackNodes(id('source'), id('target'), { id: id('wrapper') })
        : store.splitInto(id('source'), id('target'), {
            id: id('wrapper'),
            axis: 'x',
            edge: kind === 'wrapped' ? 'start' : kind,
            ...(kind === 'wrapped'
              ? {
                  [SPLIT_SOURCE_WRAPPER]: {
                    id: id('source-group'),
                    strategyId: 'strip',
                    hints: {},
                  },
                }
              : {}),
          });
    expect(wrap).toThrow(expect.objectContaining({ code: 'wrap-target-moved' }));
    expect(serialize(store)).toEqual(before);
  });
  it('allows auto-unsplit to promote the filled wrapper into its grandparent', () => {
    const store = new Store();
    box(store, 'root');
    box(store, 'onto', 'root', { autoUnsplit: true });
    pane(store, 'source', 'onto');
    pane(store, 'target', 'onto');
    store.splitInto(id('source'), id('target'), { id: id('wrapper'), axis: 'x', edge: 'start' });
    expect(childrenOf(store, 'root')).toEqual(['wrapper']);
    expect(childrenOf(store, 'wrapper')).toEqual(['source', 'target']);
  });
});

describe('a slot whose heir a landing hook replaces under its id', () => {
  /** `outer` holds `x`, `y` and a pinned `group` of `a`, and `hook` runs as something lands there. */
  function pinned(hook: (store: Store) => void) {
    const store = new Store();
    box(store, 'outer');
    box(store, 'group', 'outer', { autoUnsplit: true });
    for (const name of ['x', 'y']) pane(store, name, 'outer');
    pane(store, 'a', 'group');
    store.setPinned(id('group'), 0);
    let ran = false;
    const strategy = {
      ...(stripStrategy as AnyStrategy),
      land: ({ state }: { state: unknown }) => {
        if (!ran) hook(store);
        ran = true;
        return state;
      },
    } as AnyStrategy;
    new ContainerHost(store, id('outer'), new Map([['strip', strategy]]));
    return store;
  }

  it('leaves a new pane at its own index, unpinned', () => {
    const store = pinned((s) => {
      s.unregisterNode(id('a'));
      pane(s, 'a', 'outer');
    });
    store.unsplit(id('group'));
    expect(childrenOf(store, 'outer')).toEqual(['x', 'y', 'a']);
    expect(store.truth.getPinnedIndex(id('a'))).toBeNull();
  });

  it('leaves a new group in the outer container alone', () => {
    const store = pinned((s) => {
      s.unregisterNode(id('group'));
      box(s, 'group', 'outer');
    });
    store.unsplit(id('group'));
    expect(childrenOf(store, 'outer')).toEqual(['a', 'x', 'y', 'group']);
    expect(store.truth.getPinnedIndex(id('a'))).toBe(0);
  });
});

it.each(['redirected', 'destroyed'] as const)(
  'does not place a floated pane %s by its hook',
  (outcome) => {
    const store = new Store();
    box(store, 'main');
    box(store, 'desk', undefined, { strategyId: 'floating' });
    store.setContainerState(id('desk'), { kept: true });
    box(store, 'group', 'desk');
    for (const name of ['a', 'b']) pane(store, name, 'group');
    onDepart(store, 'group', 'a', () => {
      if (outcome === 'redirected') store.moveNode(id('a'), id('main'));
      else store.truth.getNode(id('a'))!.lifecycle.send('destroy');
    });
    const floating = floatingStrategy(stripStrategy) as unknown as AnyStrategy;
    new ContainerHost(store, id('desk'), new Map([['floating', floating]])).setViewport({
      w: 400,
      h: 300,
    });
    const before = store.truth.getContainerState(id('desk'));

    floatNode(store, floating, id('a'), id('desk'), { at: { x: 20, y: 30 } });

    if (outcome === 'redirected') expect(parentOf(store, 'a')).toBe('main');
    else expect(store.truth.getNode(id('a'))!.lifecycle.state).toBe('destroyed');
    expect(store.truth.getPlacement(id('a'))).toEqual({});
    expect(store.truth.getContainerState(id('desk'))).toBe(before);
  },
);

it('rolls back rehome when a landing hook puts its destination in the departing branch', () => {
  const store = new Store();
  box(store, 'root');
  box(store, 'src', 'root');
  box(store, 'dst', 'root');
  pane(store, 'a', 'src');
  const land: NonNullable<AnyStrategy['land']> = ({ state }) => {
    store.moveNode(id('dst'), id('src'));
    return state;
  };
  new ContainerHost(
    store,
    id('dst'),
    new Map([['strip', { ...stripStrategy, land } as AnyStrategy]]),
  );

  expect(() => store.unregisterNode(id('src'), { rehome: id('dst') })).toThrow(CycleError);
  expect(parentOf(store, 'dst')).toBe('root');
  expect(parentOf(store, 'a')).toBe('src');
});

it('rolls back a float when a departure hook disables the destination strategy', () => {
  const store = new Store();
  box(store, 'src');
  box(store, 'dst', undefined, { strategyId: 'floating' });
  pane(store, 'a', 'src');
  onDepart(store, 'src', 'a', () => store.setHints(id('dst'), { render: 'flow' }));
  const floating = floatingStrategy(stripStrategy) as unknown as AnyStrategy;
  new ContainerHost(store, id('dst'), new Map([['floating', floating]])).setViewport({
    w: 400,
    h: 300,
  });

  expect(() => floatNode(store, floating, id('a'), id('dst'), { at: { x: 20, y: 30 } })).toThrow(
    /left floating/,
  );
  expect(parentOf(store, 'a')).toBe('src');
  expect(store.truth.getNode(id('dst'))?.hints?.render).toBeUndefined();
});

it('does not pass departure geometry from a replaced strategy to its successor', () => {
  const store = new Store();
  box(store, 'src');
  box(store, 'dst');
  pane(store, 'a', 'src');
  pane(store, 'b', 'src');
  store.setContainerState(id('src'), {});
  const depart = vi.fn((_id, state: unknown) => state);
  const first: AnyStrategy = {
    ...(stripStrategy as AnyStrategy),
    depart(_id, state) {
      store.setStrategy(id('src'), 'next');
      store.setContainerState(id('src'), {});
      return state;
    },
  };
  new ContainerHost(
    store,
    id('src'),
    new Map([
      ['strip', first],
      ['next', { ...(stripStrategy as AnyStrategy), depart }],
    ]),
  ).setViewport({ w: 400, h: 300 });

  store.moveNodes([id('a'), id('b')], id('dst'));

  expect(depart).toHaveBeenCalledWith('b', {}, undefined);
});

it.each(moves)(
  'lands a pane returned by its own %s departure after writing strategy state',
  (_name, move) => {
    const store = new Store();
    box(store, 'src');
    box(store, 'dst');
    pane(store, 'a', 'src');
    store.setContainerState(id('src'), ['a']);
    const strategy: AnyStrategy = {
      ...(stripStrategy as AnyStrategy),
      land: ({ ids, state }) => [...(state as string[]), ...ids],
      depart: (departing, state) => {
        store.moveNode(id('a'), id('src'));
        return (state as string[]).filter((item) => item !== departing);
      },
    };
    new ContainerHost(store, id('src'), new Map([['strip', strategy as AnyStrategy]]));

    move(store, 'a', 'dst');

    expect(store.truth.getContainerState(id('src'))).toEqual(['a']);
  },
);

it('allows a replacement pane to take focus during its predecessor’s removal', () => {
  const store = new Store();
  box(store, 'root');
  pane(store, 'a', 'root');
  onDepart(store, 'root', 'a', () => {
    store.unregisterNode(id('a'));
    pane(store, 'a', 'root');
    store.focusNode(id('a'));
  });

  store.unregisterNode(id('a'));

  expect(store.focusedId).toBe('a');
});

it('leaves surviving panes in a replacement source during binding rehome', () => {
  const store = new Store();
  for (const name of ['root', 'home', 'other']) box(store, name);
  box(store, 'group', 'root');
  pane(store, 'owned', 'group');
  pane(store, 'kept', 'group');
  onDepart(store, 'group', 'owned', () => {
    store.moveNode(id('kept'), id('other'));
    store.unregisterNode(id('group'));
    box(store, 'group', 'root');
    store.moveNode(id('kept'), id('group'));
  });

  store.unregisterNode(id('group'), {
    rehome: id('home'),
    [DESTROY_BEFORE_REHOME]: [id('owned')],
  } as BindingRehomeOptions);

  expect(childrenOf(store, 'group')).toEqual(['kept']);
  expect(childrenOf(store, 'home')).toEqual([]);
});

it('falls back after a child hook reselects the departing group', () => {
  const store = new Store();
  box(store, 'stack', undefined, { strategyId: 'stack', config: { fallback: 'prev' } });
  for (const name of ['x', 'y']) pane(store, name, 'stack');
  box(store, 'group', 'stack');
  pane(store, 'a', 'group');
  pane(store, 'z', 'stack');
  store.setActiveChild(id('stack'), id('group'));
  store.focusNode(id('a'));
  onDepart(store, 'group', 'a', () => store.setActiveChild(id('stack'), id('group')));

  store.unregisterNode(id('group'));

  expect(activeOf(store, 'stack')).toBe('y');
  expect(store.focusedId).toBe('y');
});

it('chooses focus after a departure hook refills the active group', () => {
  const store = new Store();
  box(store, 'stack', undefined, { strategyId: 'stack', config: { fallback: 'next' } });
  box(store, 'group', 'stack', { autoPrune: true });
  pane(store, 'a', 'group');
  pane(store, 'b', 'stack');
  store.setActiveChild(id('stack'), id('group'));
  store.focusNode(id('a'));
  onDepart(store, 'group', 'a', () => pane(store, 'replacement', 'group'));

  store.unregisterNode(id('a'));

  expect(store.focusedId).toBe('replacement');
  expect(activeOf(store, 'stack')).toBe('group');
});

it.each([true, false])(
  'renames a focused departing group only when it really unsplits (refilled=%s)',
  (refilled) => {
    const store = new Store();
    box(store, 'root');
    box(store, 'group', 'root', { autoUnsplit: true });
    pane(store, 'a', 'group');
    pane(store, 'b', 'group');
    const renameChild = vi.fn(() => {
      throw new Error('rename refused');
    });
    const host = new ContainerHost(
      store,
      id('root'),
      new Map([['strip', { ...stripStrategy, renameChild } as never]]),
    );
    host.setViewport({ w: 400, h: 300 });
    store.focusNode(id('a'));
    if (refilled) onDepart(store, 'group', 'a', () => pane(store, 'replacement', 'group'));

    if (refilled) {
      store.unregisterNode(id('a'));
      expect(childrenOf(store, 'group')).toEqual(['b', 'replacement']);
      expect(renameChild).not.toHaveBeenCalled();
    } else {
      expect(() => store.unregisterNode(id('a'))).toThrow('rename refused');
      expect(childrenOf(store, 'group')).toEqual(['a', 'b']);
      expect(store.truth.focusedId).toBe(id('a'));
    }
    host.destroy();
  },
);

it.each(['close', 'hide'] as const)(
  'can %s a focused stack tab when its host filter throws',
  (action) => {
    const store = new Store();
    box(store, 'stack', undefined, { strategyId: 'stack', config: { fallback: 'next' } });
    pane(store, 'a', 'stack');
    pane(store, 'b', 'stack');
    let missing = false;
    const host = new ContainerHost(
      store,
      id('stack'),
      new Map([['stack', stackStrategy as never]]),
      {
        includeChild: (child) => {
          if (missing && child.id === id('a')) throw new Error('model entry removed');
          return true;
        },
      },
    );
    host.setViewport({ w: 400, h: 300 });
    store.setActiveChild(id('stack'), id('a'));
    store.focusNode(id('a'));
    missing = true;
    if (action === 'close') store.unregisterNode(id('a'));
    else store.hideNode(id('a'));
    expect(store.truth.focusedId).toBe(id('b'));
    host.destroy();
  },
);

it('honors the policy when a departure hook saves the auto-prune parent', () => {
  const store = new Store({ successorPolicy: () => id('group') });
  box(store, 'root');
  store.registerNode(
    createNode({
      id: id('group'),
      parentId: id('root'),
      focus: true,
      container: { strategyId: 'strip', config: {}, autoPrune: true },
    }),
  );
  store.showNode(id('group'));
  pane(store, 'a', 'group');
  store.focusNode(id('a'));
  onDepart(store, 'group', 'a', () => store.setLock(id('group'), { destroy: true }));

  store.unregisterNode(id('a'));

  expect(store.focusedId).toBe('group');
});

it.each(['autoPrune', 'autoUnsplit'] as const)(
  'settles escaped %s groups after the cascade',
  (flag) => {
    const store = new Store();
    box(store, 'root');
    box(store, 'away');
    box(store, 'group', 'root', { [flag]: true });
    pane(store, 'a', 'group');
    if (flag === 'autoUnsplit') pane(store, 'b', 'group');
    onDepart(store, 'group', 'a', () => store.moveNode(id('group'), id('away')));

    store.unregisterNode(id('root'));

    expect(childrenOf(store, 'away')).toEqual(flag === 'autoUnsplit' ? ['b'] : []);
  },
);

it('clears remembered focus from an ancestor when a hook removes the intermediate group', () => {
  const store = new Store();
  box(store, 'root');
  box(store, 'group', 'root');
  pane(store, 'a', 'group');
  store.focusNode(id('a'));
  store.blurAll();
  onDepart(store, 'group', 'a', () => store.unregisterNode(id('group')));

  store.unregisterNode(id('a'));

  expect(store.truth.getNode(id('root'))?.container?.lastFocusedId).toBeUndefined();
});

it('captures departure geometry before a raw destroy changes the layout', () => {
  const store = new Store();
  box(store, 'root');
  pane(store, 'a', 'root');
  store.setContainerState(id('root'), {});
  const depart = vi.fn((_id, state: unknown) => state);
  new ContainerHost(
    store,
    id('root'),
    new Map([['strip', { ...stripStrategy, depart } as AnyStrategy]]),
  ).setViewport({ w: 400, h: 300 });

  store.truth.getNode(id('a'))!.lifecycle.send('destroy');

  expect(depart).toHaveBeenCalledWith(
    'a',
    {},
    expect.objectContaining({
      items: expect.arrayContaining([expect.objectContaining({ id: 'a' })]),
    }),
  );
});

it('hands focus to the only visible grid pane after overlapping removals', () => {
  const store = new Store();
  box(store, 'grid', undefined, { strategyId: 'grid', config: { maxItems: 1 } });
  box(store, 'group', 'grid');
  pane(store, 'a', 'group');
  pane(store, 'b', 'grid');
  pane(store, 'c', 'grid');
  new ContainerHost(
    store,
    id('grid'),
    new Map([['grid', gridStrategy as AnyStrategy]]),
  ).setViewport({ w: 100, h: 100 });
  store.focusNode(id('a'));
  onDepart(store, 'group', 'a', () => store.unregisterNode(id('b')));

  store.unregisterNode(id('group'));

  expect(store.focusedId).toBe('c');
});

it.each(['own hook', 'later hook'] as const)('falls back in a stack rescued by its %s', (how) => {
  const store = new Store();
  box(store, 'root');
  box(store, 'away');
  box(store, 'stack', 'root', { strategyId: 'stack', config: { fallback: 'recent' } });
  pane(store, 'b', 'stack');
  box(store, 'later', 'stack');
  pane(store, 'a', 'later');
  for (const name of ['c', 'd']) pane(store, name, 'stack');
  store.setActiveChild(id('stack'), id('d'));
  store.setActiveChild(id('stack'), id('b'));
  const rescue = () => store.moveNode(id('stack'), id('away'));
  if (how === 'own hook') onDepart(store, 'stack', 'b', rescue, stackStrategy);
  else onDepart(store, 'later', 'a', rescue);

  store.unregisterNode(id('root'));

  expect(activeOf(store, 'stack')).toBe('d');
});

it.each(['lock', 'move out', 'move into a stack'] as const)(
  'runs a successor’s placement control after teardown when it would %s the departing pane',
  (action) => {
    const store = new Store({ successorPolicy: () => id('next') });
    box(store, 'root');
    box(store, 'group', 'root');
    pane(store, 'a', 'group');
    box(store, 'stack', undefined, {
      strategyId: 'stack',
      config: { show: 'dropped', fallback: 'prev' },
    });
    for (const name of ['x', 'y', 'z']) pane(store, name, 'stack');
    box(store, 'desk', undefined, { strategyId: 'desktop', config: { raise: 'focus' } });
    for (const name of ['next', 'front']) {
      pane(store, name, 'desk');
      store.setHints(id(name), { preferredSize: { w: 80, h: 60 } });
    }
    const strategy = Object.fromEntries(Object.entries(desktopStrategy())) as AnyStrategy;
    const host = new ContainerHost(store, id('desk'), new Map([['desktop', strategy]]));
    host.setViewport({ w: 500, h: 400 });
    host.layout();
    let sawDeparting = false;
    const writes = vi.fn((placement: Record<string, unknown>) => {
      if (store.truth.getNode(id('a'))) {
        sawDeparting = true;
        if (action === 'lock') store.setLock(id('a'), { destroy: true });
        else store.moveNode(id('a'), id(action === 'move out' ? 'root' : 'stack'));
      }
      store.patchPlacement(id('next'), placement);
    });
    host.registerPlacementControl(id('next'), writes);
    store.focusNode(id('a'));

    store.unregisterNode(id(action === 'move into a stack' ? 'a' : 'group'));

    expect(writes).toHaveBeenCalled();
    expect(sawDeparting).toBe(false);
    expect(store.truth.getNode(id('a'))).toBeUndefined();
    expect(activeOf(store, 'stack')).not.toBe('a');
    expect(store.focusedId).toBe('next');
  },
);

it.each(['depart', 'land'] as const)(
  'applies another arrival after a reentrant %s hook returns state',
  (hook) => {
    const store = new Store();
    for (const name of ['src', 'dst']) box(store, name);
    pane(store, 'a', hook === 'depart' ? 'dst' : 'src');
    pane(store, 'b', 'src');
    store.setContainerState(id('dst'), hook === 'depart' ? ['a'] : []);
    const strategy: AnyStrategy = {
      ...(stripStrategy as AnyStrategy),
      depart: (departing, state) => {
        if (hook === 'depart') store.moveNode(id('b'), id('dst'));
        return (state as string[]).filter((item) => item !== departing);
      },
      land: ({ ids, state }) => {
        if (hook === 'land' && ids.includes(id('a'))) store.moveNode(id('b'), id('dst'));
        return [...(state as string[]), ...ids];
      },
    };
    new ContainerHost(store, id('dst'), new Map([['strip', strategy]]));

    if (hook === 'depart') store.unregisterNode(id('a'));
    else store.moveNode(id('a'), id('dst'));

    expect(store.truth.getContainerState(id('dst'))).toEqual(
      hook === 'depart' ? ['b'] : ['a', 'b'],
    );
  },
);

it.each([false, true])(
  'does not defer coalescence after rollback with an enclosing commit: %s',
  (nested) => {
    const store = new Store();
    box(store, 'from');
    box(store, 'to', undefined, { autoPrune: true });
    box(store, 'group', 'from');
    pane(store, 'a', 'group');
    onDepart(store, 'group', 'a', () => store.moveNode(id('group'), id('to')));
    const defer = vi.fn();
    const rollback = () =>
      store.transact(() => {
        store.unregisterNode(id('group'), {
          [DEFER_PARENT_COALESCENCE]: defer,
        } as BindingRehomeOptions);
        throw new Error('rollback');
      });
    if (nested) store.transact(() => expect(rollback).toThrow('rollback'));
    else expect(rollback).toThrow('rollback');
    expect(defer).not.toHaveBeenCalled();
    expect(parentOf(store, 'group')).toBe('from');
  },
);

it('registers a container from a rolled-back record without inheriting its children', () => {
  const store = new Store();
  box(store, 'from');
  pane(store, 'a', 'from');
  const target = createNode({ id: id('to'), container: { strategyId: 'strip', config: {} } });
  let saved = target;
  expect(() =>
    store.transact(() => {
      store.registerNode(target);
      store.moveNode(id('a'), id('to'));
      saved = store.truth.getNode(id('to'))!;
      throw new Error('rollback');
    }),
  ).toThrow('rollback');
  store.registerNode(saved);
  store.unregisterNode(id('to'));
  expect(parentOf(store, 'a')).toBe('from');
});

it('clears hidden focus before returning to a departure hook', () => {
  const store = new Store();
  box(store, 'root');
  pane(store, 'a', 'root');
  pane(store, 'b', 'root');
  store.focusNode(id('a'));
  let during: NodeId | null | undefined;
  onDepart(store, 'root', 'b', () => {
    store.hideNode(id('a'));
    during = store.truth.focusedId;
  });
  store.unregisterNode(id('b'));
  expect(during).toBeNull();
});

it('selects the next tab after a hook finishes unregistering the active tab', () => {
  const store = new Store();
  box(store, 'root', undefined, { strategyId: 'stack', config: { fallback: 'next' } });
  for (const name of ['a', 'b', 'c']) pane(store, name, 'root');
  store.setActiveChild(id('root'), id('b'));
  onDepart(store, 'root', 'b', () => store.unregisterNode(id('b')), stackStrategy);
  store.unregisterNode(id('b'));
  expect(activeOf(store, 'root')).toBe('c');
});

it.each(['hide', 'shift'] as const)(
  'uses the settled successor row after a hook can %s',
  (kind) => {
    const store = new Store();
    if (kind === 'shift') {
      box(store, 'root');
      for (const name of ['a', 'b', 'c', 'd']) pane(store, name, 'root');
      store.focusNode(id('b'));
      onDepart(store, 'root', 'b', () => store.unregisterNode(id('a')));
      store.unregisterNode(id('b'));
      expect(store.truth.focusedId).toBe('c');
      return;
    }
    box(store, 'root');
    pane(store, 'first', 'root');
    box(store, 'group', 'root');
    pane(store, 'a', 'group');
    pane(store, 'next', 'root');
    pane(store, 'trigger', 'root');
    store.focusNode(id('a'));
    if (kind === 'hide') {
      onDepart(store, 'root', 'trigger', () => store.hideNode(id('group')));
      store.unregisterNode(id('trigger'));
      expect(store.truth.focusedId).toBe('next');
    }
  },
);

it('focuses a surviving parent that loses its container capability during removal', () => {
  const store = new Store();
  for (const name of ['first', 'parent', 'next']) {
    store.registerNode(
      createNode({
        id: id(name),
        focus: true,
        ...(name === 'parent' ? { container: { strategyId: 'strip', config: {} } } : {}),
      }),
    );
    store.showNode(id(name));
  }
  pane(store, 'a', 'parent');
  store.focusNode(id('a'));
  onDepart(store, 'parent', 'a', () => store.removeContainer(id('parent')));

  store.unregisterNode(id('a'));

  expect(store.truth.focusedId).toBe('parent');
});

it('gives focus to the branch promoted out of a split when its sibling subtree closes', () => {
  const store = new Store();
  box(store, 'root');
  box(store, 'split', 'root', { autoUnsplit: true });
  box(store, 'outgoing', 'split');
  box(store, 'remaining', 'split');
  pane(store, 'a', 'outgoing');
  pane(store, 'b', 'remaining');
  pane(store, 'next', 'root');
  store.focusNode(id('a'));

  store.unregisterNode(id('outgoing'));

  expect(store.truth.focusedId).toBe('b');
});

it.each(['replacement id', 'refill', 'policy', 'prune'] as const)(
  'settles deferred focus after %s',
  (mode) => {
    const store = new Store({ successorPolicy: () => (mode === 'policy' ? id('new') : undefined) });
    box(store, 'root');
    box(store, 'outer', 'root', { autoPrune: mode !== 'replacement id' });
    box(store, 'group', 'outer', { autoPrune: mode !== 'replacement id' });
    pane(store, 'a', 'group');
    pane(store, 'next', 'root');
    store.focusNode(id('a'));
    if (mode === 'replacement id') {
      onDepart(store, 'group', 'a', () => {
        store.unregisterNode(id('a'));
        pane(store, 'a', 'group');
        store.focusNode(id('a'));
      });
    } else if (mode === 'refill' || mode === 'policy') {
      onDepart(store, 'group', 'a', () => pane(store, 'new', 'group'));
    }

    store.unregisterNode(id('a'), { [DEFER_PARENT_COALESCENCE]: () => {} } as BindingRehomeOptions);

    expect(store.truth.focusedId).toBe(
      mode === 'replacement id' ? 'a' : mode === 'prune' ? 'next' : 'new',
    );
  },
);

it('announces the ordinal a pane held before its siblings were cascaded', () => {
  const store = new Store();
  box(store, 'root');
  box(store, 'group', 'root');
  for (const name of ['a', 'b']) {
    store.registerNode(
      createNode({ id: id(name), parentId: id('group'), kind: 'panel', focus: true }),
    );
    store.showNode(id(name));
  }
  store.focusNode(id('b'));
  const expected = accessibleName(store.truth, id('b'));
  expect(expected).toContain('2');
  const names: (string | undefined)[] = [];
  store.events.on('focus.successor', (event) => names.push(departedNameOf(event)));

  store.unregisterNode(id('group'));

  expect(names).toEqual([expected]);
});

it('rehomes a pane brought in by a binding-owned child’s departure hook', () => {
  const store = new Store();
  for (const name of ['source', 'home', 'other']) box(store, name);
  pane(store, 'owned', 'source');
  pane(store, 'kept', 'source');
  pane(store, 'arrival', 'other');
  onDepart(store, 'source', 'owned', () => store.moveNode(id('arrival'), id('source')));

  store.unregisterNode(id('source'), {
    rehome: id('home'),
    [DESTROY_BEFORE_REHOME]: [id('owned')],
  } as BindingRehomeOptions);

  expect(childrenOf(store, 'home')).toEqual(['kept', 'arrival']);
  expect(store.truth.getNode(id('owned'))).toBeUndefined();
});
