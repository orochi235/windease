import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import type { LayoutStrategy, Rect } from '../layout-types.js';
import { resolveMove } from '../move.js';
import { asNodeId, type NodeId } from '../node.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import type { NavigationPolicy } from './resolve.js';
import { resolveNavigation } from './resolve.js';
import type { GeometrySource } from './types.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

/** Three panels in a row: a | b | c. The strategy always answers 'c'. */
function scene(policy?: NavigationPolicy, options?: ConstructorParameters<typeof Store>[0]) {
  const store = new Store({ ...options, ...(policy ? { navigationPolicy: policy } : {}) });
  store.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'custom', config: {} }, id: id('z') }),
  );
  store.showNode(id('z'));
  for (const c of ['a', 'b', 'c']) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('z') }));
    store.showNode(id(c));
  }
  const map: Record<string, Rect> = {
    a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
    b: { x: 110, y: 0, z: 0, w: 100, h: 100 },
    c: { x: 220, y: 0, z: 0, w: 100, h: 100 },
  };
  const geometry: GeometrySource = { rectOf: (nid) => map[nid] ?? null };
  const strategy: LayoutStrategy = {
    name: 'custom',
    layout: () => ({ placements: new Map(), affordances: [] }),
    navigate: () => 'c',
  };
  const strategies = new Map([['custom', strategy]]);
  return { store, geometry, strategies };
}

