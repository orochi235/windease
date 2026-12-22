import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { asNodeId, CycleError, LockedError, type NodeId, Store } from './index.js';
import {
  type BindingRehomeOptions,
  DEFER_PARENT_COALESCENCE,
  DESTROY_BEFORE_REHOME,
  REHOME_NESTED_BINDINGS,
} from './store/options.js';
import { recordEvents } from './test-utils/record-events.js';

const id = (s: string) => asNodeId(s);
const order = (s: Store, parent: string) =>
  (s.getContainerView(id(parent))?.childOrder ?? []).map(String);

/** Roots `main` and `wt` (a worktree's zone), `main` holding `editor` and
 *  `wt` holding `term` and `log`, all shown and focusable. */
function seeded(): Store {
  const s = new Store();
  for (const z of ['main', 'wt']) {
    s.registerNode(
      createNode({ kind: 'zone', id: id(z), container: { strategyId: 'strip', config: {} } }),
    );
    s.showNode(id(z));
  }
  const panels: Array<[string, string]> = [
    ['editor', 'main'],
    ['term', 'wt'],
    ['log', 'wt'],
  ];
  for (const [p, parent] of panels) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: id(parent) }));
    s.showNode(id(p));
  }
  return s;
}

const snapshot = (s: Store) => ({
  main: order(s, 'main'),
  wt: order(s, 'wt'),
  has: !!s.getNode(id('wt')),
});

