import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { floatingStrategy } from './layout/floating.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy } from './layout-types.js';
import { type ContainerCap, asNodeId, type NodeId } from './node.js';
import { Store } from './store/index.js';
import { parentBeforeRemoval } from './store/events.js';
import {
  type BindingRehomeOptions,
  DEFER_PARENT_COALESCENCE,
  DESTROY_BEFORE_REHOME,
} from './store/options.js';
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

describe.each(moves)('a %s whose departure hook changes the tree', (_name, move) => {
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

it('does not place a floated pane its departure hook sent on elsewhere', () => {
  const store = new Store();
  box(store, 'main');
  box(store, 'desk', undefined, { strategyId: 'floating' });
  store.setContainerState(id('desk'), { kept: true });
  box(store, 'group', 'desk');
  for (const name of ['a', 'b']) pane(store, name, 'group');
  onDepart(store, 'group', 'a', () => store.moveNode(id('a'), id('main')));
  const floating = floatingStrategy(stripStrategy) as unknown as AnyStrategy;
  new ContainerHost(store, id('desk'), new Map([['floating', floating]])).setViewport({
    w: 400,
    h: 300,
  });
  const before = store.truth.getContainerState(id('desk'));

  floatNode(store, floating, id('a'), id('desk'), { at: { x: 20, y: 30 } });

  expect(parentOf(store, 'a')).toBe('main');
  expect(store.truth.getPlacement(id('a'))).toEqual({});
  expect(store.truth.getContainerState(id('desk'))).toBe(before);
});