describe('resolveNavigation — consumer policy', () => {
  it('validates an empty-string destination from policy and can resolve it as an endpoint', () => {
    const { store, geometry } = scene(({ intent }) => (intent === 'right' ? id('') : undefined));
    const measured = {
      rectOf: (id: NodeId) => (id === '' ? geometry.rectOf(asNodeId('a')) : geometry.rectOf(id)),
    };
    const input = { store, from: id('a'), intent: 'last' as const, geometry: measured };
    expect(resolveNavigation({ ...input, intent: 'right' })).toBe(id('b'));
    store.registerNode(createNode({ id: id(''), parentId: id('z'), focus: true }));
    store.showNode(id(''));
    expect(resolveNavigation(input)).toBe(id(''));
    expect(resolveNavigation({ ...input, intent: 'right' })).toBe(id(''));
    store.hideNode(id(''));
    expect(resolveNavigation({ ...input, intent: 'right' })).toBe(id('b'));
  });

  it('rejects a policy destination now under an unplaced live ancestor', () => {
    const { store, geometry } = scene(() => id('b'), {
      clock: new FakeClock(),
      throttle: { notifyMs: 100 },
    });
    const withheld = id('withheld');
    store.registerNode(
      createNode({ id: withheld, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(withheld);
    store.flushNow();
    const measured = { ...geometry, isPlaced: (node: NodeId) => node !== withheld };
    const duringMove: unknown[] = [];
    store.events.on('node.moved', () => {
      duringMove.push({
        publishedParent: store.getParent(id('b'))?.id,
        liveParent: store.getParentTruth(id('b'))?.id,
        destination: resolveNavigation({
          store,
          from: id('a'),
          intent: 'next',
          geometry: measured,
        }),
      });
    });
    store.moveNode(id('b'), withheld);
    expect(duringMove).toEqual([
      { publishedParent: id('z'), liveParent: withheld, destination: id('c') },
    ]);
  });

  it.each(['unplaced', 'zero width'] as const)(
    'rejects an override using a moved child’s old rectangle below a %s published tab',
    (oldTab) => {
      const editor = id('editor');
      const tab = id('b');
      const open = id('c');
      const { store, geometry } = scene(() => editor, {
        clock: new FakeClock(),
        throttle: { notifyMs: 100 },
      });
      store.setStrategy(id('z'), 'stack');
      store.updateContainerConfig(id('z'), { activeId: open });
      store.ensureContainer(tab, 'strip', {});
      store.ensureContainer(open, 'strip', {});
      store.registerNode(createNode({ id: editor, parentId: tab, focus: true }));
      store.showNode(editor);
      store.flushNow();
      const measured: GeometrySource = {
        rectOf(id) {
          if (id === editor) return geometry.rectOf(tab);
          const rect = geometry.rectOf(id);
          return id === tab && rect && oldTab === 'zero width' ? { ...rect, w: 0 } : rect;
        },
        isPlaced: (id) => (id === tab && oldTab === 'unplaced' ? false : undefined),
      };
      const candidates: (NodeId | null)[] = [];
      store.events.on('node.moved', () => {
        candidates.push(
          resolveNavigation({ store, from: id('a'), intent: 'right', geometry: measured }),
        );
      });

      store.moveNode(editor, open);

      expect(store.getParent(editor)?.id).toBe(tab);
      expect(store.getParentTruth(editor)?.id).toBe(open);
      expect(candidates).toEqual([open]);
      store.flushNow();
      expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry: measured })).toBe(
        editor,
      );
    },
  );

  it('rejects pending shows in sibling search and policy answers until they publish', () => {
    const { store, geometry } = scene(({ intent }) => (intent === 'right' ? id('b') : undefined), {
      clock: new FakeClock(),
      throttle: { dwell: { lifecycle: 100 } },
    });
    store.unregisterNode(id('b'));
    store.registerNode(createNode({ id: id('b'), parentId: id('z'), focus: true }));
    store.reorderInParent(id('b'), 1);
    store.flushNow();
    store.showNode(id('b'));
    expect(store.getNode(id('b'))?.lifecycle.state).toBe('mounted');
    const input = { store, from: id('a'), geometry };
    expect(resolveNavigation({ ...input, intent: 'next' })).toBe(id('c'));
    expect(resolveNavigation({ ...input, intent: 'right' })).toBe(id('c'));
    store.flushNow();
    expect(resolveNavigation({ ...input, intent: 'next' })).toBe(id('b'));
    expect(resolveNavigation({ ...input, intent: 'right' })).toBe(id('b'));
  });

  it('keeps a collapsed override out of the navigation path', () => {
    const { store, geometry } = scene(() => id('b'));
    const measured = { ...geometry, isCollapsed: (id: NodeId) => id === 'b' };
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry: measured })).toBe(
      id('c'),
    );
  });
  it('the deprecated resolveNavigation key still sets the policy', () => {
    const store = new Store({ resolveNavigation: () => null });
    expect(store.navigationPolicy?.({} as never)).toBeNull();
  });

  it('navigationPolicy wins over the deprecated key', () => {
    const store = new Store({ navigationPolicy: () => id('a'), resolveNavigation: () => null });
    expect(store.navigationPolicy?.({} as never)).toBe(id('a'));
  });

  it('pre-empts strategy.navigate', () => {
    const { store, geometry, strategies } = scene(() => id('a'));
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('a'),
    );
  });

  it('undefined falls through to strategy.navigate', () => {
    const { store, geometry, strategies } = scene(() => undefined);
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('c'),
    );
  });

  it('null stops the search before the strategy is asked', () => {
    const { store, geometry, strategies } = scene(() => null);
    expect(
      resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies }),
    ).toBeNull();
  });

  it('with no strategy, undefined falls through to geometry', () => {
    const { store, geometry } = scene(() => undefined);
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it('sees the whole ResolveInput, including the intent', () => {
    const intents: string[] = [];
    const { store, geometry } = scene((input) => {
      intents.push(input.intent);
      return undefined;
    });
    resolveNavigation({ store, from: id('a'), intent: 'cycleNext', geometry });
    expect(intents).toEqual(['cycleNext']);
  });

  it('a policy that calls resolveNavigation terminates instead of recursing', () => {
    let depth = 0;
    const { store, geometry } = scene((input) => {
      depth++;
      // The re-entrant call must skip the policy and answer from the built-in.
      return resolveNavigation(input);
    });
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
    expect(depth).toBe(1);
  });

  it('consults another store policy during an ongoing lookup', () => {
    const outside = scene(() => null);
    const inside = scene(({ from, intent }) => resolveNavigation({ ...outside, from, intent }));
    expect(resolveNavigation({ ...inside, from: id('a'), intent: 'right' })).toBeNull();
  });

  it('rejects a policy selection inside a hidden ancestor', () => {
    const { store, geometry } = scene(() => id('hidden'));
    const group = id('group');
    store.registerNode(createNode({ id: group, container: { strategyId: 'strip', config: {} } }));
    store.showNode(group);
    store.registerNode(createNode({ id: id('hidden'), parentId: group, focus: true }));
    store.showNode(id('hidden'));
    store.hideNode(group);
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it('falls through when a focusable policy target has no placed box', () => {
    const { store, geometry, strategies } = scene(() => id('inactive'));
    store.registerNode(createNode({ id: id('inactive'), parentId: id('z'), focus: true }));
    store.showNode(id('inactive'));
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('c'),
    );
  });

  it('the flag resets after a policy throws, so the next call is consulted', () => {
    let calls = 0;
    const { store, geometry } = scene(() => {
      calls++;
      if (calls === 1) throw new Error('boom');
      return id('c');
    });
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('c'));
  });

  it('an id for a node that does not exist falls through to the built-in', () => {
    const { store, geometry } = scene(() => id('nope'));
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it('an id for a node that cannot take focus falls through to the built-in', () => {
    const { store, geometry } = scene(() => id('z'));
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it('resolveMove honors the policy without being changed to', () => {
    const { store, geometry } = scene(() => id('c'));
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry });
    expect(plan).toEqual({
      kind: 'reorder',
      id: id('a'),
      parentId: id('z'),
      fromAt: 0,
      at: 2,
      occupant: id('c'),
    });
  });
});