describe('unregisterNode with rehome', () => {
  it('honors a destroy lock in a branch that cannot rehome', () => {
    const store = seeded();
    const parent = id('wt');
    const destroyed = id('destroyed group');
    const locked = id('locked');
    store.registerNode(
      createNode({
        id: destroyed,
        parentId: parent,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.registerNode(createNode({ id: locked, parentId: destroyed }));
    store.setLock(locked, { destroy: true });
    store.truth.getNode(destroyed)?.lifecycle.send('destroy');

    expect(() => store.unregisterNode(parent, { rehome: id('main') })).toThrow(LockedError);
    expect(store.truth.getParent(locked)?.id).toBe(destroyed);
    expect(store.truth.getParent(id('term'))?.id).toBe(parent);
    store.unregisterNode(parent, { rehome: id('main'), force: true });
    expect(store.truth.getNode(locked)).toBeUndefined();
  });

  it('rejects a nested rehome whose destination is under a destroyed branch', () => {
    const store = seeded();
    const parent = id('wt');
    const nested = id('nested');
    const destroyed = id('destroyed');
    const tray = id('tray');
    const pane = id('pane');
    const strip = { strategyId: 'strip', config: {} };
    for (const [id, parentId] of [
      [nested, parent],
      [destroyed, parent],
      [tray, destroyed],
    ] as const)
      store.registerNode(createNode({ id, parentId, container: strip }));
    store.registerNode(createNode({ id: pane, parentId: nested }));
    store.truth.getNode(destroyed)?.lifecycle.send('destroy');
    const events = recordEvents(store, 'node.moved');
    const removal: BindingRehomeOptions = {
      rehome: id('main'),
      [DESTROY_BEFORE_REHOME]: [nested],
      [REHOME_NESTED_BINDINGS]: new Map([[nested, { to: tray, owned: new Set() }]]),
    };
    store.unregisterNode(parent, removal);

    expect(events.of('node.moved').some(({ id }) => id === pane)).toBe(false);
    expect(store.truth.getNode(pane)).toBeUndefined();
  });

  it('cascades nested destinations that depend on one another without a surviving rehome', () => {
    const store = seeded();
    const parent = id('wt');
    const first = id('first');
    const second = id('second');
    const firstTray = id('first tray');
    const secondTray = id('second tray');
    const strip = { strategyId: 'strip', config: {} };
    for (const [id, parentId] of [
      [first, parent],
      [second, parent],
      [firstTray, first],
      [secondTray, second],
    ] as const)
      store.registerNode(createNode({ id, parentId, container: strip }));
    const events = recordEvents(store, 'node.moved');
    const removal: BindingRehomeOptions = {
      [REHOME_NESTED_BINDINGS]: new Map([
        [first, { to: secondTray, owned: new Set() }],
        [second, { to: firstTray, owned: new Set() }],
      ]),
    };
    store.unregisterNode(parent, removal);

    expect(events.of('node.moved')).toEqual([]);
    expect(store.truth.getNode(firstTray)).toBeUndefined();
    expect(store.truth.getNode(secondTray)).toBeUndefined();
  });
  it.each(['transaction.begin', 'node.unregistered'] as const)(
    'rehomes the children before a %s listener destroys the destination',
    (event) => {
      const s = seeded();
      s.events.on(event, () => {
        s.truth.getNode(id('main'))?.lifecycle.send('destroy');
      });

      const options: BindingRehomeOptions = {
        rehome: id('main'),
        [DESTROY_BEFORE_REHOME]: [id('term')],
      };
      s.unregisterNode(id('wt'), options);

      expect(s.truth.getNode(id('main'))?.lifecycle.state).toBe('destroyed');
      expect(order(s, 'main')).toEqual(['editor', 'log']);
      for (const removed of ['term', 'wt']) expect(s.truth.getNode(id(removed))).toBeUndefined();
    },
  );

  it("moves the zone's children to the target before removing it", () => {
    const s = seeded();
    s.unregisterNode(id('wt'), { rehome: id('main') });
    expect(s.getNode(id('wt'))).toBeUndefined();
    expect(order(s, 'main')).toEqual(['editor', 'term', 'log']);
    expect(s.getRoot(id('term'))?.id).toBe('main');
  });

  it('cascades as before without it', () => {
    const s = seeded();
    s.unregisterNode(id('wt'));
    expect(s.getNode(id('term'))).toBeUndefined();
  });

  it('is one transaction, and reports no cascade', () => {
    const s = seeded();
    const rec = recordEvents(s, 'transaction.begin', 'node.cascadeDestroyed', 'node.unregistered');
    s.unregisterNode(id('wt'), { rehome: id('main') });
    expect(rec.of('transaction.begin')).toHaveLength(1);
    expect(rec.of('node.cascadeDestroyed')).toEqual([]);
    expect(rec.of('node.unregistered')).toEqual([{ id: id('wt') }]);
  });

  it('carries hidden children too, still hidden', () => {
    const s = seeded();
    s.hideNode(id('log'));
    s.unregisterNode(id('wt'), { rehome: id('main') });
    expect(s.getNode(id('log'))?.lifecycle.state).toBe('hidden');
    expect(order(s, 'main')).toContain('log');
  });

  it('keeps focus on a rehomed child', () => {
    const s = seeded();
    s.focusNode(id('term'));
    s.unregisterNode(id('wt'), { rehome: id('main') });
    expect(s.focusedId).toBe(id('term'));
  });

  it("does not let a rehomed child's lock.destroy block the removal", () => {
    const s = seeded();
    s.setLock(id('term'), { destroy: true });
    s.unregisterNode(id('wt'), { rehome: id('main') });
    expect(s.getNode(id('term'))).toBeDefined();
  });

  it("still honors the zone's own lock.destroy", () => {
    const s = seeded();
    s.setLock(id('wt'), { destroy: true });
    expect(() => s.unregisterNode(id('wt'), { rehome: id('main') })).toThrow(LockedError);
    expect(snapshot(s)).toEqual({ main: ['editor'], wt: ['term', 'log'], has: true });
  });

  it.each<[string, (s: Store) => void]>([
    ["a child's lock.move", (s) => s.setLock(id('log'), { move: true })],
    ["the target's lock.accept", (s) => s.setLock(id('main'), { accept: true })],
    ["the zone's lock.dragOut", (s) => s.setLock(id('wt'), { dragOut: true })],
  ])('throws on %s and changes nothing, unless forced', (_label, lock) => {
    const s = seeded();
    lock(s);
    expect(() => s.unregisterNode(id('wt'), { rehome: id('main') })).toThrow(LockedError);
    expect(snapshot(s)).toEqual({ main: ['editor'], wt: ['term', 'log'], has: true });
    s.unregisterNode(id('wt'), { rehome: id('main'), force: true });
    expect(snapshot(s)).toEqual({ main: ['editor', 'term', 'log'], wt: [], has: false });
  });

  it('refuses a target inside the zone, or the zone itself', () => {
    const s = seeded();
    s.registerNode(
      createNode({
        kind: 'group',
        id: id('inner'),
        parentId: id('wt'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    for (const target of ['wt', 'inner']) {
      expect(() => s.unregisterNode(id('wt'), { rehome: id(target) })).toThrow(CycleError);
    }
    expect(s.getNode(id('wt'))).toBeDefined();
  });

  it('refuses a target that is missing or holds no children', () => {
    const s = seeded();
    const before = snapshot(s);
    expect(() => s.unregisterNode(id('wt'), { rehome: id('nowhere') })).toThrow();
    expect(() => s.unregisterNode(id('wt'), { rehome: id('editor') as NodeId })).toThrow();
    expect(snapshot(s)).toEqual(before);
  });

  it('refuses a destroyed destination without moving or removing any child', () => {
    const s = seeded();
    const target = id('target');
    s.registerNode(
      createNode({ id: target, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
    );
    s.truth.getNode(target)?.lifecycle.send('destroy');
    expect(() => s.unregisterNode(id('wt'), { rehome: target, force: true })).toThrow(
      expect.objectContaining({ code: 'rehome-destroyed-parent' }),
    );
    expect(snapshot(s)).toEqual({ main: ['editor'], wt: ['term', 'log'], has: true });
    expect(s.truth.getParent(id('term'))?.id).toBe(id('wt'));
    expect(s.truth.getNode(target)?.container?.childOrder).toEqual([]);
  });

  it('removes a zone with no children like any other', () => {
    const s = seeded();
    s.registerNode(
      createNode({ kind: 'zone', id: id('empty'), container: { strategyId: 'strip', config: {} } }),
    );
    s.unregisterNode(id('empty'), { rehome: id('main') });
    expect(s.getNode(id('empty'))).toBeUndefined();
  });

  it('leaves the parent whole until the deferred settle when rehoming empties an autoPrune node', () => {
    const s = seeded();
    const strip = { strategyId: 'strip', config: {} };
    for (const [group, parent, flags] of [
      ['p', 'wt', { autoUnsplit: true }],
      ['a', 'p', { autoPrune: true }],
    ] as const) {
      s.registerNode(
        createNode({ id: id(group), parentId: id(parent), container: { ...strip, ...flags } }),
      );
      s.showNode(id(group));
    }
    s.registerNode(createNode({ id: id('kid'), parentId: id('a') }));
    s.registerNode(createNode({ id: id('b'), parentId: id('p') }));
    let settle: (() => void) | undefined;
    const opts: BindingRehomeOptions = {
      rehome: id('main'),
      [DEFER_PARENT_COALESCENCE]: (later) => {
        settle = later;
      },
    };

    s.unregisterNode(id('a'), opts);
    expect(s.truth.getNode(id('a'))).toBeUndefined();
    expect(order(s, 'p')).toEqual(['b']);

    s.unregisterNode(id('p'), { rehome: id('main') });
    settle?.();
    expect(order(s, 'main')).toEqual(['editor', 'kid', 'b']);
    expect(order(s, 'wt')).toEqual(['term', 'log']);
  });

  it('removes an autoPrune container that rehoming emptied', () => {
    const s = seeded();
    s.registerNode(
      createNode({
        kind: 'group',
        id: id('g'),
        parentId: id('main'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('x'), parentId: id('g') }));
    s.setAutoPrune(id('g'), true);
    s.unregisterNode(id('g'), { rehome: id('wt') });
    expect(s.getNode(id('g'))).toBeUndefined();
    expect(order(s, 'wt')).toEqual(['term', 'log', 'x']);
    expect(order(s, 'main')).toEqual(['editor']);
  });
});
