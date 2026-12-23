import { describe, expect, it } from 'vitest';
import { containerStrategy, strategyNamed } from './focus/strategy-visibility.js';
import {
  asNodeId,
  ContainerHost,
  createNode,
  deserialize,
  floatingStrategy,
  gridStrategy,
  type LayoutStrategy,
  Store,
  serialize,
} from './index.js';
import { stripStrategy } from './layout/strip/index.js';
import type { Rect } from './layout-types.js';
import { resolveMove } from './move.js';
import { runStrategyForContainer } from './run-strategy.js';
import { floatNode } from './tear.js';

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;

const root = asNodeId('root');
const outside = asNodeId('outside');
const tiled = asNodeId('tiled');
const target = asNodeId('target');
const source = asNodeId('source');
const wrapper = asNodeId('wrapper');
const viewport = { w: 600, h: 400 };

function populate(store: Store): void {
  store.registerNode(createNode({ id: root, container: { strategyId: 'floats', config: {} } }));
  store.registerNode(createNode({ id: outside, container: { strategyId: 'grid', config: {} } }));
  store.registerNode(createNode({ id: tiled, parentId: root }));
  store.registerNode(createNode({ id: target, parentId: root }));
  store.registerNode(createNode({ id: source, parentId: outside }));
  for (const id of [root, outside, tiled, target, source]) store.showNode(id);
}

describe('a store-level strategy registry', () => {
  // scour core.tear-testkit D76: a restored store has new lifecycles, so before
  // a host mounts only the store itself can name the floating strategy.
  it.each(['stackNodes', 'splitInto'] as const)(
    'keeps a restored floated pane’s slot through %s before any host mounts',
    (operation) => {
      const floats = floatingStrategy(gridStrategy) as unknown as AnyStrategy;
      const strategies = { floats };
      const registry = new Map(Object.entries(strategies));
      const original = new Store({ strategies });
      populate(original);
      const first = new ContainerHost(original, root, registry);
      first.setViewport(viewport);
      floatNode(original, floats, target, root, {
        at: { x: 140, y: 90 },
        size: { w: 160, h: 100 },
      });
      const slot = first.layout().placements.get(target);
      first.destroy();
      expect(slot).toMatchObject({ x: 140, y: 90 });

      const restored = new Store({ strategies });
      deserialize(restored, JSON.parse(JSON.stringify(serialize(original))));
      if (operation === 'stackNodes') restored.stackNodes(source, target, { id: wrapper });
      else restored.splitInto(source, target, { id: wrapper, axis: 'x', edge: 'end' });

      expect(restored.truth.getParent(target)?.id).toBe(wrapper);
      expect(restored.truth.getPlacement(target).floating).toBeUndefined();
      const host = new ContainerHost(restored, root, registry);
      host.setViewport(viewport);
      try {
        expect(host.layout().placements.get(wrapper)).toMatchObject({ x: slot?.x, y: slot?.y });
      } finally {
        host.destroy();
      }
    },
  );
});

describe('containerStrategy, the one lookup by container', () => {
  const custom = (name: string): AnyStrategy => ({
    name,
    layout: () => ({ placements: new Map(), affordances: [] }),
  });
  const zone = asNodeId('zone');
  function store(options?: ConstructorParameters<typeof Store>[0]) {
    const s = new Store(options);
    s.registerNode(createNode({ id: zone, container: { strategyId: 'mine', config: {} } }));
    s.showNode(zone);
    return s;
  }
  const at = (s: Store, lookup?: Parameters<typeof containerStrategy>[2]) =>
    containerStrategy(s, s.truth.getNode(zone)!, lookup);

  it('takes a mounted host’s registry over the store’s, and the store’s once it detaches', () => {
    const own = custom('store');
    const drawn = custom('host');
    const s = store({ strategies: { mine: own } });
    expect(at(s)).toBe(own);
    const host = new ContainerHost(s, zone, new Map([['mine', drawn]]));
    expect(at(s)).toBe(drawn);
    expect(at(s, { supplied: new Map([['mine', custom('supplied')]]) })).toBe(drawn);
    host.destroy();
    expect(at(s)).toBe(own);
  });

  it('ranks a drawn headless layout, the caller’s registry, a note, the store, then built-ins', () => {
    const own = custom('store');
    const supplied = custom('supplied');
    const s = store({ strategies: { mine: own, grid: own } });
    expect(at(s, { supplied: new Map([['mine', supplied]]) })).toBe(supplied);
    s.setStrategy(zone, 'grid');
    expect(at(s)).toBe(own);
    expect(at(s, { includeBuiltIn: false })).toBe(own);
    const bare = store();
    bare.setStrategy(zone, 'grid');
    expect(at(bare, { includeBuiltIn: false })).toBeUndefined();
    expect(at(bare)).toBe(gridStrategy);
    const drawn = custom('drawn');
    runStrategyForContainer(s, zone, { w: 100, h: 100 }, drawn, undefined);
    expect(at(s, { supplied: new Map([['grid', supplied]]) })).toBe(drawn);
  });

  it('answers nothing for a container rendered as flow', () => {
    const s = store({ strategies: { mine: custom('store') } });
    s.setHints(zone, { render: 'flow' });
    expect(at(s)).toBeUndefined();
  });

  it('survives a restore into the same store, which resets every lifecycle-keyed note', () => {
    const own = custom('store');
    const s = store({ strategies: { mine: own } });
    deserialize(s, serialize(s));
    expect(at(s)).toBe(own);
  });

  it('names a wrapper’s strategy by the host of the container it will sit in', () => {
    const own = custom('store');
    const drawn = custom('host');
    const s = store({ strategies: { tabs: own } });
    expect(strategyNamed(s, 'tabs', zone)).toBe(own);
    const host = new ContainerHost(s, zone, new Map([['tabs', drawn]]));
    expect(strategyNamed(s, 'tabs', zone)).toBe(drawn);
    host.destroy();
  });
});

describe('keyboard moves with a store-level registry', () => {
  // scour d-a8091e2b5c: admission must ask the destination's strategy even
  // when the caller passes no registry of its own.
  it.each([true, false])('asks a destination’s registered strategy (refuses: %s)', (refusing) => {
    const refuses: AnyStrategy = { ...(stripStrategy as AnyStrategy), canAccept: () => false };
    const full = refusing ? refuses : (stripStrategy as AnyStrategy);
    const s = new Store({ strategies: { strip: stripStrategy as AnyStrategy, full } });
    for (const [z, strategyId] of [
      ['z1', 'strip'],
      ['z2', 'full'],
    ] as const) {
      s.registerNode(createNode({ id: asNodeId(z), container: { strategyId, config: {} } }));
      s.showNode(asNodeId(z));
    }
    for (const [c, z] of [
      ['a', 'z1'],
      ['b', 'z2'],
    ] as const) {
      s.registerNode(createNode({ id: asNodeId(c), focus: true, parentId: asNodeId(z) }));
      s.showNode(asNodeId(c));
    }
    const rects: Record<string, Rect> = {
      a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      b: { x: 200, y: 0, z: 0, w: 100, h: 100 },
    };
    const input = {
      store: s,
      from: asNodeId('a'),
      direction: 'right' as const,
      geometry: { rectOf: (id: string) => rects[id] ?? null },
    };
    const plan = resolveMove(input);
    if (refusing) expect(plan).toBeNull();
    else expect(plan).toMatchObject({ kind: 'reparent', parentId: asNodeId('z2') });
  });
});
